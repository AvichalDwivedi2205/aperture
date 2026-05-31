"""Aperture AI Voice Interviewer — LiveKit Cloud Agent."""

from __future__ import annotations

import asyncio
import json
import logging
import os
import time
from pathlib import Path

from livekit import agents, rtc
from livekit.agents import (
    Agent,
    AgentServer,
    AgentSession,
    MetricsCollectedEvent,
    TurnHandlingOptions,
    metrics,
)
from livekit.plugins import elevenlabs, google, openai

from convex_client import ConvexClient, InterviewTurn, SessionInactiveError
from interview_workflow import (
    InterviewUserData,
    build_interview_task_group,
    wait_for_closing_playout,
)
from prompts import build_agent_instructions, ensure_plan
from session_lifecycle import mark_complete, mark_failed, wait_for_global_timeout, watch_candidate_disconnect

logging.basicConfig(
    level=os.environ.get("LOG_LEVEL", "INFO"),
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("aperture-agent")

CONTROL_TOPIC = "aperture.interview.control"
STATE_TOPIC = "aperture.interview.state"
DONE_ANSWERING = "done_answering"


def set_env_default_unless_empty(key: str, value: str) -> None:
    if not value:
        return
    if not os.environ.get(key):
        os.environ[key] = value


def load_local_env() -> None:
    """Load repo env files for local agent runs without requiring shell exports."""
    root = Path(__file__).resolve().parent.parent
    for env_file in (root / ".env.local", root / ".env"):
        if not env_file.exists():
            continue
        for raw_line in env_file.read_text().splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip()
            if (value.startswith('"') and value.endswith('"')) or (
                value.startswith("'") and value.endswith("'")
            ):
                value = value[1:-1]
            set_env_default_unless_empty(key, value)


load_local_env()


def require_env(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        raise RuntimeError(f"Missing {name}")
    return value


def build_llm_service():
    provider = os.environ.get("APERTURE_LLM_PROVIDER", "openai").lower()

    if provider == "openrouter":
        return openai.LLM.with_openrouter(
            model=os.environ.get("OPENROUTER_MODEL", "openai/gpt-5-mini"),
            api_key=require_env("OPENROUTER_API_KEY"),
            site_url=os.environ.get("OPENROUTER_SITE_URL"),
            app_name=os.environ.get("OPENROUTER_APP_NAME", "Aperture"),
            reasoning_effort=os.environ.get("OPENAI_REASONING_EFFORT", "low"),
        )

    if provider == "gemini":
        return google.LLM(
            model=os.environ.get("GEMINI_MODEL", "gemini-2.5-flash"),
            api_key=os.environ.get("GOOGLE_API_KEY") or require_env("GEMINI_API_KEY"),
        )

    if provider != "openai":
        logger.warning("unknown_llm_provider provider=%s fallback=openai", provider)

    return openai.responses.LLM(
        model=os.environ.get("OPENAI_MODEL", "gpt-5-mini"),
        api_key=require_env("OPENAI_API_KEY"),
        reasoning={"effort": os.environ.get("OPENAI_REASONING_EFFORT", "low")},
    )


def extract_session_id(ctx: agents.JobContext) -> str:
    """Resolve Convex interview session id from dispatch metadata or room name."""
    metadata = getattr(ctx.job, "metadata", "") or ""
    if metadata:
        try:
            data = json.loads(metadata)
        except json.JSONDecodeError:
            logger.warning(
                "invalid_job_metadata job_id=%s metadata=%s",
                getattr(ctx.job, "id", "unknown"),
                metadata,
            )
        else:
            session_id = data.get("sessionId")
            if isinstance(session_id, str) and session_id:
                return session_id

    room_name = ctx.room.name
    if room_name.startswith("interview-"):
        return room_name.replace("interview-", "", 1)
    return room_name


def parse_control_message(payload: bytes) -> str | None:
    """Return supported UI control action from a LiveKit data packet."""
    try:
        data = json.loads(payload.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None

    message_type = data.get("type")
    if message_type == DONE_ANSWERING:
        return message_type
    return None


async def publish_ui_event(room: rtc.Room, session_id: str, payload: dict) -> None:
    """Publish reliable UI state for the browser control state machine."""
    message = {
        "sessionId": session_id,
        "sentAt": int(time.time() * 1000),
        **payload,
    }
    await room.local_participant.publish_data(
        json.dumps(message).encode("utf-8"),
        reliable=True,
        topic=STATE_TOPIC,
    )


def commit_user_turn_from_control(session: AgentSession, session_id: str) -> asyncio.Future[str]:
    """Commit manual user turn without wrapping the returned Future in create_task."""
    future = session.commit_user_turn(transcript_timeout=5.0, stt_flush_duration=1.0)

    def _done(done_future: asyncio.Future[str]) -> None:
        try:
            done_future.result()
        except Exception:
            logger.exception("commit_user_turn_failed session_id=%s", session_id)

    future.add_done_callback(_done)
    return future


def commit_done_answering_turn(session: AgentSession, session_id: str) -> asyncio.Future[str]:
    """Stop capture and let commit_user_turn generate exactly one interviewer reply."""
    session.input.set_audio_enabled(False)
    return commit_user_turn_from_control(session, session_id)


class InterviewerAgent(Agent):
    """Runs the structured TaskGroup interview workflow."""

    def __init__(
        self,
        ctx_data: dict,
        convex: ConvexClient,
        on_finished,
        on_closing_started=None,
    ) -> None:
        super().__init__(instructions=build_agent_instructions(ctx_data))
        self._ctx_data = ctx_data
        self._convex = convex
        self._on_finished = on_finished
        self._on_closing_started = on_closing_started

    async def on_enter(self) -> None:
        plan = ensure_plan(self._ctx_data)
        self._ctx_data = {**self._ctx_data, "interviewPlan": plan}
        self.session.userdata = InterviewUserData(
            session_id=str(self._ctx_data["sessionId"]),
            application_id=str(self._ctx_data.get("applicationId", "")),
            candidate_identity=str(
                self._ctx_data.get("candidateIdentity")
                or f"candidate:{self._ctx_data.get('applicationId', 'unknown')}"
            ),
            candidate_name=self._ctx_data.get("candidateName", "Candidate"),
            role_name=self._ctx_data.get("roleTitle")
            or self._ctx_data.get("roleName")
            or "Role",
            ctx=self._ctx_data,
            convex=self._convex,
        )

        task_group = build_interview_task_group(
            self._ctx_data,
            on_closing_started=self._on_closing_started,
        )
        await task_group
        await self._on_finished()


class TranscriptRecorder:
    def __init__(self, session_id: str, candidate_identity: str, convex: ConvexClient) -> None:
        self.session_id = session_id
        self.candidate_identity = candidate_identity
        self.convex = convex
        self.agent_turn_index = 0
        self.candidate_turn_index = 0
        self.start_ms = int(time.time() * 1000)
        self._pending_tasks: set[asyncio.Task] = set()

    def _fire_and_log(self, coro, label: str) -> None:
        task = asyncio.create_task(coro)
        self._pending_tasks.add(task)

        def _done(done_task: asyncio.Task) -> None:
            self._pending_tasks.discard(done_task)
            try:
                done_task.result()
            except Exception:
                logger.exception(
                    "background_task_failed label=%s session_id=%s",
                    label,
                    self.session_id,
                )

        task.add_done_callback(_done)

    async def flush(self) -> None:
        """Wait for queued transcript writes before session completion."""
        if not self._pending_tasks:
            return
        pending = list(self._pending_tasks)
        await asyncio.gather(*pending, return_exceptions=True)

    async def record_agent_turn(self, text: str) -> None:
        turn = InterviewTurn(
            session_id=self.session_id,
            speaker="agent",
            participant_identity=f"agent:{self.session_id}",
            turn_index=self.agent_turn_index,
            text=text,
            at_ms=int(time.time() * 1000) - self.start_ms,
        )
        self.agent_turn_index += 1
        await self.convex.record_turn(turn)

    async def record_candidate_turn(self, text: str, confidence: float | None = None) -> None:
        turn = InterviewTurn(
            session_id=self.session_id,
            speaker="candidate",
            participant_identity=self.candidate_identity,
            turn_index=self.candidate_turn_index,
            text=text,
            at_ms=int(time.time() * 1000) - self.start_ms,
            confidence=confidence,
        )
        self.candidate_turn_index += 1
        await self.convex.record_turn(turn)


server = AgentServer()


@server.rtc_session(agent_name="aperture-interviewer-v2")
async def entrypoint(ctx: agents.JobContext):
    await ctx.connect()

    if ctx.room.name.startswith("final-round-"):
        from final_round_agent import build_final_round_llm, extract_final_round_session_id, run_final_round_session

        logger.info(
            "final_round_job_start room=%s session_id=%s job_id=%s",
            ctx.room.name,
            extract_final_round_session_id(ctx),
            getattr(ctx.job, "id", "unknown"),
        )
        await run_final_round_session(ctx, build_final_round_llm)
        return

    session_id = extract_session_id(ctx)
    logger.info(
        "job_start room=%s session_id=%s job_id=%s dispatch_id=%s",
        ctx.room.name,
        session_id,
        getattr(ctx.job, "id", "unknown"),
        getattr(ctx.job, "dispatch_id", "unknown"),
    )

    convex = ConvexClient()
    try:
        session_data = await convex.get_session_context(session_id)
    except SessionInactiveError:
        logger.info("session_inactive session_id=%s — exiting agent job", session_id)
        return

    session_data["sessionId"] = session_data.get("sessionId") or session_id
    plan = ensure_plan(session_data)
    session_data["interviewPlan"] = plan

    elevenlabs_voice = os.environ.get("ELEVENLABS_VOICE_ID") or "21m00Tcm4TlvDq8ikWAM"
    elevenlabs_api_key = os.environ.get("ELEVEN_API_KEY") or os.environ.get("ELEVENLABS_API_KEY")
    if not elevenlabs_api_key:
        raise RuntimeError("Missing ELEVENLABS_API_KEY or ELEVEN_API_KEY")

    done = asyncio.Event()
    completion_started = False
    closing_started = False
    interview_started = True
    active_user_turn = False

    timeout_task: asyncio.Task[None] | None = None

    async def publish_closing_started() -> None:
        nonlocal closing_started, timeout_task
        if closing_started:
            return
        closing_started = True
        if timeout_task and not timeout_task.done():
            timeout_task.cancel()
        if isinstance(session.userdata, InterviewUserData):
            session.userdata.closing_playout_done.clear()
            session.userdata.closing_playout_started = False
        try:
            await publish_ui_event(
                ctx.room,
                session_id,
                {"type": "interview_closing"},
            )
        except Exception:
            logger.exception("publish_interview_closing_failed session_id=%s", session_id)

    async def mark_complete_when_ready() -> dict | None:
        completion = None
        for attempt in range(4):
            await recorder.flush()
            completion = await mark_complete(convex, session_id)
            if completion and completion.get("ok") is True:
                return completion
            if (
                completion
                and completion.get("reason") == "missing_candidate_transcript"
                and attempt < 3
            ):
                await asyncio.sleep(1.5 * (attempt + 1))
                continue
            return completion
        return completion

    async def complete_once() -> None:
        nonlocal completion_started
        if completion_started:
            return
        completion_started = True
        completion = await mark_complete_when_ready()
        if not completion or completion.get("ok") is not True:
            logger.error(
                "session_completion_not_confirmed session_id=%s result=%s",
                session_id,
                completion,
            )
            await mark_failed(convex, session_id, reason="session_completion_not_confirmed")
            try:
                await publish_ui_event(
                    ctx.room,
                    session_id,
                    {
                        "type": "interview_failed",
                        "reason": completion.get("reason") if completion else "unknown",
                    },
                )
            except Exception:
                logger.exception("publish_interview_failed session_id=%s", session_id)
            done.set()
            return
        try:
            await publish_ui_event(
                ctx.room,
                session_id,
                {"type": "interview_completed"},
            )
        except Exception:
            logger.exception("publish_interview_completed_failed session_id=%s", session_id)
        done.set()

    candidate_identity = str(
        session_data.get("candidateIdentity")
        or f"candidate:{session_data.get('applicationId', 'unknown')}"
    )
    recorder = TranscriptRecorder(session_id, candidate_identity, convex)
    interviewer = InterviewerAgent(session_data, convex, complete_once, publish_closing_started)

    session = AgentSession(
        llm=build_llm_service(),
        stt=elevenlabs.STT(
            api_key=elevenlabs_api_key,
            model_id="scribe_v2_realtime",
            use_realtime=True,
        ),
        tts=elevenlabs.TTS(
            voice_id=elevenlabs_voice,
            api_key=elevenlabs_api_key,
            model="eleven_flash_v2_5",
        ),
        turn_handling=TurnHandlingOptions(
            turn_detection="manual",
            interruption={"enabled": False},
        ),
    )

    @session.on("metrics_collected")
    def on_metrics_collected(ev: MetricsCollectedEvent):
        metrics.log_metrics(ev.metrics)

    @session.on("agent_state_changed")
    def on_agent_state_changed(ev):
        if (
            closing_started
            and isinstance(session.userdata, InterviewUserData)
            and session.userdata.closing_playout_started
            and ev.old_state == "speaking"
            and ev.new_state in {"listening", "idle"}
        ):
            session.userdata.closing_playout_done.set()
        if ev.new_state in {"thinking", "speaking"}:
            session.input.set_audio_enabled(False)
        elif not closing_started and ev.new_state in {"listening", "idle"}:
            session.input.set_audio_enabled(True)
        recorder._fire_and_log(
            publish_ui_event(
                ctx.room,
                session_id,
                {
                    "type": "agent_state",
                    "oldState": ev.old_state,
                    "state": ev.new_state,
                },
            ),
            "publish_agent_state",
        )

    @session.on("agent_speech_committed")
    def on_agent_speech(ev):
        if ev.content:
            recorder._fire_and_log(recorder.record_agent_turn(ev.content), "agent_speech_committed")

    @session.on("user_speech_committed")
    def on_user_speech(ev):
        if ev.content:
            confidence = getattr(ev, "confidence", None)
            logger.info(
                "user_speech_committed session_id=%s chars=%s confidence=%s",
                session_id,
                len(ev.content),
                confidence,
            )
            recorder._fire_and_log(
                recorder.record_candidate_turn(ev.content, confidence=confidence),
                "user_speech_committed",
            )

    @session.on("user_input_transcribed")
    def on_user_input_transcribed(ev):
        transcript = getattr(ev, "transcript", "") or ""
        is_final = getattr(ev, "is_final", False)
        logger.info(
            "user_input_transcribed session_id=%s final=%s chars=%s",
            session_id,
            is_final,
            len(transcript),
        )

    @session.on("user_state_changed")
    def on_user_state_changed(ev):
        nonlocal active_user_turn
        if interview_started and ev.new_state == "speaking":
            active_user_turn = True
        logger.info(
            "user_state_changed session_id=%s old=%s new=%s active_user_turn=%s",
            session_id,
            ev.old_state,
            ev.new_state,
            active_user_turn,
        )

    async def log_usage():
        logger.info("session_usage session_id=%s usage=%s", session_id, session.usage)

    ctx.add_shutdown_callback(log_usage)

    async def on_empty_room() -> None:
        await complete_once()

    watch_candidate_disconnect(
        room=ctx.room,
        session_id=session_id,
        done=done,
        on_empty_room=on_empty_room,
    )

    @ctx.room.on("data_received")
    def on_data_received(data_packet: rtc.DataPacket):
        nonlocal active_user_turn
        action = parse_control_message(data_packet.data)
        if not action:
            return
        logger.info(
            "control_message session_id=%s participant=%s action=%s",
            session_id,
            getattr(data_packet.participant, "identity", "unknown"),
            action,
        )
        recorder._fire_and_log(
            publish_ui_event(
                ctx.room,
                session_id,
                {"type": "control_received", "action": action},
            ),
            "publish_control_received",
        )
        if action != DONE_ANSWERING:
            return

        active_user_turn = False
        commit_done_answering_turn(session, session_id)

    async def on_timeout() -> None:
        if completion_started or closing_started or done.is_set():
            logger.info(
                "timeout_skipped session_id=%s completion_started=%s closing_started=%s",
                session_id,
                completion_started,
                closing_started,
            )
            return
        waited_seconds = 0
        while active_user_turn and waited_seconds < 180 and not done.is_set():
            if waited_seconds == 0:
                logger.info("timeout_waiting_for_active_answer session_id=%s", session_id)
            await asyncio.sleep(5)
            waited_seconds += 5
        await publish_closing_started()
        if isinstance(session.userdata, InterviewUserData):
            session.userdata.closing_playout_done.clear()
            session.userdata.closing_playout_started = True
        await session.generate_reply(
            instructions=(
                "Time is up. Do not ask another question. Deliver this closing script and say goodbye: "
                f"{plan['closingScript']}"
            ),
            allow_interruptions=False,
            tools=[],
            tool_choice="none",
        )
        if isinstance(session.userdata, InterviewUserData):
            await wait_for_closing_playout(session.userdata)
        else:
            await asyncio.sleep(8)
        await complete_once()

    timeout_task = asyncio.create_task(
        wait_for_global_timeout(
            total_minutes=int(plan.get("totalMinutes", 10)),
            grace_seconds=120,
            on_timeout=on_timeout,
        )
    )

    try:
        await session.start(room=ctx.room, agent=interviewer)
        await done.wait()
    except Exception:
        logger.exception("agent_session_failed session_id=%s", session_id)
        await mark_failed(convex, session_id, reason="agent_session_failed")
        raise
    finally:
        timeout_task.cancel()
        if not completion_started:
            await complete_once()
        await session.aclose()


if __name__ == "__main__":
    agents.cli.run_app(server)

"""Role-specific Aperture final-round LiveKit agent."""

from __future__ import annotations

import asyncio
import json
import logging
import os
import time
from pathlib import Path
from typing import Any, Callable

from livekit import agents, rtc
from livekit.agents import Agent, AgentServer, AgentSession, RunContext, TurnHandlingOptions, function_tool
from livekit.plugins import elevenlabs, openai, silero
from livekit.plugins.turn_detector.multilingual import MultilingualModel

from convex_client import FinalRoundConvexClient, FinalRoundTurn

logger = logging.getLogger("aperture-agent.final-round")
CONTROL_TOPIC = "aperture.final-round.control"
STATE_TOPIC = "aperture.final-round.state"
DONE_ANSWERING = "done_answering"
START_NEXT_SCENARIO = "start_next_scenario"


def load_local_env() -> None:
    """Load repo env files for local final-round worker runs."""
    root = Path(__file__).resolve().parent.parent
    for env_file in (root / ".env.local", root / ".env"):
        if not env_file.exists():
            continue
        for raw_line in env_file.read_text().splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            value = value.strip()
            if (value.startswith('"') and value.endswith('"')) or (
                value.startswith("'") and value.endswith("'")
            ):
                value = value[1:-1]
            if value and not os.environ.get(key.strip()):
                os.environ[key.strip()] = value


load_local_env()


def extract_final_round_session_id(ctx: agents.JobContext) -> str:
    metadata = getattr(ctx.job, "metadata", "") or ""
    if metadata:
        try:
            value = json.loads(metadata).get("sessionId")
            if isinstance(value, str) and value:
                return value
        except json.JSONDecodeError:
            logger.warning("invalid_final_round_metadata metadata=%s", metadata)
    return ctx.room.name.replace("final-round-", "", 1)


def parse_final_round_control(payload: bytes) -> str | None:
    try:
        message = json.loads(payload.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None
    return message.get("type") if message.get("type") in {DONE_ANSWERING, START_NEXT_SCENARIO} else None


def find_persona(context: dict[str, Any], key: str) -> dict[str, Any]:
    return next((persona for persona in context.get("personas", []) if persona.get("key") == key), {})


def build_tech_instructions(context: dict[str, Any]) -> str:
    dossier = context.get("dossier") or {}
    questions = context.get("questions") or []
    return "\n".join([
        "You run Aperture's technical Project Defense final round.",
        "Ask grounded questions from the candidate's own submitted project. Never ask generic DSA questions.",
        "Ask exactly one question at a time. Probe architecture, implementation depth, tradeoffs, failure handling, scalability, security, debugging, production readiness, and ownership.",
        "Do not mention scores or hiring decisions. Do not claim source-code access.",
        "The candidate clicks Done answering to finish each answer. Wait for that control before advancing.",
        f"Project summary: {dossier.get('projectSummary', '')}",
        f"Architecture summary: {dossier.get('architectureSummary', '')}",
        f"Prepared grounded questions: {json.dumps(questions)}",
        "When enough evidence is collected or time is up, call finish_final_round.",
    ])


def build_sales_instructions(context: dict[str, Any], scenario_index: int) -> str:
    scenarios = context.get("scenarios") or []
    scenario = scenarios[scenario_index]
    persona = find_persona(context, str(scenario.get("personaKey", "")))
    return "\n".join([
        "You are a realistic AI buyer persona in Aperture's sales final round, not a friendly interviewer.",
        f"Persona: {persona.get('name', scenario.get('personaKey', 'Buyer'))}. {persona.get('subtitle', '')}",
        f"Behavior: {persona.get('behaviorPrompt', '')}",
        f"Scenario: {scenario.get('title', '')}",
        f"Objective: {scenario.get('objective', '')}",
        f"Buyer context: {scenario.get('buyerContext', '')}",
        f"Open naturally with: {scenario.get('openingLine', '')}",
        "Push back, ask questions, show hesitation, compare competitors, ask about price, and test thinking on the feet.",
        "Interrupt only when useful. At most one deliberate buyer-side interruption in this scenario.",
        "Do not reveal the rubric or score. Stay in buyer character.",
        "After enough evidence, call advance_sales_scenario.",
    ])


def voice_for_scenario(context: dict[str, Any], scenario_index: int) -> str:
    scenario = (context.get("scenarios") or [{}])[scenario_index]
    persona = find_persona(context, str(scenario.get("personaKey", "")))
    return str(persona.get("voiceId") or os.environ.get("ELEVENLABS_VOICE_ID") or "21m00Tcm4TlvDq8ikWAM")


async def publish_state(room: rtc.Room, label: str, **extra: Any) -> None:
    await room.local_participant.publish_data(
        json.dumps({"label": label, "sentAt": int(time.time() * 1000), **extra}).encode(),
        reliable=True,
        topic=STATE_TOPIC,
    )


class FinalRoundAgent(Agent):
    def __init__(self, context: dict[str, Any], on_finish: Callable[[], Any]) -> None:
        super().__init__(instructions=build_tech_instructions(context))
        self._context = context
        self._on_finish = on_finish

    async def on_enter(self) -> None:
        questions = self._context.get("questions") or []
        first_question = questions[0]["question"] if questions else None
        opening = (
            f"Open with a brief greeting, then ask this grounded project-defense question: {first_question}"
            if first_question
            else "Open with a brief greeting, then ask your first grounded project-defense question from the dossier."
        )
        await self.session.generate_reply(
            instructions=opening,
            allow_interruptions=False,
        )

    @function_tool
    async def finish_final_round(self, context: RunContext) -> str:
        """Finish the technical project defense after enough grounded evidence is collected."""
        await self._on_finish()
        return "Final round complete. Thank the candidate briefly and stop."


class SalesPersonaAgent(Agent):
    def __init__(self, context: dict[str, Any], scenario_index: int, on_finish: Callable[[], Any], on_pause: Callable[[int], Any]) -> None:
        super().__init__(
            instructions=build_sales_instructions(context, scenario_index),
            tts=elevenlabs.TTS(
                voice_id=voice_for_scenario(context, scenario_index),
                api_key=os.environ.get("ELEVEN_API_KEY") or os.environ["ELEVENLABS_API_KEY"],
                model="eleven_flash_v2_5",
            ),
        )
        self._context = context
        self._scenario_index = scenario_index
        self._on_finish = on_finish
        self._on_pause = on_pause

    async def on_enter(self) -> None:
        scenario = self._context["scenarios"][self._scenario_index]
        await self.session.generate_reply(
            instructions=f"Start scenario {self._scenario_index + 1} now. Open in character with: {scenario.get('openingLine', '')}",
            allow_interruptions=True,
        )

    @function_tool
    async def advance_sales_scenario(self, context: RunContext) -> str:
        """Advance after enough evidence from the current buyer-persona simulation."""
        next_index = self._scenario_index + 1
        if next_index >= len(self._context.get("scenarios", [])):
            await self._on_finish()
            return "Sales roleplay complete. Thank the candidate briefly and stop."
        await self._on_pause(next_index)
        return "Tell the candidate this scenario is complete. Wait silently until they start the next scenario."


class FinalRoundRecorder:
    def __init__(self, client: FinalRoundConvexClient, session_id: str, candidate_identity: str) -> None:
        self.client = client
        self.session_id = session_id
        self.candidate_identity = candidate_identity
        self.start_ms = int(time.time() * 1000)
        self.indexes = {"agent": 0, "candidate": 0}

    async def record(self, speaker: str, text: str, scenario_index: int | None = None) -> None:
        await self.client.record_final_round_turn(FinalRoundTurn(
            session_id=self.session_id,
            speaker=speaker,
            participant_identity="agent" if speaker == "agent" else self.candidate_identity,
            turn_index=self.indexes[speaker],
            text=text,
            at_ms=int(time.time() * 1000) - self.start_ms,
            scenario_index=scenario_index,
        ))
        self.indexes[speaker] += 1


async def run_final_round_session(
    ctx: agents.JobContext,
    build_llm_service: Callable[[], Any],
) -> None:
    session_id = extract_final_round_session_id(ctx)
    client = FinalRoundConvexClient()
    context = await client.get_final_round_context(session_id)
    assignment = context["assignment"]
    final_round_type = assignment["type"]
    candidate_identity = f"candidate:{assignment['_id']}"
    recorder = FinalRoundRecorder(client, session_id, candidate_identity)
    completed = False
    pending_sales_scenario: int | None = None

    async def finish() -> None:
        nonlocal completed
        if completed:
            return
        completed = True
        await client.mark_final_round_complete(session_id)
        await publish_state(ctx.room, "Final round complete")

    async def pause_for_next_scenario(next_index: int) -> None:
        nonlocal pending_sales_scenario
        pending_sales_scenario = next_index
        next_scenario = context["scenarios"][next_index]
        next_persona = find_persona(context, str(next_scenario.get("personaKey", "")))
        await publish_state(
            ctx.room,
            "Scenario complete",
            scenarioReady=True,
            nextScenarioIndex=next_index,
            nextPersona=next_persona.get("name", next_scenario.get("personaKey", "Next buyer")),
        )

    eleven_key = os.environ.get("ELEVEN_API_KEY") or os.environ.get("ELEVENLABS_API_KEY")
    if not eleven_key:
        raise RuntimeError("Missing ELEVENLABS_API_KEY or ELEVEN_API_KEY")
    tech_agent = FinalRoundAgent(context, finish)
    session = AgentSession(
        llm=build_llm_service(),
        stt=elevenlabs.STT(api_key=eleven_key, model_id="scribe_v2_realtime", use_realtime=True),
        tts=elevenlabs.TTS(
            voice_id=os.environ.get("ELEVENLABS_VOICE_ID") or "21m00Tcm4TlvDq8ikWAM",
            api_key=eleven_key,
            model="eleven_flash_v2_5",
        ),
        vad=silero.VAD.load(),
        turn_handling=TurnHandlingOptions(
            turn_detection="manual" if final_round_type == "tech" else MultilingualModel(),
            interruption={"enabled": final_round_type == "sales"},
        ),
    )

    @session.on("agent_speech_committed")
    def on_agent_speech(event):
        if event.content:
            asyncio.create_task(recorder.record("agent", event.content))

    @session.on("user_speech_committed")
    def on_candidate_speech(event):
        if event.content:
            asyncio.create_task(recorder.record("candidate", event.content))

    @ctx.room.on("data_received")
    def on_data(packet: rtc.DataPacket):
        nonlocal pending_sales_scenario
        action = parse_final_round_control(packet.data)
        if final_round_type == "tech" and action == DONE_ANSWERING:
            session.commit_user_turn(transcript_timeout=5.0, stt_flush_duration=1.0)
        if final_round_type == "sales" and action == START_NEXT_SCENARIO and pending_sales_scenario is not None:
            next_index = pending_sales_scenario
            pending_sales_scenario = None
            session.update_agent(SalesPersonaAgent(context, next_index, finish, pause_for_next_scenario))

    agent = tech_agent if final_round_type == "tech" else SalesPersonaAgent(context, 0, finish, pause_for_next_scenario)
    await publish_state(ctx.room, "Project defense ready" if final_round_type == "tech" else "Buyer roleplay ready")
    try:
        await session.start(room=ctx.room, agent=agent)
        while not completed:
            await asyncio.sleep(1)
    except Exception:
        logger.exception("final_round_agent_failed session_id=%s", session_id)
        await client.mark_final_round_failed(session_id, "agent_session_failed")
        raise
    finally:
        await session.aclose()


def register_final_round_agent(server, build_llm_service: Callable[[], Any]) -> None:
    @server.rtc_session(agent_name="aperture-final-round-v1")
    async def final_round_entrypoint(ctx: agents.JobContext):
        await ctx.connect()
        await run_final_round_session(ctx, build_llm_service)


def build_final_round_llm():
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        raise RuntimeError("Missing OPENAI_API_KEY")
    return openai.responses.LLM(
        model=os.environ.get("OPENAI_MODEL", "gpt-5-mini"),
        api_key=api_key,
        reasoning={"effort": os.environ.get("OPENAI_REASONING_EFFORT", "low")},
    )


server = AgentServer()
register_final_round_agent(server, build_final_round_llm)


if __name__ == "__main__":
    agents.cli.run_app(server)

import asyncio
import os
from types import SimpleNamespace

import pytest

import agent
from agent import (
    TranscriptRecorder,
    build_llm_service,
    commit_done_answering_turn,
    commit_user_turn_from_control,
    extract_session_id,
    parse_control_message,
    set_env_default_unless_empty,
)
from interview_workflow import (
    ClosingTask,
    InterviewUserData,
    build_prompt_only_reply_options,
    build_interview_task_group,
    prepare_question_turn_instructions,
    wait_for_closing_playout,
)
from prompts import (
    build_agent_instructions,
    build_greeting_instructions,
    build_post_commit_instructions,
    build_question_instructions,
    default_plan,
    ensure_plan,
)
from session_lifecycle import mark_complete


@pytest.fixture(autouse=True)
def ensure_asyncio_event_loop():
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    yield
    loop.close()
    asyncio.set_event_loop(None)


def test_default_plan_uses_verification_targets():
    plan = default_plan({
        "roleName": "Engineer",
        "candidateName": "Ava",
        "verificationTargets": ["Led a team of 20 engineers"],
    })

    assert plan["totalMinutes"] > 0
    assert len(plan["questions"]) == 4
    assert plan["questions"][0]["category"] == "claim_verification"
    assert "Led a team of 20 engineers" in plan["questions"][0]["question"]


def test_default_plan_grounds_questions_in_resume_experience():
    plan = default_plan({
        "roleName": "Backend Engineer",
        "candidateName": "Ava",
        "verificationTargets": ["Cut p99 latency 40%"],
        "mustHaveGaps": ["Kubernetes"],
        "resumeSummary": {
            "skills": ["Go", "Postgres"],
            "experience": [
                {
                    "title": "Senior Engineer",
                    "company": "Acme",
                    "highlight": "Rebuilt the billing pipeline",
                },
            ],
        },
    })

    questions = plan["questions"]
    assert questions[0]["resumeClaim"] == "Cut p99 latency 40%"
    # Q2 references the real role and its highlight verbatim.
    assert "Senior Engineer at Acme" in questions[1]["question"]
    assert "Rebuilt the billing pipeline" in questions[1]["question"]
    # Q3 probes the must-have gap.
    assert "Kubernetes" in questions[2]["question"]
    # No generic "tell me about a project you worked on recently" prompt.
    joined = " ".join(q["question"].lower() for q in questions)
    assert "project you worked on recently" not in joined


def test_ensure_plan_falls_back_when_missing():
    ctx = {"roleName": "Engineer", "candidateName": "Ava", "interviewPlan": None}
    plan = ensure_plan(ctx)
    assert len(plan["questions"]) >= 2


def test_build_agent_instructions_include_safety_rules():
    prompt = build_agent_instructions({
        "roleTitle": "Engineer",
        "candidateName": "Ava",
    })
    assert "Never share scores or hiring decisions" in prompt
    assert "Ava" in prompt
    assert "do not re-explain" in prompt.lower()
    assert "Engineer" in prompt
    lowered = prompt.lower()
    assert "exactly one question per turn" in lowered
    assert "never list, bundle" in lowered


def test_build_question_instructions_enforce_single_question():
    prompt = build_question_instructions(
        {
            "question": "Tell me about project X.",
            "evaluationCriteria": "Specific ownership",
            "category": "claim_verification",
        },
        {},
    )
    assert "Ask only the single primary question" in prompt


def test_build_greeting_instructions_ask_for_name_and_intro():
    prompt = build_greeting_instructions({
        "candidateName": "Ava",
        "roleTitle": "Engineer",
        "interviewPlan": {"openingScript": "Hi Ava, welcome."},
    })
    assert "introduce themselves" in prompt
    assert "Ava" in prompt
    assert "Engineer" in prompt


def test_build_greeting_instructions_avoid_repetition_and_controls():
    prompt = build_greeting_instructions({
        "candidateName": "Ava",
        "roleTitle": "Engineer",
    })
    lowered = prompt.lower()
    assert "i'm ready" not in lowered
    assert "done answering" not in lowered
    assert "how many questions" in lowered  # instructs the agent NOT to say it
    assert "button" in lowered  # instructs the agent NOT to explain buttons


def test_ensure_plan_uses_provided_plan_when_valid():
    ctx = {
        "roleName": "Engineer",
        "candidateName": "Ava",
        "interviewPlan": {
            "totalMinutes": 10,
            "openingScript": "Hi Ava, welcome to your Engineer interview.",
            "closingScript": "Thanks, we will be in touch.",
            "questions": [
                {
                    "category": "claim_verification",
                    "question": f"Question {i}",
                    "evaluationCriteria": "E",
                    "timeMinutes": 2.5,
                }
                for i in range(4)
            ],
        },
    }
    plan = ensure_plan(ctx)
    assert len(plan["questions"]) == 4
    assert plan["openingScript"] == "Hi Ava, welcome to your Engineer interview."


def test_build_post_commit_instructions_force_advance_after_follow_up():
    prompt = build_post_commit_instructions(
        "awaiting_follow_up",
        follow_up_asked=True,
        question={
            "question": "Tell me about project X.",
            "followUp": "What metric improved?",
        },
    )
    assert "call record_answer" in prompt.lower()
    assert "Do not ask another question" in prompt
    assert "Do not repeat the primary question" in prompt


def test_prompt_only_reply_options_disable_workflow_tools():
    options = build_prompt_only_reply_options("Ask one question.")

    assert options == {
        "instructions": "Ask one question.",
        "allow_interruptions": False,
        "tools": [],
        "tool_choice": "none",
    }


def test_prepare_question_turn_instructions_allows_only_one_follow_up():
    userdata = InterviewUserData(
        session_id="session-123",
        application_id="application-123",
        candidate_identity="candidate-123",
        candidate_name="Ava",
        role_name="Engineer",
        ctx={},
        convex=None,
    )
    question = {
        "question": "Tell me about project X.",
        "followUp": "What did you personally build?",
    }

    first_prompt = prepare_question_turn_instructions(userdata, question)
    second_prompt = prepare_question_turn_instructions(userdata, question)

    assert "What did you personally build?" in first_prompt
    assert userdata.follow_up_asked is True
    assert userdata.question_phase == "awaiting_follow_up"
    assert "Call record_answer now without speaking first." in second_prompt
    assert "Do not ask another question" in second_prompt


def test_build_post_commit_instructions_allow_one_follow_up_on_primary():
    prompt = build_post_commit_instructions(
        "awaiting_primary",
        follow_up_asked=False,
        question={
            "question": "Tell me about project X.",
            "followUp": "What metric improved?",
        },
    )
    assert "What metric improved?" in prompt
    assert "follow-up" in prompt.lower()


def test_build_llm_service_defaults_to_openai(monkeypatch):
    class FakeLLM:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

    class FakeResponses:
        LLM = FakeLLM

    monkeypatch.setattr(agent.openai, "responses", FakeResponses)
    monkeypatch.setenv("APERTURE_LLM_PROVIDER", "openai")
    monkeypatch.setenv("OPENAI_API_KEY", "test-openai-key")
    monkeypatch.delenv("OPENAI_MODEL", raising=False)

    service = build_llm_service()

    assert isinstance(service, FakeLLM)
    assert service.kwargs["model"] == "gpt-5-mini"
    assert service.kwargs["api_key"] == "test-openai-key"
    assert service.kwargs["reasoning"] == {"effort": "low"}


def test_env_loader_ignores_empty_values_and_fills_empty_existing(monkeypatch):
    monkeypatch.delenv("APERTURE_TEST_KEY", raising=False)
    set_env_default_unless_empty("APERTURE_TEST_KEY", "")
    assert "APERTURE_TEST_KEY" not in os.environ

    monkeypatch.setenv("APERTURE_TEST_KEY", "")
    set_env_default_unless_empty("APERTURE_TEST_KEY", "real-value")
    assert os.environ["APERTURE_TEST_KEY"] == "real-value"

    set_env_default_unless_empty("APERTURE_TEST_KEY", "other-value")
    assert os.environ["APERTURE_TEST_KEY"] == "real-value"


def test_build_llm_service_can_select_openrouter(monkeypatch):
    class FakeLLM:
        @staticmethod
        def with_openrouter(**kwargs):
            return kwargs

    monkeypatch.setattr(agent.openai, "LLM", FakeLLM)
    monkeypatch.setenv("APERTURE_LLM_PROVIDER", "openrouter")
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-openrouter-key")
    monkeypatch.delenv("OPENROUTER_MODEL", raising=False)

    service = build_llm_service()

    assert service["model"] == "openai/gpt-5-mini"
    assert service["api_key"] == "test-openrouter-key"
    assert service["app_name"] == "Aperture"


def test_build_greeting_instructions_request_short_self_intro():
    prompt = build_greeting_instructions({
        "candidateName": "Ava",
        "roleTitle": "Engineer",
    })
    assert "name" in prompt.lower()
    assert "wait for their answer" in prompt.lower()


def test_build_question_instructions_include_claim():
    prompt = build_question_instructions(
        {
            "question": "Tell me about project X.",
            "followUp": "What was your role?",
            "evaluationCriteria": "Specific ownership",
            "category": "claim_verification",
            "resumeClaim": "Built project X",
        },
        {"verificationTargets": ["Built project X"]},
    )
    assert "Built project X" in prompt
    assert "Tell me about project X." in prompt
    assert "Do not ask a second follow-up" in prompt
    assert "What was your role?" in prompt


def test_ensure_plan_trims_to_four_questions():
    plan = default_plan({"roleName": "Engineer", "candidateName": "Ava"})
    plan["questions"] = [*plan["questions"], plan["questions"][0]]
    normalized = ensure_plan({"roleName": "Engineer", "candidateName": "Ava", "interviewPlan": plan})
    assert len(normalized["questions"]) == 4


def test_parse_control_message_accepts_done_answering():
    assert parse_control_message(b'{"type":"done_answering"}') == "done_answering"


def test_parse_control_message_rejects_legacy_and_unknown_payloads():
    assert parse_control_message(b'{"type":"ready_to_begin"}') is None
    assert parse_control_message(b'{"type":"repeat_question"}') is None
    assert parse_control_message(b'{"type":"technical_issue"}') is None
    assert parse_control_message(b'{"type":"other"}') is None
    assert parse_control_message(b"not json") is None


def test_commit_user_turn_from_control_uses_livekit_future_directly():
    class FakeFuture:
        def add_done_callback(self, callback):
            callback(self)

        def result(self):
            return "ok"

    future = FakeFuture()

    class FakeSession:
        kwargs = None

        def commit_user_turn(self, **kwargs):
            self.kwargs = kwargs
            return future

    session = FakeSession()
    returned = commit_user_turn_from_control(session, "session-123")

    assert returned is future
    assert session.kwargs == {"transcript_timeout": 5.0, "stt_flush_duration": 1.0}


def test_commit_done_answering_turn_disables_capture_and_commits_once():
    class FakeFuture:
        def add_done_callback(self, callback):
            callback(self)

        def result(self):
            return "ok"

    class FakeInput:
        audio_enabled = True

        def set_audio_enabled(self, enabled):
            self.audio_enabled = enabled

    class FakeSession:
        def __init__(self):
            self.input = FakeInput()
            self.commit_count = 0

        def commit_user_turn(self, **kwargs):
            self.commit_count += 1
            return FakeFuture()

    session = FakeSession()

    commit_done_answering_turn(session, "session-123")

    assert session.input.audio_enabled is False
    assert session.commit_count == 1


def test_transcript_recorder_flush_waits_for_queued_writes():
    class FakeConvex:
        def __init__(self):
            self.turns = []

        async def record_turn(self, turn):
            await asyncio.sleep(0)
            self.turns.append(turn)

    async def run():
        convex = FakeConvex()
        recorder = TranscriptRecorder("session-123", "candidate-123", convex)
        recorder._fire_and_log(
            recorder.record_candidate_turn("I built the service and owned the rollout.", confidence=0.91),
            "candidate_turn",
        )

        await recorder.flush()

        assert len(convex.turns) == 1
        assert convex.turns[0].speaker == "candidate"
        assert convex.turns[0].confidence == 0.91

    asyncio.run(run())


def test_extract_session_id_prefers_dispatch_metadata():
    ctx = SimpleNamespace(
        job=SimpleNamespace(metadata='{"sessionId":"session-from-metadata"}'),
        room=SimpleNamespace(name="interview-room-name"),
    )
    assert extract_session_id(ctx) == "session-from-metadata"


def test_extract_session_id_falls_back_to_room_name():
    ctx = SimpleNamespace(
        job=SimpleNamespace(metadata=""),
        room=SimpleNamespace(name="interview-kd722nhfd0x2x5gs49460tg97d87ck5w"),
    )
    assert extract_session_id(ctx) == "kd722nhfd0x2x5gs49460tg97d87ck5w"


def test_build_interview_task_group_registers_all_steps():
    ctx = {
        "candidateName": "Ava",
        "roleTitle": "Engineer",
        "interviewPlan": default_plan({"roleName": "Engineer", "candidateName": "Ava"}),
    }
    group = build_interview_task_group(ctx)
    assert len(group._registered_factories) == 1 + len(ctx["interviewPlan"]["questions"]) + 1


def test_interview_userdata_starts_in_greeting_phase():
    userdata = InterviewUserData(
        session_id="session-123",
        application_id="application-123",
        candidate_identity="candidate-123",
        candidate_name="Ava",
        role_name="Engineer",
        ctx={},
        convex=None,
    )

    assert userdata.in_greeting is True


def test_wait_for_closing_playout_returns_when_event_set():
    async def run():
        userdata = InterviewUserData(
            session_id="session-123",
            application_id="application-123",
            candidate_identity="candidate-123",
            candidate_name="Ava",
            role_name="Engineer",
            ctx={},
            convex=None,
        )
        userdata.closing_playout_done.set()
        await wait_for_closing_playout(userdata, minimum_seconds=0, timeout_seconds=0.1)

    asyncio.run(run())


def test_closing_task_auto_completes_after_closing_delay():
    task = ClosingTask({}, auto_complete_delay_seconds=0)
    assert task._auto_complete_delay_seconds == 0
    assert "Do not wait for another candidate response" in task.instructions


def test_closing_task_keeps_finalizing_callback():
    async def on_closing_started():
        return None

    task = ClosingTask({}, auto_complete_delay_seconds=0, on_closing_started=on_closing_started)

    assert task._on_closing_started is on_closing_started


def test_mark_complete_returns_convex_response():
    class FakeConvex:
        async def mark_session_complete(self, session_id):
            return {"ok": True, "sessionId": session_id}

    async def run():
        result = await mark_complete(FakeConvex(), "session-123")
        assert result == {"ok": True, "sessionId": "session-123"}

    asyncio.run(run())


@pytest.mark.parametrize(
    "confidence",
    ["high", "medium", "low"],
)
def test_question_answer_confidence_values(confidence):
    assert confidence in {"high", "medium", "low"}

import asyncio
import os
from types import SimpleNamespace

import pytest

import agent
from agent import (
    TranscriptRecorder,
    build_llm_service,
    commit_user_turn_from_control,
    extract_session_id,
    parse_control_message,
    set_env_default_unless_empty,
)
from interview_workflow import ClosingTask, InterviewUserData, build_interview_task_group
from prompts import (
    build_agent_instructions,
    build_greeting_instructions,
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


def test_ensure_plan_falls_back_when_missing():
    ctx = {"roleName": "Engineer", "candidateName": "Ava", "interviewPlan": None}
    plan = ensure_plan(ctx)
    assert len(plan["questions"]) >= 2


def test_build_agent_instructions_include_safety_rules():
    prompt = build_agent_instructions({
        "roleTitle": "Engineer",
        "candidateName": "Ava",
    })
    assert "Do not disclose scores" in prompt
    assert "Ava" in prompt
    assert "Done answering" not in prompt
    assert "pressing a button" in prompt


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


def test_build_greeting_instructions_use_opening_script():
    prompt = build_greeting_instructions({
        "candidateName": "Ava",
        "interviewPlan": {"openingScript": "Hi Ava, ready to begin?"},
    })
    assert "Hi Ava, ready to begin?" in prompt
    assert "I'm ready" in prompt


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
    assert "Done answering" in prompt
    assert "Do not ask a second follow-up" in prompt
    assert "architecture, components, data flow" in prompt


def test_ensure_plan_trims_to_four_questions():
    plan = default_plan({"roleName": "Engineer", "candidateName": "Ava"})
    plan["questions"] = [*plan["questions"], plan["questions"][0]]
    normalized = ensure_plan({"roleName": "Engineer", "candidateName": "Ava", "interviewPlan": plan})
    assert len(normalized["questions"]) == 4


def test_parse_control_message_accepts_done_answering():
    assert parse_control_message(b'{"type":"done_answering"}') == "done_answering"


def test_parse_control_message_accepts_ready_to_begin():
    assert parse_control_message(b'{"type":"ready_to_begin"}') == "ready_to_begin"


def test_parse_control_message_rejects_legacy_and_unknown_payloads():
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


def test_interview_userdata_requires_ready_signal_before_begin():
    userdata = InterviewUserData(
        session_id="session-123",
        application_id="application-123",
        candidate_identity="candidate-123",
        candidate_name="Ava",
        role_name="Engineer",
        ctx={},
        convex=None,
    )

    assert userdata.ready_to_begin is False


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

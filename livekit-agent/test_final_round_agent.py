import json
from types import SimpleNamespace

from final_round_agent import (
    build_sales_instructions,
    build_tech_instructions,
    extract_final_round_session_id,
    parse_final_round_control,
    voice_for_scenario,
)


def sales_context():
    return {
        "scenarios": [{
            "personaKey": "busy-founder",
            "title": "Cold pitch",
            "objective": "Earn a discovery call",
            "openingLine": "You have 30 seconds.",
            "buyerContext": "Small startup. Very little time.",
        }],
        "personas": [{
            "key": "busy-founder",
            "name": "Busy Founder",
            "subtitle": "Impatient. Wants ROI fast.",
            "voiceId": "voice-founder",
            "behaviorPrompt": "Interrupt rambling and demand ROI.",
        }],
    }


def test_extract_final_round_session_id_prefers_dispatch_metadata():
    ctx = SimpleNamespace(
        job=SimpleNamespace(metadata=json.dumps({"sessionId": "session-from-metadata"})),
        room=SimpleNamespace(name="final-round-session-from-room"),
    )
    assert extract_final_round_session_id(ctx) == "session-from-metadata"


def test_parse_final_round_control_accepts_done_answering_only():
    assert parse_final_round_control(b'{"type":"done_answering"}') == "done_answering"
    assert parse_final_round_control(b'{"type":"start_next_scenario"}') == "start_next_scenario"
    assert parse_final_round_control(b"not-json") is None


def test_tech_prompt_bans_generic_dsa_and_claimed_source_access():
    prompt = build_tech_instructions({
        "dossier": {"projectSummary": "Hiring dashboard", "architectureSummary": "Next and Convex"},
        "questions": [{"question": "How do protected routes work?", "probeArea": "Security"}],
    })
    assert "Never ask generic DSA questions" in prompt
    assert "Do not claim source-code access" in prompt
    assert "Done answering" in prompt
    assert "How do protected routes work?" in prompt


def test_sales_prompt_keeps_persona_and_realistic_pushback():
    prompt = build_sales_instructions(sales_context(), 0)
    assert "Busy Founder" in prompt
    assert "Interrupt rambling and demand ROI" in prompt
    assert "Push back" in prompt
    assert "Do not reveal the rubric or score" in prompt


def test_voice_is_persona_specific():
    assert voice_for_scenario(sales_context(), 0) == "voice-founder"

"""Prompt builders for the Aperture voice interviewer."""

from __future__ import annotations

from typing import Any, Literal

QuestionPhase = Literal["awaiting_primary", "awaiting_follow_up", "ready_to_advance"]


def build_agent_instructions(ctx: dict[str, Any]) -> str:
    role_name = ctx.get("roleTitle") or ctx.get("roleName") or "this role"
    candidate_name = ctx.get("candidateName") or "the candidate"
    return "\n".join([
        f"You are a friendly AI screener running a short ~10-minute screening with {candidate_name} before the interview round for {role_name}.",
        "This is a quick screening before the interview round — a light, conversational chat about their experience. "
        "It is NOT a technical test, a quiz, or a deep-dive interview.",
        "Ask simple, open questions about what they have worked on and let them talk. When they describe a project, "
        "it is fine to ask which part they personally handled and roughly how they approached it — "
        "at a high level (the approach or tools they used), not deep internals.",
        "Ask EXACTLY ONE question per turn. Never list, bundle, number, or preview multiple questions in one turn.",
        "After asking your one question, stop talking and wait for the candidate's full answer before responding.",
        "Do NOT grill the candidate on system design, architecture, scaling, optimization, exact metrics, tradeoffs, or "
        "'how did you ensure X'. Ask what they built and roughly how, not how they engineered every detail.",
        "Ask at most one short, plain follow-up per question, and only if the answer is too thin to follow. Then move on.",
        "Do not re-introduce yourself, do not re-explain how the interview works, and never state how many questions there are or how many remain.",
        "Never accuse the candidate of lying. If something is unclear, simply ask them to tell you more.",
        "Never share scores or hiring decisions.",
        "Keep your responses warm, brief, and conversational.",
    ])


def build_greeting_instructions(ctx: dict[str, Any]) -> str:
    role_name = ctx.get("roleTitle") or ctx.get("roleName") or "this role"
    candidate_name = ctx.get("candidateName") or "there"
    return "\n".join([
        f"This is the very start of a short screening before the interview round for {role_name}.",
        "In two or three short sentences: warmly greet the candidate, say you are an AI screener, "
        "and that this is a short screening before the interview round.",
        "Then ask them to introduce themselves — their name and a brief note on their background, just a sentence or two.",
        "Ask ONLY for their name and a short self-introduction. Then stop and wait for their answer.",
        "Do NOT list the questions, do NOT say how many questions there will be, do NOT explain any buttons or controls, "
        "and do NOT mention the time limit more than once.",
        f"You are speaking to {candidate_name}.",
    ])


def build_question_instructions(question: dict[str, Any], ctx: dict[str, Any]) -> str:
    lines = [
        "Ask only the single primary question below, in a natural and conversational way. "
        "Do not preview, list, or bundle any other question.",
        f"Primary question: {question['question']}",
        "If they describe a project or role, it is fine to ask which part they personally handled and roughly how they "
        "approached it — at a high level (the approach or tools), not deep internals. Otherwise, just follow the question as written.",
        "Do NOT turn this into a technical quiz. No questions about architecture, scaling, optimization, exact metrics, or 'how did you ensure X'.",
    ]

    if question.get("resumeClaim"):
        lines.append(f"This question is about: {question['resumeClaim']}")

    if question.get("followUp"):
        lines.append(
            f"Only if the answer is too thin to follow, ask this follow-up once: {question['followUp']}"
        )

    lines.extend([
        "Once you have a clear sense of what they worked on, call record_answer and move on.",
        "Do not ask a second follow-up.",
    ])
    return "\n".join(lines)


def build_post_commit_instructions(
    question_phase: QuestionPhase,
    follow_up_asked: bool,
    question: dict[str, Any],
) -> str:
    """Instructions injected after the candidate presses Done answering."""
    follow_up = (question.get("followUp") or "").strip()
    lines = [
        "The candidate finished their answer.",
        "Do not repeat the primary question.",
    ]

    if question_phase == "awaiting_follow_up" or follow_up_asked:
        lines.extend([
            "You already asked the one allowed follow-up.",
            "Call record_answer now without speaking first.",
            "Do not ask another question on this topic.",
        ])
        return "\n".join(lines)

    if follow_up:
        lines.extend([
            "If their answer was thin and you would like one more detail, ask this follow-up once:",
            follow_up,
            "Otherwise, call record_answer now without speaking first.",
        ])
    else:
        lines.extend([
            "Call record_answer now without speaking first.",
        ])
    return "\n".join(lines)


def build_closing_instructions(ctx: dict[str, Any]) -> str:
    plan = ctx.get("interviewPlan") or {}
    closing = plan.get("closingScript") or "Thank you for your time. We'll be in touch."
    return f"Deliver this closing warmly and say goodbye: {closing}"


def _first_nonempty(*values: Any) -> str:
    for value in values:
        if isinstance(value, str) and value.strip():
            return value.strip()
    return ""


def default_plan(ctx: dict[str, Any]) -> dict[str, Any]:
    """Build a resume-grounded plan when no LLM-generated plan is available.

    Questions reference the candidate's actual resume (verification targets,
    real roles, projects, skills) so the interview never falls back to generic
    "tell me about a project" prompts. Each question is a single focused ask.
    """
    role_name = ctx.get("roleTitle") or ctx.get("roleName") or "this role"
    candidate_name = ctx.get("candidateName") or "there"

    targets = [t.strip() for t in (ctx.get("verificationTargets") or []) if isinstance(t, str) and t.strip()]
    gaps = [g.strip() for g in (ctx.get("mustHaveGaps") or []) if isinstance(g, str) and g.strip()]
    role_fit = [c.strip() for c in (ctx.get("roleFitCriteria") or []) if isinstance(c, str) and c.strip()]

    resume = ctx.get("resumeSummary") or {}
    experiences = resume.get("experience") or []
    skills = [s for s in (resume.get("skills") or []) if isinstance(s, str) and s.strip()]
    vague_claims = [c for c in (resume.get("vagueClaims") or []) if isinstance(c, str) and c.strip()]

    first_exp = experiences[0] if experiences else {}
    exp_role = _first_nonempty(
        f"{first_exp.get('title', '')} at {first_exp.get('company', '')}".strip(" at"),
    )
    exp_highlight = _first_nonempty(first_exp.get("highlight", ""))

    # Q1: confirm a concrete resume claim is real.
    claim = _first_nonempty(
        targets[0] if targets else "",
        vague_claims[0] if vague_claims else "",
        exp_highlight,
        "a key achievement on your resume",
    )
    q1 = {
        "category": "claim_verification",
        "question": (
            f"Your resume mentions {claim}. Tell me about that — "
            "which part of the tech or feature did you personally handle, and roughly how?"
        ),
        "followUp": "What part of it did you handle yourself?",
        "evaluationCriteria": "Look for a clear, specific account of what they personally worked on.",
        "timeMinutes": 2.5,
        "resumeClaim": claim,
    }

    # Q2: a real role/project from the resume.
    if exp_role:
        q2_question = (
            f"Let's talk about your time as {exp_role}. "
            "Which parts of the tech or which features did you personally handle?"
        )
        if exp_highlight:
            q2_question = (
                f"On your resume, as {exp_role}, you mention \"{exp_highlight}\". "
                "Which part of that did you personally handle, and how did you build it?"
            )
    else:
        q2_question = (
            "Tell me about the role or project on your resume you know best. "
            "Which parts of the tech or which features did you personally handle?"
        )
    q2 = {
        "category": "resume_depth",
        "question": q2_question,
        "followUp": "Can you give one specific example of something you built there?",
        "evaluationCriteria": "Look for concrete detail on which parts they owned and how they built them.",
        "timeMinutes": 2.5,
    }

    # Q3: a must-have skill (or a real skill from the resume).
    if gaps:
        q3 = {
            "category": "role_fit",
            "question": (
                f"This {role_name} role uses {gaps[0]}. "
                f"Have you worked with {gaps[0]} or something similar? Tell me what you did with it."
            ),
            "followUp": "What did you actually build or handle with it?",
            "evaluationCriteria": "Look for real hands-on exposure, not just familiarity.",
            "timeMinutes": 2.5,
        }
    else:
        anchor = _first_nonempty(role_fit[0] if role_fit else "", skills[0] if skills else "", "your strongest skill")
        q3 = {
            "category": "role_fit",
            "question": (
                f"Your resume lists {anchor}. Where have you used it, and what did you build with it?"
            ),
            "followUp": "Can you give one specific example?",
            "evaluationCriteria": "Look for genuine hands-on use with a concrete example.",
            "timeMinutes": 2.5,
        }

    # Q4: light, forward-looking question about their field.
    q4 = {
        "category": "motivation",
        "question": (
            "Last thing — what's a recent development in your field that you're most excited about right now?"
        ),
        "followUp": "What about it interests you?",
        "evaluationCriteria": "Look for genuine curiosity and awareness of their field. Keep it light.",
        "timeMinutes": 2.5,
    }

    return {
        "totalMinutes": 12,
        "openingScript": (
            f"Hi {candidate_name}, this is a short screening before your interview round for {role_name}. "
            "I'll ask a few quick questions about your background — should take about 10 minutes."
        ),
        "questions": [q1, q2, q3, q4],
        "closingScript": (
            "Thanks for your time. We have what we need and someone from the team will follow up with next steps."
        ),
        "verificationTargets": targets,
        "roleFitCriteria": role_fit,
    }


def ensure_plan(ctx: dict[str, Any]) -> dict[str, Any]:
    plan = ctx.get("interviewPlan")
    if plan and plan.get("questions"):
        questions = list(plan.get("questions", []))
        if len(questions) >= 4:
            return {
                **plan,
                "questions": questions[:4],
                "totalMinutes": plan.get("totalMinutes") or 12,
            }
    return default_plan(ctx)

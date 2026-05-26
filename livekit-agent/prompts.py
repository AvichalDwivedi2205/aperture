"""Prompt builders for the Aperture voice interviewer."""

from __future__ import annotations

import json
from typing import Any


def build_agent_instructions(ctx: dict[str, Any]) -> str:
    role_name = ctx.get("roleTitle") or ctx.get("roleName") or "this role"
    candidate_name = ctx.get("candidateName") or "the candidate"
    return "\n".join([
        "You are Aperture's AI voice screening interviewer.",
        f"You are interviewing {candidate_name} for {role_name}.",
        "Run a structured interview using the task workflow.",
        "Ask one question at a time.",
        "The candidate signals they are done by pressing a button. Do not advance until their turn is committed.",
        "Ignore brief background sounds; only respond to committed answers.",
        "Probe resume claims with specifics: who, what, when, metrics, tradeoffs.",
        "Prioritize breadth across all planned questions over exhausting one topic.",
        "Ask at most one follow-up for a question, only when the answer lacks evidence.",
        "If the candidate asks whether to go deeper, tell them exactly one missing evidence layer to add, then move on after their next committed answer.",
        "Never accuse the candidate of lying. Ask for clarification instead.",
        "Do not disclose scores or hiring decisions.",
        "Keep responses concise and conversational for voice.",
    ])


def build_greeting_instructions(ctx: dict[str, Any]) -> str:
    plan = ctx.get("interviewPlan") or {}
    opening = plan.get("openingScript") or (
        f"Hi {ctx.get('candidateName', 'there')}, welcome to your interview."
    )
    return (
        f"Deliver this opening warmly, confirm they can hear you, and tell them to press "
        f"I'm ready when they want to begin: {opening}"
    )


def build_question_instructions(question: dict[str, Any], ctx: dict[str, Any]) -> str:
    category = str(question.get("category", "general"))
    lines = [
        "Ask the primary question naturally, then wait for the candidate to press Done answering.",
        "After their turn is committed, decide whether evidence is enough.",
        "If evidence is enough, summarize their answer and call record_answer.",
        "If evidence is vague and you have not asked a follow-up for this question, ask exactly one follow-up, then wait for Done answering again.",
        "After the follow-up answer is committed, call record_answer and move to the next question.",
        "Do not ask a second follow-up. Do not stay on one resume topic.",
        "If the candidate asks whether to elaborate, answer in one sentence with the missing evidence to add; after their next answer, record and move on.",
        f"Primary question: {question['question']}",
        f"Evaluation criteria: {question.get('evaluationCriteria', '')}",
        f"Category: {category}",
    ]
    if category in {"claim_verification", "resume_depth", "technical_depth", "problem_solving"}:
        lines.append(
            "For technical content, look for architecture, components, data flow, tools, tradeoffs, failure modes, and direct contribution."
        )
    if category in {"product_depth", "role_fit"}:
        lines.append(
            "For product or role-fit content, look for user problem, metric, prioritization, launch or iteration, tradeoffs, and direct contribution."
        )
    if category in {"behavioral", "communication", "motivation"}:
        lines.append(
            "For behavioral content, look for situation, decision, people or tradeoff, outcome, and lesson."
        )
    if question.get("followUp"):
        lines.append(f"If the answer is vague, ask this follow-up once: {question['followUp']}")
    if question.get("resumeClaim"):
        lines.append(f"Resume claim to probe: {question['resumeClaim']}")
    targets = ctx.get("verificationTargets") or []
    if targets:
        lines.append(f"Verification targets: {', '.join(targets[:5])}")
    return "\n".join(lines)


def build_closing_instructions(ctx: dict[str, Any]) -> str:
    plan = ctx.get("interviewPlan") or {}
    closing = plan.get("closingScript") or "Thank you for your time. We'll be in touch."
    return f"Deliver this closing script warmly and say goodbye: {closing}"


def default_plan(ctx: dict[str, Any]) -> dict[str, Any]:
    role_name = ctx.get("roleTitle") or ctx.get("roleName") or "this role"
    candidate_name = ctx.get("candidateName") or "there"
    targets = ctx.get("verificationTargets") or []
    first_target = targets[0] if targets else f"your experience for {role_name}"
    return {
        "totalMinutes": 10,
        "openingScript": (
            f"Hi {candidate_name}, welcome to your {role_name} interview. "
            "I'll ask a few focused questions and we'll keep this conversational."
        ),
        "questions": [
            {
                "category": "claim_verification",
                "question": f"On your resume you mention {first_target}. Walk me through how you did it, your direct contribution, and the measurable outcome.",
                "followUp": "Add one concrete technical or product detail: architecture, metric, tradeoff, or failure you handled.",
                "evaluationCriteria": "Looks for ownership, timeline, concrete implementation or product details, tradeoffs, and measured outcome.",
                "timeMinutes": 2.5,
                "resumeClaim": first_target,
            },
            {
                "category": "resume_depth",
                "question": "Pick one project you are proud of and walk me through how you built it: architecture, key components, tools, tradeoffs, and what you personally shipped.",
                "followUp": "What was the hardest implementation or product tradeoff, and how did you resolve it?",
                "evaluationCriteria": "Looks for system/product depth, implementation specifics, tradeoffs, and personal contribution.",
                "timeMinutes": 2.5,
            },
            {
                "category": "problem_solving",
                "question": f"Walk me through a difficult technical or product problem relevant to {role_name}. Explain the constraints, options you considered, and why you chose your solution.",
                "followUp": "What failed or changed during execution, and what did you adjust?",
                "evaluationCriteria": "Looks for structured reasoning and technical depth.",
                "timeMinutes": 2.5,
            },
            {
                "category": "role_fit",
            "question": "Based on this role, where would you contribute fastest, and what evidence from your past work supports that?",
                "followUp": "Give one example that shows the impact or quality bar you would bring.",
                "evaluationCriteria": "Looks for role relevance, self-awareness, evidence, and communication clarity.",
                "timeMinutes": 2.5,
            },
        ],
        "closingScript": (
            "Thanks for your time. We have what we need and the recruiting team will follow up."
        ),
        "verificationTargets": targets,
        "roleFitCriteria": ctx.get("roleFitCriteria") or [],
    }


def ensure_plan(ctx: dict[str, Any]) -> dict[str, Any]:
    plan = ctx.get("interviewPlan")
    if plan and plan.get("questions"):
        questions = list(plan.get("questions", []))
        if len(questions) >= 4:
            normalized = {**plan, "questions": questions[:4], "totalMinutes": plan.get("totalMinutes") or 10}
            return normalized
    return default_plan(ctx)


def compact_context(ctx: dict[str, Any]) -> str:
    payload = {
        "roleTitle": ctx.get("roleTitle"),
        "candidateName": ctx.get("candidateName"),
        "verificationTargets": ctx.get("verificationTargets"),
        "mustHaveGaps": ctx.get("mustHaveGaps"),
        "roleFitCriteria": ctx.get("roleFitCriteria"),
        "resumeSummary": ctx.get("resumeSummary"),
    }
    return json.dumps(payload)

"""TaskGroup workflow for structured resume-verification interviews."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable, Literal

from livekit.agents import AgentTask, RunContext, function_tool
from livekit.agents.beta.workflows import TaskGroup

from convex_client import ConvexClient
from prompts import (
    build_closing_instructions,
    build_greeting_instructions,
    build_question_instructions,
    ensure_plan,
)


@dataclass
class QuestionAnswer:
    question_index: int
    category: str
    question: str
    summary: str
    confidence: Literal["high", "medium", "low"]
    needs_follow_up: bool


@dataclass
class InterviewUserData:
    session_id: str
    application_id: str
    candidate_identity: str
    candidate_name: str
    role_name: str
    ctx: dict[str, Any]
    convex: ConvexClient
    ready_to_begin: bool = False
    answers: list[QuestionAnswer] = field(default_factory=list)


class GreetingTask(AgentTask[bool]):
    def __init__(self, ctx: dict[str, Any]) -> None:
        super().__init__(
            instructions=(
                "Welcome the candidate, deliver the opening script, and confirm they can hear you. "
                "Wait until the candidate presses the ready button and their turn is committed. "
                "When they are ready to begin, call begin_interview."
            ),
        )
        self._ctx = ctx

    async def on_enter(self) -> None:
        await self.session.generate_reply(
            instructions=build_greeting_instructions(self._ctx),
            allow_interruptions=False,
        )

    @function_tool
    async def begin_interview(self, context: RunContext) -> str:
        """Use when the candidate confirms they are ready to start the interview."""
        userdata: InterviewUserData = self.session.userdata
        if not userdata.ready_to_begin:
            return "The candidate has not pressed the ready button yet. Wait for their confirmation."
        self.complete(True)
        return "The candidate is ready. Start the interview."


class InterviewQuestionTask(AgentTask[QuestionAnswer]):
    def __init__(
        self,
        question: dict[str, Any],
        question_index: int,
        ctx: dict[str, Any],
    ) -> None:
        super().__init__(
            instructions=build_question_instructions(question, ctx),
        )
        self._question = question
        self._question_index = question_index
        self._ctx = ctx

    async def on_enter(self) -> None:
        await self.session.generate_reply(
            instructions=(
                f"Ask this question naturally: {self._question['question']}. "
                "Then wait for the candidate to finish and press Done answering."
            ),
            allow_interruptions=False,
        )

    async def _persist_answer(
        self,
        summary: str,
        confidence: Literal["high", "medium", "low"],
        needs_follow_up: bool,
    ) -> QuestionAnswer:
        userdata: InterviewUserData = self.session.userdata
        answer = QuestionAnswer(
            question_index=self._question_index,
            category=str(self._question.get("category", "general")),
            question=self._question["question"],
            summary=summary,
            confidence=confidence,
            needs_follow_up=needs_follow_up,
        )
        userdata.answers.append(answer)
        await userdata.convex.record_answer(
            session_id=userdata.session_id,
            question_index=self._question_index,
            category=answer.category,
            question=answer.question,
            summary=summary,
            confidence=confidence,
            needs_follow_up=needs_follow_up,
        )
        return answer

    @function_tool
    async def record_answer(
        self,
        context: RunContext,
        summary: str,
        confidence: Literal["high", "medium", "low"],
        needs_follow_up: bool = False,
    ) -> None:
        """Record the candidate's answer and advance to the next question."""
        answer = await self._persist_answer(summary, confidence, needs_follow_up)
        self.complete(answer)


class ClosingTask(AgentTask[bool]):
    def __init__(
        self,
        ctx: dict[str, Any],
        auto_complete_delay_seconds: float = 8.0,
        on_closing_started: Callable[[], Awaitable[None]] | None = None,
    ) -> None:
        super().__init__(
            instructions=(
                "Deliver the closing script and end the interview politely. "
                "Do not wait for another candidate response."
            ),
        )
        self._ctx = ctx
        self._auto_complete_delay_seconds = auto_complete_delay_seconds
        self._on_closing_started = on_closing_started

    async def on_enter(self) -> None:
        if self._on_closing_started:
            await self._on_closing_started()
        await self.session.generate_reply(
            instructions=build_closing_instructions(self._ctx),
            allow_interruptions=False,
        )
        if self._auto_complete_delay_seconds > 0:
            await asyncio.sleep(self._auto_complete_delay_seconds)
        if not self.done():
            self.complete(True)

    @function_tool
    async def finish_interview(self, context: RunContext) -> None:
        """Use after delivering the closing script."""
        if not self.done():
            self.complete(True)


def build_interview_task_group(
    ctx: dict[str, Any],
    on_closing_started: Callable[[], Awaitable[None]] | None = None,
) -> TaskGroup:
    plan = ensure_plan(ctx)
    ctx = {**ctx, "interviewPlan": plan}
    group = TaskGroup(summarize_chat_ctx=True)
    group.add(
        lambda: GreetingTask(ctx),
        id="greeting",
        description="Welcome the candidate and confirm they are ready",
    )
    for index, question in enumerate(plan.get("questions", [])):
        group.add(
            lambda question=question, index=index: InterviewQuestionTask(question, index, ctx),
            id=f"question_{index}",
            description=question.get("question", f"Interview question {index + 1}"),
        )
    group.add(
        lambda: ClosingTask(ctx, on_closing_started=on_closing_started),
        id="closing",
        description="Deliver the closing script and end the interview",
    )
    return group

"""TaskGroup workflow for structured resume-verification interviews."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable, Literal

from livekit.agents import AgentTask, ChatContext, ChatMessage, RunContext, function_tool
from livekit.agents.beta.workflows import TaskGroup

from convex_client import ConvexClient
from prompts import (
    QuestionPhase,
    build_closing_instructions,
    build_greeting_instructions,
    build_post_commit_instructions,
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
    in_greeting: bool = True
    answers: list[QuestionAnswer] = field(default_factory=list)
    question_phase: QuestionPhase = "awaiting_primary"
    follow_up_asked: bool = False
    current_question_index: int = -1
    current_question: dict[str, Any] | None = None
    closing_playout_done: asyncio.Event = field(default_factory=asyncio.Event)
    closing_playout_started: bool = False


async def wait_for_closing_playout(
    userdata: InterviewUserData,
    *,
    timeout_seconds: float = 25.0,
    minimum_seconds: float = 2.0,
) -> None:
    """Wait until closing TTS finishes (agent speaking -> listening/idle)."""
    await asyncio.sleep(minimum_seconds)
    if userdata.closing_playout_done.is_set():
        return
    try:
        await asyncio.wait_for(
            userdata.closing_playout_done.wait(),
            timeout=timeout_seconds,
        )
    except asyncio.TimeoutError:
        pass


def build_prompt_only_reply_options(instructions: str) -> dict[str, Any]:
    """Build opening speech options that cannot advance the workflow."""
    return {
        "instructions": instructions,
        "allow_interruptions": False,
        "tools": [],
        "tool_choice": "none",
    }


def prepare_question_turn_instructions(
    userdata: InterviewUserData,
    question: dict[str, Any],
) -> str:
    """Build one-shot instructions for the reply to a committed candidate answer."""
    instructions = build_post_commit_instructions(
        userdata.question_phase,
        userdata.follow_up_asked,
        question,
    )
    if (
        userdata.question_phase == "awaiting_primary"
        and (question.get("followUp") or "").strip()
    ):
        userdata.question_phase = "awaiting_follow_up"
        userdata.follow_up_asked = True
    return instructions


class GreetingTask(AgentTask[bool]):
    def __init__(self, ctx: dict[str, Any]) -> None:
        super().__init__(
            instructions=(
                "Open the interview: greet the candidate, ask for their name and a brief "
                "self-introduction, then wait. After they answer, call begin_interview."
            ),
        )
        self._ctx = ctx

    async def on_enter(self) -> None:
        # Do not capture the candidate's audio while the intro is playing — their
        # responses must not be taken until the introduction has finished.
        self.session.input.set_audio_enabled(False)
        await self.session.generate_reply(**build_prompt_only_reply_options(
            build_greeting_instructions(self._ctx),
        ))
        # Intro delivered: now accept the candidate's name + self-introduction.
        self.session.input.set_audio_enabled(True)

    async def on_user_turn_completed(
        self,
        turn_ctx: ChatContext,
        new_message: ChatMessage,
    ) -> None:
        turn_ctx.add_message(
            role="system",
            content=(
                "The candidate just shared their name and a brief introduction. "
                "Acknowledge them warmly by name in one short sentence, then call begin_interview "
                "to move straight into the questions. Do not re-explain the interview or how many "
                "questions there are."
            ),
        )

    @function_tool
    async def begin_interview(self, context: RunContext) -> str:
        """Use after the candidate has given their name and brief self-introduction."""
        userdata: InterviewUserData = self.session.userdata
        userdata.in_greeting = False
        self.complete(True)
        return "Thanks. Start the interview questions now."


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

    def _reset_question_state(self) -> None:
        userdata: InterviewUserData = self.session.userdata
        userdata.question_phase = "awaiting_primary"
        userdata.follow_up_asked = False
        userdata.current_question_index = self._question_index
        userdata.current_question = self._question

    async def on_enter(self) -> None:
        self._reset_question_state()
        await self.session.generate_reply(**build_prompt_only_reply_options(
            f"Ask only this one question naturally, then stop and wait: {self._question['question']}",
        ))

    async def on_user_turn_completed(
        self,
        turn_ctx: ChatContext,
        new_message: ChatMessage,
    ) -> None:
        userdata: InterviewUserData = self.session.userdata
        turn_ctx.add_message(
            role="system",
            content=prepare_question_turn_instructions(userdata, self._question),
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
        """Use only after the candidate answers and clicks Done answering. Record the answer and advance."""
        userdata: InterviewUserData = self.session.userdata
        userdata.question_phase = "ready_to_advance"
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
        userdata: InterviewUserData = self.session.userdata
        userdata.closing_playout_done.clear()
        userdata.closing_playout_started = False
        if self._on_closing_started:
            await self._on_closing_started()
        userdata.closing_playout_started = True
        await self.session.generate_reply(**build_prompt_only_reply_options(
            build_closing_instructions(self._ctx),
        ))
        await wait_for_closing_playout(userdata)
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

"""Thin HTTP client for calling Convex agent endpoints from the voice agent."""

from __future__ import annotations

import asyncio
import logging
import os
from dataclasses import dataclass, field
from typing import Any, Literal

import httpx

logger = logging.getLogger("aperture-agent.convex")


class SessionInactiveError(Exception):
    """Raised when the interview session is no longer active on Convex."""


@dataclass
class InterviewTurn:
    session_id: str
    speaker: str  # "agent" | "candidate"
    participant_identity: str
    turn_index: int
    text: str
    at_ms: int
    confidence: float | None = None
    is_final: bool = True


@dataclass
class FinalRoundTurn:
    session_id: str
    speaker: str
    participant_identity: str
    turn_index: int
    text: str
    at_ms: int
    scenario_index: int | None = None


@dataclass
class ConvexClient:
    deploy_url: str = field(default_factory=lambda: os.environ["CONVEX_URL"])
    agent_secret: str = field(default_factory=lambda: os.environ["AGENT_SHARED_SECRET"])
    timeout_seconds: float = 10.0
    max_attempts: int = 3
    plan_fetch_attempts: int = 3
    plan_fetch_backoff_seconds: float = 1.5

    def _headers(self) -> dict[str, str]:
        return {
            "Content-Type": "application/json",
            "x-agent-secret": self.agent_secret,
        }

    async def get_session_context(self, session_id: str) -> dict[str, Any]:
        """Fetch interview context with retries while plan generation finishes."""
        last_payload: dict[str, Any] = {}
        for attempt in range(1, self.plan_fetch_attempts + 1):
            last_payload = await self._post_json(
                "/api/agent/session-plan",
                {"sessionId": session_id},
            )
            plan = last_payload.get("interviewPlan")
            if plan and plan.get("questions"):
                return last_payload
            if attempt < self.plan_fetch_attempts:
                await asyncio.sleep(self.plan_fetch_backoff_seconds * attempt)
        return last_payload

    async def record_turn(self, turn: InterviewTurn) -> None:
        await self._post_json("/api/agent/turn", {
            "sessionId": turn.session_id,
            "speaker": turn.speaker,
            "participantIdentity": turn.participant_identity,
            "turnIndex": turn.turn_index,
            "text": turn.text,
            "atMs": turn.at_ms,
            "confidence": turn.confidence,
            "isFinal": turn.is_final,
        })

    async def record_answer(
        self,
        *,
        session_id: str,
        question_index: int,
        category: str,
        question: str,
        summary: str,
        confidence: Literal["high", "medium", "low"],
        needs_follow_up: bool,
    ) -> None:
        await self._post_json("/api/agent/answer", {
            "sessionId": session_id,
            "questionIndex": question_index,
            "category": category,
            "question": question,
            "summary": summary,
            "confidence": confidence,
            "needsFollowUp": needs_follow_up,
        })

    async def mark_session_complete(self, session_id: str) -> dict[str, Any]:
        return await self._post_json("/api/agent/session-complete", {"sessionId": session_id})

    async def mark_session_failed(self, session_id: str, reason: str | None = None) -> None:
        await self._post_json("/api/agent/session-failed", {
            "sessionId": session_id,
            "reason": reason,
        })

    async def _post_json(self, path: str, payload: dict[str, Any]) -> dict[str, Any]:
        last_error: Exception | None = None
        for attempt in range(1, self.max_attempts + 1):
            try:
                async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                    resp = await client.post(
                        f"{self.deploy_url}{path}",
                        json=payload,
                        headers=self._headers(),
                    )
                    if resp.status_code == 410:
                        raise SessionInactiveError(
                            resp.json().get("error", "session_inactive")
                        )
                    resp.raise_for_status()
                    if resp.content:
                        return resp.json()
                    return {}
            except SessionInactiveError:
                raise
            except (httpx.HTTPError, ValueError) as exc:
                last_error = exc
                retryable = not isinstance(exc, httpx.HTTPStatusError) or exc.response.status_code >= 500
                logger.warning(
                    "convex_request_failed path=%s attempt=%s retryable=%s error=%s",
                    path,
                    attempt,
                    retryable,
                    exc,
                )
                if not retryable or attempt == self.max_attempts:
                    break
                await asyncio.sleep(0.5 * (2 ** (attempt - 1)))
        assert last_error is not None
        raise last_error


@dataclass
class FinalRoundConvexClient(ConvexClient):
    async def get_final_round_context(self, session_id: str) -> dict[str, Any]:
        return await self._post_json("/api/agent/final-round/session-plan", {"sessionId": session_id})

    async def record_final_round_turn(self, turn: FinalRoundTurn) -> None:
        await self._post_json("/api/agent/final-round/turn", {
            "sessionId": turn.session_id,
            "scenarioIndex": turn.scenario_index,
            "speaker": turn.speaker,
            "participantIdentity": turn.participant_identity,
            "turnIndex": turn.turn_index,
            "text": turn.text,
            "atMs": turn.at_ms,
        })

    async def mark_final_round_complete(self, session_id: str) -> dict[str, Any]:
        return await self._post_json("/api/agent/final-round/session-complete", {"sessionId": session_id})

    async def mark_final_round_failed(self, session_id: str, reason: str) -> None:
        await self._post_json("/api/agent/final-round/session-failed", {
            "sessionId": session_id,
            "reason": reason,
        })

"""Session completion, timeout, and disconnect handling."""

from __future__ import annotations

import asyncio
import logging
from typing import TYPE_CHECKING, Any

from livekit import rtc

if TYPE_CHECKING:
    from convex_client import ConvexClient

logger = logging.getLogger("aperture-agent.lifecycle")


async def mark_complete(convex: ConvexClient, session_id: str) -> dict[str, Any] | None:
    try:
        return await convex.mark_session_complete(session_id)
    except Exception:
        logger.exception("Failed to mark session complete session_id=%s", session_id)
        return None


async def mark_failed(convex: ConvexClient, session_id: str, reason: str | None = None) -> None:
    try:
        await convex.mark_session_failed(session_id, reason=reason)
    except Exception:
        logger.exception("Failed to mark session failed session_id=%s", session_id)


async def wait_for_global_timeout(
    *,
    total_minutes: int,
    grace_seconds: int,
    on_timeout,
) -> None:
    await asyncio.sleep(total_minutes * 60 + grace_seconds)
    await on_timeout()


def watch_candidate_disconnect(
    *,
    room: rtc.Room,
    session_id: str,
    done: asyncio.Event,
    on_empty_room,
) -> None:
    @room.on("participant_disconnected")
    def on_participant_left(participant: rtc.RemoteParticipant):
        logger.info(
            "participant_disconnected session_id=%s participant=%s",
            session_id,
            participant.identity,
        )

        async def close_if_room_stays_empty() -> None:
            await asyncio.sleep(30)
            remaining_candidates = [
                participant
                for participant in room.remote_participants.values()
                if not participant.identity.startswith("agent")
            ]
            if remaining_candidates:
                return
            logger.info("candidate_absent session_id=%s ending_agent", session_id)
            await on_empty_room()
            done.set()

        asyncio.create_task(close_if_room_stays_empty())

import { NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { getConvexServerClient } from "@/lib/convex/server";
import {
  createFinalRoundCandidateRoomToken,
  ensureFinalRoundAgentDispatched,
} from "@/lib/livekit/token";

type TokenRequestBody = {
  sessionId?: Id<"finalRoundSessions">;
  tokenHash?: string;
};

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as TokenRequestBody;
  if (!body.sessionId || !body.tokenHash || !/^[a-f0-9]{64}$/i.test(body.tokenHash)) {
    return NextResponse.json({ error: "sessionId and tokenHash required" }, { status: 400 });
  }
  if (!process.env.LIVEKIT_URL) {
    return NextResponse.json({ error: "LiveKit not configured" }, { status: 500 });
  }
  try {
    const convex = getConvexServerClient();
    const auth = await convex.query(api.finalRounds.authorizeJoin, {
      sessionId: body.sessionId,
      tokenHash: body.tokenHash,
    });
    await ensureFinalRoundAgentDispatched(auth.roomName, {
      sessionId: body.sessionId,
      participantIdentity: auth.participantIdentity,
    });
    return NextResponse.json({
      url: process.env.LIVEKIT_URL,
      roomName: auth.roomName,
      identity: auth.participantIdentity,
      token: await createFinalRoundCandidateRoomToken({
        roomName: auth.roomName,
        identity: auth.participantIdentity,
        name: "Candidate",
      }),
    });
  } catch (error: unknown) {
    console.error("[final-round/livekit/token]", error);
    return NextResponse.json({ error: "Failed to authorize final round" }, { status: 500 });
  }
}


import { NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { getConvexServerClient } from "@/lib/convex/server";
import { ensureFinalRoundAgentDispatched } from "@/lib/livekit/token";

type DispatchRequestBody = {
  sessionId?: Id<"finalRoundSessions">;
  tokenHash?: string;
};

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as DispatchRequestBody;
  if (!body.sessionId || !body.tokenHash || !/^[a-f0-9]{64}$/i.test(body.tokenHash)) {
    return NextResponse.json({ error: "sessionId and tokenHash required" }, { status: 400 });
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
    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    console.error("[final-round/livekit/dispatch]", error);
    return NextResponse.json({ error: "Failed to dispatch final-round agent" }, { status: 500 });
  }
}


import { NextResponse } from "next/server";
import { ensureInterviewAgentDispatched } from "@/lib/livekit/token";
import { getConvexServerClient } from "@/lib/convex/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

type DispatchRequestBody = {
  sessionId?: Id<"interviewSessions">;
  tokenHash?: string;
};

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as DispatchRequestBody;
  const sessionId = body.sessionId;
  const tokenHash = body.tokenHash;
  if (!sessionId || !tokenHash || !/^[a-f0-9]{64}$/i.test(tokenHash)) {
    return NextResponse.json({ error: "sessionId and tokenHash required" }, { status: 400 });
  }

  try {
    const convex = getConvexServerClient();
    const auth = await convex.query(api.interviewSessions.authorizeJoin, { sessionId, tokenHash });
    await ensureInterviewAgentDispatched(auth.roomName, {
      sessionId,
      participantIdentity: auth.participantIdentity,
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    console.error("[livekit/dispatch]", {
      message: err instanceof Error ? err.message : String(err),
      sessionId,
    });
    return NextResponse.json({ error: "Failed to dispatch interview agent" }, { status: 500 });
  }
}

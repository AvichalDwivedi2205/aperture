import { NextResponse } from "next/server";
import { createCandidateRoomToken, ensureInterviewAgentDispatched } from "@/lib/livekit/token";
import { getConvexServerClient } from "@/lib/convex/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

type TokenRequestBody = {
  sessionId?: Id<"interviewSessions">;
  tokenHash?: string;
};

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as TokenRequestBody;
  const sessionId = body.sessionId;
  const tokenHash = body.tokenHash;
  if (!sessionId || !tokenHash || !/^[a-f0-9]{64}$/i.test(tokenHash)) {
    return NextResponse.json({ error: "sessionId and tokenHash required" }, { status: 400 });
  }

  const livekitUrl = process.env.LIVEKIT_URL;
  if (!livekitUrl) {
    return NextResponse.json({ error: "LiveKit not configured" }, { status: 500 });
  }

  try {
    const convex = getConvexServerClient();
    const auth = await convex.query(api.interviewSessions.authorizeJoin, { sessionId, tokenHash });
    await convex.mutation(api.interviewSessions.markSessionStarted, { sessionId });
    await ensureInterviewAgentDispatched(auth.roomName, {
      sessionId,
      participantIdentity: auth.participantIdentity,
    });

    const token = await createCandidateRoomToken({
      roomName: auth.roomName,
      identity: auth.participantIdentity,
      name: "Candidate"
    });

    return NextResponse.json({
      url: livekitUrl,
      roomName: auth.roomName,
      identity: auth.participantIdentity,
      token
    });
  } catch (err: unknown) {
    console.error("[livekit/token]", {
      message: err instanceof Error ? err.message : String(err),
      sessionId,
    });
    return NextResponse.json({ error: "Failed to authorize session" }, { status: 500 });
  }
}

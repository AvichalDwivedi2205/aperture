import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);
  if (!payload) {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // V1 skeleton: Convex mutation should store raw payload in emailEvents.
  // Resend webhook signature verification should be enabled once
  // RESEND_WEBHOOK_SECRET is configured in production.
  return NextResponse.json({
    received: true,
    eventType: payload.type ?? payload.event ?? "unknown",
    provider: "resend"
  });
}


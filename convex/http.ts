import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

const http = httpRouter();

http.route({
  path: "/api/agent/session-plan",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const secret = req.headers.get("x-agent-secret");
    if (secret !== process.env.AGENT_SHARED_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }

    const body = await req.json();
    try {
      const session = await ctx.runQuery(internal.interviewSessions.getSessionPlanForAgent, {
        sessionId: body.sessionId
      });

      return new Response(JSON.stringify(session), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      if (message === "Session is no longer active") {
        return new Response(JSON.stringify({ error: "session_inactive" }), {
          status: 410,
          headers: { "Content-Type": "application/json" }
        });
      }
      throw error;
    }
  })
});

http.route({
  path: "/api/agent/turn",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const secret = req.headers.get("x-agent-secret");
    if (secret !== process.env.AGENT_SHARED_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }

    const body = await req.json();
    await ctx.runMutation(internal.interviews.recordTurnInternal, {
      sessionId: body.sessionId,
      speaker: body.speaker,
      participantIdentity: body.participantIdentity,
      turnIndex: body.turnIndex,
      text: body.text,
      atMs: body.atMs,
      confidence: body.confidence,
      isFinal: body.isFinal
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  })
});

http.route({
  path: "/api/agent/session-complete",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const secret = req.headers.get("x-agent-secret");
    if (secret !== process.env.AGENT_SHARED_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }

    const body = await req.json();
    const result = await ctx.runMutation(internal.interviewSessions.markSessionCompleted, {
      sessionId: body.sessionId
    });

    return new Response(JSON.stringify(result ?? { ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  })
});

http.route({
  path: "/api/agent/session-failed",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const secret = req.headers.get("x-agent-secret");
    if (secret !== process.env.AGENT_SHARED_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }

    const body = await req.json();
    await ctx.runMutation(internal.interviewSessions.markSessionFailed, {
      sessionId: body.sessionId,
      reason: body.reason,
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  })
});

http.route({
  path: "/api/agent/answer",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const secret = req.headers.get("x-agent-secret");
    if (secret !== process.env.AGENT_SHARED_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }

    const body = await req.json();
    await ctx.runMutation(internal.interviews.recordAnswerInternal, {
      sessionId: body.sessionId,
      questionIndex: body.questionIndex,
      category: body.category,
      question: body.question,
      summary: body.summary,
      confidence: body.confidence,
      needsFollowUp: body.needsFollowUp,
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  })
});

http.route({
  path: "/api/resend/webhook",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const body = await req.json();
    // Store raw webhook event
    console.log("[Resend Webhook]", JSON.stringify(body));
    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  })
});

http.route({
  path: "/api/agent/final-round/session-plan",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (req.headers.get("x-agent-secret") !== process.env.AGENT_SHARED_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }
    const body = await req.json();
    const plan = await ctx.runQuery(internal.finalRounds.getAgentPlan, { sessionId: body.sessionId });
    return Response.json(plan);
  }),
});

http.route({
  path: "/api/agent/final-round/turn",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (req.headers.get("x-agent-secret") !== process.env.AGENT_SHARED_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }
    const body = await req.json();
    await ctx.runMutation(internal.finalRounds.recordTurnInternal, {
      sessionId: body.sessionId,
      scenarioIndex: body.scenarioIndex,
      speaker: body.speaker,
      participantIdentity: body.participantIdentity,
      turnIndex: body.turnIndex,
      text: body.text,
      atMs: body.atMs,
    });
    return Response.json({ ok: true });
  }),
});

http.route({
  path: "/api/agent/final-round/session-complete",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (req.headers.get("x-agent-secret") !== process.env.AGENT_SHARED_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }
    const body = await req.json();
    return Response.json(await ctx.runMutation(internal.finalRounds.markSessionCompletedInternal, { sessionId: body.sessionId }));
  }),
});

http.route({
  path: "/api/agent/final-round/session-failed",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (req.headers.get("x-agent-secret") !== process.env.AGENT_SHARED_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }
    const body = await req.json();
    await ctx.runMutation(internal.finalRounds.markSessionFailedInternal, {
      sessionId: body.sessionId,
      reason: body.reason || "Agent failed",
    });
    return Response.json({ ok: true });
  }),
});

export default http;

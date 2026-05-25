import { internalMutation, mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { requireIdentity } from "./auth";
import type { Id } from "./_generated/dataModel";
import { renderTemplate } from "./emailTemplates";

export const createInvite = mutation({
  args: {
    applicationId: v.id("applications"),
    tokenHash: v.string(),
    expiresAt: v.number()
  },
  handler: async (ctx, args) => {
    await requireIdentity(ctx);
    const now = Date.now();
    return ctx.db.insert("interviewInvites", {
      applicationId: args.applicationId,
      tokenHash: args.tokenHash,
      status: "created",
      expiresAt: args.expiresAt,
      createdAt: now,
      updatedAt: now
    });
  }
});

export const markInviteSent = mutation({
  args: { inviteId: v.id("interviewInvites") },
  handler: async (ctx, args) => {
    await requireIdentity(ctx);
    await ctx.db.patch(args.inviteId, { status: "sent", sentAt: Date.now(), updatedAt: Date.now() });
  }
});

export const autoCreateInvite = internalMutation({
  args: {
    applicationId: v.string(),
    roleId: v.string(),
  },
  handler: async (ctx, args) => {
    const application = await ctx.db.get(args.applicationId as Id<"applications">);
    if (!application) return;
    const candidate = await ctx.db.get(application.candidateId);
    if (!candidate) return;
    const role = await ctx.db.get(args.roleId as Id<"roles">);
    if (!role) return;

    const expiryHours = role.inviteExpiryHours ?? 72;
    const expiresAt = Date.now() + expiryHours * 60 * 60 * 1000;

    const tokenBytes = new Uint8Array(32);
    crypto.getRandomValues(tokenBytes);
    const token = Array.from(tokenBytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(token));
    const tokenHash = Array.from(new Uint8Array(hashBuffer), (b) => b.toString(16).padStart(2, "0")).join("");

    const inviteId = await ctx.db.insert("interviewInvites", {
      applicationId: args.applicationId as Id<"applications">,
      tokenHash,
      status: "created",
      expiresAt,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    const interviewLink = `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/interview/${token}`;
    const expiryDate = new Date(expiresAt).toLocaleDateString("en-US", {
      weekday: "long", year: "numeric", month: "long", day: "numeric"
    });

    const { subject, html } = renderTemplate("interview_invite", {
      candidateName: candidate.name,
      roleTitle: role.title,
      companyName: role.companyName,
      interviewLink,
      expiryDate,
    }, role.emailTemplate ?? undefined);

    const emailFrom = process.env.APERTURE_EMAIL_FROM ?? "Aperture <noreply@aperture.dev>";
    await ctx.scheduler.runAfter(0, internal.emailActions.sendEmail, {
      companyId: String(application.companyId),
      roleId: args.roleId,
      candidateId: String(application.candidateId),
      inviteId: String(inviteId),
      type: "interview_invite",
      to: candidate.email,
      from: emailFrom,
      subject,
      html,
      idempotencyKey: `invite_${args.applicationId}_${Date.now()}`,
    });

    await ctx.db.patch(args.applicationId as Id<"applications">, {
      status: "Interview Invited",
      updatedAt: Date.now(),
    });

    return inviteId;
  }
});

export const recordTurn = internalMutation({
  args: {
    sessionId: v.id("interviewSessions"),
    speaker: v.union(v.literal("agent"), v.literal("candidate")),
    participantIdentity: v.string(),
    turnIndex: v.number(),
    text: v.string(),
    atMs: v.optional(v.number()),
    confidence: v.optional(v.number()),
    isFinal: v.optional(v.boolean())
  },
  handler: async (ctx, args) => {
    // Deduplicate by session + identity + turnIndex
    const existing = await ctx.db
      .query("interviewTurns")
      .withIndex("by_session_and_turn", (q) =>
        q.eq("sessionId", args.sessionId)
          .eq("participantIdentity", args.participantIdentity)
          .eq("turnIndex", args.turnIndex)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, { text: args.text, isFinal: args.isFinal });
      return existing._id;
    }

    return ctx.db.insert("interviewTurns", {
      sessionId: args.sessionId,
      speaker: args.speaker,
      participantIdentity: args.participantIdentity,
      turnIndex: args.turnIndex,
      text: args.text,
      atMs: args.atMs,
      confidence: args.confidence,
      isFinal: args.isFinal,
      createdAt: Date.now()
    });
  }
});

export const recordTurnInternal = internalMutation({
  args: {
    sessionId: v.string(),
    speaker: v.union(v.literal("agent"), v.literal("candidate")),
    participantIdentity: v.string(),
    turnIndex: v.number(),
    text: v.string(),
    atMs: v.optional(v.number()),
    confidence: v.optional(v.number()),
    isFinal: v.optional(v.boolean())
  },
  handler: async (ctx, args) => {
    const sessionId = ctx.db.normalizeId("interviewSessions", args.sessionId);
    if (!sessionId) throw new Error(`Invalid interview session id: ${args.sessionId}`);
    const existing = await ctx.db
      .query("interviewTurns")
      .withIndex("by_session_and_turn", (q) =>
        q.eq("sessionId", sessionId)
          .eq("participantIdentity", args.participantIdentity)
          .eq("turnIndex", args.turnIndex)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, { text: args.text, isFinal: args.isFinal, confidence: args.confidence });
      return existing._id;
    }

    return ctx.db.insert("interviewTurns", {
      sessionId,
      speaker: args.speaker,
      participantIdentity: args.participantIdentity,
      turnIndex: args.turnIndex,
      text: args.text,
      atMs: args.atMs,
      confidence: args.confidence,
      isFinal: args.isFinal,
      createdAt: Date.now()
    });
  }
});

export const recordAnswerInternal = internalMutation({
  args: {
    sessionId: v.string(),
    questionIndex: v.number(),
    category: v.string(),
    question: v.string(),
    summary: v.string(),
    confidence: v.union(v.literal("high"), v.literal("medium"), v.literal("low")),
    needsFollowUp: v.boolean(),
  },
  handler: async (ctx, args) => {
    const sessionId = ctx.db.normalizeId("interviewSessions", args.sessionId);
    if (!sessionId) throw new Error(`Invalid interview session id: ${args.sessionId}`);

    const existing = await ctx.db
      .query("interviewAnswers")
      .withIndex("by_session_and_question", (q) =>
        q.eq("sessionId", sessionId).eq("questionIndex", args.questionIndex)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        category: args.category,
        question: args.question,
        summary: args.summary,
        confidence: args.confidence,
        needsFollowUp: args.needsFollowUp,
      });
      return existing._id;
    }

    return ctx.db.insert("interviewAnswers", {
      sessionId,
      questionIndex: args.questionIndex,
      category: args.category,
      question: args.question,
      summary: args.summary,
      confidence: args.confidence,
      needsFollowUp: args.needsFollowUp,
      createdAt: Date.now(),
    });
  }
});

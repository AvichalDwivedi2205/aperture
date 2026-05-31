import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { AtsEvaluation, InterviewPlan, ResumeExtract } from "./llmSchemas";

function buildVerificationTargets(
  atsEvaluation: AtsEvaluation | null | undefined,
  resumeExtract: ResumeExtract | null | undefined,
  plan: InterviewPlan | null | undefined,
): string[] {
  const targets = new Set<string>();
  for (const claim of atsEvaluation?.claimsNeedingVerification ?? []) {
    if (claim.trim()) targets.add(claim.trim());
  }
  for (const claim of resumeExtract?.vagueClaims ?? []) {
    if (claim.trim()) targets.add(claim.trim());
  }
  for (const claim of plan?.verificationTargets ?? []) {
    if (claim.trim()) targets.add(claim.trim());
  }
  return Array.from(targets);
}

function buildMustHaveGaps(atsEvaluation: AtsEvaluation | null | undefined): string[] {
  const gaps = new Set<string>();
  for (const item of atsEvaluation?.mustHaveCoverage ?? []) {
    if (item.status === "partial" || item.status === "missing") {
      gaps.add(item.skill);
    }
  }
  for (const skill of atsEvaluation?.missingMustHaves ?? []) {
    if (skill.trim()) gaps.add(skill.trim());
  }
  return Array.from(gaps);
}

function buildRoleFitCriteria(
  plan: InterviewPlan | null | undefined,
  rubric: { mustHaveSkills?: Array<{ skill: string }> } | null | undefined,
): string[] {
  const criteria = new Set<string>();
  for (const item of plan?.roleFitCriteria ?? []) {
    if (item.trim()) criteria.add(item.trim());
  }
  for (const item of rubric?.mustHaveSkills ?? []) {
    if (item.skill.trim()) criteria.add(item.skill.trim());
  }
  return Array.from(criteria);
}

function buildResumeSummary(resumeExtract: ResumeExtract | null | undefined) {
  if (!resumeExtract) return null;
  return {
    summary: resumeExtract.summary,
    totalYearsExperience: resumeExtract.totalYearsExperience,
    skills: resumeExtract.skills.slice(0, 8).map((skill) => skill.name),
    experienceHighlights: resumeExtract.experience
      .slice(0, 3)
      .map((item) => `${item.title} at ${item.company}`),
    // Richer per-role detail so the agent can ground questions in real projects
    // even when no LLM-generated interview plan exists yet.
    experience: resumeExtract.experience.slice(0, 3).map((item) => ({
      title: item.title,
      company: item.company,
      highlight: (item.highlights ?? [])[0] ?? "",
    })),
    vagueClaims: (resumeExtract.vagueClaims ?? []).slice(0, 5),
  };
}

function hasUsableCandidateTranscript(turns: Array<{ speaker: string; text: string }>): boolean {
  return turns.some((turn) => turn.speaker === "candidate" && turn.text.trim().length >= 20);
}

function buildAnswerSummaryTranscript(
  answers: Array<{
    questionIndex: number;
    category: string;
    question: string;
    summary: string;
    confidence: "high" | "medium" | "low";
    needsFollowUp: boolean;
  }>,
) {
  return answers
    .slice()
    .sort((a, b) => a.questionIndex - b.questionIndex)
    .flatMap((answer) => [
      {
        speaker: "agent",
        text: `Interview question ${answer.questionIndex + 1}: ${answer.question}`,
      },
      {
        speaker: "candidate",
        text: [
          `Structured answer summary recorded during the interview for question ${answer.questionIndex + 1}`,
          `category: ${answer.category}`,
          `confidence: ${answer.confidence}`,
          `summary: ${answer.summary}`,
          answer.needsFollowUp ? "follow-up recommended by interviewer" : "",
        ].filter(Boolean).join("; "),
      },
    ]);
}

async function finalizeSessionCompletion(
  ctx: MutationCtx,
  sessionId: Id<"interviewSessions">,
) {
  const session = await ctx.db.get(sessionId);
  if (!session) return { ok: false as const, reason: "not_found" as const };
  const alreadyCompleted = session.status === "completed";
  const now = Date.now();

  const application = await ctx.db.get(session.applicationId);
  if (!application) {
    if (!alreadyCompleted) {
      await ctx.db.patch(sessionId, {
        status: "completed",
        completedAt: session.completedAt ?? now,
        updatedAt: now,
      });
    }
    return { ok: true as const, alreadyCompleted };
  }

  const role = await ctx.db.get(application.roleId);
  const candidate = await ctx.db.get(application.candidateId);

  const rubric = await ctx.db
    .query("roleRubrics")
    .withIndex("by_role", (q) => q.eq("roleId", application.roleId))
    .order("desc")
    .first();

  const resumeExtract = await ctx.db
    .query("resumeExtracts")
    .withIndex("by_application", (q) => q.eq("applicationId", session.applicationId))
    .order("desc")
    .first();

  const atsEvaluation = await ctx.db
    .query("atsEvaluations")
    .withIndex("by_application", (q) => q.eq("applicationId", session.applicationId))
    .order("desc")
    .first();

  const plan = await ctx.db
    .query("interviewPlans")
    .withIndex("by_application", (q) => q.eq("applicationId", session.applicationId))
    .order("desc")
    .first();

  const turns = await ctx.db
    .query("interviewTurns")
    .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
    .collect();

  const orderedTurns = turns
    .slice()
    .sort((a, b) => a.turnIndex - b.turnIndex || a.createdAt - b.createdAt)
    .slice(-200);

  const rawTranscript = orderedTurns.map((t) => ({
    speaker: t.speaker,
    text: t.text,
    atMs: t.atMs,
  }));

  const answers = await ctx.db
    .query("interviewAnswers")
    .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
    .collect();

  const transcript = hasUsableCandidateTranscript(rawTranscript)
    ? rawTranscript
    : buildAnswerSummaryTranscript(answers);

  if (!hasUsableCandidateTranscript(transcript)) {
    await ctx.db.patch(sessionId, {
      status: "failed",
      completedAt: session.completedAt ?? now,
      updatedAt: now,
    });
    await ctx.db.patch(session.applicationId, {
      status: "Evaluation Failed",
      updatedAt: now,
    });
    return {
      ok: false as const,
      alreadyCompleted,
      reason: "missing_candidate_transcript" as const,
      sessionStatus: "failed" as const,
      applicationStatus: "Evaluation Failed" as const,
    };
  }

  if (!alreadyCompleted) {
    await ctx.db.patch(sessionId, {
      status: "completed",
      completedAt: session.completedAt ?? now,
      updatedAt: now,
    });
  }

  const invite = await ctx.db.get(session.inviteId);
  if (invite && invite.status !== "completed") {
    await ctx.db.patch(invite._id, { status: "completed", updatedAt: now });
  }

  await ctx.runMutation(internal.llmJobs.enqueueJob, {
    kind: "evaluate_interview",
    entityId: session.applicationId,
    entityTable: "applications",
    inputHash: `eval_${sessionId}`,
    inputSnapshot: {
      applicationId: session.applicationId,
      sessionId: String(sessionId),
      roleTitle: role?.title,
      candidateName: candidate?.name,
      roleRubric: rubric?.rubric ?? null,
      resumeExtract: resumeExtract?.extract ?? null,
      interviewPlan: plan?.plan ?? null,
      atsEvaluation: atsEvaluation?.evaluation ?? null,
      transcript,
    },
  });

  await ctx.scheduler.runAfter(0, internal.llmRunner.processNextJob, {});

  if (!alreadyCompleted || application.status === "Evaluation Failed") {
    await ctx.db.patch(session.applicationId, {
      status: "Interview Completed",
      updatedAt: now,
    });
  }

  return {
    ok: true as const,
    alreadyCompleted,
    sessionStatus: "completed" as const,
    applicationStatus: "Interview Completed" as const,
  };
}

export const validateInviteAndCreateSession = mutation({
  args: { tokenHash: v.string() },
  handler: async (ctx, args) => {
    const invite = await ctx.db
      .query("interviewInvites")
      .withIndex("by_token_hash", (q) => q.eq("tokenHash", args.tokenHash))
      .first();

    if (!invite) throw new Error("Invalid invite");
    if (invite.expiresAt < Date.now()) throw new Error("Invite expired");
    if (invite.status === "completed") throw new Error("Interview already completed");

    const application = await ctx.db.get(invite.applicationId);
    if (!application) throw new Error("Application not found");
    const role = await ctx.db.get(application.roleId);
    const candidate = await ctx.db.get(application.candidateId);

    const plan = await ctx.db
      .query("interviewPlans")
      .withIndex("by_application", (q) => q.eq("applicationId", invite.applicationId))
      .order("desc")
      .first();

    // Manual invites skip the ATS gate that normally generates the plan, so the
    // candidate would interview on the resume-grounded fallback only. If a resume
    // extract exists but no plan does, kick off plan generation now. A stable
    // inputHash dedups across repeated page opens.
    if (!plan) {
      const resumeExtract = await ctx.db
        .query("resumeExtracts")
        .withIndex("by_application", (q) => q.eq("applicationId", invite.applicationId))
        .order("desc")
        .first();

      if (resumeExtract) {
        const rubric = await ctx.db
          .query("roleRubrics")
          .withIndex("by_role", (q) => q.eq("roleId", application.roleId))
          .order("desc")
          .first();
        const atsEvaluation = await ctx.db
          .query("atsEvaluations")
          .withIndex("by_application", (q) => q.eq("applicationId", invite.applicationId))
          .order("desc")
          .first();

        await ctx.runMutation(internal.llmJobs.enqueueJob, {
          kind: "generate_interview_plan",
          entityId: String(invite.applicationId),
          entityTable: "applications",
          inputHash: `plan_${invite.applicationId}`,
          inputSnapshot: {
            applicationId: String(invite.applicationId),
            roleId: String(application.roleId),
            roleRubric: rubric?.rubric ?? null,
            resumeExtract: resumeExtract.extract ?? null,
            atsEvaluation: atsEvaluation?.evaluation ?? null,
            durationMinutes: 10,
          },
        });
        await ctx.scheduler.runAfter(0, internal.llmRunner.processNextJob, {});
      }
    }

    // Check for existing session
    const existingSession = await ctx.db
      .query("interviewSessions")
      .withIndex("by_invite", (q) => q.eq("inviteId", invite._id))
      .first();

    const now = Date.now();
    let sessionId: Id<"interviewSessions">;
    let roomName: string;
    let sessionStatus: "created" | "started" | "completed" | "failed" = "created";
    let startedAt: number | undefined;

    if (existingSession && existingSession.status !== "completed" && existingSession.status !== "failed") {
      sessionId = existingSession._id;
      roomName = existingSession.livekitRoomName;
      sessionStatus = existingSession.status;
      startedAt = existingSession.startedAt;
    } else {
      // Insert first so we have a session id, then derive the room name from it.
      // The LiveKit agent parses `interview-<sessionId>` to fetch the plan.
      sessionId = await ctx.db.insert("interviewSessions", {
        inviteId: invite._id,
        applicationId: invite.applicationId,
        livekitRoomName: "pending",
        status: "created",
        createdAt: now,
        updatedAt: now
      });
      roomName = `interview-${sessionId}`;
      await ctx.db.patch(sessionId, { livekitRoomName: roomName });
    }

    // Update invite status
    if (invite.status === "sent" || invite.status === "created") {
      await ctx.db.patch(invite._id, { status: "opened", updatedAt: now });
    }

    return {
      sessionId,
      roomName,
      participantIdentity: `candidate:${application._id}`,
      applicationId: application._id,
      roleName: role?.title ?? "Role",
      candidateName: candidate?.name ?? "Candidate",
      interviewPlan: plan?.plan ?? null,
      status: sessionStatus,
      startedAt,
      serverNow: now
    };
  }
});

export const getCandidateSessionOutcome = query({
  args: {
    sessionId: v.id("interviewSessions"),
    tokenHash: v.string(),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) return null;

    const invite = await ctx.db.get(session.inviteId);
    if (!invite || invite.tokenHash !== args.tokenHash) return null;

    const application = await ctx.db.get(session.applicationId);

    return {
      sessionStatus: session.status,
      applicationStatus: application?.status ?? null,
      completedAt: session.completedAt ?? null,
      updatedAt: session.updatedAt,
    };
  },
});

export const authorizeJoin = query({
  args: { sessionId: v.id("interviewSessions"), tokenHash: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) throw new Error("Session not found");
    if (session.status === "completed" || session.status === "failed") {
      throw new Error("Session is no longer active");
    }
    const invite = await ctx.db.get(session.inviteId);
    if (!invite) throw new Error("Invite not found");
    if (invite.tokenHash !== args.tokenHash) throw new Error("Invalid invite token");
    if (invite.expiresAt < Date.now()) throw new Error("Invite expired");
    if (invite.status === "expired" || invite.status === "completed") {
      throw new Error("Invite is no longer valid");
    }
    const application = await ctx.db.get(session.applicationId);
    return {
      roomName: session.livekitRoomName,
      participantIdentity: `candidate:${application?._id ?? "unknown"}`
    };
  }
});

export const getSessionPlanForAgent = internalQuery({
  args: { sessionId: v.string() },
  handler: async (ctx, args) => {
    const sessionId = ctx.db.normalizeId("interviewSessions", args.sessionId);
    if (!sessionId) throw new Error(`Invalid interview session id: ${args.sessionId}`);
    const session = await ctx.db.get(sessionId);
    if (!session) throw new Error("Session not found");
    if (session.status === "completed" || session.status === "failed") {
      throw new Error("Session is no longer active");
    }

    const invite = await ctx.db.get(session.inviteId);
    if (!invite) throw new Error("Invite not found");
    if (invite.expiresAt < Date.now()) throw new Error("Invite expired");

    const application = await ctx.db.get(session.applicationId);
    if (!application) throw new Error("Application not found");

    const role = await ctx.db.get(application.roleId);
    const candidate = await ctx.db.get(application.candidateId);

    const planDoc = await ctx.db
      .query("interviewPlans")
      .withIndex("by_application", (q) => q.eq("applicationId", session.applicationId))
      .order("desc")
      .first();

    const resumeExtractDoc = await ctx.db
      .query("resumeExtracts")
      .withIndex("by_application", (q) => q.eq("applicationId", session.applicationId))
      .order("desc")
      .first();

    const atsEvaluationDoc = await ctx.db
      .query("atsEvaluations")
      .withIndex("by_application", (q) => q.eq("applicationId", session.applicationId))
      .order("desc")
      .first();

    const rubricDoc = await ctx.db
      .query("roleRubrics")
      .withIndex("by_role", (q) => q.eq("roleId", application.roleId))
      .order("desc")
      .first();

    const interviewPlan = (planDoc?.plan ?? null) as InterviewPlan | null;
    const resumeExtract = (resumeExtractDoc?.extract ?? null) as ResumeExtract | null;
    const atsEvaluation = (atsEvaluationDoc?.evaluation ?? null) as AtsEvaluation | null;
    const rubric = rubricDoc?.rubric as { mustHaveSkills?: Array<{ skill: string }> } | null;

    return {
      sessionId,
      applicationId: session.applicationId,
      roomName: session.livekitRoomName,
      roleName: role?.title ?? "Role",
      roleTitle: role?.title ?? "Role",
      companyName: role?.companyName ?? "Company",
      candidateName: candidate?.name ?? "Candidate",
      candidateIdentity: `candidate:${application._id}`,
      interviewPlan,
      verificationTargets: buildVerificationTargets(atsEvaluation, resumeExtract, interviewPlan),
      resumeSummary: buildResumeSummary(resumeExtract),
      mustHaveGaps: buildMustHaveGaps(atsEvaluation),
      roleFitCriteria: buildRoleFitCriteria(interviewPlan, rubric),
    };
  }
});

export const markSessionStarted = mutation({
  args: { sessionId: v.id("interviewSessions") },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) return;
    if (session.status === "completed" || session.status === "failed") return;
    const now = Date.now();
    await ctx.db.patch(args.sessionId, {
      status: "started",
      startedAt: session.startedAt ?? now,
      updatedAt: now
    });

    // Also mark invite as started
    const invite = await ctx.db.get(session.inviteId);
    if (invite && invite.status !== "started" && invite.status !== "completed") {
      await ctx.db.patch(invite._id, { status: "started", updatedAt: now });
    }
  }
});

export const markSessionCompleted = internalMutation({
  args: { sessionId: v.string() },
  handler: async (ctx, args) => {
    const sessionId = ctx.db.normalizeId("interviewSessions", args.sessionId);
    if (!sessionId) throw new Error(`Invalid interview session id: ${args.sessionId}`);
    return finalizeSessionCompletion(ctx, sessionId);
  }
});

export const markSessionFailed = internalMutation({
  args: { sessionId: v.string(), reason: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const sessionId = ctx.db.normalizeId("interviewSessions", args.sessionId);
    if (!sessionId) return;
    const session = await ctx.db.get(sessionId);
    if (!session || session.status === "completed" || session.status === "failed") return;

    const now = Date.now();
    await ctx.db.patch(sessionId, {
      status: "failed",
      completedAt: now,
      updatedAt: now,
    });
  }
});

export const requestSessionComplete = mutation({
  args: {
    sessionId: v.id("interviewSessions"),
    tokenHash: v.string(),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) throw new Error("Session not found");

    const invite = await ctx.db.get(session.inviteId);
    if (!invite) throw new Error("Invite not found");
    if (invite.tokenHash !== args.tokenHash) throw new Error("Invalid invite token");
    if (session.status === "failed") throw new Error("Session is no longer active");

    return finalizeSessionCompletion(ctx, args.sessionId);
  }
});

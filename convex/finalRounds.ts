import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { getRecruiterForIdentity, requireCompanyAccess, requireIdentity } from "./auth";
import {
  finalRoundIntegrityKind,
  finalRoundType,
} from "./finalRoundValidators";

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_INVITE_DAYS = 7;

const DEFAULT_PERSONAS = [
  {
    key: "busy-founder",
    name: "Busy Founder",
    subtitle: "Impatient. Wants ROI fast.",
    voiceId: "EXAVITQu4vr4xnSDxMaL",
    behaviorPrompt: "Be impatient and concise. Interrupt rambling. Demand a clear ROI case quickly.",
    accentColor: "#3B82F6",
  },
  {
    key: "skeptical-hr-head",
    name: "Skeptical HR Head",
    subtitle: "Trust and accuracy skeptic.",
    voiceId: "21m00Tcm4TlvDq8ikWAM",
    behaviorPrompt: "Challenge trust, accuracy, bias, and adoption claims. Mention prior tools that disappointed you.",
    accentColor: "#F59E0B",
  },
  {
    key: "cost-conscious-manager",
    name: "Cost-Conscious Manager",
    subtitle: "Pushes hard on price.",
    voiceId: "AZnzlk1XvdvUeBnXmlld",
    behaviorPrompt: "Keep returning to price, budget, and measurable savings. Ask for a cheaper alternative.",
    accentColor: "#16A34A",
  },
  {
    key: "friendly-non-committal",
    name: "Friendly but Non-Committal Buyer",
    subtitle: "Polite. Avoids decisions.",
    voiceId: "MF3mGyEYCl7XYWbV9V6O",
    behaviorPrompt: "Sound warm but avoid committing. Use soft delays and vague next steps until the seller earns a concrete commitment.",
    accentColor: "#0D9488",
  },
  {
    key: "technical-evaluator",
    name: "Technical Evaluator",
    subtitle: "Integration and security focused.",
    voiceId: "TxGEqnHWrfWFTfGW9XjX",
    behaviorPrompt: "Ask precise integration, security, reliability, and implementation questions. Reject hand-wavy claims.",
    accentColor: "#64748B",
  },
  {
    key: "aggressive-prospect",
    name: "Aggressive Prospect",
    subtitle: "Pressure-tests every claim.",
    voiceId: "VR6AewLTigWG4xSOukaG",
    behaviorPrompt: "Be forceful and skeptical. Challenge weak claims, compare competitors, and create pressure without being abusive.",
    accentColor: "#EF4444",
  },
] as const;

function normalizePositiveInteger(value: number, label: string) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer`);
  }
  return value;
}

function generateToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function createInvite(
  ctx: MutationCtx,
  assignmentId: Id<"finalRoundAssignments">,
  purpose: "submission" | "interview",
  expiresAt: number,
) {
  const token = generateToken();
  const now = Date.now();
  const inviteId = await ctx.db.insert("finalRoundInvites", {
    assignmentId,
    purpose,
    tokenHash: await sha256(token),
    status: "created",
    expiresAt,
    createdAt: now,
    updatedAt: now,
  });
  return {
    inviteId,
    token,
    link: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/final-round/${token}`,
  };
}

async function sendFinalRoundEmail(
  ctx: MutationCtx,
  assignment: { _id: Id<"finalRoundAssignments">; companyId: Id<"companies">; roleId: Id<"roles">; candidateId: Id<"candidates">; type: "tech" | "sales" },
  link: string,
  purpose: "submission" | "interview",
) {
  const [candidate, role] = await Promise.all([ctx.db.get(assignment.candidateId), ctx.db.get(assignment.roleId)]);
  if (!candidate || !role) return;
  const roundLabel = assignment.type === "tech"
    ? purpose === "submission" ? "technical Project Defense submission" : "technical Project Defense interview"
    : "sales AI Buyer Roleplay final round";
  await ctx.scheduler.runAfter(0, internal.emailActions.sendEmail, {
    companyId: String(assignment.companyId),
    roleId: String(assignment.roleId),
    candidateId: String(assignment.candidateId),
    type: "final_round_invite",
    to: candidate.email,
    from: process.env.APERTURE_EMAIL_FROM ?? "Aperture <noreply@aperture.dev>",
    subject: `Final-round invitation — ${role.title} at ${role.companyName}`,
    html: `<p>Hi ${candidate.name},</p><p>You have been invited to complete your <strong>${roundLabel}</strong> for <strong>${role.title}</strong> at <strong>${role.companyName}</strong>.</p><p><a href="${link}" style="display:inline-block;padding:12px 24px;background:#3B82F6;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Open final round</a></p><p>— ${role.companyName} Recruiting</p>`,
    idempotencyKey: `final_round_${assignment._id}_${purpose}_${Date.now()}`,
  });
}

async function requireAssignmentAccess(
  ctx: QueryCtx | MutationCtx,
  assignmentId: Id<"finalRoundAssignments">,
) {
  const assignment = await ctx.db.get(assignmentId);
  if (!assignment) throw new Error("Final round assignment not found");
  await requireCompanyAccess(ctx, assignment.companyId);
  return assignment;
}

async function getLatestChallenge(ctx: QueryCtx | MutationCtx, assignmentId: Id<"finalRoundAssignments">) {
  return ctx.db.query("techChallenges")
    .withIndex("by_assignment", (q) => q.eq("assignmentId", assignmentId))
    .order("desc")
    .first();
}

async function getLatestSubmission(ctx: QueryCtx | MutationCtx, assignmentId: Id<"finalRoundAssignments">) {
  return ctx.db.query("techSubmissions")
    .withIndex("by_assignment", (q) => q.eq("assignmentId", assignmentId))
    .order("desc")
    .first();
}

async function getLatestDossier(ctx: QueryCtx | MutationCtx, assignmentId: Id<"finalRoundAssignments">) {
  return ctx.db.query("projectDossiers")
    .withIndex("by_assignment", (q) => q.eq("assignmentId", assignmentId))
    .order("desc")
    .first();
}

async function getLatestPacket(ctx: QueryCtx | MutationCtx, assignmentId: Id<"finalRoundAssignments">) {
  return ctx.db.query("finalHiringPackets")
    .withIndex("by_assignment", (q) => q.eq("assignmentId", assignmentId))
    .order("desc")
    .first();
}

async function seedDefaultPersonas(ctx: MutationCtx, companyId: Id<"companies">) {
  const existing = await ctx.db
    .query("salesPersonas")
    .withIndex("by_company", (q) => q.eq("companyId", companyId))
    .take(20);
  const keys = new Set(existing.map((persona) => persona.key));
  const now = Date.now();
  for (const persona of DEFAULT_PERSONAS) {
    if (!keys.has(persona.key)) {
      await ctx.db.insert("salesPersonas", {
        companyId,
        ...persona,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
}

export const listPersonas = query({
  args: { applicationId: v.id("applications") },
  handler: async (ctx, args) => {
    const application = await ctx.db.get(args.applicationId);
    if (!application) return [];
    await requireCompanyAccess(ctx, application.companyId);
    return ctx.db
      .query("salesPersonas")
      .withIndex("by_company", (q) => q.eq("companyId", application.companyId))
      .take(20);
  },
});

export const createAssignment = mutation({
  args: {
    applicationId: v.id("applications"),
    type: finalRoundType,
    durationDays: v.number(),
    techInterviewMinutes: v.optional(v.number()),
    challengeTitle: v.optional(v.string()),
    challengeBrief: v.optional(v.string()),
    challengeEvaluationCriteria: v.optional(v.string()),
    challengeSource: v.optional(v.union(v.literal("manual"), v.literal("ai_draft"))),
    salesProduct: v.optional(v.string()),
    salesProductSummary: v.optional(v.string()),
    salesTargetCustomer: v.optional(v.string()),
    salesBuyerType: v.optional(v.string()),
    salesSeniority: v.optional(v.string()),
    salesMotion: v.optional(v.string()),
    salesDifficulty: v.optional(v.string()),
    salesEvaluationFocus: v.optional(v.string()),
    salesDifferentiators: v.optional(v.string()),
    salesPricingNote: v.optional(v.string()),
    salesCompetitors: v.optional(v.string()),
    salesCommonObjections: v.optional(v.string()),
    salesPersonaKeysJson: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx);
    const application = await ctx.db.get(args.applicationId);
    if (!application) throw new Error("Application not found");
    await requireCompanyAccess(ctx, application.companyId);

    const screeningEvaluation = await ctx.db
      .query("interviewEvaluations")
      .withIndex("by_application", (q) => q.eq("applicationId", application._id))
      .order("desc")
      .first();
    if (!screeningEvaluation) {
      throw new Error("Final rounds can start only after ATS and the screening interview");
    }

    const durationDays = normalizePositiveInteger(args.durationDays, "Challenge duration");
    const now = Date.now();
    const assignmentId = await ctx.db.insert("finalRoundAssignments", {
      applicationId: application._id,
      companyId: application.companyId,
      roleId: application.roleId,
      candidateId: application.candidateId,
      type: args.type,
      status: args.type === "tech" ? "submission_invited" : "roleplay_invited",
      deadlineAt: now + durationDays * DAY_MS,
      durationDays,
      techInterviewMinutes: args.type === "tech" ? args.techInterviewMinutes ?? 35 : undefined,
      salesSessionMinutes: args.type === "sales" ? 30 : undefined,
      salesProduct: args.salesProduct,
      salesProductSummary: args.salesProductSummary,
      salesTargetCustomer: args.salesTargetCustomer,
      salesBuyerType: args.salesBuyerType,
      salesSeniority: args.salesSeniority,
      salesMotion: args.salesMotion,
      salesDifficulty: args.salesDifficulty,
      salesEvaluationFocus: args.salesEvaluationFocus,
      salesDifferentiators: args.salesDifferentiators,
      salesPricingNote: args.salesPricingNote,
      salesCompetitors: args.salesCompetitors,
      salesCommonObjections: args.salesCommonObjections,
      salesPersonaKeysJson: args.salesPersonaKeysJson,
      createdBy: identity.tokenIdentifier,
      createdAt: now,
      updatedAt: now,
    });

    if (args.type === "tech") {
      if (!args.challengeTitle?.trim() || !args.challengeBrief?.trim()) {
        throw new Error("Technical challenge title and brief are required");
      }
      await ctx.db.insert("techChallenges", {
        assignmentId,
        title: args.challengeTitle.trim(),
        brief: args.challengeBrief.trim(),
        evaluationCriteria: args.challengeEvaluationCriteria?.trim() || "Technical depth, ownership, tradeoffs, and production thinking.",
        source: args.challengeSource ?? "manual",
        createdAt: now,
        updatedAt: now,
      });
    } else {
      if (!args.salesProduct?.trim() || !args.salesTargetCustomer?.trim() || !args.salesPersonaKeysJson) {
        throw new Error("Sales product, target customer, and personas are required");
      }
      await seedDefaultPersonas(ctx, application.companyId);
      await ctx.scheduler.runAfter(0, internal.finalRoundActions.generateSalesScenarios, { assignmentId });
    }

    const invite = await createInvite(
      ctx,
      assignmentId,
      args.type === "tech" ? "submission" : "interview",
      now + Math.max(durationDays, DEFAULT_INVITE_DAYS) * DAY_MS,
    );
    await sendFinalRoundEmail(ctx, { _id: assignmentId, companyId: application.companyId, roleId: application.roleId, candidateId: application.candidateId, type: args.type }, invite.link, args.type === "tech" ? "submission" : "interview");
    return { assignmentId, ...invite };
  },
});

export const sendDefenseInvite = mutation({
  args: { assignmentId: v.id("finalRoundAssignments") },
  handler: async (ctx, args) => {
    const assignment = await requireAssignmentAccess(ctx, args.assignmentId);
    if (assignment.type !== "tech" || assignment.status !== "dossier_ready") {
      throw new Error("Project dossier must be ready before sending the final interview invite");
    }
    const now = Date.now();
    const invite = await createInvite(ctx, assignment._id, "interview", now + DEFAULT_INVITE_DAYS * DAY_MS);
    await sendFinalRoundEmail(ctx, assignment, invite.link, "interview");
    await ctx.db.patch(assignment._id, { status: "defense_invited", updatedAt: now });
    return { assignmentId: assignment._id, ...invite };
  },
});

export const getAssignment = query({
  args: { assignmentId: v.id("finalRoundAssignments") },
  handler: async (ctx, args) => {
    const assignment = await requireAssignmentAccess(ctx, args.assignmentId);
    const application = await ctx.db.get(assignment.applicationId);
    const role = await ctx.db.get(assignment.roleId);
    const candidate = await ctx.db.get(assignment.candidateId);
    const challenge = await getLatestChallenge(ctx, assignment._id);
    const submission = await getLatestSubmission(ctx, assignment._id);
    const dossier = await getLatestDossier(ctx, assignment._id);
    const packet = await getLatestPacket(ctx, assignment._id);
    const questions = dossier
      ? await ctx.db.query("projectDossierQuestions").withIndex("by_dossier", (q) => q.eq("dossierId", dossier._id)).take(30)
      : [];
    const scenarios = await ctx.db.query("salesScenarios").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).take(10);
    const integrityEvents = await ctx.db.query("finalRoundIntegrityEvents").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).take(100);
    const evidence = await ctx.db.query("finalRoundEvidence").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).take(100);
    return { assignment, application, role, candidate, challenge, submission, dossier, packet, questions, scenarios, integrityEvents, evidence };
  },
});

export const validateInvite = mutation({
  args: { tokenHash: v.string() },
  handler: async (ctx, args) => {
    const invite = await ctx.db.query("finalRoundInvites").withIndex("by_token_hash", (q) => q.eq("tokenHash", args.tokenHash)).first();
    if (!invite) throw new Error("Invalid invite");
    if (invite.expiresAt < Date.now()) throw new Error("Invite expired");
    if (invite.status === "completed" || invite.status === "revoked") throw new Error("Invite is no longer active");
    const assignment = await ctx.db.get(invite.assignmentId);
    if (!assignment) throw new Error("Final round assignment not found");
    const candidate = await ctx.db.get(assignment.candidateId);
    const role = await ctx.db.get(assignment.roleId);
    const challenge = await getLatestChallenge(ctx, assignment._id);
    const submission = await getLatestSubmission(ctx, assignment._id);
    if (invite.status === "created") await ctx.db.patch(invite._id, { status: "opened", updatedAt: Date.now() });
    return { inviteId: invite._id, purpose: invite.purpose, assignment, candidate, role, challenge, submission };
  },
});

export const generateSubmissionUploadUrl = mutation({
  args: { tokenHash: v.string() },
  handler: async (ctx, args) => {
    const invite = await ctx.db.query("finalRoundInvites").withIndex("by_token_hash", (q) => q.eq("tokenHash", args.tokenHash)).first();
    if (!invite || invite.purpose !== "submission" || invite.expiresAt < Date.now()) throw new Error("Invalid submission invite");
    return ctx.storage.generateUploadUrl();
  },
});

export const submitTechMaterials = mutation({
  args: {
    tokenHash: v.string(),
    demoVideoUrl: v.string(),
    implementationDocStorageId: v.id("_storage"),
    implementationDocName: v.string(),
    implementationDocMimeType: v.string(),
    liveProductUrl: v.optional(v.string()),
    aiToolsNote: v.optional(v.string()),
    productionImprovements: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const invite = await ctx.db.query("finalRoundInvites").withIndex("by_token_hash", (q) => q.eq("tokenHash", args.tokenHash)).first();
    if (!invite || invite.purpose !== "submission" || invite.expiresAt < Date.now()) throw new Error("Invalid submission invite");
    const assignment = await ctx.db.get(invite.assignmentId);
    if (!assignment || assignment.type !== "tech") throw new Error("Technical assignment not found");
    if (!/^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\//i.test(args.demoVideoUrl.trim())) {
      throw new Error("Use an unlisted or public YouTube demo video link");
    }
    const now = Date.now();
    const submissionId = await ctx.db.insert("techSubmissions", {
      assignmentId: assignment._id,
      demoVideoUrl: args.demoVideoUrl.trim(),
      implementationDocStorageId: args.implementationDocStorageId,
      implementationDocName: args.implementationDocName,
      implementationDocMimeType: args.implementationDocMimeType,
      liveProductUrl: args.liveProductUrl?.trim() || undefined,
      aiToolsNote: args.aiToolsNote?.trim() || undefined,
      productionImprovements: args.productionImprovements?.trim() || undefined,
      submittedAt: now,
    });
    await ctx.db.patch(invite._id, { status: "completed", updatedAt: now });
    await ctx.db.patch(assignment._id, { status: "analyzing", updatedAt: now });
    await ctx.scheduler.runAfter(0, internal.finalRoundActions.analyzeTechSubmission, { assignmentId: assignment._id });
    return { submissionId, assignmentId: assignment._id };
  },
});

export const validateInviteAndCreateSession = mutation({
  args: { tokenHash: v.string() },
  handler: async (ctx, args) => {
    const invite = await ctx.db.query("finalRoundInvites").withIndex("by_token_hash", (q) => q.eq("tokenHash", args.tokenHash)).first();
    if (!invite || invite.purpose !== "interview") throw new Error("Invalid final interview invite");
    if (invite.expiresAt < Date.now()) throw new Error("Invite expired");
    if (invite.status === "completed" || invite.status === "revoked") throw new Error("Interview already completed");
    const assignment = await ctx.db.get(invite.assignmentId);
    if (!assignment) throw new Error("Final round assignment not found");
    const existing = await ctx.db.query("finalRoundSessions").withIndex("by_invite", (q) => q.eq("inviteId", invite._id)).first();
    const now = Date.now();
    if (existing && existing.status !== "failed") {
      return { sessionId: existing._id, roomName: existing.livekitRoomName, assignment, candidate: await ctx.db.get(assignment.candidateId), role: await ctx.db.get(assignment.roleId) };
    }
    const sessionId = await ctx.db.insert("finalRoundSessions", {
      assignmentId: assignment._id,
      inviteId: invite._id,
      livekitRoomName: "pending",
      mode: assignment.type === "tech" ? "tech_defense" : "sales_roleplay",
      status: "created",
      createdAt: now,
      updatedAt: now,
    });
    const roomName = `final-round-${sessionId}`;
    await ctx.db.patch(sessionId, { livekitRoomName: roomName });
    await ctx.db.patch(invite._id, { status: "started", updatedAt: now });
    await ctx.db.patch(assignment._id, { status: "in_progress", updatedAt: now });
    return { sessionId, roomName, assignment, candidate: await ctx.db.get(assignment.candidateId), role: await ctx.db.get(assignment.roleId) };
  },
});

export const authorizeJoin = query({
  args: { sessionId: v.id("finalRoundSessions"), tokenHash: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.status === "completed" || session.status === "failed") throw new Error("Session is no longer active");
    const invite = await ctx.db.get(session.inviteId);
    if (!invite || invite.tokenHash !== args.tokenHash || invite.expiresAt < Date.now()) throw new Error("Invalid invite token");
    return { roomName: session.livekitRoomName, participantIdentity: `candidate:${session.assignmentId}` };
  },
});

export const recordIntegrityEvent = mutation({
  args: {
    sessionId: v.id("finalRoundSessions"),
    tokenHash: v.string(),
    kind: finalRoundIntegrityKind,
    detail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) throw new Error("Session not found");
    const invite = await ctx.db.get(session.inviteId);
    if (!invite || invite.tokenHash !== args.tokenHash) throw new Error("Invalid invite token");
    return ctx.db.insert("finalRoundIntegrityEvents", {
      assignmentId: session.assignmentId,
      sessionId: session._id,
      kind: args.kind,
      detail: args.detail,
      createdAt: Date.now(),
    });
  },
});

export const listComparison = query({
  args: {},
  handler: async (ctx) => {
    const { recruiter } = await getRecruiterForIdentity(ctx);
    if (!recruiter) return [];
    const assignments = await ctx.db
      .query("finalRoundAssignments")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", recruiter.companyId).eq("status", "packet_ready"))
      .take(100);
    return Promise.all(assignments.map(async (assignment) => {
      const [candidate, role, application, packet] = await Promise.all([
        ctx.db.get(assignment.candidateId),
        ctx.db.get(assignment.roleId),
        ctx.db.get(assignment.applicationId),
        getLatestPacket(ctx, assignment._id),
      ]);
      return { assignment, candidate, role, application, packet };
    }));
  },
});

export const getAgentPlan = internalQuery({
  args: { sessionId: v.string() },
  handler: async (ctx, args) => {
    const sessionId = ctx.db.normalizeId("finalRoundSessions", args.sessionId);
    if (!sessionId) throw new Error("Invalid final-round session id");
    const session = await ctx.db.get(sessionId);
    if (!session) throw new Error("Session not found");
    const assignment = await ctx.db.get(session.assignmentId);
    if (!assignment) throw new Error("Assignment not found");
    const [candidate, role, dossier, scenarios] = await Promise.all([
      ctx.db.get(assignment.candidateId),
      ctx.db.get(assignment.roleId),
      getLatestDossier(ctx, assignment._id),
      ctx.db.query("salesScenarios").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).take(10),
    ]);
    const questions = dossier
      ? await ctx.db.query("projectDossierQuestions").withIndex("by_dossier", (q) => q.eq("dossierId", dossier._id)).take(30)
      : [];
    const personas = await ctx.db.query("salesPersonas").withIndex("by_company", (q) => q.eq("companyId", assignment.companyId)).take(20);
    return { session, assignment, candidate, role, dossier, questions, scenarios, personas };
  },
});

export const recordTurnInternal = internalMutation({
  args: {
    sessionId: v.id("finalRoundSessions"),
    scenarioIndex: v.optional(v.number()),
    speaker: v.union(v.literal("agent"), v.literal("candidate")),
    participantIdentity: v.string(),
    turnIndex: v.number(),
    text: v.string(),
    atMs: v.optional(v.number()),
  },
  handler: async (ctx, args) => ctx.db.insert("finalRoundTurns", { ...args, createdAt: Date.now() }),
});

export const markSessionCompletedInternal = internalMutation({
  args: { sessionId: v.id("finalRoundSessions") },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) throw new Error("Session not found");
    const now = Date.now();
    await ctx.db.patch(session._id, { status: "completed", completedAt: now, updatedAt: now });
    await ctx.db.patch(session.assignmentId, { status: "evaluating", updatedAt: now });
    await ctx.db.patch(session.inviteId, { status: "completed", updatedAt: now });
    await ctx.scheduler.runAfter(0, internal.finalRoundActions.generateFinalPacket, { assignmentId: session.assignmentId });
    return { ok: true };
  },
});

export const markSessionFailedInternal = internalMutation({
  args: { sessionId: v.id("finalRoundSessions"), reason: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) return;
    const now = Date.now();
    await ctx.db.patch(session._id, { status: "failed", updatedAt: now });
    await ctx.db.patch(session.assignmentId, { status: "failed", updatedAt: now });
  },
});

export const getTechAnalysisContext = internalQuery({
  args: { assignmentId: v.id("finalRoundAssignments") },
  handler: async (ctx, args) => {
    const assignment = await ctx.db.get(args.assignmentId);
    if (!assignment) throw new Error("Assignment not found");
    const submission = await getLatestSubmission(ctx, assignment._id);
    return {
      assignment,
      role: await ctx.db.get(assignment.roleId),
      candidate: await ctx.db.get(assignment.candidateId),
      challenge: await getLatestChallenge(ctx, assignment._id),
      submission,
      implementationDocUrl: submission ? await ctx.storage.getUrl(submission.implementationDocStorageId) : null,
      dossier: await getLatestDossier(ctx, assignment._id),
      scenarios: await ctx.db.query("salesScenarios").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).take(10),
      sessions: await ctx.db.query("finalRoundSessions").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).take(10),
      integrityEvents: await ctx.db.query("finalRoundIntegrityEvents").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).take(100),
      evidence: await ctx.db.query("finalRoundEvidence").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).take(100),
    };
  },
});

export const getPacketContext = internalQuery({
  args: { assignmentId: v.id("finalRoundAssignments") },
  handler: async (ctx, args) => {
    const assignment = await ctx.db.get(args.assignmentId);
    if (!assignment) throw new Error("Assignment not found");
    const submission = await getLatestSubmission(ctx, assignment._id);
    const base = {
      assignment,
      role: await ctx.db.get(assignment.roleId),
      candidate: await ctx.db.get(assignment.candidateId),
      challenge: await getLatestChallenge(ctx, assignment._id),
      submission,
      dossier: await getLatestDossier(ctx, assignment._id),
      scenarios: await ctx.db.query("salesScenarios").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).take(10),
      sessions: await ctx.db.query("finalRoundSessions").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).take(10),
      integrityEvents: await ctx.db.query("finalRoundIntegrityEvents").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).take(100),
      evidence: await ctx.db.query("finalRoundEvidence").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).take(100),
    };
    const turns = [];
    for (const session of base.sessions) {
      const sessionTurns = await ctx.db.query("finalRoundTurns").withIndex("by_session", (q) => q.eq("sessionId", session._id)).take(300);
      turns.push(...sessionTurns);
    }
    return { ...base, turns };
  },
});

export const replaceTechAnalysisInternal = internalMutation({
  args: {
    assignmentId: v.id("finalRoundAssignments"),
    demo: v.object({
      summary: v.string(),
      claimsJson: v.string(),
      completionChecklistJson: v.string(),
      risksJson: v.string(),
    }),
    document: v.object({
      summary: v.string(),
      architectureSummary: v.string(),
      claimsJson: v.string(),
      assumptionsJson: v.string(),
      risksJson: v.string(),
    }),
    dossier: v.object({
      projectSummary: v.string(),
      architectureSummary: v.string(),
      mainClaimsJson: v.string(),
      completionChecklistJson: v.string(),
      assumptionsJson: v.string(),
      strengthsJson: v.string(),
      weaknessesJson: v.string(),
      risksJson: v.string(),
      probeAreasJson: v.string(),
      questions: v.array(v.object({ question: v.string(), probeArea: v.string() })),
    }),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    await ctx.db.insert("techDemoAnalyses", {
      assignmentId: args.assignmentId,
      provider: "openrouter",
      model: "google/gemini-2.5-flash",
      ...args.demo,
      createdAt: now,
    });
    await ctx.db.insert("techDocumentAnalyses", {
      assignmentId: args.assignmentId,
      provider: "openai",
      model: process.env.APERTURE_OPENAI_MODEL ?? "gpt-5-mini",
      ...args.document,
      createdAt: now,
    });
    const dossierId = await ctx.db.insert("projectDossiers", {
      assignmentId: args.assignmentId,
      provider: "openai",
      model: process.env.APERTURE_OPENAI_MODEL ?? "gpt-5-mini",
      projectSummary: args.dossier.projectSummary,
      architectureSummary: args.dossier.architectureSummary,
      mainClaimsJson: args.dossier.mainClaimsJson,
      completionChecklistJson: args.dossier.completionChecklistJson,
      assumptionsJson: args.dossier.assumptionsJson,
      strengthsJson: args.dossier.strengthsJson,
      weaknessesJson: args.dossier.weaknessesJson,
      risksJson: args.dossier.risksJson,
      probeAreasJson: args.dossier.probeAreasJson,
      createdAt: now,
    });
    for (const [questionIndex, question] of args.dossier.questions.slice(0, 20).entries()) {
      await ctx.db.insert("projectDossierQuestions", {
        assignmentId: args.assignmentId,
        dossierId,
        questionIndex,
        question: question.question,
        probeArea: question.probeArea,
        createdAt: now,
      });
    }
    await ctx.db.insert("finalRoundEvidence", {
      assignmentId: args.assignmentId,
      source: "demo_video",
      label: "Demo video analysis",
      evidence: args.demo.summary,
      createdAt: now,
    });
    await ctx.db.insert("finalRoundEvidence", {
      assignmentId: args.assignmentId,
      source: "technical_doc",
      label: "Implementation document analysis",
      evidence: args.document.architectureSummary || args.document.summary,
      createdAt: now,
    });
    await ctx.db.patch(args.assignmentId, { status: "dossier_ready", updatedAt: now });
  },
});

export const replaceSalesScenariosInternal = internalMutation({
  args: {
    assignmentId: v.id("finalRoundAssignments"),
    scenarios: v.array(v.object({
      personaKey: v.string(),
      title: v.string(),
      objective: v.string(),
      openingLine: v.string(),
      buyerContext: v.string(),
    })),
  },
  handler: async (ctx, args) => {
    const previous = await ctx.db.query("salesScenarios").withIndex("by_assignment", (q) => q.eq("assignmentId", args.assignmentId)).take(10);
    for (const scenario of previous) await ctx.db.delete(scenario._id);
    const now = Date.now();
    for (const [scenarioIndex, scenario] of args.scenarios.slice(0, 5).entries()) {
      await ctx.db.insert("salesScenarios", { assignmentId: args.assignmentId, scenarioIndex, ...scenario, createdAt: now });
    }
  },
});

export const saveFinalPacketInternal = internalMutation({
  args: {
    assignmentId: v.id("finalRoundAssignments"),
    recommendation: v.union(v.literal("Strong Hire"), v.literal("Hire"), v.literal("Hold"), v.literal("Reject")),
    overallScore: v.number(),
    scoresJson: v.string(),
    summary: v.string(),
    strengthsJson: v.string(),
    concernsJson: v.string(),
    riskFlagsJson: v.string(),
    followUpQuestionsJson: v.string(),
    decisionRationale: v.string(),
    items: v.array(v.object({
      kind: v.union(v.literal("best_moment"), v.literal("weak_moment"), v.literal("persona_breakdown"), v.literal("evidence")),
      title: v.string(),
      detail: v.string(),
    })),
  },
  handler: async (ctx, args) => {
    const assignment = await ctx.db.get(args.assignmentId);
    if (!assignment) throw new Error("Assignment not found");
    const integrityEvents = await ctx.db.query("finalRoundIntegrityEvents").withIndex("by_assignment", (q) => q.eq("assignmentId", args.assignmentId)).take(100);
    const now = Date.now();
    const packetId = await ctx.db.insert("finalHiringPackets", {
      assignmentId: args.assignmentId,
      type: assignment.type,
      recommendation: args.recommendation,
      overallScore: args.overallScore,
      scoresJson: args.scoresJson,
      summary: args.summary,
      strengthsJson: args.strengthsJson,
      concernsJson: args.concernsJson,
      riskFlagsJson: args.riskFlagsJson,
      followUpQuestionsJson: args.followUpQuestionsJson,
      decisionRationale: args.decisionRationale,
      integrityReviewRequired: integrityEvents.some((event) => event.kind === "camera_off" || event.kind === "tab_hidden" || event.kind === "window_blur"),
      createdAt: now,
    });
    for (const item of args.items.slice(0, 30)) {
      await ctx.db.insert("finalPacketItems", { packetId, assignmentId: args.assignmentId, ...item, createdAt: now });
      if (item.kind === "evidence") {
        await ctx.db.insert("finalRoundEvidence", {
          assignmentId: args.assignmentId,
          source: assignment.type === "tech" ? "project_defense" : "sales_roleplay",
          label: item.title,
          evidence: item.detail,
          createdAt: now,
        });
      }
    }
    await ctx.db.patch(args.assignmentId, { status: "packet_ready", updatedAt: now });
    return packetId;
  },
});

export const recordJobInternal = internalMutation({
  args: {
    assignmentId: v.id("finalRoundAssignments"),
    kind: v.string(),
    status: v.union(v.literal("queued"), v.literal("running"), v.literal("succeeded"), v.literal("failed")),
    provider: v.string(),
    model: v.string(),
    lastError: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return ctx.db.insert("finalRoundJobs", { ...args, createdAt: now, updatedAt: now });
  },
});

export const getChallengeDraftContext = internalQuery({
  args: {
    applicationId: v.id("applications"),
    recruiterTokenIdentifier: v.string(),
  },
  handler: async (ctx, args) => {
    const application = await ctx.db.get(args.applicationId);
    if (!application) throw new Error("Application not found");
    const recruiter = await ctx.db
      .query("recruiters")
      .withIndex("by_clerk_user", (q) => q.eq("clerkUserId", args.recruiterTokenIdentifier))
      .first();
    if (!recruiter || recruiter.companyId !== application.companyId) throw new Error("Forbidden");
    return {
      application,
      role: await ctx.db.get(application.roleId),
      company: await ctx.db.get(application.companyId),
    };
  },
});

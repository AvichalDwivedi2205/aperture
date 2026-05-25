import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  applicationStatus,
  atsEvaluation,
  customAnswers,
  interviewEvaluation,
  interviewPlan,
  llmJobInputSnapshot,
  llmJobStatus,
  metadata,
  recruiterRole,
  report,
  resumeExtract,
  rubric,
} from "./validators";

export default defineSchema({
  companies: defineTable({
    clerkOrgId: v.optional(v.string()),
    name: v.string(),
    slug: v.string(),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index("by_slug", ["slug"]).index("by_clerk_org", ["clerkOrgId"]),

  recruiters: defineTable({
    companyId: v.id("companies"),
    clerkUserId: v.string(),
    role: recruiterRole,
    name: v.string(),
    email: v.string(),
    createdAt: v.number()
  }).index("by_company", ["companyId"]).index("by_clerk_user", ["clerkUserId"]),

  roles: defineTable({
    companyId: v.id("companies"),
    title: v.string(),
    companyName: v.string(),
    publicSlug: v.string(),
    jobDescription: v.string(),
    mustHaveSkills: v.array(v.string()),
    niceToHaveSkills: v.array(v.string()),
    experienceLevel: v.optional(v.string()),
    location: v.optional(v.string()),
    compensation: v.optional(v.string()),
    customCriteria: v.array(v.string()),
    knockoutQuestions: v.array(v.string()),
    atsThreshold: v.optional(v.number()),
    inviteExpiryHours: v.optional(v.number()),
    emailTemplate: v.optional(v.string()),
    status: v.union(v.literal("draft"), v.literal("active"), v.literal("paused"), v.literal("closed")),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index("by_company", ["companyId"]).index("by_public_slug", ["publicSlug"]),

  roleRubrics: defineTable({
    roleId: v.id("roles"),
    provider: v.string(),
    model: v.optional(v.string()),
    rubric,
    createdAt: v.number()
  }).index("by_role", ["roleId"]),

  candidates: defineTable({
    companyId: v.id("companies"),
    name: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    linkedinUrl: v.optional(v.string()),
    githubUrl: v.optional(v.string()),
    portfolioUrl: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index("by_company_email", ["companyId", "email"]),

  applications: defineTable({
    companyId: v.id("companies"),
    roleId: v.id("roles"),
    candidateId: v.id("candidates"),
    status: applicationStatus,
    location: v.optional(v.string()),
    availability: v.optional(v.string()),
    customAnswers,
    coverNote: v.optional(v.string()),
    aiScreeningConsentAt: v.optional(v.number()),
    atsScore: v.optional(v.number()),
    interviewScore: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index("by_role", ["roleId"])
    .index("by_candidate", ["candidateId"])
    .index("by_status", ["status"])
    .index("by_company_and_status", ["companyId", "status"]),

  resumeFiles: defineTable({
    applicationId: v.id("applications"),
    storageId: v.optional(v.id("_storage")),
    fileName: v.string(),
    mimeType: v.optional(v.string()),
    extractedText: v.optional(v.string()),
    createdAt: v.number()
  }).index("by_application", ["applicationId"]),

  resumeExtracts: defineTable({
    applicationId: v.id("applications"),
    provider: v.string(),
    model: v.optional(v.string()),
    extract: resumeExtract,
    createdAt: v.number()
  }).index("by_application", ["applicationId"]),

  atsEvaluations: defineTable({
    applicationId: v.id("applications"),
    provider: v.string(),
    model: v.optional(v.string()),
    score: v.number(),
    recommendation: v.string(),
    evaluation: atsEvaluation,
    createdAt: v.number()
  }).index("by_application", ["applicationId"]),

  interviewInvites: defineTable({
    applicationId: v.id("applications"),
    tokenHash: v.string(),
    status: v.union(
      v.literal("created"),
      v.literal("sent"),
      v.literal("opened"),
      v.literal("started"),
      v.literal("completed"),
      v.literal("expired")
    ),
    expiresAt: v.number(),
    sentAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index("by_application", ["applicationId"]).index("by_token_hash", ["tokenHash"]),

  interviewSessions: defineTable({
    inviteId: v.id("interviewInvites"),
    applicationId: v.id("applications"),
    livekitRoomName: v.string(),
    status: v.union(v.literal("created"), v.literal("started"), v.literal("completed"), v.literal("failed")),
    startedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index("by_invite", ["inviteId"])
    .index("by_application", ["applicationId"])
    .index("by_room", ["livekitRoomName"]),

  interviewPlans: defineTable({
    applicationId: v.id("applications"),
    provider: v.string(),
    model: v.optional(v.string()),
    plan: interviewPlan,
    createdAt: v.number()
  }).index("by_application", ["applicationId"]),

  interviewTurns: defineTable({
    sessionId: v.id("interviewSessions"),
    speaker: v.union(v.literal("agent"), v.literal("candidate")),
    participantIdentity: v.string(),
    turnIndex: v.number(),
    text: v.string(),
    atMs: v.optional(v.number()),
    confidence: v.optional(v.number()),
    isFinal: v.optional(v.boolean()),
    createdAt: v.number()
  }).index("by_session", ["sessionId"])
    .index("by_session_and_turn", ["sessionId", "participantIdentity", "turnIndex"]),

  interviewAnswers: defineTable({
    sessionId: v.id("interviewSessions"),
    questionIndex: v.number(),
    category: v.string(),
    question: v.string(),
    summary: v.string(),
    confidence: v.union(v.literal("high"), v.literal("medium"), v.literal("low")),
    needsFollowUp: v.boolean(),
    createdAt: v.number(),
  }).index("by_session", ["sessionId"])
    .index("by_session_and_question", ["sessionId", "questionIndex"]),

  interviewEvaluations: defineTable({
    applicationId: v.id("applications"),
    sessionId: v.id("interviewSessions"),
    provider: v.string(),
    model: v.optional(v.string()),
    overallScore: v.number(),
    recommendation: v.string(),
    evaluation: interviewEvaluation,
    createdAt: v.number()
  }).index("by_application", ["applicationId"]).index("by_session", ["sessionId"]),

  reports: defineTable({
    applicationId: v.id("applications"),
    title: v.string(),
    recommendation: v.string(),
    report,
    pdfStorageId: v.optional(v.id("_storage")),
    createdAt: v.number()
  }).index("by_application", ["applicationId"]),

  emailMessages: defineTable({
    companyId: v.id("companies"),
    roleId: v.optional(v.id("roles")),
    candidateId: v.optional(v.id("candidates")),
    inviteId: v.optional(v.id("interviewInvites")),
    type: v.string(),
    provider: v.string(),
    providerEmailId: v.optional(v.string()),
    to: v.string(),
    from: v.string(),
    replyTo: v.optional(v.string()),
    subject: v.string(),
    status: v.string(),
    idempotencyKey: v.string(),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index("by_company", ["companyId"]).index("by_provider_email", ["providerEmailId"]),

  emailEvents: defineTable({
    emailMessageId: v.optional(v.id("emailMessages")),
    providerEventId: v.optional(v.string()),
    eventType: v.string(),
    rawPayload: v.string(),
    createdAt: v.number()
  }).index("by_email", ["emailMessageId"]),

  auditLogs: defineTable({
    companyId: v.id("companies"),
    actorId: v.optional(v.string()),
    action: v.string(),
    entityType: v.string(),
    entityId: v.optional(v.string()),
    metadata: v.optional(metadata),
    createdAt: v.number()
  }).index("by_company", ["companyId"]),

  llmJobs: defineTable({
    kind: v.string(),
    entityId: v.string(),
    entityTable: v.string(),
    status: llmJobStatus,
    attemptCount: v.number(),
    maxAttempts: v.number(),
    nextRunAt: v.number(),
    provider: v.string(),
    model: v.optional(v.string()),
    inputHash: v.string(),
    inputSnapshot: llmJobInputSnapshot,
    leaseOwner: v.optional(v.string()),
    leaseExpiresAt: v.optional(v.number()),
    lastError: v.optional(v.string()),
    resultArtifactId: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index("by_status_and_nextRunAt", ["status", "nextRunAt"])
    .index("by_kind_and_entity", ["kind", "entityTable", "entityId", "inputHash"])
    .index("by_entity", ["entityTable", "entityId"]),

  candidateNotes: defineTable({
    applicationId: v.id("applications"),
    authorId: v.string(),
    text: v.string(),
    createdAt: v.number()
  }).index("by_application", ["applicationId"])
});

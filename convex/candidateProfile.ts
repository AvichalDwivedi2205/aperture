import { query } from "./_generated/server";
import { v } from "convex/values";
import { getCompanyAccessOrNull } from "./auth";

export const getCandidateProfile = query({
  args: { applicationId: v.id("applications") },
  handler: async (ctx, args) => {
    const application = await ctx.db.get(args.applicationId);
    if (!application) return null;
    if (!(await getCompanyAccessOrNull(ctx, application.companyId))) return null;

    const candidate = await ctx.db.get(application.candidateId);
    const role = await ctx.db.get(application.roleId);

    const resumeFile = await ctx.db
      .query("resumeFiles")
      .withIndex("by_application", (q) => q.eq("applicationId", args.applicationId))
      .first();

    const resumeExtract = await ctx.db
      .query("resumeExtracts")
      .withIndex("by_application", (q) => q.eq("applicationId", args.applicationId))
      .order("desc")
      .first();

    const atsEvaluation = await ctx.db
      .query("atsEvaluations")
      .withIndex("by_application", (q) => q.eq("applicationId", args.applicationId))
      .order("desc")
      .first();

    const interviewEvaluation = await ctx.db
      .query("interviewEvaluations")
      .withIndex("by_application", (q) => q.eq("applicationId", args.applicationId))
      .order("desc")
      .first();

    const report = await ctx.db
      .query("reports")
      .withIndex("by_application", (q) => q.eq("applicationId", args.applicationId))
      .order("desc")
      .first();

    const notes = await ctx.db
      .query("candidateNotes")
      .withIndex("by_application", (q) => q.eq("applicationId", args.applicationId))
      .take(50);

    const invite = await ctx.db
      .query("interviewInvites")
      .withIndex("by_application", (q) => q.eq("applicationId", args.applicationId))
      .order("desc")
      .first();

    const interviewTurns = interviewEvaluation
      ? await ctx.db
          .query("interviewTurns")
          .withIndex("by_session", (q) => q.eq("sessionId", interviewEvaluation.sessionId))
          .take(100)
      : [];

    const finalRoundAssignment = await ctx.db
      .query("finalRoundAssignments")
      .withIndex("by_application", (q) => q.eq("applicationId", args.applicationId))
      .order("desc")
      .first();

    const projectDossier = finalRoundAssignment
      ? await ctx.db
          .query("projectDossiers")
          .withIndex("by_assignment", (q) => q.eq("assignmentId", finalRoundAssignment._id))
          .order("desc")
          .first()
      : null;

    const projectDossierQuestions = projectDossier
      ? await ctx.db
          .query("projectDossierQuestions")
          .withIndex("by_dossier", (q) => q.eq("dossierId", projectDossier._id))
          .take(30)
      : [];

    const salesScenarios = finalRoundAssignment
      ? await ctx.db
          .query("salesScenarios")
          .withIndex("by_assignment", (q) => q.eq("assignmentId", finalRoundAssignment._id))
          .take(10)
      : [];

    const finalHiringPacket = finalRoundAssignment
      ? await ctx.db
          .query("finalHiringPackets")
          .withIndex("by_assignment", (q) => q.eq("assignmentId", finalRoundAssignment._id))
          .order("desc")
          .first()
      : null;

    const finalRoundEvidence = finalRoundAssignment
      ? await ctx.db
          .query("finalRoundEvidence")
          .withIndex("by_assignment", (q) => q.eq("assignmentId", finalRoundAssignment._id))
          .take(100)
      : [];

    const finalRoundIntegrityEvents = finalRoundAssignment
      ? await ctx.db
          .query("finalRoundIntegrityEvents")
          .withIndex("by_assignment", (q) => q.eq("assignmentId", finalRoundAssignment._id))
          .take(100)
      : [];

    return {
      application,
      candidate,
      role,
      resumeFile,
      resumeExtract: resumeExtract?.extract ?? null,
      atsEvaluation: atsEvaluation ?? null,
      interviewEvaluation: interviewEvaluation ?? null,
      report: report ?? null,
      notes,
      invite,
      interviewTurns,
      finalRoundAssignment: finalRoundAssignment ?? null,
      projectDossier: projectDossier ?? null,
      projectDossierQuestions,
      salesScenarios,
      finalHiringPacket: finalHiringPacket ?? null,
      finalRoundEvidence,
      finalRoundIntegrityEvents,
    };
  }
});

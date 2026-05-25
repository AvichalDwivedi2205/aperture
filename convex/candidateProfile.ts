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
      invite
    };
  }
});

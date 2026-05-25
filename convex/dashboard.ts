import { query } from "./_generated/server";
import { v } from "convex/values";
import { getRecruiterForIdentity } from "./auth";

export const getDashboardMetrics = query({
  args: {},
  handler: async (ctx) => {
    const { recruiter } = await getRecruiterForIdentity(ctx);
    if (!recruiter) return null;

    const companyId = recruiter.companyId;

    const applied = await ctx.db
      .query("applications")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", companyId).eq("status", "Applied"))
      .take(500);
    const screened = await ctx.db
      .query("applications")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", companyId).eq("status", "ATS Screened"))
      .take(500);
    const shortlisted = await ctx.db
      .query("applications")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", companyId).eq("status", "Shortlisted"))
      .take(500);
    const completed = await ctx.db
      .query("applications")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", companyId).eq("status", "Interview Completed"))
      .take(500);
    const reviewed = await ctx.db
      .query("applications")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", companyId).eq("status", "Reviewed"))
      .take(500);
    const movedForward = await ctx.db
      .query("applications")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", companyId).eq("status", "Moved Forward"))
      .take(500);
    const planFailed = await ctx.db
      .query("applications")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", companyId).eq("status", "Plan Failed"))
      .take(500);
    const processingFailed = await ctx.db
      .query("applications")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", companyId).eq("status", "Processing Failed"))
      .take(500);
    const evaluationFailed = await ctx.db
      .query("applications")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", companyId).eq("status", "Evaluation Failed"))
      .take(500);
    const interviewInvited = await ctx.db
      .query("applications")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", companyId).eq("status", "Interview Invited"))
      .take(500);

    const totalApplicants = applied.length + screened.length + shortlisted.length +
      planFailed.length + processingFailed.length + interviewInvited.length +
      completed.length + evaluationFailed.length + reviewed.length + movedForward.length;

    const atsPassed = shortlisted.length + planFailed.length + interviewInvited.length +
      completed.length + evaluationFailed.length + reviewed.length + movedForward.length;

    const failedPipelineSteps = planFailed.length + processingFailed.length + evaluationFailed.length;

    // Strong fits: reviewed or moved forward with high interview score
    const strongFits = [...reviewed, ...movedForward].filter(
      (a) => a.interviewScore !== undefined && a.interviewScore >= 75
    ).length;

    return {
      totalApplicants,
      atsPassed,
      interviewsCompleted: completed.length + evaluationFailed.length + reviewed.length + movedForward.length,
      strongFits,
      failedPipelineSteps,
    };
  }
});

export const getCompanyRolesWithStats = query({
  args: {},
  handler: async (ctx) => {
    const { recruiter } = await getRecruiterForIdentity(ctx);
    if (!recruiter) return [];

    const roles = await ctx.db
      .query("roles")
      .withIndex("by_company", (q) => q.eq("companyId", recruiter.companyId))
      .take(50);

    const result = [];
    for (const role of roles) {
      const applications = await ctx.db
        .query("applications")
        .withIndex("by_role", (q) => q.eq("roleId", role._id))
        .take(500);

      const applicants = applications.length;
      const atsPassed = applications.filter((a) =>
        ["Shortlisted", "Plan Failed", "Interview Invited", "Interview Completed", "Evaluation Failed", "Reviewed", "Moved Forward"].includes(a.status)
      ).length;
      const interviewsSent = applications.filter((a) =>
        ["Interview Invited", "Interview Completed", "Reviewed", "Moved Forward"].includes(a.status)
      ).length;
      const interviewsCompleted = applications.filter((a) =>
        ["Interview Completed", "Reviewed", "Moved Forward"].includes(a.status)
      ).length;
      const strongFits = applications.filter((a) =>
        a.interviewScore !== undefined && a.interviewScore >= 75
      ).length;

      result.push({
        ...role,
        stats: { applicants, atsPassed, interviewsSent, interviewsCompleted, strongFits }
      });
    }

    return result;
  }
});

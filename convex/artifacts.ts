import { internalMutation, internalQuery, query } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import {
  atsEvaluationSchema,
  interviewEvaluationSchema,
  interviewPlanSchema,
  resumeExtractSchema,
  rubricSchema,
  type AtsEvaluation,
  type InterviewEvaluation,
} from "./llmSchemas";
import {
  atsEvaluation,
  interviewEvaluation,
  interviewPlan,
  report,
  resumeExtract,
  rubric,
} from "./validators";

export const saveRoleRubric = internalMutation({
  args: {
    roleId: v.string(),
    provider: v.string(),
    model: v.optional(v.string()),
    rubric
  },
  handler: async (ctx, args) => {
    const validated = rubricSchema.parse(args.rubric);
    return ctx.db.insert("roleRubrics", {
      roleId: args.roleId as Id<"roles">,
      provider: args.provider,
      model: args.model,
      rubric: validated,
      createdAt: Date.now()
    });
  }
});

export const saveResumeExtract = internalMutation({
  args: {
    applicationId: v.string(),
    provider: v.string(),
    model: v.optional(v.string()),
    extract: resumeExtract
  },
  handler: async (ctx, args) => {
    const validated = resumeExtractSchema.parse(args.extract);
    return ctx.db.insert("resumeExtracts", {
      applicationId: args.applicationId as Id<"applications">,
      provider: args.provider,
      model: args.model,
      extract: validated,
      createdAt: Date.now()
    });
  }
});

export const saveAtsEvaluation = internalMutation({
  args: {
    applicationId: v.string(),
    provider: v.string(),
    model: v.optional(v.string()),
    evaluation: atsEvaluation
  },
  handler: async (ctx, args) => {
    const validated: AtsEvaluation = atsEvaluationSchema.parse(args.evaluation);
    return ctx.db.insert("atsEvaluations", {
      applicationId: args.applicationId as Id<"applications">,
      provider: args.provider,
      model: args.model,
      score: validated.score,
      recommendation: validated.recommendation,
      evaluation: validated,
      createdAt: Date.now()
    });
  }
});

export const saveInterviewPlan = internalMutation({
  args: {
    applicationId: v.string(),
    provider: v.string(),
    model: v.optional(v.string()),
    plan: interviewPlan
  },
  handler: async (ctx, args) => {
    const validated = interviewPlanSchema.parse(args.plan);
    return ctx.db.insert("interviewPlans", {
      applicationId: args.applicationId as Id<"applications">,
      provider: args.provider,
      model: args.model,
      plan: validated,
      createdAt: Date.now()
    });
  }
});

export const saveInterviewEvaluation = internalMutation({
  args: {
    applicationId: v.string(),
    sessionId: v.string(),
    provider: v.string(),
    model: v.optional(v.string()),
    evaluation: interviewEvaluation
  },
  handler: async (ctx, args) => {
    const validated: InterviewEvaluation = interviewEvaluationSchema.parse(args.evaluation);
    const sessionId = args.sessionId as Id<"interviewSessions">;
    const applicationId = args.applicationId as Id<"applications">;
    const now = Date.now();
    const existing = await ctx.db
      .query("interviewEvaluations")
      .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        provider: args.provider,
        model: args.model,
        overallScore: validated.overallScore,
        recommendation: validated.recommendation,
        evaluation: validated,
      });
      return existing._id;
    }

    return ctx.db.insert("interviewEvaluations", {
      applicationId,
      sessionId,
      provider: args.provider,
      model: args.model,
      overallScore: validated.overallScore,
      recommendation: validated.recommendation,
      evaluation: validated,
      createdAt: now,
    });
  }
});

export const saveReport = internalMutation({
  args: {
    applicationId: v.string(),
    title: v.string(),
    recommendation: v.string(),
    report
  },
  handler: async (ctx, args) => {
    const applicationId = args.applicationId as Id<"applications">;
    const now = Date.now();
    const existing = await ctx.db
      .query("reports")
      .withIndex("by_application", (q) => q.eq("applicationId", applicationId))
      .order("desc")
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        title: args.title,
        recommendation: args.recommendation,
        report: args.report,
      });
      return existing._id;
    }

    return ctx.db.insert("reports", {
      applicationId,
      title: args.title,
      recommendation: args.recommendation,
      report: args.report,
      createdAt: now,
    });
  }
});

export const getLatestRoleRubric = query({
  args: { roleId: v.id("roles") },
  handler: async (ctx, args) => {
    return ctx.db
      .query("roleRubrics")
      .withIndex("by_role", (q) => q.eq("roleId", args.roleId))
      .order("desc")
      .first();
  }
});

export const getLatestRoleRubricInternal = internalQuery({
  args: { roleId: v.string() },
  handler: async (ctx, args) => {
    return ctx.db
      .query("roleRubrics")
      .withIndex("by_role", (q) => q.eq("roleId", args.roleId as Id<"roles">))
      .order("desc")
      .first();
  }
});

export const getLatestAtsEvaluationInternal = internalQuery({
  args: { applicationId: v.string() },
  handler: async (ctx, args) => {
    return ctx.db
      .query("atsEvaluations")
      .withIndex("by_application", (q) =>
        q.eq("applicationId", args.applicationId as Id<"applications">)
      )
      .order("desc")
      .first();
  }
});

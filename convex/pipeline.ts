import { query } from "./_generated/server";
import { v } from "convex/values";
import { getCompanyAccessOrNull } from "./auth";
import { llmJobLabel } from "./llmJobLabels";

export const getRolePipeline = query({
  args: { roleId: v.id("roles") },
  handler: async (ctx, args) => {
    const role = await ctx.db.get(args.roleId);
    if (!role) return [];
    if (!(await getCompanyAccessOrNull(ctx, role.companyId))) return [];

    const applications = await ctx.db
      .query("applications")
      .withIndex("by_role", (q) => q.eq("roleId", args.roleId))
      .take(500);

    const applicationIds = new Set(applications.map((app) => String(app._id)));
    const activeJobs = await ctx.db
      .query("llmJobs")
      .filter((q) =>
        q.or(
          q.eq(q.field("status"), "failed"),
          q.eq(q.field("status"), "retrying"),
          q.eq(q.field("status"), "running"),
        )
      )
      .take(300);

    const llmIssuesByApp = new Map<string, Array<{
      id: string;
      kind: string;
      label: string;
      status: "failed" | "retrying" | "running";
      attemptCount: number;
      maxAttempts: number;
      lastError?: string;
      updatedAt: number;
    }>>();

    for (const job of activeJobs) {
      if (job.entityTable !== "applications" || !applicationIds.has(job.entityId)) continue;
      const issues = llmIssuesByApp.get(job.entityId) ?? [];
      issues.push({
        id: job._id,
        kind: job.kind,
        label: llmJobLabel(job.kind),
        status: job.status as "failed" | "retrying" | "running",
        attemptCount: job.attemptCount,
        maxAttempts: job.maxAttempts,
        lastError: job.lastError?.slice(0, 160),
        updatedAt: job.updatedAt,
      });
      llmIssuesByApp.set(job.entityId, issues);
    }

    const enriched = await Promise.all(
      applications.map(async (app) => {
        const candidate = await ctx.db.get(app.candidateId);
        return {
          ...app,
          candidateName: candidate?.name ?? "Unknown",
          candidateEmail: candidate?.email ?? "",
          llmIssues: llmIssuesByApp.get(String(app._id)) ?? [],
        };
      })
    );

    return enriched;
  }
});

export const getRoleDetail = query({
  args: { roleId: v.id("roles") },
  handler: async (ctx, args) => {
    const role = await ctx.db.get(args.roleId);
    if (!role) return null;
    if (!(await getCompanyAccessOrNull(ctx, role.companyId))) return null;

    const rubric = await ctx.db
      .query("roleRubrics")
      .withIndex("by_role", (q) => q.eq("roleId", args.roleId))
      .order("desc")
      .first();

    const applications = await ctx.db
      .query("applications")
      .withIndex("by_role", (q) => q.eq("roleId", args.roleId))
      .take(500);

    const statusCounts: Record<string, number> = {};
    for (const app of applications) {
      statusCounts[app.status] = (statusCounts[app.status] ?? 0) + 1;
    }

    return { ...role, rubric: rubric?.rubric ?? null, statusCounts, totalApplicants: applications.length };
  }
});

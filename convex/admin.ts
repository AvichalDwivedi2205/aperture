import { mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { deleteAppCascade, emptyDeleteSummary } from "./deleteCascade";
import {
  isFailureApplicationStatus,
  retryResetStatusForJobKind,
} from "./llmJobLabels";
import type { Id } from "./_generated/dataModel";

export const deleteApplicationByEmail = mutation({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const candidates = await ctx.db
      .query("candidates")
      .filter((q) => q.eq(q.field("email"), args.email))
      .collect();

    if (candidates.length === 0) {
      return { deleted: false, reason: "no candidate with that email" };
    }

    const summary: Record<string, number> = emptyDeleteSummary();

    for (const candidate of candidates) {
      const apps = await ctx.db
        .query("applications")
        .withIndex("by_candidate", (q) => q.eq("candidateId", candidate._id))
        .collect();

      for (const app of apps) {
        await deleteAppCascade(ctx, app._id, summary);
        await ctx.db.delete(app._id);
        summary.applications++;
      }

      const emails = await ctx.db
        .query("emailMessages")
        .filter((q) => q.eq(q.field("candidateId"), candidate._id))
        .collect();
      for (const e of emails) {
        const events = await ctx.db
          .query("emailEvents")
          .withIndex("by_email", (q) => q.eq("emailMessageId", e._id))
          .collect();
        for (const ev of events) await ctx.db.delete(ev._id);
        await ctx.db.delete(e._id);
        summary.emailMessages++;
      }

      await ctx.db.delete(candidate._id);
      summary.candidates++;
    }

    return { deleted: true, summary };
  },
});

export const jobStatuses = query({
  args: {},
  handler: async (ctx) => {
    const jobs = await ctx.db.query("llmJobs").order("desc").take(20);
    return jobs.map((j) => ({
      id: j._id,
      kind: j.kind,
      status: j.status,
      attempts: j.attemptCount,
      error: j.lastError?.slice(0, 120),
      entityTable: j.entityTable,
    }));
  },
});

export const rerunPipelineByEmail = mutation({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const candidates = await ctx.db
      .query("candidates")
      .filter((q) => q.eq(q.field("email"), args.email))
      .collect();
    if (candidates.length === 0) return { error: "no candidate" };

    let requeued = 0;
    for (const candidate of candidates) {
      const apps = await ctx.db
        .query("applications")
        .withIndex("by_candidate", (q) => q.eq("candidateId", candidate._id))
        .collect();

      for (const app of apps) {
        const extracts = await ctx.db
          .query("resumeExtracts")
          .withIndex("by_application", (q) => q.eq("applicationId", app._id))
          .collect();
        for (const e of extracts) await ctx.db.delete(e._id);

        const evals = await ctx.db
          .query("atsEvaluations")
          .withIndex("by_application", (q) => q.eq("applicationId", app._id))
          .collect();
        for (const e of evals) await ctx.db.delete(e._id);

        const jobs = await ctx.db
          .query("llmJobs")
          .filter((q) =>
            q.and(
              q.eq(q.field("entityTable"), "applications"),
              q.eq(q.field("entityId"), app._id as unknown as string)
            )
          )
          .collect();
        for (const j of jobs) await ctx.db.delete(j._id);

        const resumeFile = await ctx.db
          .query("resumeFiles")
          .withIndex("by_application", (q) => q.eq("applicationId", app._id))
          .first();

        if (resumeFile) {
          await ctx.db.patch(app._id, { status: "Applied", atsScore: undefined, updatedAt: Date.now() });
          await ctx.scheduler.runAfter(0, internal.resumeProcessor.extractAndEnqueueAts, {
            applicationId: String(app._id),
            storageId: String(resumeFile.storageId),
          });
          requeued++;
        }
      }
    }
    return { requeued };
  },
});

export const retryFailedJobs = mutation({
  args: {},
  handler: async (ctx) => {
    const failed = await ctx.db
      .query("llmJobs")
      .filter((q) => q.or(
        q.eq(q.field("status"), "failed"),
        q.eq(q.field("status"), "retrying")
      ))
      .collect();

    const now = Date.now();
    let reset = 0;
    for (const job of failed) {
      await ctx.db.patch(job._id, {
        status: "queued",
        attemptCount: 0,
        nextRunAt: now,
        lastError: undefined,
        leaseOwner: undefined,
        leaseExpiresAt: undefined,
        updatedAt: now,
      });

      if (job.entityTable === "applications") {
        const application = await ctx.db.get(job.entityId as Id<"applications">);
        const resetStatus = retryResetStatusForJobKind(job.kind);
        if (application && resetStatus && isFailureApplicationStatus(application.status)) {
          await ctx.db.patch(application._id, {
            status: resetStatus as typeof application.status,
            updatedAt: now,
          });
        }
      }

      reset++;
    }
    return { reset };
  },
});


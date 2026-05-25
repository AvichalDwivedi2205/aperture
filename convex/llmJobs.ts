import { internalMutation, internalQuery, mutation, query, type MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { getCompanyAccessOrNull, requireCompanyAccess, requireIdentity } from "./auth";
import { llmJobInputSnapshot } from "./validators";
import {
  deadLetterStatusForJobKind,
  isFailureApplicationStatus,
  llmJobLabel,
  retryResetStatusForJobKind,
  shouldApplyDeadLetter,
} from "./llmJobLabels";

const BACKOFF_SCHEDULE = [30_000, 120_000, 600_000]; // 30s, 2m, 10m
const LEASE_DURATION = 120_000; // 2 minutes

export const enqueueJob = internalMutation({
  args: {
    kind: v.string(),
    entityId: v.string(),
    entityTable: v.string(),
    inputHash: v.string(),
    inputSnapshot: llmJobInputSnapshot,
    provider: v.optional(v.string()),
    model: v.optional(v.string()),
    maxAttempts: v.optional(v.number())
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("llmJobs")
      .withIndex("by_kind_and_entity", (q) =>
        q.eq("kind", args.kind)
          .eq("entityTable", args.entityTable)
          .eq("entityId", args.entityId)
          .eq("inputHash", args.inputHash)
      )
      .first();

    if (existing && existing.status !== "failed") {
      return existing._id;
    }

    const now = Date.now();
    return ctx.db.insert("llmJobs", {
      kind: args.kind,
      entityId: args.entityId,
      entityTable: args.entityTable,
      status: "queued",
      attemptCount: 0,
      maxAttempts: args.maxAttempts ?? 3,
      nextRunAt: now,
      provider: args.provider ?? process.env.APERTURE_LLM_PROVIDER ?? "openai",
      model: args.model,
      inputHash: args.inputHash,
      inputSnapshot: args.inputSnapshot,
      createdAt: now,
      updatedAt: now
    });
  }
});

export const getJobInternal = internalQuery({
  args: { jobId: v.id("llmJobs") },
  handler: async (ctx, args) => ctx.db.get(args.jobId),
});

export const listJobsForApplicationInternal = internalQuery({
  args: { applicationId: v.string() },
  handler: async (ctx, args) => {
    const jobs = await ctx.db
      .query("llmJobs")
      .withIndex("by_entity", (q) =>
        q.eq("entityTable", "applications").eq("entityId", args.applicationId)
      )
      .collect();
    return jobs.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

function toPublicJobIssue(job: {
  _id: Id<"llmJobs">;
  kind: string;
  status: "queued" | "running" | "succeeded" | "failed" | "retrying";
  attemptCount: number;
  maxAttempts: number;
  lastError?: string;
  updatedAt: number;
}) {
  return {
    id: job._id,
    kind: job.kind,
    label: llmJobLabel(job.kind),
    status: job.status,
    attemptCount: job.attemptCount,
    maxAttempts: job.maxAttempts,
    lastError: job.lastError?.slice(0, 240),
    updatedAt: job.updatedAt,
  };
}

export const getApplicationLlmJobs = query({
  args: { applicationId: v.id("applications") },
  handler: async (ctx, args) => {
    const application = await ctx.db.get(args.applicationId);
    if (!application) return [];
    if (!(await getCompanyAccessOrNull(ctx, application.companyId))) return [];

    const jobs = await ctx.db
      .query("llmJobs")
      .withIndex("by_entity", (q) =>
        q.eq("entityTable", "applications").eq("entityId", args.applicationId)
      )
      .collect();

    return jobs
      .filter((job) => job.status === "failed" || job.status === "retrying" || job.status === "running")
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map(toPublicJobIssue);
  },
});

export const retryJobsForApplication = mutation({
  args: {
    applicationId: v.id("applications"),
    kind: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireIdentity(ctx);
    const application = await ctx.db.get(args.applicationId);
    if (!application) throw new Error("Application not found");
    await requireCompanyAccess(ctx, application.companyId);

    const jobs = await ctx.db
      .query("llmJobs")
      .withIndex("by_entity", (q) =>
        q.eq("entityTable", "applications").eq("entityId", args.applicationId)
      )
      .collect();

    const toRetry = jobs.filter(
      (job) =>
        (job.status === "failed" || job.status === "retrying") &&
        (!args.kind || job.kind === args.kind)
    );

    if (toRetry.length === 0) {
      return { retried: 0 };
    }

    const now = Date.now();
    for (const job of toRetry) {
      await ctx.db.patch(job._id, {
        status: "queued",
        attemptCount: 0,
        nextRunAt: now,
        lastError: undefined,
        leaseOwner: undefined,
        leaseExpiresAt: undefined,
        updatedAt: now,
      });
    }

    const resetStatus = toRetry
      .map((job) => retryResetStatusForJobKind(job.kind))
      .find((status) => status != null);

    if (resetStatus && isFailureApplicationStatus(application.status)) {
      await ctx.db.patch(args.applicationId, {
        status: resetStatus as typeof application.status,
        updatedAt: now,
      });
    }

    return { retried: toRetry.length };
  },
});

export const finalizeFailedJob = internalMutation({
  args: { jobId: v.id("llmJobs") },
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (!job || job.status !== "failed") return;

    if (job.entityTable === "applications") {
      const deadLetter = deadLetterStatusForJobKind(job.kind);
      if (deadLetter) {
        const application = await ctx.db.get(job.entityId as Id<"applications">);
        if (application && shouldApplyDeadLetter(application.status)) {
          await ctx.db.patch(application._id, {
            status: deadLetter,
            updatedAt: Date.now(),
          });
        }
      }
    }

    await ctx.scheduler.runAfter(0, internal.llmAlerts.sendJobFailureAlert, { jobId: args.jobId });
  },
});

export const listPendingJobs = internalQuery({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const queued = await ctx.db
      .query("llmJobs")
      .withIndex("by_status_and_nextRunAt", (q) =>
        q.eq("status", "queued").lte("nextRunAt", now)
      )
      .take(10);

    const retrying = await ctx.db
      .query("llmJobs")
      .withIndex("by_status_and_nextRunAt", (q) =>
        q.eq("status", "retrying").lte("nextRunAt", now)
      )
      .take(10);

    return [...queued, ...retrying];
  }
});

export const claimJob = internalMutation({
  args: {
    jobId: v.id("llmJobs"),
    leaseOwner: v.string()
  },
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (!job) return null;

    if (job.status !== "queued" && job.status !== "retrying") return null;
    if (job.nextRunAt > Date.now()) return null;

    if (job.leaseOwner && job.leaseExpiresAt && job.leaseExpiresAt > Date.now()) {
      return null;
    }

    const now = Date.now();
    await ctx.db.patch(args.jobId, {
      status: "running",
      leaseOwner: args.leaseOwner,
      leaseExpiresAt: now + LEASE_DURATION,
      updatedAt: now
    });

    return job;
  }
});

export const completeJob = internalMutation({
  args: {
    jobId: v.id("llmJobs"),
    leaseOwner: v.string(),
    resultArtifactId: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (!job || job.leaseOwner !== args.leaseOwner) return false;

    await ctx.db.patch(args.jobId, {
      status: "succeeded",
      resultArtifactId: args.resultArtifactId,
      updatedAt: Date.now()
    });
    return true;
  }
});

async function markJobFailed(
  ctx: MutationCtx,
  jobId: Id<"llmJobs">,
  nextAttempt: number,
  maxAttempts: number,
  error: string,
) {
  const now = Date.now();

  if (nextAttempt < maxAttempts) {
    const backoff = BACKOFF_SCHEDULE[Math.min(nextAttempt - 1, BACKOFF_SCHEDULE.length - 1)];
    await ctx.db.patch(jobId, {
      status: "retrying",
      attemptCount: nextAttempt,
      nextRunAt: now + backoff,
      lastError: error,
      leaseOwner: undefined,
      leaseExpiresAt: undefined,
      updatedAt: now,
    });
    return;
  }

  await ctx.db.patch(jobId, {
    status: "failed",
    attemptCount: nextAttempt,
    lastError: error,
    leaseOwner: undefined,
    leaseExpiresAt: undefined,
    updatedAt: now,
  });
  await ctx.scheduler.runAfter(0, internal.llmJobs.finalizeFailedJob, { jobId });
}

export const failJob = internalMutation({
  args: {
    jobId: v.id("llmJobs"),
    leaseOwner: v.string(),
    error: v.string()
  },
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (!job || job.leaseOwner !== args.leaseOwner) return false;

    const nextAttempt = job.attemptCount + 1;
    await markJobFailed(ctx, args.jobId, nextAttempt, job.maxAttempts, args.error);
    return true;
  }
});

export const recoverExpiredLeases = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const running = await ctx.db
      .query("llmJobs")
      .withIndex("by_status_and_nextRunAt", (q) => q.eq("status", "running"))
      .take(50);

    let recovered = 0;
    for (const job of running) {
      if (job.leaseExpiresAt && job.leaseExpiresAt < now) {
        const nextAttempt = job.attemptCount + 1;
        await markJobFailed(
          ctx,
          job._id,
          nextAttempt,
          job.maxAttempts,
          nextAttempt < job.maxAttempts ? "Lease expired" : "Lease expired after max attempts",
        );
        recovered++;
      }
    }
    return recovered;
  }
});

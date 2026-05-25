import { internalQuery, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { requireIdentity } from "./auth";
import type { Id } from "./_generated/dataModel";

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

export const createRole = mutation({
  args: {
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
    knockoutQuestions: v.array(v.string())
  },
  handler: async (ctx, args) => {
    await requireIdentity(ctx);
    const now = Date.now();
    return ctx.db.insert("roles", {
      ...args,
      status: "active",
      createdAt: now,
      updatedAt: now
    });
  }
});

export const createRoleAndEnqueueRubric = mutation({
  args: {
    companyId: v.id("companies"),
    title: v.string(),
    companyName: v.string(),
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
  },
  handler: async (ctx, args): Promise<{ roleId: Id<"roles">; jobId: Id<"llmJobs">; publicSlug: string }> => {
    await requireIdentity(ctx);
    const now = Date.now();
    const slug = args.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const publicSlug = `${slug}-${Date.now().toString(36)}`;

    const roleId = await ctx.db.insert("roles", {
      ...args,
      publicSlug,
      status: "active",
      createdAt: now,
      updatedAt: now
    });

    const inputSnapshot = {
      title: args.title,
      companyName: args.companyName,
      jobDescription: args.jobDescription,
      mustHaveSkills: args.mustHaveSkills,
      niceToHaveSkills: args.niceToHaveSkills,
      experienceLevel: args.experienceLevel,
      location: args.location,
      compensation: args.compensation,
      customCriteria: args.customCriteria,
      knockoutQuestions: args.knockoutQuestions
    };

    const inputHash = simpleHash(JSON.stringify(inputSnapshot));

    const jobId: Id<"llmJobs"> = await ctx.runMutation(internal.llmJobs.enqueueJob, {
      kind: "generate_rubric",
      entityId: roleId,
      entityTable: "roles",
      inputHash,
      inputSnapshot
    });

    return { roleId, jobId, publicSlug };
  }
});

export const listRoles = query({
  args: { companyId: v.id("companies") },
  handler: async (ctx, args) => {
    await requireIdentity(ctx);
    return ctx.db.query("roles").withIndex("by_company", (q) => q.eq("companyId", args.companyId)).take(100);
  }
});

export const getRoleInternal = internalQuery({
  args: { roleId: v.id("roles") },
  handler: async (ctx, args) => {
    return ctx.db.get(args.roleId);
  }
});

export const getRoleBySlug = query({
  args: { publicSlug: v.string() },
  handler: async (ctx, args) => {
    return ctx.db.query("roles").withIndex("by_public_slug", (q) => q.eq("publicSlug", args.publicSlug)).first();
  }
});

export const deleteRole = mutation({
  args: { roleId: v.id("roles") },
  handler: async (ctx, args) => {
    await requireIdentity(ctx);
    const role = await ctx.db.get(args.roleId);
    if (!role) return { deleted: false, reason: "role not found" };

    const summary: Record<string, number> = {
      applications: 0,
      resumeFiles: 0,
      resumeExtracts: 0,
      atsEvaluations: 0,
      interviewInvites: 0,
      interviewSessions: 0,
      interviewPlans: 0,
      interviewTurns: 0,
      interviewEvaluations: 0,
      reports: 0,
      candidateNotes: 0,
      llmJobs: 0,
      roleRubrics: 0,
      emailMessages: 0,
      storage: 0,
    };

    const apps = await ctx.db
      .query("applications")
      .withIndex("by_role", (q) => q.eq("roleId", args.roleId))
      .collect();

    const perAppTables = [
      "resumeFiles", "resumeExtracts", "atsEvaluations",
      "interviewPlans", "interviewEvaluations", "reports", "candidateNotes",
    ] as const;

    for (const app of apps) {
      for (const table of perAppTables) {
        const rows = await ctx.db
          .query(table)
          .withIndex("by_application", (q) => q.eq("applicationId", app._id))
          .collect();
        for (const row of rows) {
          if (table === "resumeFiles" && "storageId" in row && row.storageId) {
            try {
              await ctx.storage.delete(row.storageId);
              summary.storage++;
            } catch {}
          }
          await ctx.db.delete(row._id);
          summary[table]++;
        }
      }

      const invites = await ctx.db
        .query("interviewInvites")
        .withIndex("by_application", (q) => q.eq("applicationId", app._id))
        .collect();
      for (const invite of invites) {
        const sessions = await ctx.db
          .query("interviewSessions")
          .withIndex("by_invite", (q) => q.eq("inviteId", invite._id))
          .collect();
        for (const session of sessions) {
          const turns = await ctx.db
            .query("interviewTurns")
            .withIndex("by_session", (q) => q.eq("sessionId", session._id))
            .collect();
          for (const turn of turns) {
            await ctx.db.delete(turn._id);
            summary.interviewTurns++;
          }
          await ctx.db.delete(session._id);
          summary.interviewSessions++;
        }
        await ctx.db.delete(invite._id);
        summary.interviewInvites++;
      }

      const appJobs = await ctx.db
        .query("llmJobs")
        .filter((q) =>
          q.and(
            q.eq(q.field("entityTable"), "applications"),
            q.eq(q.field("entityId"), app._id as unknown as string)
          )
        )
        .collect();
      for (const job of appJobs) {
        await ctx.db.delete(job._id);
        summary.llmJobs++;
      }

      await ctx.db.delete(app._id);
      summary.applications++;
    }

    const rubrics = await ctx.db
      .query("roleRubrics")
      .withIndex("by_role", (q) => q.eq("roleId", args.roleId))
      .collect();
    for (const r of rubrics) {
      await ctx.db.delete(r._id);
      summary.roleRubrics++;
    }

    const roleJobs = await ctx.db
      .query("llmJobs")
      .filter((q) =>
        q.and(
          q.eq(q.field("entityTable"), "roles"),
          q.eq(q.field("entityId"), args.roleId as unknown as string)
        )
      )
      .collect();
    for (const job of roleJobs) {
      await ctx.db.delete(job._id);
      summary.llmJobs++;
    }

    const emails = await ctx.db
      .query("emailMessages")
      .filter((q) => q.eq(q.field("roleId"), args.roleId))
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

    await ctx.db.delete(args.roleId);

    return { deleted: true, summary };
  },
});

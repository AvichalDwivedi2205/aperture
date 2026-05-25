import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

export async function deleteAppCascade(
  ctx: MutationCtx,
  applicationId: Id<"applications">,
  summary: Record<string, number>
) {
  const tables = [
    "resumeFiles",
    "resumeExtracts",
    "atsEvaluations",
    "interviewPlans",
    "interviewEvaluations",
    "reports",
    "candidateNotes",
  ] as const;

  for (const table of tables) {
    const rows = await ctx.db
      .query(table)
      .withIndex("by_application", (q) => q.eq("applicationId", applicationId))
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
    .withIndex("by_application", (q) => q.eq("applicationId", applicationId))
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

  const jobs = await ctx.db
    .query("llmJobs")
    .filter((q) =>
      q.and(
        q.eq(q.field("entityTable"), "applications"),
        q.eq(q.field("entityId"), applicationId)
      )
    )
    .collect();
  for (const job of jobs) {
    await ctx.db.delete(job._id);
    summary.llmJobs++;
  }
}

export function emptyDeleteSummary(): Record<string, number> {
  return {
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
    emailMessages: 0,
    candidateNotes: 0,
    llmJobs: 0,
    storage: 0,
    candidates: 0,
  };
}

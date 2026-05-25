import { internalMutation } from "./_generated/server";

export const cleanupStaleJobs = internalMutation({
  args: {},
  handler: async (ctx) => {
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const staleJobs = await ctx.db
      .query("llmJobs")
      .withIndex("by_status_and_nextRunAt", (q) => q.eq("status", "failed"))
      .take(50);

    let cleaned = 0;
    for (const job of staleJobs) {
      if (job.updatedAt < oneDayAgo) {
        await ctx.db.delete(job._id);
        cleaned++;
      }
    }
    if (cleaned > 0) console.log(`[retention] Cleaned ${cleaned} stale failed jobs`);
  }
});

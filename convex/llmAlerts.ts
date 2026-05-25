"use node";

import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { llmJobLabel } from "./llmJobLabels";

export const sendJobFailureAlert = internalAction({
  args: { jobId: v.id("llmJobs") },
  handler: async (ctx, args) => {
    const job = await ctx.runQuery(internal.llmJobs.getJobInternal, { jobId: args.jobId });
    if (!job || job.status !== "failed") return;

    const webhook = process.env.LLM_ALERT_WEBHOOK_URL ?? process.env.SLACK_WEBHOOK_URL;
    if (!webhook) {
      console.warn("[llmAlerts] No LLM_ALERT_WEBHOOK_URL configured; skipping alert", {
        jobId: job._id,
        kind: job.kind,
      });
      return;
    }

    const label = llmJobLabel(job.kind);
    const summary = [
      `Job: ${label} (${job.kind})`,
      `Entity: ${job.entityTable}/${job.entityId}`,
      `Attempts: ${job.attemptCount}/${job.maxAttempts}`,
      `Provider: ${job.provider}`,
      `Error: ${job.lastError?.slice(0, 800) ?? "unknown"}`,
    ].join("\n");

    const payload = webhook.includes("hooks.slack.com")
      ? { text: `:rotating_light: *Aperture LLM job failed*\n\`\`\`${summary}\`\`\`` }
      : {
          event: "llm_job_failed",
          jobId: job._id,
          kind: job.kind,
          label,
          entityTable: job.entityTable,
          entityId: job.entityId,
          attemptCount: job.attemptCount,
          error: job.lastError,
        };

    const response = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      console.error("[llmAlerts] webhook delivery failed", {
        status: response.status,
        body: await response.text(),
        jobId: job._id,
      });
    }
  },
});

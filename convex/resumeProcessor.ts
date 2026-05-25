"use node";

import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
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

export const extractAndEnqueueAts = internalAction({
  args: {
    applicationId: v.string(),
    storageId: v.string(),
  },
  handler: async (ctx, args) => {
    const blob = await ctx.storage.get(args.storageId as Id<"_storage">);
    if (!blob) {
      console.error(`[resumeProcessor] File not found: ${args.storageId}`);
      return;
    }

    const buffer = Buffer.from(await blob.arrayBuffer());
    if (buffer.length < 100) {
      console.error(`[resumeProcessor] File too small (${buffer.length} bytes)`);
      return;
    }

    const inputHash = simpleHash(args.storageId + "_" + buffer.length);

    await ctx.runMutation(internal.llmJobs.enqueueJob, {
      kind: "parse_resume",
      entityId: args.applicationId,
      entityTable: "applications",
      inputHash,
      inputSnapshot: {
        applicationId: args.applicationId,
        storageId: args.storageId,
      },
    });
  },
});

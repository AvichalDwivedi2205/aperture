import { internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";

export const getResumeFile = internalQuery({
  args: { resumeFileId: v.id("resumeFiles") },
  handler: async (ctx, args) => {
    return ctx.db.get(args.resumeFileId);
  }
});

export const saveExtractedText = internalMutation({
  args: {
    resumeFileId: v.id("resumeFiles"),
    extractedText: v.string()
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.resumeFileId, {
      extractedText: args.extractedText
    });
  }
});

import { mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return ctx.storage.generateUploadUrl();
  }
});

export const getFileUrl = query({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    return ctx.storage.getUrl(args.storageId);
  }
});

export const saveResumeFile = mutation({
  args: {
    applicationId: v.id("applications"),
    storageId: v.id("_storage"),
    fileName: v.string(),
    mimeType: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("resumeFiles", {
      applicationId: args.applicationId,
      storageId: args.storageId,
      fileName: args.fileName,
      mimeType: args.mimeType,
      createdAt: Date.now()
    });

    await ctx.scheduler.runAfter(0, internal.resumeProcessor.extractAndEnqueueAts, {
      applicationId: args.applicationId,
      storageId: args.storageId,
    });

    return id;
  }
});

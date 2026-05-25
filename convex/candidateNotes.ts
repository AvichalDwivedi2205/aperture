import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireIdentity } from "./auth";

export const addNote = mutation({
  args: {
    applicationId: v.id("applications"),
    text: v.string()
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx);
    return ctx.db.insert("candidateNotes", {
      applicationId: args.applicationId,
      authorId: identity.tokenIdentifier,
      text: args.text,
      createdAt: Date.now()
    });
  }
});

export const listNotes = query({
  args: { applicationId: v.id("applications") },
  handler: async (ctx, args) => {
    await requireIdentity(ctx);
    return ctx.db
      .query("candidateNotes")
      .withIndex("by_application", (q) => q.eq("applicationId", args.applicationId))
      .take(100);
  }
});

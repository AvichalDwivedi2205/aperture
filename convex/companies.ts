import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireIdentity, getRecruiterForIdentity } from "./auth";

export const upsertCompany = mutation({
  args: {
    clerkOrgId: v.optional(v.string()),
    name: v.string(),
    slug: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await requireIdentity(ctx);
    const now = Date.now();
    const existing = await ctx.db
      .query("companies")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();

    let companyId;
    if (existing) {
      await ctx.db.patch(existing._id, { ...args, updatedAt: now });
      companyId = existing._id;
    } else {
      companyId = await ctx.db.insert("companies", {
        ...args,
        createdAt: now,
        updatedAt: now
      });
    }

    const existingRecruiter = await ctx.db
      .query("recruiters")
      .withIndex("by_clerk_user", (q) => q.eq("clerkUserId", identity.tokenIdentifier))
      .first();

    if (!existingRecruiter) {
      await ctx.db.insert("recruiters", {
        companyId,
        clerkUserId: identity.tokenIdentifier,
        role: "admin",
        name: identity.name ?? "Unknown",
        email: identity.email ?? "",
        createdAt: now
      });
    }

    return companyId;
  }
});

export const getMyCompany = query({
  args: {},
  handler: async (ctx) => {
    const { recruiter } = await getRecruiterForIdentity(ctx);
    if (!recruiter) return null;
    return ctx.db.get(recruiter.companyId);
  }
});

export const listCompanies = query({
  args: {},
  handler: async (ctx) => {
    await requireIdentity(ctx);
    return ctx.db.query("companies").take(50);
  }
});

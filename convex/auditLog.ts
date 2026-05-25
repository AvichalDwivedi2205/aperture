import { internalMutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getCompanyAccessOrNull } from "./auth";
import type { Id } from "./_generated/dataModel";
import { metadata } from "./validators";

export const writeLog = internalMutation({
  args: {
    companyId: v.string(),
    actorId: v.optional(v.string()),
    action: v.string(),
    entityType: v.string(),
    entityId: v.optional(v.string()),
    metadata: v.optional(metadata)
  },
  handler: async (ctx, args) => {
    return ctx.db.insert("auditLogs", {
      companyId: args.companyId as Id<"companies">,
      actorId: args.actorId,
      action: args.action,
      entityType: args.entityType,
      entityId: args.entityId,
      metadata: args.metadata,
      createdAt: Date.now()
    });
  }
});

export const listAuditLogs = query({
  args: {
    companyId: v.id("companies"),
    limit: v.optional(v.number())
  },
  handler: async (ctx, args) => {
    if (!(await getCompanyAccessOrNull(ctx, args.companyId))) return [];
    const limit = Math.min(args.limit ?? 50, 200);
    return ctx.db
      .query("auditLogs")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .order("desc")
      .take(limit);
  }
});

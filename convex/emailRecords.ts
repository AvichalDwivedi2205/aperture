import { internalMutation } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";

export const saveEmailRecord = internalMutation({
  args: {
    companyId: v.string(),
    roleId: v.optional(v.string()),
    candidateId: v.optional(v.string()),
    inviteId: v.optional(v.string()),
    type: v.string(),
    to: v.string(),
    from: v.string(),
    replyTo: v.optional(v.string()),
    subject: v.string(),
    html: v.string(),
    idempotencyKey: v.string(),
    provider: v.string(),
    providerEmailId: v.optional(v.string()),
    status: v.string()
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return ctx.db.insert("emailMessages", {
      companyId: args.companyId as Id<"companies">,
      roleId: args.roleId ? args.roleId as Id<"roles"> : undefined,
      candidateId: args.candidateId ? args.candidateId as Id<"candidates"> : undefined,
      inviteId: args.inviteId ? args.inviteId as Id<"interviewInvites"> : undefined,
      type: args.type,
      provider: args.provider,
      providerEmailId: args.providerEmailId,
      to: args.to,
      from: args.from,
      replyTo: args.replyTo,
      subject: args.subject,
      status: args.status,
      idempotencyKey: args.idempotencyKey,
      createdAt: now,
      updatedAt: now
    });
  }
});

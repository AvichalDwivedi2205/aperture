import { internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { renderTemplate } from "./emailTemplates";

export const enqueueRejectionEmail = internalMutation({
  args: {
    applicationId: v.string(),
    roleId: v.string(),
  },
  handler: async (ctx, args) => {
    const application = await ctx.db.get(args.applicationId as Id<"applications">);
    if (!application) return;
    const candidate = await ctx.db.get(application.candidateId);
    if (!candidate) return;
    const role = await ctx.db.get(args.roleId as Id<"roles">);
    if (!role) return;

    const { subject, html } = renderTemplate("rejection", {
      candidateName: candidate.name,
      roleTitle: role.title,
      companyName: role.companyName,
    });

    const emailFrom = process.env.APERTURE_EMAIL_FROM ?? "Aperture <noreply@aperture.dev>";
    await ctx.scheduler.runAfter(0, internal.emailActions.sendEmail, {
      companyId: String(application.companyId),
      roleId: args.roleId,
      candidateId: String(application.candidateId),
      type: "rejection",
      to: candidate.email,
      from: emailFrom,
      subject,
      html,
      idempotencyKey: `rejection_${args.applicationId}_${Date.now()}`,
    });

    await ctx.db.patch(args.applicationId as Id<"applications">, {
      status: "Rejected",
      updatedAt: Date.now(),
    });
  }
});

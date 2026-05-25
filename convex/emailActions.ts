"use node";

import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { Resend } from "resend";

export const sendEmail = internalAction({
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
    idempotencyKey: v.string()
  },
  handler: async (ctx, args) => {
    const provider = process.env.EMAIL_PROVIDER ?? "dev";

    if (provider === "dev") {
      await ctx.runMutation(internal.emailRecords.saveEmailRecord, {
        ...args,
        provider: "dev",
        status: "sent"
      });
      console.log(`[DEV EMAIL] To: ${args.to} | Subject: ${args.subject}`);
      return { provider: "dev", status: "sent" };
    }

    const resend = new Resend(process.env.RESEND_API_KEY);
    try {
      const result = await resend.emails.send({
        from: args.from,
        to: args.to,
        replyTo: args.replyTo,
        subject: args.subject,
        html: args.html
      });

      await ctx.runMutation(internal.emailRecords.saveEmailRecord, {
        ...args,
        provider: "resend",
        providerEmailId: result.data?.id,
        status: "sent"
      });

      return { provider: "resend", status: "sent", emailId: result.data?.id };
    } catch (err: unknown) {
      await ctx.runMutation(internal.emailRecords.saveEmailRecord, {
        ...args,
        provider: "resend",
        status: "failed"
      });
      throw err;
    }
  }
});

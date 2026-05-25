import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { requireIdentity, requireCompanyAccess } from "./auth";
import type { Id } from "./_generated/dataModel";
import { renderTemplate } from "./emailTemplates";
import { applicationStatus, customAnswers } from "./validators";
import { deleteAppCascade, emptyDeleteSummary } from "./deleteCascade";

export const createApplication = mutation({
  args: {
    companyId: v.id("companies"),
    roleId: v.id("roles"),
    name: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    linkedinUrl: v.optional(v.string()),
    githubUrl: v.optional(v.string()),
    portfolioUrl: v.optional(v.string()),
    location: v.optional(v.string()),
    availability: v.optional(v.string()),
    coverNote: v.optional(v.string()),
    aiScreeningConsentAt: v.optional(v.number()),
    customAnswers
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existingCandidate = await ctx.db
      .query("candidates")
      .withIndex("by_company_email", (q) => q.eq("companyId", args.companyId).eq("email", args.email))
      .first();

    const candidateId =
      existingCandidate?._id ??
      (await ctx.db.insert("candidates", {
        companyId: args.companyId,
        name: args.name,
        email: args.email,
        phone: args.phone,
        linkedinUrl: args.linkedinUrl,
        githubUrl: args.githubUrl,
        portfolioUrl: args.portfolioUrl,
        createdAt: now,
        updatedAt: now
      }));

    const applicationId = await ctx.db.insert("applications", {
      companyId: args.companyId,
      roleId: args.roleId,
      candidateId,
      status: "Applied",
      location: args.location,
      availability: args.availability,
      coverNote: args.coverNote,
      aiScreeningConsentAt: args.aiScreeningConsentAt,
      customAnswers: args.customAnswers,
      createdAt: now,
      updatedAt: now
    });

    const role = await ctx.db.get(args.roleId);
    const companyName = role?.companyName ?? "the team";
    const roleTitle = role?.title ?? "the role";
    const emailFrom = process.env.APERTURE_EMAIL_FROM ?? "Aperture <noreply@aperture.dev>";

    const { subject, html } = renderTemplate("application_confirmation", {
      candidateName: args.name,
      roleTitle,
      companyName,
    });

    await ctx.scheduler.runAfter(0, internal.emailActions.sendEmail, {
      companyId: args.companyId,
      roleId: args.roleId,
      candidateId: candidateId,
      type: "application_confirmation",
      to: args.email,
      from: emailFrom,
      subject,
      html,
      idempotencyKey: `app_confirm_${applicationId}`,
    });

    return applicationId;
  }
});

export const listRoleApplications = query({
  args: { roleId: v.id("roles") },
  handler: async (ctx, args) => {
    await requireIdentity(ctx);
    return ctx.db.query("applications").withIndex("by_role", (q) => q.eq("roleId", args.roleId)).take(200);
  }
});

export const updateApplicationStatus = mutation({
  args: {
    applicationId: v.id("applications"),
    status: applicationStatus,
    atsScore: v.optional(v.number()),
    interviewScore: v.optional(v.number())
  },
  handler: async (ctx, args) => {
    await requireIdentity(ctx);
    await ctx.db.patch(args.applicationId, {
      status: args.status,
      atsScore: args.atsScore,
      interviewScore: args.interviewScore,
      updatedAt: Date.now()
    });
  }
});

const applicationStatusValues = [
  "Applied", "ATS Screened", "Shortlisted", "Plan Failed", "Interview Invited",
  "Interview Completed", "Evaluation Failed", "Reviewed", "Moved Forward", "Rejected",
  "Processing Failed",
] as const;
type ApplicationStatus = typeof applicationStatusValues[number];

export const updateStatusInternal = internalMutation({
  args: {
    applicationId: v.string(),
    status: applicationStatus,
    atsScore: v.optional(v.number()),
    interviewScore: v.optional(v.number())
  },
  handler: async (ctx, args) => {
    const patch: {
      status: ApplicationStatus;
      updatedAt: number;
      atsScore?: number;
      interviewScore?: number;
    } = {
      status: args.status,
      updatedAt: Date.now()
    };
    if (args.atsScore !== undefined) patch.atsScore = args.atsScore;
    if (args.interviewScore !== undefined) patch.interviewScore = args.interviewScore;
    await ctx.db.patch(args.applicationId as Id<"applications">, patch);
  }
});

export const getApplicationInternal = internalQuery({
  args: { applicationId: v.string() },
  handler: async (ctx, args) => {
    return ctx.db.get(args.applicationId as Id<"applications">);
  }
});

export const bulkUpdateStatus = mutation({
  args: {
    updates: v.array(v.object({
      applicationId: v.id("applications"),
      status: applicationStatus
    }))
  },
  handler: async (ctx, args) => {
    await requireIdentity(ctx);
    const bounded = args.updates.slice(0, 50);
    const now = Date.now();
    for (const { applicationId, status } of bounded) {
      await ctx.db.patch(applicationId, {
        status,
        updatedAt: now
      });
    }
    return bounded.length;
  }
});

export const deleteApplication = mutation({
  args: { applicationId: v.id("applications") },
  handler: async (ctx, args) => {
    await requireIdentity(ctx);
    const application = await ctx.db.get(args.applicationId);
    if (!application) {
      throw new Error("Application not found");
    }
    await requireCompanyAccess(ctx, application.companyId);

    const summary = emptyDeleteSummary();
    const candidateId = application.candidateId;
    await deleteAppCascade(ctx, args.applicationId, summary);
    await ctx.db.delete(args.applicationId);
    summary.applications++;

    const remainingApps = await ctx.db
      .query("applications")
      .withIndex("by_candidate", (q) => q.eq("candidateId", candidateId))
      .collect();

    if (remainingApps.length === 0) {
      const emails = await ctx.db
        .query("emailMessages")
        .filter((q) => q.eq(q.field("candidateId"), candidateId))
        .collect();
      for (const email of emails) {
        const events = await ctx.db
          .query("emailEvents")
          .withIndex("by_email", (q) => q.eq("emailMessageId", email._id))
          .collect();
        for (const event of events) await ctx.db.delete(event._id);
        await ctx.db.delete(email._id);
        summary.emailMessages++;
      }
      await ctx.db.delete(candidateId);
      summary.candidates++;
    }

    return { deleted: true, summary };
  },
});

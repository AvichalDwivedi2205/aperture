import type { EmailType } from "@/lib/types/domain";

export type EmailTemplateContext = {
  companyName: string;
  roleTitle: string;
  candidateName?: string;
  applyUrl?: string;
  interviewUrl?: string;
  reportUrl?: string;
  durationMinutes?: number;
};

export function renderEmail(type: EmailType, context: EmailTemplateContext) {
  switch (type) {
    case "application_confirmation":
      return {
        subject: `Application received for ${context.roleTitle}`,
        html: paragraph([
          `Hi ${context.candidateName || "there"},`,
          `${context.companyName} received your application for ${context.roleTitle}.`,
          "If your profile matches the role, you may receive an AI screening interview link."
        ])
      };
    case "interview_invite":
      return {
        subject: `AI screening interview for ${context.roleTitle}`,
        html: paragraph([
          `Hi ${context.candidateName || "there"},`,
          `${context.companyName} invited you to complete a ${context.durationMinutes || 8}-minute AI voice screening interview for ${context.roleTitle}.`,
          `<a href="${context.interviewUrl}">Start interview</a>`
        ])
      };
    case "interview_reminder":
      return {
        subject: `Reminder: complete your ${context.roleTitle} screening`,
        html: paragraph([
          `Hi ${context.candidateName || "there"},`,
          `Your AI screening interview for ${context.roleTitle} is still pending.`,
          `<a href="${context.interviewUrl}">Continue to interview</a>`
        ])
      };
    case "interview_completion_confirmation":
      return {
        subject: `Interview completed for ${context.roleTitle}`,
        html: paragraph([
          `Hi ${context.candidateName || "there"},`,
          `Your AI screening interview for ${context.roleTitle} has been completed.`,
          `${context.companyName} will review the report and follow up if there is a next step.`
        ])
      };
    case "recruiter_completion_notification":
      return {
        subject: `${context.candidateName || "Candidate"} completed ${context.roleTitle} screening`,
        html: paragraph([
          `${context.candidateName || "A candidate"} completed the AI voice screening for ${context.roleTitle}.`,
          context.reportUrl ? `<a href="${context.reportUrl}">Open candidate report</a>` : "The report is ready in Aperture."
        ])
      };
  }
}

function paragraph(lines: string[]) {
  return `<div style="font-family:Inter,Arial,sans-serif;color:#0f172a;line-height:1.6">${lines
    .map((line) => `<p>${line}</p>`)
    .join("")}</div>`;
}


type TemplateVars = {
  candidateName: string;
  roleTitle: string;
  companyName: string;
  interviewLink?: string;
  expiryDate?: string;
};

function fillTemplate(template: string, vars: TemplateVars): string {
  return template
    .replace(/\{\{candidateName\}\}/g, vars.candidateName)
    .replace(/\{\{roleTitle\}\}/g, vars.roleTitle)
    .replace(/\{\{companyName\}\}/g, vars.companyName)
    .replace(/\{\{interviewLink\}\}/g, vars.interviewLink ?? "")
    .replace(/\{\{expiryDate\}\}/g, vars.expiryDate ?? "");
}

const APPLICATION_CONFIRMATION = `<p>Hi {{candidateName}},</p>
<p>Thanks for applying to <strong>{{roleTitle}}</strong> at <strong>{{companyName}}</strong>. We've received your application and our screening process has begun.</p>
<p>You'll hear from us soon with next steps.</p>
<p>— {{companyName}} Recruiting</p>`;

const INTERVIEW_INVITE = `<p>Hi {{candidateName}},</p>
<p>Great news! After reviewing your application for <strong>{{roleTitle}}</strong> at <strong>{{companyName}}</strong>, we'd like to invite you to complete a short AI-powered screening interview.</p>
<p><a href="{{interviewLink}}" style="display:inline-block;padding:12px 24px;background:#3B82F6;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Start Interview</a></p>
<p>This link expires on <strong>{{expiryDate}}</strong>. The interview takes about 8 minutes and can be completed at your convenience.</p>
<p>— {{companyName}} Recruiting</p>`;

const REJECTION = `<p>Hi {{candidateName}},</p>
<p>Thank you for your interest in the <strong>{{roleTitle}}</strong> position at <strong>{{companyName}}</strong>.</p>
<p>After careful review, we've decided to move forward with other candidates whose experience more closely aligns with our current needs.</p>
<p>We appreciate the time you invested in your application and encourage you to apply for future openings that match your skills.</p>
<p>We wish you the best in your job search.</p>
<p>— {{companyName}} Recruiting</p>`;

export function renderTemplate(
  type: "application_confirmation" | "interview_invite" | "rejection",
  vars: TemplateVars,
  customTemplate?: string
): { subject: string; html: string } {
  const subjects: Record<string, string> = {
    application_confirmation: `Application received — ${vars.roleTitle} at ${vars.companyName}`,
    interview_invite: `Interview invitation — ${vars.roleTitle} at ${vars.companyName}`,
    rejection: `Update on your application — ${vars.roleTitle} at ${vars.companyName}`,
  };

  const defaults: Record<string, string> = {
    application_confirmation: APPLICATION_CONFIRMATION,
    interview_invite: INTERVIEW_INVITE,
    rejection: REJECTION,
  };

  const template = customTemplate ?? defaults[type];
  return {
    subject: subjects[type],
    html: fillTemplate(template, vars),
  };
}

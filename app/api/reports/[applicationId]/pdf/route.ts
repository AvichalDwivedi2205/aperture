import { NextResponse } from "next/server";
import { getConvexServerClient } from "@/lib/convex/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { AtsEvaluation, InterviewEvaluation } from "@/convex/llmSchemas";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ applicationId: string }> }
) {
  const { applicationId } = await params;
  const convex = getConvexServerClient();

  const profile = await convex.query(api.candidateProfile.getCandidateProfile, {
    applicationId: applicationId as Id<"applications">,
  });

  if (!profile) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { candidate, role, atsEvaluation, interviewEvaluation, report } = profile;
  const ats = atsEvaluation?.evaluation as AtsEvaluation | undefined;
  const interview = interviewEvaluation?.evaluation as InterviewEvaluation | undefined;
  const reportData = report?.report as Record<string, unknown> | undefined;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Report — ${escapeHtml(candidate?.name ?? "Candidate")}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 12px; color: #1e293b; padding: 40px; }
    h1 { font-size: 20px; margin-bottom: 4px; }
    h2 { font-size: 14px; margin: 16px 0 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    h3 { font-size: 12px; margin-bottom: 4px; }
    .meta { color: #64748b; font-size: 11px; margin-bottom: 16px; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-weight: 700; font-size: 11px; }
    .strong { background: #16a34a; color: #fff; }
    .maybe { background: #d97706; color: #fff; }
    .low { background: #dc2626; color: #fff; }
    .scores { display: flex; gap: 24px; margin: 8px 0 16px; }
    .score { text-align: center; }
    .score-val { font-size: 22px; font-weight: 800; }
    .score-label { font-size: 10px; color: #64748b; }
    ul { padding-left: 16px; }
    li { margin-bottom: 2px; }
    .section { margin-bottom: 12px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  </style>
</head>
<body>
  <h1>${escapeHtml(candidate?.name ?? "Candidate")}</h1>
  <div class="meta">${escapeHtml(role?.title ?? "Role")} &middot; Generated ${new Date().toLocaleDateString()}</div>

  ${report?.recommendation ? `<span class="badge ${report.recommendation === "Strong Fit" ? "strong" : report.recommendation === "Maybe" ? "maybe" : "low"}">${escapeHtml(String(report.recommendation))}</span>` : ""}

  <h2>Scores</h2>
  <div class="scores">
    ${atsEvaluation ? `<div class="score"><div class="score-val">${atsEvaluation.score}</div><div class="score-label">ATS</div></div>` : ""}
    ${interviewEvaluation ? `<div class="score"><div class="score-val">${interviewEvaluation.overallScore}</div><div class="score-label">Interview</div></div>` : ""}
    ${interview?.communicationScore != null ? `<div class="score"><div class="score-val">${interview.communicationScore}</div><div class="score-label">Communication</div></div>` : ""}
    ${interview?.skillDepthScore != null ? `<div class="score"><div class="score-val">${interview.skillDepthScore}</div><div class="score-label">Skill Depth</div></div>` : ""}
    ${interview?.roleFitScore != null ? `<div class="score"><div class="score-val">${interview.roleFitScore}</div><div class="score-label">Role Fit</div></div>` : ""}
  </div>

  ${ats?.reasoning ? `<h2>ATS Analysis</h2><div class="section"><p>${escapeHtml(ats.reasoning)}</p></div>` : ""}

  ${interview?.reasoning ? `<h2>Interview Analysis</h2><div class="section"><p>${escapeHtml(interview.reasoning)}</p></div>` : ""}

  ${interview?.strengths?.length ? `<h2>Strengths</h2><ul>${interview.strengths.map((s: string) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>` : ""}

  ${interview?.concerns?.length ? `<h2>Concerns</h2><ul>${interview.concerns.map((c: string) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>` : ""}

  ${interview?.bestAnswer ? `<h2>Best Answer</h2><div class="section"><p>${escapeHtml(interview.bestAnswer)}</p></div>` : ""}
  ${interview?.weakestAnswer ? `<h2>Weakest Answer</h2><div class="section"><p>${escapeHtml(interview.weakestAnswer)}</p></div>` : ""}

  ${Array.isArray(reportData?.strengths) && (reportData!.strengths as string[]).length ? `<h2>Final Summary — Strengths</h2><ul>${(reportData!.strengths as string[]).map((s: string) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>` : ""}
  ${Array.isArray(reportData?.concerns) && (reportData!.concerns as string[]).length ? `<h2>Final Summary — Concerns</h2><ul>${(reportData!.concerns as string[]).map((c: string) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>` : ""}

  <div style="margin-top: 24px; color: #94a3b8; font-size: 10px;">
    Aperture Recruiting &middot; Confidential
  </div>
</body>
</html>`;

  try {
    const chromium = await import("@sparticuz/chromium").then((m) => m.default);
    const { chromium: playwright } = await import("playwright-core");

    const browser = await playwright.launch({
      args: chromium.args,
      executablePath: await chromium.executablePath(),
      headless: true,
    });

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle" });
    const pdfBuffer = await page.pdf({ format: "A4", printBackground: true });
    await browser.close();

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="report-${applicationId}.pdf"`,
      },
    });
  } catch {
    return new NextResponse(html, {
      headers: { "Content-Type": "text/html" },
    });
  }
}

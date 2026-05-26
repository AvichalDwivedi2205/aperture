"use client";

import { use } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import type { AtsEvaluation, InterviewEvaluation } from "@/convex/llmSchemas";
import Link from "next/link";
import { C, R } from "@/lib/design-tokens";
import { Icon, Card, Btn, ScoreBar, SectionHeader, RecBadge } from "@/components/ui";
import { useConvexAuthReady } from "@/lib/useConvexAuthReady";

type ApplicationStatus = Doc<"applications">["status"];

export default function ReportPage({ params }: { params: Promise<{ applicationId: string }> }) {
  const { applicationId } = use(params);
  const appId = applicationId as Id<"applications">;
  const { isAuthReady } = useConvexAuthReady();
  const profile = useQuery(
    api.candidateProfile.getCandidateProfile,
    isAuthReady ? { applicationId: appId } : "skip"
  );
  const updateStatus = useMutation(api.applications.updateApplicationStatus);

  if (profile === undefined) return <p style={{ padding: 32, color: C.textTer }}>Loading...</p>;
  if (!profile) return <p style={{ padding: 32, color: C.textTer }}>Report not found.</p>;

  const { application, candidate, role, atsEvaluation, interviewEvaluation, report } = profile;
  const reportData = report?.report as Record<string, unknown> | undefined;
  const atsData = atsEvaluation?.evaluation as AtsEvaluation | undefined;
  const interviewData = interviewEvaluation?.evaluation as InterviewEvaluation | undefined;

  const handleAction = async (status: ApplicationStatus) => {
    await updateStatus({ applicationId: appId, status });
  };

  return (
    <div style={{ padding: 32, maxWidth: 900, margin: '0 auto', animation: 'fadeIn 0.3s ease' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <Link href={`/candidates/${applicationId}`} style={{ padding: 4, borderRadius: R.md, display: 'flex', textDecoration: 'none' }}>
          <Icon name="arrow-left" size={18} color={C.textTer} />
        </Link>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: C.text, letterSpacing: '-0.02em' }}>
            {candidate?.name ?? "Candidate"} — Report
          </h1>
          <p style={{ fontSize: 13, color: C.textTer, marginTop: 2 }}>{role?.title ?? "Role"}</p>
        </div>
        {report?.recommendation && <RecBadge rec={String(report.recommendation)} />}
      </div>

      <Card style={{ marginBottom: 16 }}>
        <SectionHeader title="Scores" style={{ marginBottom: 16 }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 16 }}>
          {atsEvaluation?.score != null && <ScoreDisplay score={atsEvaluation.score} label="ATS" />}
          {interviewEvaluation?.overallScore != null && (
            <>
              <ScoreDisplay score={interviewEvaluation.overallScore} label="Overall" />
              {interviewData?.communicationScore != null && <ScoreDisplay score={interviewData.communicationScore} label="Communication" />}
              {interviewData?.skillDepthScore != null && <ScoreDisplay score={interviewData.skillDepthScore} label="Skill Depth" />}
              {interviewData?.roleFitScore != null && <ScoreDisplay score={interviewData.roleFitScore} label="Role Fit" />}
              {interviewData?.resumeConsistencyScore != null && <ScoreDisplay score={interviewData.resumeConsistencyScore} label="Consistency" />}
            </>
          )}
        </div>
      </Card>

      {atsData && (
        <Card style={{ marginBottom: 16 }}>
          <SectionHeader title="ATS Analysis" style={{ marginBottom: 8 }} />
          <p style={{ fontSize: 13, color: C.textSec, whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{atsData.reasoning}</p>
          {atsData.concerns?.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: C.amberDark, marginBottom: 8 }}>CONCERNS</div>
              {(atsData.concerns as string[]).map((c: string, i: number) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: C.textSec, marginBottom: 6 }}>
                  <Icon name="alert-tri" size={14} color={C.amber} style={{ marginTop: 2 }} />{c}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {interviewData && (
        <Card style={{ marginBottom: 16 }}>
          <SectionHeader title="Interview Analysis" style={{ marginBottom: 8 }} />
          <p style={{ fontSize: 13, color: C.textSec, whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{interviewData.reasoning}</p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 16 }}>
            {interviewData.strengths?.length > 0 && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: C.greenDark, marginBottom: 8 }}>STRENGTHS</div>
                {interviewData.strengths.map((s: string, i: number) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '8px 12px', borderRadius: R.md, background: C.greenLight, marginBottom: 6 }}>
                    <Icon name="check" size={14} color={C.greenDark} style={{ marginTop: 2 }} />
                    <span style={{ fontSize: 13, color: C.text, lineHeight: 1.5 }}>{s}</span>
                  </div>
                ))}
              </div>
            )}
            {interviewData.concerns?.length > 0 && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: C.amberDark, marginBottom: 8 }}>CONCERNS</div>
                {interviewData.concerns.map((c: string, i: number) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '8px 12px', borderRadius: R.md, background: C.amberLight, marginBottom: 6 }}>
                    <Icon name="alert-tri" size={14} color={C.amberDark} style={{ marginTop: 2 }} />
                    <span style={{ fontSize: 13, color: C.text, lineHeight: 1.5 }}>{c}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {interviewData.bestAnswer && (
            <div style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <div style={{ width: 24, height: 24, borderRadius: R.pill, background: C.greenLight, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="trending-up" size={12} color={C.greenDark} />
                </div>
                <span style={{ fontSize: 13, fontWeight: 600, color: C.text }}>Best Answer</span>
              </div>
              <p style={{ fontSize: 13, color: C.textSec, lineHeight: 1.6 }}>{interviewData.bestAnswer}</p>
            </div>
          )}
          {interviewData.weakestAnswer && (
            <div style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <div style={{ width: 24, height: 24, borderRadius: R.pill, background: C.amberLight, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="alert-tri" size={12} color={C.amberDark} />
                </div>
                <span style={{ fontSize: 13, fontWeight: 600, color: C.text }}>Weakest Answer</span>
              </div>
              <p style={{ fontSize: 13, color: C.textSec, lineHeight: 1.6 }}>{interviewData.weakestAnswer}</p>
            </div>
          )}
        </Card>
      )}

      {((atsData?.claimsNeedingVerification?.length ?? 0) > 0 || (interviewData?.claimsNeedingVerification?.length ?? 0) > 0) && (
        <Card style={{ marginBottom: 16 }}>
          <SectionHeader title="Claims to Verify" style={{ marginBottom: 10 }} />
          {[...(atsData?.claimsNeedingVerification ?? []), ...(interviewData?.claimsNeedingVerification ?? [])].map((c: string, i: number) => (
            <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 14px', borderRadius: R.md, background: C.purpleLight, border: `1px solid ${C.purple}20`, marginBottom: 6 }}>
              <Icon name="eye" size={14} color={C.purpleDark} style={{ marginTop: 2, flexShrink: 0 }} />
              <span style={{ fontSize: 13, color: C.text, lineHeight: 1.5 }}>{c}</span>
            </div>
          ))}
        </Card>
      )}

      {reportData && (
        <Card style={{ marginBottom: 16 }}>
          <SectionHeader title="Final Summary" style={{ marginBottom: 10 }} />
          {Array.isArray(reportData.strengths) && reportData.strengths.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: C.greenDark, marginBottom: 6 }}>STRENGTHS</div>
              {(reportData.strengths as string[]).map((s: string, i: number) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: C.textSec, marginBottom: 4, lineHeight: 1.5 }}>
                  <Icon name="check" size={14} color={C.green} style={{ marginTop: 2 }} />{s}
                </div>
              ))}
            </div>
          )}
          {Array.isArray(reportData.concerns) && reportData.concerns.length > 0 && (
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: C.amberDark, marginBottom: 6 }}>CONCERNS</div>
              {(reportData.concerns as string[]).map((c: string, i: number) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: C.textSec, marginBottom: 4, lineHeight: 1.5 }}>
                  <Icon name="alert-tri" size={14} color={C.amber} style={{ marginTop: 2 }} />{c}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <Card style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <a href={`/api/reports/${applicationId}/pdf`} target="_blank" style={{ textDecoration: 'none' }}>
          <Btn variant="secondary" icon="download">Download PDF</Btn>
        </a>
        <Btn variant="secondary" icon="x" onClick={() => handleAction("Rejected")}>Reject</Btn>
        <Btn variant="secondary" icon="alert-tri" onClick={() => handleAction("Reviewed")}>Maybe</Btn>
        <Btn variant="primary" icon="chevron-right" onClick={() => handleAction("Moved Forward")}>Move Forward</Btn>
      </Card>
    </div>
  );
}

function ScoreDisplay({ score, label }: { score: number; label: string }) {
  const color = score >= 75 ? C.green : score >= 55 ? C.amber : C.red;
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 28, fontWeight: 700, color, letterSpacing: '-0.03em' }}>{score}</div>
      <div style={{ fontSize: 11, color: C.textTer, marginTop: 2 }}>{label}</div>
    </div>
  );
}

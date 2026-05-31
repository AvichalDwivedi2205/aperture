"use client";

import { use, useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import type { AtsEvaluation, InterviewEvaluation } from "@/convex/llmSchemas";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useConvexAuthReady } from "@/lib/useConvexAuthReady";
import { LlmJobBanner, type LlmJobIssue } from "@/components/LlmJobBanner";
import { C, R, STAGES } from "@/lib/design-tokens";
import {
  Icon,
  Avatar,
  Card,
  Btn,
  StageBadge,
  ScoreBadge,
  RecBadge,
  ScoreBar,
  SectionHeader,
  Tag,
} from "@/components/ui";

// ─── Tab types ───────────────────────────────────────────────────────────────
type Tab = "overview" | "ats" | "interview" | "final-round" | "actions";
type ApplicationStatus = Doc<"applications">["status"];

// ─── Page ────────────────────────────────────────────────────────────────────
export default function CandidateProfilePage({
  params,
}: {
  params: Promise<{ applicationId: string }>;
}) {
  const { applicationId } = use(params);
  const appId = applicationId as Id<"applications">;
  const { isAuthReady } = useConvexAuthReady();

  const profile = useQuery(
    api.candidateProfile.getCandidateProfile,
    isAuthReady ? { applicationId: appId } : "skip"
  );
  const llmJobs = useQuery(
    api.llmJobs.getApplicationLlmJobs,
    isAuthReady ? { applicationId: appId } : "skip"
  );
  const updateStatus = useMutation(api.applications.updateApplicationStatus);
  const deleteApplication = useMutation(api.applications.deleteApplication);
  const retryLlmJobs = useMutation(api.llmJobs.retryJobsForApplication);
  const addNote = useMutation(api.candidateNotes.addNote);
  const router = useRouter();

  const [tab, setTab] = useState<Tab>("overview");
  const [noteText, setNoteText] = useState("");
  const [addingNote, setAddingNote] = useState(false);
  const [retryingJobs, setRetryingJobs] = useState(false);

  if (profile === undefined)
    return (
      <div style={{ padding: 40, color: C.textTer, fontSize: 14 }}>
        Loading…
      </div>
    );
  if (!profile)
    return (
      <div style={{ padding: 40, color: C.textTer, fontSize: 14 }}>
        Candidate not found.
      </div>
    );

  const {
    application,
    candidate,
    role,
    atsEvaluation,
    interviewEvaluation,
    report,
    notes,
    invite,
    interviewTurns,
    finalRoundAssignment,
    projectDossier,
    projectDossierQuestions,
    salesScenarios,
    finalHiringPacket,
    finalRoundEvidence,
    finalRoundIntegrityEvents,
  } = profile;
  const atsData = atsEvaluation?.evaluation as AtsEvaluation | undefined;
  const ivData = interviewEvaluation?.evaluation as InterviewEvaluation | undefined;

  const handleStatus = async (status: ApplicationStatus) => {
    await updateStatus({ applicationId: appId, status });
  };

  const handleAddNote = async () => {
    if (!noteText.trim()) return;
    setAddingNote(true);
    await addNote({ applicationId: appId, text: noteText.trim() });
    setNoteText("");
    setAddingNote(false);
  };

  const handleDelete = async () => {
    const name = candidate?.name ?? "this candidate";
    const ok = window.confirm(
      `Delete ${name}? This permanently removes their application, resume, interviews, and reports. Cannot be undone.`
    );
    if (!ok) return;
    await deleteApplication({ applicationId: appId });
    router.push(role ? `/roles/${role._id}` : "/roles");
  };

  const handleRetryLlmJobs = async (kind?: string) => {
    setRetryingJobs(true);
    try {
      await retryLlmJobs({ applicationId: appId, kind });
    } finally {
      setRetryingJobs(false);
    }
  };

  const recSource =
    interviewEvaluation?.recommendation ?? atsEvaluation?.recommendation ?? application.status;

  // ─── HEADER ──────────────────────────────────────────────────────────────
  return (
    <div style={{ background: C.bg, minHeight: "100vh" }}>
      {/* Top header card */}
      <div
        style={{
          background: C.surface,
          borderBottom: `1px solid ${C.border}`,
          padding: "20px 32px 0",
        }}
      >
        {/* Back link */}
        <Link
          href={`/roles/${application.roleId}`}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 13,
            color: C.textSec,
            textDecoration: "none",
            marginBottom: 16,
          }}
        >
          <Icon name="arrow-left" size={15} color={C.textSec} />
          Back to {role?.title ?? "Role"}
        </Link>

        {/* Name row */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <Avatar name={candidate?.name ?? "?"} size={52} />
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <h1
                  style={{
                    fontSize: 22,
                    fontWeight: 700,
                    color: C.text,
                    letterSpacing: "-0.02em",
                    margin: 0,
                  }}
                >
                  {candidate?.name ?? "Unknown Candidate"}
                </h1>
                <RecBadge rec={recSource} />
              </div>
              <p
                style={{ fontSize: 13, color: C.textSec, marginTop: 3 }}
              >
                {role?.title ?? "Unknown Role"}
              </p>
              {/* Contact info row */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 16,
                  marginTop: 8,
                }}
              >
                {application.location && (
                  <ContactPill icon="map-pin" label={application.location} />
                )}
                {candidate?.email && (
                  <ContactPill icon="mail" label={candidate.email} href={`mailto:${candidate.email}`} />
                )}
                {candidate?.phone && (
                  <ContactPill icon="phone" label={candidate.phone} href={`tel:${candidate.phone}`} />
                )}
                {candidate?.linkedinUrl && (
                  <ContactPill icon="link" label="LinkedIn" href={candidate.linkedinUrl} external />
                )}
                {candidate?.githubUrl && (
                  <ContactPill icon="link" label="GitHub" href={candidate.githubUrl} external />
                )}
              </div>
            </div>
          </div>

          {/* Score pills */}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <ScorePill label="ATS Score" value={atsEvaluation?.score ?? null} />
            <ScorePill label="Interview" value={interviewEvaluation?.overallScore ?? null} />
            <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: R.lg, background: C.bg, border: `1px solid ${C.border}` }}>
              <span style={{ fontSize: 11, color: C.textTer, fontWeight: 500 }}>STAGE</span>
              <StageBadge stage={application.status} small />
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div
          style={{
            display: "flex",
            gap: 0,
            marginTop: 20,
            borderTop: `1px solid ${C.border}`,
          }}
        >
          {(
            [
              { key: "overview", label: "Overview", icon: "user" },
              { key: "ats", label: "ATS Analysis", icon: "bar-chart" },
              { key: "interview", label: "Interview", icon: "mic" },
              { key: "final-round", label: "Final Round", icon: "award" },
              { key: "actions", label: "Actions", icon: "zap" },
            ] as { key: Tab; label: string; icon: string }[]
          ).map((t) => (
            <TabBtn
              key={t.key}
              active={tab === t.key}
              onClick={() => setTab(t.key)}
              icon={t.icon}
            >
              {t.label}
            </TabBtn>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div style={{ padding: "28px 32px", maxWidth: 1100 }}>
        {llmJobs && llmJobs.length > 0 && (
          <LlmJobBanner
            jobs={llmJobs}
            onRetry={(kind) => void handleRetryLlmJobs(kind)}
            retrying={retryingJobs}
          />
        )}
        {tab === "overview" && (
          <OverviewTab
            candidate={candidate}
            application={application}
            role={role}
            invite={invite}
          />
        )}
        {tab === "ats" && (
          <AtsTab atsEvaluation={atsEvaluation} atsData={atsData} />
        )}
        {tab === "interview" && (
          <InterviewTab
            interviewEvaluation={interviewEvaluation}
            ivData={ivData}
            interviewTurns={interviewTurns}
          />
        )}
        {tab === "final-round" && (
          <FinalRoundTab
            applicationId={appId}
            assignment={finalRoundAssignment}
            dossier={projectDossier}
            questions={projectDossierQuestions}
            scenarios={salesScenarios}
            packet={finalHiringPacket}
            evidence={finalRoundEvidence}
            integrityEvents={finalRoundIntegrityEvents}
          />
        )}
        {tab === "actions" && (
          <ActionsTab
            applicationId={appId}
            application={application}
            report={report}
            notes={notes}
            invite={invite}
            llmJobs={llmJobs ?? []}
            noteText={noteText}
            setNoteText={setNoteText}
            addingNote={addingNote}
            handleAddNote={handleAddNote}
            handleStatus={handleStatus}
            handleDelete={handleDelete}
            onRetryLlmJobs={(kind) => void handleRetryLlmJobs(kind)}
            retryingJobs={retryingJobs}
          />
        )}
      </div>
    </div>
  );
}

// ─── Overview Tab ─────────────────────────────────────────────────────────────
function OverviewTab({
  candidate,
  application,
  role,
  invite,
}: {
  candidate: Doc<"candidates"> | null;
  application: Doc<"applications">;
  role: Doc<"roles"> | null;
  invite: Doc<"interviewInvites"> | null;
}) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: 20 }}>
      {/* Left column */}
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <Card>
          <SectionHeader title="Candidate Info" />
          <div style={{ display: "grid", gap: 14 }}>
            <ProfileField label="Full Name" value={candidate?.name} />
            <ProfileField label="Email" value={candidate?.email} link href={`mailto:${candidate?.email}`} />
            <ProfileField label="Phone" value={candidate?.phone} link href={`tel:${candidate?.phone}`} />
            <ProfileField label="Location" value={application.location} />
            <ProfileField
              label="Availability"
              value={application.availability}
            />
            <ProfileField
              label="Applied"
              value={
                application.createdAt
                  ? new Date(application.createdAt).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })
                  : undefined
              }
            />
          </div>
        </Card>

        {/* Links card */}
        {(candidate?.linkedinUrl || candidate?.githubUrl || candidate?.portfolioUrl) && (
          <Card>
            <SectionHeader title="Links" />
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {candidate?.linkedinUrl && (
                <ExternalLink href={candidate.linkedinUrl} label="LinkedIn Profile" icon="link" />
              )}
              {candidate?.githubUrl && (
                <ExternalLink href={candidate.githubUrl} label="GitHub Profile" icon="link" />
              )}
              {candidate?.portfolioUrl && (
                <ExternalLink href={candidate.portfolioUrl} label="Portfolio" icon="external" />
              )}
            </div>
          </Card>
        )}
      </div>

      {/* Right column */}
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {/* Role applied to */}
        <Card>
          <SectionHeader title="Applied Role" />
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: R.lg,
                background: C.primaryLight,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="briefcase" size={18} color={C.primary} />
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>
                {role?.title ?? "Unknown Role"}
              </div>
              <div style={{ fontSize: 12, color: C.textSec, marginTop: 2 }}>
                {application.location ?? "Location not specified"}
              </div>
            </div>
          </div>
        </Card>

        {/* Pipeline stage */}
        <Card>
          <SectionHeader title="Pipeline Stage" />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {STAGES.map((stage) => {
              const isActive = stage.key === application.status;
              return (
                <div
                  key={stage.key}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "8px 12px",
                    borderRadius: R.md,
                    background: isActive ? stage.color + "14" : "transparent",
                    border: `1px solid ${isActive ? stage.color + "30" : "transparent"}`,
                  }}
                >
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: isActive ? stage.color : C.borderLight,
                      flexShrink: 0,
                    }}
                  />
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: isActive ? 600 : 400,
                      color: isActive ? stage.color : C.textTer,
                    }}
                  >
                    {stage.label}
                  </span>
                  {isActive && (
                    <Icon name="check" size={14} color={stage.color} style={{ marginLeft: "auto" }} />
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        {/* Invite status if present */}
        {invite && (
          <Card>
            <SectionHeader title="Interview Invite" />
            <div style={{ display: "grid", gap: 10 }}>
              <ProfileField label="Status" value={invite.status} />
              <ProfileField
                label="Expires"
                value={new Date(invite.expiresAt).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              />
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

// ─── ATS Tab ──────────────────────────────────────────────────────────────────
function AtsTab({
  atsEvaluation,
  atsData,
}: {
  atsEvaluation: Doc<"atsEvaluations"> | null;
  atsData: AtsEvaluation | undefined;
}) {
  if (!atsEvaluation)
    return (
      <EmptySection
        icon="bar-chart"
        title="No ATS evaluation yet"
        desc="ATS screening results will appear here after the resume is processed."
      />
    );

  const score = atsEvaluation.score ?? 0;
  const scoreColor = score >= 80 ? C.green : score >= 60 ? C.amber : C.red;

  // Build breakdown bars from whatever keys exist
  const breakdown: { label: string; key: keyof AtsEvaluation }[] = [
    { label: "Skill Match", key: "skillMatchScore" },
    { label: "Experience", key: "experienceScore" },
    { label: "Education", key: "educationScore" },
    { label: "Role Fit", key: "roleFitScore" },
    { label: "Keywords", key: "keywordScore" },
  ];

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
      {/* Left: overall + breakdown */}
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <Card>
          <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 24 }}>
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: "50%",
                background: scoreColor + "14",
                border: `3px solid ${scoreColor}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  fontSize: 26,
                  fontWeight: 800,
                  color: scoreColor,
                  letterSpacing: "-0.04em",
                }}
              >
                {score}
              </span>
            </div>
            <div>
              <div style={{ fontSize: 17, fontWeight: 600, color: C.text }}>
                ATS Score
              </div>
              <RecBadge rec={atsEvaluation.recommendation} />
            </div>
          </div>

          {/* Score bars */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {breakdown
              .filter((b) => atsData?.[b.key] != null)
              .map((b) => (
                <ScoreBar key={b.key} label={b.label} value={atsData![b.key] as number} />
              ))}
            {/* If none of the specific keys exist, show the overall bar */}
            {breakdown.every((b) => atsData?.[b.key] == null) && (
              <ScoreBar label="Overall Score" value={score} color={scoreColor} />
            )}
          </div>
        </Card>
      </div>

      {/* Right: matched skills / missing / concerns */}
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {/* Matched skills */}
        {(atsData?.matchedSkills?.length ?? 0) > 0 && (
          <Card>
            <SectionHeader title="Matched Skills" />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {atsData!.matchedSkills.map((s, i) => (
                <Tag key={i} active>
                  {s}
                </Tag>
              ))}
            </div>
          </Card>
        )}

        {/* Missing must-haves */}
        {(atsData?.missingMustHaves?.length ?? 0) > 0 && (
          <Card>
            <SectionHeader title="Missing Must-Haves" />
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {atsData!.missingMustHaves.map((m, i) => (
                <ListItem key={i} text={m} color={C.red} icon="x" />
              ))}
            </div>
          </Card>
        )}

        {/* Concerns */}
        {(atsData?.concerns?.length ?? 0) > 0 && (
          <Card>
            <SectionHeader title="Concerns" />
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {atsData!.concerns.map((c, i) => (
                <ListItem key={i} text={c} color={C.amber} icon="alert-tri" />
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

// ─── Interview Tab ────────────────────────────────────────────────────────────
function InterviewTab({
  interviewEvaluation,
  ivData,
  interviewTurns,
}: {
  interviewEvaluation: Doc<"interviewEvaluations"> | null;
  ivData: InterviewEvaluation | undefined;
  interviewTurns: Doc<"interviewTurns">[];
}) {
  if (!interviewEvaluation)
    return (
      <EmptySection
        icon="mic"
        title="No interview evaluation yet"
        desc="Interview results will appear here once the candidate completes their interview."
      />
    );

  const score = interviewEvaluation.overallScore ?? 0;
  const scoreColor = score >= 80 ? C.green : score >= 60 ? C.amber : C.red;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Card>
        <SectionHeader title="Screening Interview Summary" />
        <p style={{ fontSize: 12, color: C.textTer, margin: "0 0 10px" }}>
          Generated from LiveKit screening transcript and structured interview evidence.
        </p>
        <p style={{ fontSize: 13, color: C.textSec, lineHeight: 1.7, margin: 0 }}>
          {ivData?.reasoning ?? "Screening evaluation completed. Review evidence pointers below."}
        </p>
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
      {/* Left: score + breakdown bars */}
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <Card>
          <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 24 }}>
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: "50%",
                background: scoreColor + "14",
                border: `3px solid ${scoreColor}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  fontSize: 26,
                  fontWeight: 800,
                  color: scoreColor,
                  letterSpacing: "-0.04em",
                }}
              >
                {score}
              </span>
            </div>
            <div>
              <div style={{ fontSize: 17, fontWeight: 600, color: C.text }}>
                Interview Score
              </div>
              <RecBadge rec={interviewEvaluation.recommendation} />
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {([
              { label: "Communication", key: "communicationScore" as keyof InterviewEvaluation },
              { label: "Skill Depth", key: "skillDepthScore" as keyof InterviewEvaluation },
              { label: "Role Fit", key: "roleFitScore" as keyof InterviewEvaluation },
              { label: "Problem Solving", key: "problemSolvingScore" as keyof InterviewEvaluation },
              { label: "Motivation", key: "motivationScore" as keyof InterviewEvaluation },
              { label: "Consistency", key: "consistencyScore" as keyof InterviewEvaluation },
            ])
              .filter((b) => ivData?.[b.key] != null)
              .map((b) => (
                <ScoreBar key={b.key} label={b.label} value={ivData![b.key] as number} />
              ))}
          </div>
        </Card>

        {(ivData?.claimsNeedingVerification?.length ?? 0) > 0 && (
          <Card>
            <SectionHeader title="Claims to Verify" />
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {ivData!.claimsNeedingVerification.map((claim, i) => (
                <ListItem key={i} text={claim} color={C.purple} icon="shield" />
              ))}
            </div>
          </Card>
        )}
      </div>

      {/* Right: strengths, concerns, best/worst */}
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {(ivData?.strengths?.length ?? 0) > 0 && (
          <Card>
            <SectionHeader title="Strengths" />
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {ivData!.strengths.map((s, i) => (
                <ListItem key={i} text={s} color={C.green} icon="check" />
              ))}
            </div>
          </Card>
        )}

        {(ivData?.concerns?.length ?? 0) > 0 && (
          <Card>
            <SectionHeader title="Concerns" />
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {ivData!.concerns.map((c, i) => (
                <ListItem key={i} text={c} color={C.amber} icon="alert-tri" />
              ))}
            </div>
          </Card>
        )}

        {ivData?.bestAnswer && (
          <Card>
            <SectionHeader title="Best Answer" />
            <p
              style={{
                fontSize: 13,
                color: C.textSec,
                lineHeight: 1.6,
                margin: 0,
                padding: "10px 14px",
                borderRadius: R.md,
                background: C.greenLight,
                borderLeft: `3px solid ${C.green}`,
              }}
            >
              {ivData.bestAnswer}
            </p>
          </Card>
        )}

        {ivData?.weakestAnswer && (
          <Card>
            <SectionHeader title="Weakest Answer" />
            <p
              style={{
                fontSize: 13,
                color: C.textSec,
                lineHeight: 1.6,
                margin: 0,
                padding: "10px 14px",
                borderRadius: R.md,
                background: C.amberLight,
                borderLeft: `3px solid ${C.amber}`,
              }}
            >
              {ivData.weakestAnswer}
            </p>
          </Card>
        )}
      </div>
      </div>

      {interviewTurns.length > 0 && (
        <Card>
          <SectionHeader title="Transcript Evidence" />
          <p style={{ fontSize: 12, color: C.textTer, margin: "0 0 14px" }}>
            LiveKit transcript excerpts used for screening analysis.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[...interviewTurns]
              .sort((a, b) => a.turnIndex - b.turnIndex)
              .slice(0, 8)
              .map((turn) => (
                <div
                  key={turn._id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "92px 1fr",
                    gap: 12,
                    padding: "11px 12px",
                    borderRadius: R.md,
                    background: turn.speaker === "candidate" ? C.primaryLight : C.bg,
                    border: `1px solid ${turn.speaker === "candidate" ? C.primaryMid : C.border}`,
                  }}
                >
                  <span style={{ fontSize: 11, fontWeight: 700, color: turn.speaker === "candidate" ? C.primary : C.textTer, textTransform: "uppercase" }}>
                    {turn.speaker === "candidate" ? "Candidate" : "Aperture AI"}
                  </span>
                  <span style={{ fontSize: 13, color: C.textSec, lineHeight: 1.6 }}>{turn.text}</span>
                </div>
              ))}
          </div>
        </Card>
      )}
    </div>
  );
}

// ─── Final Round Tab ──────────────────────────────────────────────────────────
function FinalRoundTab({
  applicationId,
  assignment,
  dossier,
  questions,
  scenarios,
  packet,
  evidence,
  integrityEvents,
}: {
  applicationId: Id<"applications">;
  assignment: Doc<"finalRoundAssignments"> | null;
  dossier: Doc<"projectDossiers"> | null;
  questions: Doc<"projectDossierQuestions">[];
  scenarios: Doc<"salesScenarios">[];
  packet: Doc<"finalHiringPackets"> | null;
  evidence: Doc<"finalRoundEvidence">[];
  integrityEvents: Doc<"finalRoundIntegrityEvents">[];
}) {
  if (!assignment) {
    return (
      <Card>
        <div style={{ textAlign: "center", padding: "42px 20px" }}>
          <Icon name="award" size={42} color={C.textMuted} />
          <h3 style={{ fontSize: 17, color: C.text, margin: "14px 0 6px" }}>No final round scheduled</h3>
          <p style={{ fontSize: 13, color: C.textTer, margin: "0 auto 18px", maxWidth: 520, lineHeight: 1.6 }}>
            Schedule Tech Project Defense or Sales AI Buyer Roleplay after ATS and screening interview.
          </p>
          <Link href={`/candidates/${applicationId}/final-round/schedule`} style={{ textDecoration: "none" }}>
            <Btn variant="primary" icon="award">Schedule Final Round</Btn>
          </Link>
        </div>
      </Card>
    );
  }

  const isTech = assignment.type === "tech";
  const dossierStrengths = dossier ? parseJsonList(dossier.strengthsJson) : [];
  const dossierRisks = dossier ? parseJsonList(dossier.risksJson) : [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Card>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 7 }}>
              <Icon name={isTech ? "file-text" : "users"} size={19} color={C.primary} />
              <h2 style={{ fontSize: 18, color: C.text, margin: 0 }}>
                {isTech ? "Tech Project Defense" : "Sales AI Buyer Roleplay"}
              </h2>
            </div>
            <p style={{ fontSize: 13, color: C.textSec, margin: 0 }}>
              {isTech
                ? "Candidate defends real project architecture, tradeoffs, failures, and production readiness."
                : "Candidate sells through realistic buyer personas, objections, and closing pressure."}
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Tag active>{humanizeStatus(assignment.status)}</Tag>
            {packet && (
              <Link href={`/final-rounds/${assignment._id}/packet`} style={{ textDecoration: "none" }}>
                <Btn variant="primary" size="sm" icon="file-text">Open Hiring Packet</Btn>
              </Link>
            )}
            {dossier && (
              <Link href={`/final-rounds/${assignment._id}/dossier`} style={{ textDecoration: "none" }}>
                <Btn variant="secondary" size="sm" icon="eye">Open Dossier</Btn>
              </Link>
            )}
          </div>
        </div>
        <div style={{ display: "flex", gap: 22, flexWrap: "wrap", marginTop: 18, paddingTop: 15, borderTop: `1px solid ${C.borderLight}` }}>
          <MiniMetric label="Round Type" value={isTech ? "Technical" : "Sales"} />
          <MiniMetric label="Deadline" value={new Date(assignment.deadlineAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} />
          <MiniMetric label="Duration" value={`${isTech ? assignment.techInterviewMinutes ?? 35 : assignment.salesSessionMinutes ?? 30} min`} />
          {packet && <MiniMetric label="Final Score" value={`${packet.overallScore}/100`} color={packet.overallScore >= 80 ? C.green : C.amber} />}
        </div>
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "1.25fr 0.75fr", gap: 20 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {isTech && dossier && (
            <Card>
              <SectionHeader title="Project Dossier" />
              <EvidenceBlock label="Project Summary" text={dossier.projectSummary} />
              <EvidenceBlock label="Architecture Summary" text={dossier.architectureSummary} />
              {questions.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <h4 style={{ fontSize: 13, color: C.text, margin: "0 0 9px" }}>Grounded Defense Questions</h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {questions.slice(0, 5).map((question) => (
                      <ListItem key={question._id} text={question.question} color={C.primary} icon="message" />
                    ))}
                  </div>
                </div>
              )}
            </Card>
          )}

          {!isTech && scenarios.length > 0 && (
            <Card>
              <SectionHeader title="AI Buyer Scenarios" />
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {scenarios.map((scenario) => (
                  <div key={scenario._id} style={{ padding: "12px 13px", border: `1px solid ${C.border}`, borderRadius: R.md, background: C.bg }}>
                    <div style={{ fontSize: 13, color: C.text, fontWeight: 600 }}>{scenario.title}</div>
                    <div style={{ fontSize: 12, color: C.textSec, marginTop: 5, lineHeight: 1.55 }}>{scenario.objective}</div>
                    <div style={{ fontSize: 12, color: C.primary, marginTop: 7 }}>Buyer opens: “{scenario.openingLine}”</div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {evidence.length > 0 && (
            <Card>
              <SectionHeader title="Evidence Trail" />
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {evidence.map((item) => (
                  <div key={item._id} style={{ padding: "11px 12px", borderRadius: R.md, background: C.bg, border: `1px solid ${C.border}` }}>
                    <div style={{ fontSize: 12, color: C.primary, fontWeight: 700, marginBottom: 4 }}>{item.label}</div>
                    <div style={{ fontSize: 13, color: C.textSec, lineHeight: 1.55 }}>{item.evidence}</div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {packet ? (
            <Card>
              <SectionHeader title="Final Hiring Packet" />
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 12 }}>
                <span style={{ fontSize: 34, fontWeight: 800, color: packet.overallScore >= 80 ? C.green : C.amber }}>{packet.overallScore}</span>
                <span style={{ fontSize: 12, color: C.textTer }}>/ 100</span>
              </div>
              <Tag active>{packet.recommendation}</Tag>
              <p style={{ fontSize: 13, color: C.textSec, lineHeight: 1.65, margin: "14px 0 0" }}>{packet.summary}</p>
              <div style={{ marginTop: 16 }}>
                <h4 style={{ fontSize: 13, color: C.text, margin: "0 0 9px" }}>Decision Rationale</h4>
                <p style={{ fontSize: 13, color: C.textSec, lineHeight: 1.6, margin: 0 }}>{packet.decisionRationale}</p>
              </div>
            </Card>
          ) : (
            <Card>
              <SectionHeader title="Final Hiring Packet" />
              <p style={{ fontSize: 13, color: C.textSec, lineHeight: 1.6, margin: 0 }}>
                Packet will appear after candidate completes final interview and evidence analysis finishes.
              </p>
            </Card>
          )}

          {dossierStrengths.length > 0 && (
            <Card>
              <SectionHeader title="Technical Strengths" />
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {dossierStrengths.map((item, index) => <ListItem key={index} text={item} color={C.green} icon="check" />)}
              </div>
            </Card>
          )}

          {(dossierRisks.length > 0 || integrityEvents.length > 0) && (
            <Card>
              <SectionHeader title="Risk Flags" />
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {dossierRisks.map((item, index) => <ListItem key={index} text={item} color={C.amber} icon="alert-tri" />)}
                {integrityEvents.map((event) => <ListItem key={event._id} text={event.detail ?? humanizeStatus(event.kind)} color={C.red} icon="shield" />)}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Actions Tab ──────────────────────────────────────────────────────────────
function ActionsTab({
  applicationId,
  application,
  report,
  notes,
  invite,
  llmJobs,
  noteText,
  setNoteText,
  addingNote,
  handleAddNote,
  handleStatus,
  handleDelete,
  onRetryLlmJobs,
  retryingJobs,
}: {
  applicationId: Id<"applications">;
  application: Doc<"applications">;
  report: Doc<"reports"> | null;
  notes: Doc<"candidateNotes">[];
  invite: Doc<"interviewInvites"> | null;
  llmJobs: LlmJobIssue[];
  noteText: string;
  setNoteText: (v: string) => void;
  addingNote: boolean;
  handleAddNote: () => void;
  handleStatus: (s: ApplicationStatus) => Promise<void>;
  handleDelete: () => Promise<void>;
  onRetryLlmJobs: (kind?: string) => void;
  retryingJobs: boolean;
}) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 20 }}>
      {/* Left: decision + quick actions */}
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {llmJobs.length > 0 && (
          <LlmJobBanner
            jobs={llmJobs}
            onRetry={onRetryLlmJobs}
            retrying={retryingJobs}
            compact
          />
        )}
        {/* Quick actions */}
        <Card>
          <SectionHeader title="Quick Actions" />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Link
              href={`/candidates/${applicationId}/final-round/schedule`}
              style={{ textDecoration: "none" }}
            >
              <ActionButton
                icon="award"
                label="Schedule Final Round"
                color={C.primary}
                onClick={() => {}}
              />
            </Link>
            <ActionButton
              icon="trending-up"
              label="Move Forward"
              color={C.green}
              onClick={() => handleStatus("Moved Forward")}
            />
            <ActionButton
              icon="x"
              label="Reject"
              color={C.red}
              onClick={() => handleStatus("Rejected")}
            />
            {invite && (
              <ActionButton
                icon="send"
                label="Resend Invite"
                color={C.primary}
                onClick={() => handleStatus("Interview Invited")}
              />
            )}
            {report && (
              <Link
                href={`/reports/${applicationId}`}
                style={{ textDecoration: "none" }}
              >
                <ActionButton
                  icon="file-text"
                  label="Download Report"
                  color={C.purple}
                  onClick={() => {}}
                />
              </Link>
            )}
            <ActionButton
              icon="trash"
              label="Delete Candidate"
              color={C.red}
              onClick={() => void handleDelete()}
            />
          </div>
        </Card>

        {/* Decision */}
        <Card>
          <SectionHeader title="Decision" />
          <p style={{ fontSize: 13, color: C.textSec, marginBottom: 16 }}>
            Current status:{" "}
            <strong style={{ color: C.text }}>{application.status}</strong>
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <DecisionOption
              label="Strong Fit"
              desc="Candidate exceeds expectations and is a top pick."
              color={C.green}
              icon="award"
              active={application.status === "Moved Forward"}
              onClick={() => handleStatus("Moved Forward")}
            />
            <DecisionOption
              label="Maybe"
              desc="Needs further review or has conditional concerns."
              color={C.amber}
              icon="alert-tri"
              active={application.status === "Reviewed"}
              onClick={() => handleStatus("Reviewed")}
            />
            <DecisionOption
              label="Low Priority"
              desc="Does not meet core requirements at this time."
              color={C.red}
              icon="x"
              active={application.status === "Rejected"}
              onClick={() => handleStatus("Rejected")}
            />
          </div>
        </Card>
      </div>

      {/* Right: notes */}
      <div>
        <Card style={{ height: "100%" }}>
          <SectionHeader title="Recruiter Notes" />

          {/* Existing notes */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
              maxHeight: 360,
              overflowY: "auto",
              marginBottom: 16,
            }}
          >
            {notes.length === 0 ? (
              <div
                style={{
                  padding: "24px 0",
                  textAlign: "center",
                  color: C.textTer,
                  fontSize: 13,
                }}
              >
                No notes yet. Add the first one below.
              </div>
            ) : (
              notes.map((note) => (
                <div
                  key={note._id}
                  style={{
                    padding: "10px 12px",
                    borderRadius: R.md,
                    background: C.bg,
                    border: `1px solid ${C.border}`,
                  }}
                >
                  <p
                    style={{
                      fontSize: 13,
                      color: C.text,
                      margin: 0,
                      lineHeight: 1.55,
                    }}
                  >
                    {note.text}
                  </p>
                  <p
                    style={{
                      fontSize: 11,
                      color: C.textTer,
                      margin: "6px 0 0",
                    }}
                  >
                    {new Date(note.createdAt).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Add note */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Add a note about this candidate…"
              rows={3}
              style={{
                width: "100%",
                border: `1px solid ${C.border}`,
                borderRadius: R.md,
                padding: "10px 12px",
                fontSize: 13,
                color: C.text,
                resize: "vertical",
                fontFamily: "inherit",
                outline: "none",
                background: C.surface,
                boxSizing: "border-box",
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  handleAddNote();
                }
              }}
            />
            <Btn
              variant="primary"
              icon="plus"
              onClick={handleAddNote}
              disabled={!noteText.trim() || addingNote}
            >
              {addingNote ? "Adding…" : "Add Note"}
            </Btn>
          </div>
        </Card>
      </div>
    </div>
  );
}

// ─── Small helper components ──────────────────────────────────────────────────

function parseJsonList(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function humanizeStatus(value: string) {
  return value.split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function MiniMetric({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div>
      <div style={{ fontSize: 12, color: C.textTer, marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 13, color: color ?? C.text, fontWeight: 600 }}>{value}</div>
    </div>
  );
}

function EvidenceBlock({ label, text }: { label: string; text: string }) {
  return (
    <div style={{ marginTop: 12 }}>
      <h4 style={{ fontSize: 13, color: C.text, margin: "0 0 5px" }}>{label}</h4>
      <p style={{ fontSize: 13, color: C.textSec, lineHeight: 1.65, margin: 0 }}>{text}</p>
    </div>
  );
}

function TabBtn({
  children,
  active,
  onClick,
  icon,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
  icon: string;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        padding: "12px 18px",
        fontSize: 13,
        fontWeight: active ? 600 : 500,
        color: active ? C.primary : C.textSec,
        background: "transparent",
        border: "none",
        borderBottom: `2px solid ${active ? C.primary : "transparent"}`,
        cursor: "pointer",
        fontFamily: "inherit",
        transition: "all 0.15s",
        marginBottom: -1,
      }}
    >
      <Icon name={icon} size={15} color={active ? C.primary : C.textTer} />
      {children}
    </button>
  );
}

function ContactPill({
  icon,
  label,
  href,
  external,
}: {
  icon: string;
  label: string;
  href?: string;
  external?: boolean;
}) {
  const inner = (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        fontSize: 12,
        color: href ? C.primary : C.textSec,
      }}
    >
      <Icon name={icon} size={13} color={href ? C.primary : C.textTer} />
      {label}
      {external && <Icon name="external" size={11} color={C.primary} />}
    </span>
  );
  if (!href) return inner;
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      style={{ textDecoration: "none" }}
    >
      {inner}
    </a>
  );
}

function ScorePill({ label, value }: { label: string; value: number | null }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "8px 14px",
        borderRadius: R.lg,
        background: C.bg,
        border: `1px solid ${C.border}`,
      }}
    >
      <span style={{ fontSize: 11, color: C.textTer, fontWeight: 500 }}>
        {label.toUpperCase()}
      </span>
      <ScoreBadge value={value} size="sm" />
    </div>
  );
}

function ProfileField({
  label,
  value,
  link,
  href,
}: {
  label: string;
  value?: string | null;
  link?: boolean;
  href?: string;
}) {
  if (!value) return null;
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "6px 0",
        borderBottom: `1px solid ${C.borderLight}`,
      }}
    >
      <span style={{ fontSize: 12, color: C.textTer, fontWeight: 500 }}>
        {label}
      </span>
      {link && href ? (
        <a
          href={href}
          style={{ fontSize: 13, color: C.primary, textDecoration: "none" }}
        >
          {value}
        </a>
      ) : (
        <span style={{ fontSize: 13, color: C.text, fontWeight: 500 }}>
          {value}
        </span>
      )}
    </div>
  );
}

function ExternalLink({
  href,
  label,
  icon,
}: {
  href: string;
  label: string;
  icon: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "10px 12px",
        borderRadius: R.md,
        background: C.bg,
        border: `1px solid ${C.border}`,
        textDecoration: "none",
        color: C.text,
        fontSize: 13,
        fontWeight: 500,
      }}
    >
      <Icon name={icon} size={15} color={C.primary} />
      {label}
      <Icon name="external" size={13} color={C.textTer} style={{ marginLeft: "auto" }} />
    </a>
  );
}

function ListItem({
  text,
  color,
  icon,
}: {
  text: string;
  color: string;
  icon: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 10,
        padding: "8px 10px",
        borderRadius: R.md,
        background: color + "0a",
        border: `1px solid ${color}20`,
      }}
    >
      <Icon name={icon} size={14} color={color} style={{ marginTop: 1, flexShrink: 0 }} />
      <span style={{ fontSize: 13, color: C.text, lineHeight: 1.5 }}>{text}</span>
    </div>
  );
}

function ActionButton({
  icon,
  label,
  color,
  onClick,
}: {
  icon: string;
  label: string;
  color: string;
  onClick: () => void;
}) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        padding: "16px 12px",
        borderRadius: R.lg,
        background: hov ? color + "14" : C.bg,
        border: `1px solid ${hov ? color + "40" : C.border}`,
        cursor: "pointer",
        transition: "all 0.15s",
        fontFamily: "inherit",
      }}
    >
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: "50%",
          background: color + "14",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={18} color={color} />
      </div>
      <span style={{ fontSize: 12, fontWeight: 500, color: C.text }}>
        {label}
      </span>
    </button>
  );
}

function DecisionOption({
  label,
  desc,
  color,
  icon,
  active,
  onClick,
}: {
  label: string;
  desc: string;
  color: string;
  icon: string;
  active: boolean;
  onClick: () => void;
}) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "14px 16px",
        borderRadius: R.lg,
        background: active ? color + "0f" : hov ? C.bg : C.surface,
        border: `1.5px solid ${active ? color + "50" : hov ? color + "20" : C.border}`,
        cursor: "pointer",
        transition: "all 0.15s",
        fontFamily: "inherit",
        textAlign: "left",
        width: "100%",
      }}
    >
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: "50%",
          background: active ? color + "20" : color + "10",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon name={icon} size={17} color={color} />
      </div>
      <div style={{ flex: 1 }}>
        <div
          style={{
            fontSize: 14,
            fontWeight: active ? 700 : 500,
            color: active ? color : C.text,
          }}
        >
          {label}
        </div>
        <div style={{ fontSize: 12, color: C.textSec, marginTop: 2 }}>
          {desc}
        </div>
      </div>
      {active && <Icon name="check" size={16} color={color} />}
    </button>
  );
}

function EmptySection({
  icon,
  title,
  desc,
}: {
  icon: string;
  title: string;
  desc: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 64,
        gap: 12,
        color: C.textTer,
      }}
    >
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: "50%",
          background: C.borderLight,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={28} color={C.textMuted} />
      </div>
      <div
        style={{ fontSize: 16, fontWeight: 600, color: C.textSec }}
      >
        {title}
      </div>
      <div style={{ fontSize: 13, color: C.textTer, maxWidth: 320, textAlign: "center" }}>
        {desc}
      </div>
    </div>
  );
}

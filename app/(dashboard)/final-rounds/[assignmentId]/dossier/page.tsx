"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useConvexAuthReady } from "@/lib/useConvexAuthReady";
import { Btn, Card, Icon, Tag } from "@/components/ui";
import { C, R } from "@/lib/design-tokens";

function parseList(value?: string) {
  try { return JSON.parse(value || "[]") as string[]; } catch { return []; }
}

export default function FinalRoundDossierPage({ params }: { params: Promise<{ assignmentId: string }> }) {
  const { assignmentId } = use(params);
  const id = assignmentId as Id<"finalRoundAssignments">;
  const { isAuthReady } = useConvexAuthReady();
  const data = useQuery(api.finalRounds.getAssignment, isAuthReady ? { assignmentId: id } : "skip");
  const sendDefenseInvite = useMutation(api.finalRounds.sendDefenseInvite);
  const [inviteLink, setInviteLink] = useState("");
  const [error, setError] = useState("");
  if (!data) return <div style={{ padding: 32, color: C.textTer }}>{data === undefined ? "Loading..." : "Final round not found."}</div>;
  const { assignment, candidate, role, dossier, questions, scenarios, submission } = data;
  const sendInvite = async () => {
    try { setInviteLink((await sendDefenseInvite({ assignmentId: id })).link); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not send invite"); }
  };
  return (
    <div style={{ padding: 28, maxWidth: 1080 }}>
      <Link href={`/candidates/${assignment.applicationId}`} style={{ color: C.textSec, fontSize: 13, textDecoration: "none" }}>← Back to candidate</Link>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "start", marginTop: 14 }}>
        <div><Tag>{assignment.type === "tech" ? "Tech Project Defense" : "Sales / BD Roleplay"}</Tag><h1 style={{ margin: "10px 0 5px", color: C.text, fontSize: 25 }}>{candidate?.name} · {role?.title}</h1><p style={{ margin: 0, color: C.textSec, fontSize: 13 }}>Status: <strong>{assignment.status.replaceAll("_", " ")}</strong></p></div>
        {assignment.status === "packet_ready" && <Link href={`/final-rounds/${assignmentId}/packet`}><Btn variant="primary" icon="file-text">View hiring packet</Btn></Link>}
      </div>
      {assignment.type === "sales" ? (
        <Card style={{ marginTop: 20 }}><h2 style={title}>Generated sales scenarios</h2>{scenarios.length ? scenarios.map((scenario) => <div key={scenario._id} style={row}><strong>{scenario.scenarioIndex + 1}. {scenario.title}</strong><span>{scenario.personaKey} · {scenario.objective}</span></div>) : <p style={copy}>OpenAI is generating the three persona scenarios...</p>}</Card>
      ) : (
        <>
          <Card style={{ marginTop: 20 }}><h2 style={title}>Candidate materials</h2>{submission ? <div style={{ display: "grid", gap: 7, color: C.textSec, fontSize: 13 }}><span>Demo: <a href={submission.demoVideoUrl} target="_blank">{submission.demoVideoUrl}</a></span><span>Document: {submission.implementationDocName}</span>{submission.liveProductUrl && <span>Live product: <a href={submission.liveProductUrl} target="_blank">{submission.liveProductUrl}</a></span>}</div> : <p style={copy}>Waiting for candidate submission.</p>}</Card>
          {dossier ? <>
            <Card style={{ marginTop: 16 }}><h2 style={title}>Project Dossier</h2><h3 style={subtitle}>Project summary</h3><p style={copy}>{dossier.projectSummary}</p><h3 style={subtitle}>Architecture summary</h3><p style={copy}>{dossier.architectureSummary}</p></Card>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 14, marginTop: 14 }}>
              <ListCard title="Technical strengths" items={parseList(dossier.strengthsJson)} color={C.greenDark} />
              <ListCard title="Weaknesses or missing depth" items={parseList(dossier.weaknessesJson)} color={C.amberDark} />
              <ListCard title="Risk flags" items={parseList(dossier.risksJson)} color={C.redDark} />
              <ListCard title="Areas to probe" items={parseList(dossier.probeAreasJson)} color={C.primaryDark} />
            </div>
            <Card style={{ marginTop: 14 }}><h2 style={title}>Grounded project-defense questions</h2>{questions.map((question) => <div key={question._id} style={row}><strong>{question.questionIndex + 1}. {question.question}</strong><span>{question.probeArea}</span></div>)}</Card>
            <div style={{ marginTop: 16 }}><Btn variant="primary" icon="send" onClick={sendInvite}>Send final interview</Btn></div>
          </> : <Card style={{ marginTop: 16 }}><p style={copy}><Icon name="clock" size={15} /> {submission ? "OpenRouter and OpenAI are building the Project Dossier..." : "Dossier appears after candidate submission."}</p></Card>}
        </>
      )}
      {inviteLink && <Card style={{ marginTop: 14, background: C.greenLight }}><strong style={{ color: C.greenDark, fontSize: 13 }}>Final interview invite ready</strong><div style={{ marginTop: 8, wordBreak: "break-all", color: C.textSec, fontSize: 12 }}>{inviteLink}</div><Btn style={{ marginTop: 10 }} size="sm" icon="copy" onClick={() => void navigator.clipboard.writeText(inviteLink)}>Copy link</Btn></Card>}
      {error && <p style={{ color: C.redDark, fontSize: 13 }}>{error}</p>}
    </div>
  );
}

function ListCard({ title: heading, items, color }: { title: string; items: string[]; color: string }) { return <Card><h2 style={{ ...title, color }}>{heading}</h2>{items.map((item) => <div key={item} style={{ display: "flex", gap: 7, color: C.textSec, fontSize: 13, marginTop: 7 }}><span style={{ color }}>•</span>{item}</div>)}</Card>; }
const title = { margin: "0 0 10px", color: C.text, fontSize: 15 };
const subtitle = { margin: "14px 0 4px", color: C.text, fontSize: 13 };
const copy = { margin: 0, color: C.textSec, fontSize: 13, lineHeight: 1.7 };
const row = { display: "grid", gap: 3, padding: "11px 0", borderBottom: `1px solid ${C.borderLight}`, color: C.text, fontSize: 13 };

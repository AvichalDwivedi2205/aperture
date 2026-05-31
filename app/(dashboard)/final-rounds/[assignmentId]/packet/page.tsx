"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useConvexAuthReady } from "@/lib/useConvexAuthReady";
import { Card, RecBadge, ScoreBar, Tag } from "@/components/ui";
import { C } from "@/lib/design-tokens";

function parse<T>(value?: string, fallback = [] as unknown as T): T {
  try { return JSON.parse(value || "") as T; } catch { return fallback; }
}

export default function FinalHiringPacketPage({ params }: { params: Promise<{ assignmentId: string }> }) {
  const { assignmentId } = use(params);
  const id = assignmentId as Id<"finalRoundAssignments">;
  const { isAuthReady } = useConvexAuthReady();
  const data = useQuery(api.finalRounds.getAssignment, isAuthReady ? { assignmentId: id } : "skip");
  if (!data) return <div style={{ padding: 32, color: C.textTer }}>{data === undefined ? "Loading..." : "Packet not found."}</div>;
  const { packet, candidate, role, evidence, integrityEvents } = data;
  if (!packet) return <div style={{ padding: 32, color: C.textTer }}>Packet is still generating.</div>;
  const scores = parse<Record<string, number>>(packet.scoresJson, {});
  return (
    <div style={{ padding: 28, maxWidth: 1060 }}>
      <Link href={`/final-rounds/${assignmentId}/dossier`} style={{ color: C.textSec, fontSize: 13, textDecoration: "none" }}>← Back to final round</Link>
      <div style={{ marginTop: 15, display: "flex", justifyContent: "space-between", gap: 18 }}>
        <div><Tag>Evidence-backed final hiring packet</Tag><h1 style={{ margin: "10px 0 4px", color: C.text, fontSize: 25 }}>{candidate?.name} · {role?.title}</h1><p style={copy}>{packet.type === "tech" ? "Technical Project Defense" : "Sales / BD AI Buyer Roleplay"}</p></div>
        <div style={{ textAlign: "right" }}><div style={{ fontSize: 36, fontWeight: 800, color: packet.overallScore >= 75 ? C.greenDark : packet.overallScore >= 55 ? C.amberDark : C.redDark }}>{packet.overallScore}</div><RecBadge rec={packet.recommendation} /></div>
      </div>
      {packet.integrityReviewRequired && <Card style={{ marginTop: 18, borderColor: C.amber, background: C.amberLight }}><strong style={{ color: C.amberDark, fontSize: 13 }}>Integrity review required</strong><p style={copy}>{integrityEvents.length} camera or focus events recorded. Review separately. Scores were not automatically reduced.</p></Card>}
      <Card style={{ marginTop: 16 }}><h2 style={title}>Decision rationale</h2><p style={copy}>{packet.decisionRationale}</p></Card>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, .8fr)", gap: 14, marginTop: 14 }}>
        <Card><h2 style={title}>Scorecard</h2><div style={{ display: "grid", gap: 12 }}>{Object.entries(scores).map(([label, value]) => <ScoreBar key={label} label={label.replace(/([A-Z])/g, " $1")} value={value} />)}</div></Card>
        <Card><h2 style={title}>Summary</h2><p style={copy}>{packet.summary}</p></Card>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 14, marginTop: 14 }}>
        <List title="Strengths" values={parse(packet.strengthsJson)} color={C.greenDark} />
        <List title="Concerns" values={parse(packet.concernsJson)} color={C.amberDark} />
        <List title="Risk flags" values={parse(packet.riskFlagsJson)} color={C.redDark} />
      </div>
      <Card style={{ marginTop: 14 }}><h2 style={title}>Evidence ledger</h2>{evidence.length ? evidence.map((item) => <div key={item._id} style={row}><strong>{item.label}</strong><span>{item.source.replaceAll("_", " ")} · {item.evidence}</span></div>) : <p style={copy}>Evidence is included in the packet rationale and transcript analysis.</p>}</Card>
      <Card style={{ marginTop: 14 }}><h2 style={title}>Suggested human follow-up questions</h2>{parse<string[]>(packet.followUpQuestionsJson).map((item) => <div key={item} style={row}>{item}</div>)}</Card>
    </div>
  );
}

function List({ title: heading, values, color }: { title: string; values: string[]; color: string }) { return <Card><h2 style={{ ...title, color }}>{heading}</h2>{values.map((item) => <p key={item} style={{ ...copy, marginTop: 7 }}>• {item}</p>)}</Card>; }
const title = { margin: "0 0 10px", color: C.text, fontSize: 15 };
const copy = { margin: 0, color: C.textSec, fontSize: 13, lineHeight: 1.7 };
const row = { display: "grid", gap: 3, padding: "10px 0", borderBottom: `1px solid ${C.borderLight}`, color: C.textSec, fontSize: 13 };


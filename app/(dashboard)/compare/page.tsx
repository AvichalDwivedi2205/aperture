"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useConvexAuthReady } from "@/lib/useConvexAuthReady";
import { ScoreBadge, Tag } from "@/components/ui";
import { C, R } from "@/lib/design-tokens";

export default function CandidateComparisonPage() {
  const { isAuthReady } = useConvexAuthReady();
  const rows = useQuery(api.finalRounds.listComparison, isAuthReady ? {} : "skip");
  return (
    <div style={{ padding: 28 }}>
      <Tag>Decision workspace</Tag>
      <h1 style={{ margin: "10px 0 5px", fontSize: 25, color: C.text }}>Compare finalists</h1>
      <p style={{ margin: 0, color: C.textSec, fontSize: 13 }}>Only packet-ready finalists appear. Every recommendation is backed by final-round evidence.</p>
      <div style={{ marginTop: 18, overflowX: "auto", border: `1px solid ${C.border}`, borderRadius: R.lg, background: C.surface }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 960 }}>
          <thead><tr>{["Candidate", "Role", "ATS", "Screening", "Final round", "Final score", "Recommendation", "Risk flags", "Status"].map((heading) => <th key={heading} style={th}>{heading}</th>)}</tr></thead>
          <tbody>{rows?.map(({ assignment, candidate, role, application, packet }) => <tr key={assignment._id}>
            <td style={td}><Link href={`/final-rounds/${assignment._id}/packet`} style={{ color: C.primaryDark, fontWeight: 700, textDecoration: "none" }}>{candidate?.name}</Link></td>
            <td style={td}>{role?.title}</td><td style={td}><ScoreBadge value={application?.atsScore} size="sm" /></td><td style={td}><ScoreBadge value={application?.interviewScore} size="sm" /></td>
            <td style={td}>{assignment.type === "tech" ? "Tech defense" : "Sales roleplay"}</td><td style={td}><ScoreBadge value={packet?.overallScore} /></td><td style={td}>{packet?.recommendation}</td>
            <td style={td}>{parse(packet?.riskFlagsJson).length}</td><td style={td}>{assignment.status.replaceAll("_", " ")}</td>
          </tr>)}</tbody>
        </table>
        {rows?.length === 0 && <div style={{ padding: 34, textAlign: "center", color: C.textTer, fontSize: 13 }}>No packet-ready finalists yet.</div>}
      </div>
    </div>
  );
}

function parse(value?: string) { try { return JSON.parse(value || "[]") as string[]; } catch { return []; } }
const th = { padding: "11px 13px", textAlign: "left" as const, fontSize: 11, color: C.textTer, borderBottom: `1px solid ${C.border}`, textTransform: "uppercase" as const, letterSpacing: ".04em" };
const td = { padding: "13px", fontSize: 13, color: C.textSec, borderBottom: `1px solid ${C.borderLight}` };


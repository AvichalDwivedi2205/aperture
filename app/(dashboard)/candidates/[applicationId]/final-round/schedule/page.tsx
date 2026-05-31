"use client";

import { use, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useConvexAuthReady } from "@/lib/useConvexAuthReady";
import { Btn, Card, Icon } from "@/components/ui";
import { C, R } from "@/lib/design-tokens";

const PERSONAS = [
  ["busy-founder", "Busy Founder", "Impatient. Wants ROI fast."],
  ["skeptical-hr-head", "Skeptical HR Head", "Questions trust and accuracy."],
  ["cost-conscious-manager", "Cost-Conscious Manager", "Pushes hard on price."],
  ["friendly-non-committal", "Friendly but Non-Committal Buyer", "Polite. Avoids decisions."],
  ["technical-evaluator", "Technical Evaluator", "Asks integration and security questions."],
  ["aggressive-prospect", "Aggressive Prospect", "Challenges claims under pressure."],
] as const;

export default function ScheduleFinalRoundPage({ params }: { params: Promise<{ applicationId: string }> }) {
  const { applicationId } = use(params);
  const appId = applicationId as Id<"applications">;
  const { isAuthReady } = useConvexAuthReady();
  const profile = useQuery(api.candidateProfile.getCandidateProfile, isAuthReady ? { applicationId: appId } : "skip");
  const createAssignment = useMutation(api.finalRounds.createAssignment);
  const draftTechChallenge = useAction(api.finalRoundActions.draftTechChallenge);
  const [type, setType] = useState<"tech" | "sales">("tech");
  const [durationDays, setDurationDays] = useState(5);
  const [tech, setTech] = useState({ title: "", brief: "", criteria: "Technical depth, implementation ownership, tradeoffs, scalability, security, and production thinking.", minutes: 35 });
  const [sales, setSales] = useState({ product: "", summary: "", targetCustomer: "", buyerType: "HR leader", seniority: "SDR", motion: "cold call, discovery, objection handling", difficulty: "medium", focus: "discovery, objection handling, adaptability, closing", differentiators: "", pricing: "", competitors: "", objections: "" });
  const [personaKeys, setPersonaKeys] = useState<string[]>(["busy-founder", "skeptical-hr-head", "cost-conscious-manager"]);
  const [result, setResult] = useState<{ assignmentId: Id<"finalRoundAssignments">; link: string } | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [drafting, setDrafting] = useState(false);

  if (!profile) return <div style={{ padding: 40, color: C.textTer }}>{profile === undefined ? "Loading..." : "Candidate not found."}</div>;

  const togglePersona = (key: string) => {
    if (personaKeys.includes(key)) setPersonaKeys(personaKeys.filter((item) => item !== key));
    else if (personaKeys.length < 3) setPersonaKeys([...personaKeys, key]);
  };

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      const created = await createAssignment({
        applicationId: appId,
        type,
        durationDays,
        techInterviewMinutes: type === "tech" ? tech.minutes : undefined,
        challengeTitle: type === "tech" ? tech.title : undefined,
        challengeBrief: type === "tech" ? tech.brief : undefined,
        challengeEvaluationCriteria: type === "tech" ? tech.criteria : undefined,
        challengeSource: type === "tech" ? "manual" : undefined,
        salesProduct: type === "sales" ? sales.product : undefined,
        salesProductSummary: type === "sales" ? sales.summary : undefined,
        salesTargetCustomer: type === "sales" ? sales.targetCustomer : undefined,
        salesBuyerType: type === "sales" ? sales.buyerType : undefined,
        salesSeniority: type === "sales" ? sales.seniority : undefined,
        salesMotion: type === "sales" ? sales.motion : undefined,
        salesDifficulty: type === "sales" ? sales.difficulty : undefined,
        salesEvaluationFocus: type === "sales" ? sales.focus : undefined,
        salesDifferentiators: type === "sales" ? sales.differentiators : undefined,
        salesPricingNote: type === "sales" ? sales.pricing : undefined,
        salesCompetitors: type === "sales" ? sales.competitors : undefined,
        salesCommonObjections: type === "sales" ? sales.objections : undefined,
        salesPersonaKeysJson: type === "sales" ? JSON.stringify(personaKeys) : undefined,
      });
      setResult(created);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create final round");
    } finally {
      setSaving(false);
    }
  };

  const generateDraft = async () => {
    setDrafting(true);
    setError("");
    try {
      const draft = await draftTechChallenge({ applicationId: appId });
      setTech({ ...tech, title: draft.title, brief: draft.brief, criteria: draft.evaluationCriteria });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate challenge draft");
    } finally {
      setDrafting(false);
    }
  };

  if (result) {
    return (
      <Page>
        <Card style={{ maxWidth: 720 }}>
          <Icon name="check" color={C.greenDark} size={28} />
          <h1 style={heading}>Final-round invite created</h1>
          <p style={copy}>Send this signed link to {profile.candidate?.name}. The raw token is not stored in Convex.</p>
          <div style={{ margin: "18px 0", padding: 12, wordBreak: "break-all", borderRadius: R.md, background: C.bg, color: C.textSec, fontSize: 13 }}>{result.link}</div>
          <div style={{ display: "flex", gap: 10 }}><Btn variant="primary" icon="copy" onClick={() => void navigator.clipboard.writeText(result.link)}>Copy link</Btn><Link href={`/final-rounds/${result.assignmentId}/dossier`}><Btn variant="secondary">Open final round</Btn></Link></div>
        </Card>
      </Page>
    );
  }

  return (
    <Page>
      <Link href={`/candidates/${applicationId}`} style={{ color: C.textSec, textDecoration: "none", fontSize: 13 }}>← Back to {profile.candidate?.name}</Link>
      <h1 style={heading}>Schedule role-specific final round</h1>
      <p style={copy}>Runs only after ATS and the existing 10-minute screening interview.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12, marginTop: 20 }}>
        <Mode active={type === "tech"} icon="zap" title="Tech Project Defense" detail="Candidate defends a real project using demo video, implementation doc, and grounded AI interview." onClick={() => setType("tech")} />
        <Mode active={type === "sales"} icon="message" title="Sales / BD Buyer Roleplay" detail="Candidate sells to three realistic AI buyer personas with different voices and pressure patterns." onClick={() => setType("sales")} />
      </div>
      <Card style={{ marginTop: 16 }}>
        <Field label="Deadline in days"><input style={input} type="number" min={1} value={durationDays} onChange={(event) => setDurationDays(Number(event.target.value))} /></Field>
        {type === "tech" ? (
          <>
            <div style={{ marginBottom: 12 }}><Btn variant="secondary" size="sm" icon="zap" onClick={generateDraft} disabled={drafting}>{drafting ? "Drafting with OpenAI..." : "Generate editable AI challenge draft"}</Btn></div>
            <Field label="Challenge title"><input style={input} value={tech.title} onChange={(event) => setTech({ ...tech, title: event.target.value })} placeholder="Build and defend a production-minded product" /></Field>
            <Field label="Challenge brief"><textarea style={textarea} value={tech.brief} onChange={(event) => setTech({ ...tech, brief: event.target.value })} placeholder="Describe the project challenge, expected output, and company context." /></Field>
            <Field label="Evaluation criteria"><textarea style={textarea} value={tech.criteria} onChange={(event) => setTech({ ...tech, criteria: event.target.value })} /></Field>
            <Field label="Defense interview length"><select style={input} value={tech.minutes} onChange={(event) => setTech({ ...tech, minutes: Number(event.target.value) })}>{[30, 35, 40, 45].map((value) => <option key={value}>{value}</option>)}</select></Field>
          </>
        ) : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
              <Field label="Company / product"><input style={input} value={sales.product} onChange={(event) => setSales({ ...sales, product: event.target.value })} /></Field>
              <Field label="Target customer"><input style={input} value={sales.targetCustomer} onChange={(event) => setSales({ ...sales, targetCustomer: event.target.value })} /></Field>
              <Field label="Buyer type"><input style={input} value={sales.buyerType} onChange={(event) => setSales({ ...sales, buyerType: event.target.value })} /></Field>
              <Field label="Role seniority"><select style={input} value={sales.seniority} onChange={(event) => setSales({ ...sales, seniority: event.target.value })}>{["Sales Intern", "SDR", "BDR", "Account Executive", "Business Development"].map((item) => <option key={item}>{item}</option>)}</select></Field>
            </div>
            <Field label="Product summary"><textarea style={textarea} value={sales.summary} onChange={(event) => setSales({ ...sales, summary: event.target.value })} /></Field>
            <Field label="Sales motion"><input style={input} value={sales.motion} onChange={(event) => setSales({ ...sales, motion: event.target.value })} /></Field>
            <Field label="Evaluation focus"><input style={input} value={sales.focus} onChange={(event) => setSales({ ...sales, focus: event.target.value })} /></Field>
            <Field label="Differentiators"><textarea style={textarea} value={sales.differentiators} onChange={(event) => setSales({ ...sales, differentiators: event.target.value })} /></Field>
            <Field label="Pricing note"><input style={input} value={sales.pricing} onChange={(event) => setSales({ ...sales, pricing: event.target.value })} /></Field>
            <Field label="Competitors"><input style={input} value={sales.competitors} onChange={(event) => setSales({ ...sales, competitors: event.target.value })} /></Field>
            <Field label="Common objections"><textarea style={textarea} value={sales.objections} onChange={(event) => setSales({ ...sales, objections: event.target.value })} /></Field>
            <h3 style={{ fontSize: 14, color: C.text }}>Choose exactly 3 buyer personas</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 9 }}>
              {PERSONAS.map(([key, name, detail]) => <button key={key} onClick={() => togglePersona(key)} style={{ padding: 12, textAlign: "left", borderRadius: R.md, cursor: "pointer", border: `1px solid ${personaKeys.includes(key) ? C.primary : C.border}`, background: personaKeys.includes(key) ? C.primaryLight : C.surface }}><strong style={{ display: "block", color: C.text, fontSize: 12 }}>{name}</strong><span style={{ color: C.textTer, fontSize: 11 }}>{detail}</span></button>)}
            </div>
          </>
        )}
        {error && <p style={{ color: C.redDark, fontSize: 13 }}>{error}</p>}
        <Btn variant="primary" icon="send" onClick={submit} disabled={saving || (type === "sales" && personaKeys.length !== 3)}>{saving ? "Creating..." : "Create signed invite"}</Btn>
      </Card>
    </Page>
  );
}

function Page({ children }: { children: React.ReactNode }) { return <div style={{ padding: 28, maxWidth: 1000 }}>{children}</div>; }
function Mode({ active, icon, title, detail, onClick }: { active: boolean; icon: string; title: string; detail: string; onClick: () => void }) { return <Card hover onClick={onClick} style={{ borderColor: active ? C.primary : C.border }}><Icon name={icon} color={active ? C.primary : C.textTer} /><h3 style={{ margin: "10px 0 6px", color: C.text, fontSize: 15 }}>{title}</h3><p style={{ ...copy, fontSize: 13 }}>{detail}</p></Card>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label style={{ display: "grid", gap: 6, marginBottom: 13 }}><span style={{ fontSize: 12, fontWeight: 700, color: C.textSec }}>{label}</span>{children}</label>; }
const heading: CSSProperties = { margin: "14px 0 6px", color: C.text, fontSize: 25 };
const copy: CSSProperties = { margin: 0, color: C.textSec, fontSize: 14, lineHeight: 1.65 };
const input: CSSProperties = { width: "100%", border: `1px solid ${C.border}`, borderRadius: R.md, padding: "9px 11px", color: C.text, fontFamily: "inherit", background: C.surface };
const textarea: CSSProperties = { ...input, minHeight: 72, resize: "vertical" };

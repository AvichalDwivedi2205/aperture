"use client";

import { use, useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Btn, Card, Icon } from "@/components/ui";
import { C, R } from "@/lib/design-tokens";

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function candidateError(cause: unknown, fallback: string) {
  const message = cause instanceof Error ? cause.message : "";
  if (/invalid invite|invite expired|no longer active/i.test(message)) return "Invalid or expired invite.";
  return message || fallback;
}

export default function FinalRoundInvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const validateInvite = useMutation(api.finalRounds.validateInvite);
  const generateUploadUrl = useMutation(api.finalRounds.generateSubmissionUploadUrl);
  const submitTechMaterials = useMutation(api.finalRounds.submitTechMaterials);
  const [data, setData] = useState<Awaited<ReturnType<typeof validateInvite>> | null>(null);
  const [tokenHash, setTokenHash] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({ demoVideoUrl: "", liveProductUrl: "", aiToolsNote: "", productionImprovements: "" });

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const hash = await sha256(token);
        const result = await validateInvite({ tokenHash: hash });
        if (active) { setTokenHash(hash); setData(result); }
      } catch (cause) {
        if (active) setError(candidateError(cause, "Invalid or expired invite."));
      }
    })();
    return () => { active = false; };
  }, [token, validateInvite]);

  const submit = async () => {
    if (!file || !tokenHash) return;
    setSubmitting(true);
    setError("");
    try {
      const uploadUrl = await generateUploadUrl({ tokenHash });
      const response = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file });
      if (!response.ok) throw new Error("Document upload failed");
      const { storageId } = await response.json() as { storageId: string };
      await submitTechMaterials({
        tokenHash,
        demoVideoUrl: form.demoVideoUrl,
        implementationDocStorageId: storageId as never,
        implementationDocName: file.name,
        implementationDocMimeType: file.type || "text/markdown",
        liveProductUrl: form.liveProductUrl || undefined,
        aiToolsNote: form.aiToolsNote || undefined,
        productionImprovements: form.productionImprovements || undefined,
      });
      setSubmitted(true);
    } catch (cause) {
      setError(candidateError(cause, "Submission failed"));
    } finally {
      setSubmitting(false);
    }
  };

  if (error && !data) return <Centered title="Invite unavailable" detail={error} icon="alert-tri" />;
  if (!data) return <Centered title="Opening your final round" detail="Verifying signed invite..." icon="shield" />;
  if (submitted) return <Centered title="Project materials submitted" detail="Aperture is building your Project Dossier. Your recruiter will send the final interview invite after review." icon="check" />;

  const assignment = data.assignment;
  const deadline = new Date(assignment.deadlineAt).toLocaleString();
  if (data.purpose === "interview") {
    return (
      <Shell>
        <Card style={{ maxWidth: 680, margin: "0 auto", padding: 28 }}>
          <Tag>{assignment.type === "tech" ? "Technical final round" : "Sales / BD final round"}</Tag>
          <h1 style={{ margin: "14px 0 8px", fontSize: 26, color: C.text }}>{assignment.type === "tech" ? "Project Defense Interview" : "AI Buyer Roleplay Round"}</h1>
          <p style={copy}>Camera and microphone are required. Aperture monitors camera presence, tab visibility, and window focus. The interview continues if a flag occurs; flags are reviewed separately and never auto-deduct your score.</p>
          <div style={{ margin: "18px 0", padding: 14, borderRadius: R.md, background: C.primaryLight, color: C.primaryDark, fontSize: 13 }}>
            Video is not recorded or retained. Screen sharing is not requested.
          </div>
          <Link href={`/final-round/${token}/interview`} style={{ textDecoration: "none" }}><Btn variant="primary" size="lg" icon="play">Run camera check</Btn></Link>
        </Card>
      </Shell>
    );
  }

  return (
    <Shell>
      <div style={{ maxWidth: 860, margin: "0 auto" }}>
        <Tag>Technical Project Defense</Tag>
        <h1 style={{ margin: "14px 0 6px", fontSize: 27, color: C.text }}>Submit your project defense materials</h1>
        <p style={copy}>Deadline: <strong>{deadline}</strong>. No GitHub submission required.</p>
        <Card style={{ marginTop: 20 }}>
          <h2 style={sectionTitle}>{data.challenge?.title}</h2>
          <p style={copy}>{data.challenge?.brief}</p>
          <div style={{ marginTop: 12, color: C.textSec, fontSize: 13 }}><strong>Evaluation:</strong> {data.challenge?.evaluationCriteria}</div>
        </Card>
        <Card style={{ marginTop: 16 }}>
          <h2 style={sectionTitle}>Required evidence</h2>
          <Field label="Demo video link" hint="Public or unlisted YouTube URL">
            <input style={input} value={form.demoVideoUrl} onChange={(event) => setForm({ ...form, demoVideoUrl: event.target.value })} placeholder="https://youtu.be/..." />
          </Field>
          <Field label="Technical implementation document" hint="PDF, DOCX, or Markdown">
            <input type="file" accept=".pdf,.docx,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/markdown" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </Field>
          <Field label="Live product URL" hint="Optional"><input style={input} value={form.liveProductUrl} onChange={(event) => setForm({ ...form, liveProductUrl: event.target.value })} /></Field>
          <Field label="AI tools used" hint="Optional"><textarea style={textarea} value={form.aiToolsNote} onChange={(event) => setForm({ ...form, aiToolsNote: event.target.value })} /></Field>
          <Field label="What would you improve with more time?" hint="Optional"><textarea style={textarea} value={form.productionImprovements} onChange={(event) => setForm({ ...form, productionImprovements: event.target.value })} /></Field>
          {error && <p style={{ color: C.redDark, fontSize: 13 }}>{error}</p>}
          <Btn variant="primary" icon="upload" disabled={submitting || !file || !form.demoVideoUrl} onClick={submit}>{submitting ? "Submitting..." : "Submit materials"}</Btn>
        </Card>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main style={{ minHeight: "100vh", background: C.bg, padding: "36px 20px" }}>{children}</main>;
}

function Centered({ title, detail, icon }: { title: string; detail: string; icon: string }) {
  return <Shell><Card style={{ maxWidth: 560, margin: "60px auto", textAlign: "center", padding: 34 }}><Icon name={icon} size={32} color={C.primary} /><h1 style={{ color: C.text, fontSize: 23 }}>{title}</h1><p style={copy}>{detail}</p></Card></Shell>;
}

function Field({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return <label style={{ display: "grid", gap: 6, marginBottom: 16 }}><span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{label} <small style={{ color: C.textTer, fontWeight: 500 }}>{hint}</small></span>{children}</label>;
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span style={{ display: "inline-flex", padding: "4px 10px", borderRadius: R.pill, background: C.primaryLight, color: C.primaryDark, fontSize: 12, fontWeight: 700 }}>{children}</span>;
}

const sectionTitle: CSSProperties = { margin: "0 0 10px", fontSize: 16, color: C.text };
const copy: CSSProperties = { margin: 0, color: C.textSec, lineHeight: 1.7, fontSize: 14 };
const input: CSSProperties = { border: `1px solid ${C.border}`, borderRadius: R.md, padding: "10px 12px", color: C.text, fontFamily: "inherit" };
const textarea: CSSProperties = { ...input, minHeight: 84, resize: "vertical" };

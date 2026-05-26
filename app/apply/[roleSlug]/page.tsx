"use client";

import { use, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { ApplyField } from "@/components/apply/ApplyField";
import { ResumeUploadDropzone } from "@/components/apply/ResumeUploadDropzone";
import type { ApplyFormState, UploadResponse } from "@/components/apply/types";

const INITIAL_FORM: ApplyFormState = {
  name: "",
  email: "",
  phone: "",
  location: "",
  linkedinUrl: "",
  githubUrl: "",
  portfolioUrl: "",
  availability: "",
  knockout: "",
  coverNote: "",
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function trimOrUndefined(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export default function ApplyPage({ params }: { params: Promise<{ roleSlug: string }> }) {
  const { roleSlug } = use(params);
  const role = useQuery(api.roles.getRoleBySlug, { publicSlug: roleSlug });
  const generateUploadUrl = useMutation(api.storage.generateUploadUrl);
  const saveResumeFile = useMutation(api.storage.saveResumeFile);
  const createApplication = useMutation(api.applications.createApplication);

  const [form, setForm] = useState<ApplyFormState>(INITIAL_FORM);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  function updateForm(patch: Partial<ApplyFormState>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function chooseFile(file: File | null) {
    setResumeFile(file);
    setError("");
  }

  async function uploadResume(file: File): Promise<UploadResponse> {
    const uploadUrl = await generateUploadUrl();
    const uploadResp = await fetch(uploadUrl, {
      method: "POST",
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: file,
    });
    if (!uploadResp.ok) {
      throw new Error("Resume upload failed. Please try again.");
    }
    return await uploadResp.json() as UploadResponse;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!role) return;
    if (!resumeFile) {
      setError("Please upload your resume before submitting.");
      return;
    }
    setBusy(true);
    setError("");

    try {
      const uploaded = await uploadResume(resumeFile);
      const applicationId = await createApplication({
        companyId: role.companyId,
        roleId: role._id,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: trimOrUndefined(form.phone),
        linkedinUrl: trimOrUndefined(form.linkedinUrl),
        githubUrl: trimOrUndefined(form.githubUrl),
        portfolioUrl: trimOrUndefined(form.portfolioUrl),
        location: trimOrUndefined(form.location),
        availability: trimOrUndefined(form.availability),
        coverNote: trimOrUndefined(form.coverNote),
        aiScreeningConsentAt: Date.now(),
        customAnswers: {
          knockout: form.knockout,
        },
      });

      await saveResumeFile({
        applicationId,
        storageId: uploaded.storageId,
        fileName: resumeFile.name,
        mimeType: resumeFile.type || undefined,
      });

      setSubmitted(true);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to submit application"));
    } finally {
      setBusy(false);
    }
  }

  if (role === undefined) {
    return (
      <main className="apply-page">
        <section className="form-shell panel" style={{ textAlign: "center", padding: 48 }}>
          <p className="muted">Loading...</p>
        </section>
      </main>
    );
  }

  if (role === null) {
    return (
      <main className="apply-page">
        <section className="form-shell panel" style={{ textAlign: "center", padding: 48 }}>
          <h1>Role not found</h1>
          <p className="muted" style={{ marginTop: 8 }}>This link may be expired or invalid.</p>
        </section>
      </main>
    );
  }

  if (submitted) {
    return (
      <main className="apply-page">
        <section className="form-shell panel" style={{ textAlign: "center", padding: 48 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>✓</div>
          <h1>Application Submitted</h1>
          <p className="muted" style={{ marginTop: 8, fontSize: 13 }}>
            Your application for <strong>{role.title}</strong> has been received.
            You will receive an email with next steps.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="apply-page">
      <section className="form-shell panel">
        <div className="eyebrow">{role.companyName}</div>
        <h1 style={{ marginTop: 8 }}>Apply for {role.title}</h1>
        <p className="muted" style={{ marginTop: 8, fontSize: 13 }}>
          {role.location && `${role.location} · `}
          {role.experienceLevel && `${role.experienceLevel} · `}
          {role.compensation || ""}
        </p>

        <form onSubmit={handleSubmit} className="field-grid">
          <ApplyField label="Full name" name="name" value={form.name} onChange={(name) => updateForm({ name })} required />
          <ApplyField label="Email" name="email" type="email" value={form.email} onChange={(email) => updateForm({ email })} required />
          <ApplyField label="Phone" name="phone" value={form.phone} onChange={(phone) => updateForm({ phone })} />
          <ApplyField label="Location" name="location" value={form.location} onChange={(location) => updateForm({ location })} />
          <ApplyField label="LinkedIn" name="linkedinUrl" placeholder="https://linkedin.com/in/..." value={form.linkedinUrl} onChange={(linkedinUrl) => updateForm({ linkedinUrl })} />
          <ApplyField label="GitHub" name="githubUrl" placeholder="https://github.com/..." value={form.githubUrl} onChange={(githubUrl) => updateForm({ githubUrl })} />
          <ApplyField label="Portfolio URL" name="portfolioUrl" value={form.portfolioUrl} onChange={(portfolioUrl) => updateForm({ portfolioUrl })} />
          <ApplyField label="Availability" name="availability" placeholder="2 weeks notice" value={form.availability} onChange={(availability) => updateForm({ availability })} />

          <ResumeUploadDropzone
            resumeFile={resumeFile}
            busy={busy}
            onFileSelected={chooseFile}
          />

          {role.knockoutQuestions.length > 0 && (
            <div className="field full">
              <label>Screening questions</label>
              <textarea
                name="knockout"
                rows={4}
                placeholder={role.knockoutQuestions.join("\n")}
                value={form.knockout}
                onChange={(event) => updateForm({ knockout: event.target.value })}
              />
            </div>
          )}

          <div className="field full">
            <label>Cover note (optional)</label>
            <textarea
              name="coverNote"
              rows={3}
              placeholder="Anything you'd like to add..."
              value={form.coverNote}
              onChange={(event) => updateForm({ coverNote: event.target.value })}
            />
          </div>

          <div className="field full" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" id="consent" required style={{ width: "auto" }} />
            <label htmlFor="consent" style={{ fontSize: 12, color: "var(--muted)" }}>
              I consent to AI-powered screening of my application
            </label>
          </div>

          <div className="field full">
            <button className="button primary" disabled={busy} type="submit">
              {busy ? "Submitting..." : "Submit application"}
            </button>
          </div>
        </form>

        {error && <p style={{ color: "var(--danger)", marginTop: 12, fontSize: 13 }}>{error}</p>}
      </section>
    </main>
  );
}

"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@clerk/nextjs";
import { useState, KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { C, R, SH } from "@/lib/design-tokens";
import { Icon, Btn, Card, Tag } from "@/components/ui";
import { EmailTemplateEditor } from "@/components/EmailTemplateEditor";
import { useConvexAuthReady } from "@/lib/useConvexAuthReady";

// ─── Constants ────────────────────────────────────────────────────────────────

const DEPARTMENTS = [
  "Engineering", "Design", "Product", "Marketing",
  "Sales", "Operations", "AI/ML", "Infrastructure", "HR", "Finance",
];

const WORK_ARRANGEMENTS = ["Remote", "Hybrid", "On-site"] as const;
type WorkArrangement = typeof WORK_ARRANGEMENTS[number];

const WORK_ARRANGEMENT_ICONS: Record<WorkArrangement, string> = {
  Remote: "globe",
  Hybrid: "map-pin",
  "On-site": "briefcase",
};

const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Internship"] as const;
type EmploymentType = typeof EMPLOYMENT_TYPES[number];

const HIRING_URGENCY = ["Low", "Normal", "High"] as const;
type HiringUrgency = typeof HIRING_URGENCY[number];

const URGENCY_COLORS: Record<HiringUrgency, string> = {
  Low: C.textTer,
  Normal: C.primary,
  High: C.red,
};

const CURRENCIES = [
  { code: "INR", symbol: "₹", label: "Indian Rupee (₹)" },
  { code: "USD", symbol: "$", label: "US Dollar ($)" },
  { code: "EUR", symbol: "€", label: "Euro (€)" },
  { code: "GBP", symbol: "£", label: "British Pound (£)" },
  { code: "AED", symbol: "د.إ", label: "UAE Dirham (د.إ)" },
  { code: "SGD", symbol: "S$", label: "Singapore Dollar (S$)" },
  { code: "CAD", symbol: "CA$", label: "Canadian Dollar (CA$)" },
  { code: "AUD", symbol: "A$", label: "Australian Dollar (A$)" },
];

const SKILL_SUGGESTIONS = [
  "React", "TypeScript", "Next.js", "Node.js", "Python", "Go",
  "PostgreSQL", "GraphQL", "AWS", "Docker", "Figma", "TailwindCSS",
];

const STEP_LABELS = ["Basics", "Description", "Requirements", "Screening", "Review"];

// ─── Form State ───────────────────────────────────────────────────────────────

interface FormState {
  // Step 0 – Basics
  title: string;
  department: string;
  workArrangement: WorkArrangement | "";
  location: string;
  employmentType: EmploymentType | "";
  salaryMin: string;
  salaryMax: string;
  currency: string;
  urgency: HiringUrgency | "";
  // Step 1 – Description
  jobDescription: string;
  responsibilities: string[];
  // Step 2 – Requirements
  mustHaveSkills: string[];
  skillInput: string;
  experienceMin: string;
  experienceMax: string;
  qualifications: string[];
  niceToHave: string[];
  // Step 3 – Screening & Communication
  atsThreshold: string;
  inviteExpiryHours: string;
  emailTemplate: "standard" | "custom";
  customEmailTemplate: string;
}

const INITIAL_STATE: FormState = {
  title: "",
  department: "",
  workArrangement: "",
  location: "",
  employmentType: "",
  salaryMin: "",
  salaryMax: "",
  currency: "INR",
  urgency: "",
  jobDescription: "",
  responsibilities: [""],
  mustHaveSkills: [],
  skillInput: "",
  experienceMin: "",
  experienceMax: "",
  qualifications: [""],
  niceToHave: [""],
  atsThreshold: "75",
  inviteExpiryHours: "72",
  emailTemplate: "standard",
  customEmailTemplate: "",
};

const JUNIOR_AGENTIC_AI_PRESET: FormState = {
  title: "Junior Agentic AI Engineer",
  department: "AI/ML",
  workArrangement: "Hybrid",
  location: "Bengaluru, India",
  employmentType: "Full-time",
  salaryMin: "12",
  salaryMax: "20",
  currency: "INR",
  urgency: "High",
  jobDescription:
    "We are looking for a Junior Agentic AI Engineer to help us design, build, and ship production-grade LLM agents that automate real workflows. You'll work directly with senior engineers on multi-step tool-using agents, retrieval pipelines, evals, and the infrastructure that keeps them reliable. This is a hands-on role for someone who loves shipping, learns fast, and is comfortable living at the edge of a rapidly evolving stack.",
  responsibilities: [
    "Prototype and ship LLM-based agents that orchestrate tools, APIs, and structured outputs.",
    "Build and maintain retrieval pipelines (chunking, embeddings, vector stores, reranking).",
    "Write evals and regression tests for prompts, tools, and end-to-end agent behaviour.",
    "Instrument agents with tracing, logging, and cost/latency dashboards.",
    "Collaborate with product to translate fuzzy problems into reliable agent workflows.",
  ],
  mustHaveSkills: [
    "Python",
    "TypeScript",
    "LLM API integration",
    "Prompt engineering",
    "Retrieval-augmented generation (RAG)",
    "Vector databases",
    "Version control with Git/GitHub",
  ],
  skillInput: "",
  experienceMin: "0",
  experienceMax: "2",
  qualifications: [
    "Bachelor's degree in Computer Science, AI/ML, or equivalent practical experience.",
    "At least one shipped project (personal, hackathon, or production) using LLMs end-to-end.",
    "Comfortable reading research papers and turning them into working code.",
  ],
  niceToHave: [
    "Experience with LangGraph, LlamaIndex, or DSPy.",
    "Familiarity with eval frameworks (Promptfoo, Braintrust, LangSmith).",
    "Exposure to LiveKit, WebRTC, or real-time voice/multimodal pipelines.",
    "Open-source contributions in the AI ecosystem.",
  ],
  atsThreshold: "70",
  inviteExpiryHours: "72",
  emailTemplate: "custom",
  customEmailTemplate: [
    `<p>Hi {{candidateName}},</p>`,
    `<p>Thanks for applying to <strong>{{roleTitle}}</strong> at <strong>{{companyName}}</strong>. Your application stood out, and we'd love to learn more about how you think and build.</p>`,
    `<p>We've set up a short AI-powered screening interview — about 8 minutes, voice-only, on your own schedule. There is no trick prep needed; we just want to hear how you reason about agentic systems.</p>`,
    `<p><a href="{{interviewLink}}" style="display:inline-block;padding:12px 24px;background:#3B82F6;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Start your interview</a></p>`,
    `<p>This link expires on <strong>{{expiryDate}}</strong>. If you hit any snags (mic issues, browser quirks, anything), just reply to this email and a human will help.</p>`,
    `<p>Looking forward to chatting,<br/>— {{companyName}} Recruiting</p>`,
  ].join("\n"),
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function nonEmpty(arr: string[]) {
  return arr.filter((s) => s.trim().length > 0);
}

function formatCompensationValue(raw: string, symbol: string): string {
  const amount = Number(raw);
  if (!Number.isFinite(amount)) return `${symbol}${raw}`;
  return `${symbol}${amount.toLocaleString("en-IN")}`;
}

function buildCompensation(min: string, max: string, symbol = "₹"): string | undefined {
  if (!min && !max) return undefined;
  if (min && max) return `${formatCompensationValue(min, symbol)} – ${formatCompensationValue(max, symbol)}`;
  if (min) return `From ${formatCompensationValue(min, symbol)}`;
  return `Up to ${formatCompensationValue(max, symbol)}`;
}

function buildExperience(min: string, max: string): string | undefined {
  if (!min && !max) return undefined;
  if (min && max) return `${min}–${max} years`;
  if (min) return `${min}+ years`;
  return `Up to ${max} years`;
}

function getSalaryInputHelp(currencyCode: string, symbol: string): string {
  return `Enter full annual amount · ${symbol} ${currencyCode}`;
}

function getSalaryPlaceholder(kind: "min" | "max", currencyCode: string): string {
  const label = kind === "min" ? "Min" : "Max";
  if (currencyCode === "INR") {
    return `${label} (e.g. ${kind === "min" ? "1200000" : "2000000"})`;
  }
  return `${label} (e.g. ${kind === "min" ? "80000" : "120000"})`;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function InputField({
  label, value, onChange, placeholder, required, large,
}: {
  label?: string; value: string; onChange: (v: string) => void;
  placeholder?: string; required?: boolean; large?: boolean;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {label && (
        <label style={{ fontSize: 13, fontWeight: 500, color: C.textSec }}>
          {label}{required && <span style={{ color: C.red, marginLeft: 2 }}>*</span>}
        </label>
      )}
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          fontSize: large ? 22 : 14,
          fontWeight: large ? 600 : 400,
          padding: large ? "14px 16px" : "9px 12px",
          borderRadius: R.md,
          border: `1.5px solid ${C.border}`,
          background: C.surface,
          color: C.text,
          outline: "none",
          fontFamily: "inherit",
          width: "100%",
          boxSizing: "border-box",
          transition: "border-color 0.15s",
        }}
        onFocus={(e) => (e.currentTarget.style.borderColor = C.primary)}
        onBlur={(e) => (e.currentTarget.style.borderColor = C.border)}
      />
    </div>
  );
}

function TextAreaField({
  label, value, onChange, placeholder, rows = 5,
}: {
  label?: string; value: string; onChange: (v: string) => void;
  placeholder?: string; rows?: number;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {label && <label style={{ fontSize: 13, fontWeight: 500, color: C.textSec }}>{label}</label>}
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        style={{
          fontSize: 14, padding: "10px 12px", borderRadius: R.md,
          border: `1.5px solid ${C.border}`, background: C.surface, color: C.text,
          outline: "none", fontFamily: "inherit", resize: "vertical",
          lineHeight: 1.6, transition: "border-color 0.15s", boxSizing: "border-box", width: "100%",
        }}
        onFocus={(e) => (e.currentTarget.style.borderColor = C.primary)}
        onBlur={(e) => (e.currentTarget.style.borderColor = C.border)}
      />
    </div>
  );
}

function DynamicList({
  label, items, onChange, placeholder, addLabel,
}: {
  label: string; items: string[]; onChange: (items: string[]) => void;
  placeholder?: string; addLabel?: string;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <label style={{ fontSize: 13, fontWeight: 500, color: C.textSec }}>{label}</label>
      {items.map((item, i) => (
        <div key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input
            value={item}
            onChange={(e) => {
              const next = [...items];
              next[i] = e.target.value;
              onChange(next);
            }}
            placeholder={placeholder}
            style={{
              flex: 1, fontSize: 14, padding: "8px 12px", borderRadius: R.md,
              border: `1.5px solid ${C.border}`, background: C.surface, color: C.text,
              outline: "none", fontFamily: "inherit", transition: "border-color 0.15s",
            }}
            onFocus={(e) => (e.currentTarget.style.borderColor = C.primary)}
            onBlur={(e) => (e.currentTarget.style.borderColor = C.border)}
          />
          {items.length > 1 && (
            <button
              type="button"
              onClick={() => onChange(items.filter((_, j) => j !== i))}
              style={{
                width: 28, height: 28, borderRadius: R.md, border: "none",
                background: C.redLight, color: C.red, cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              }}
            >
              <Icon name="x" size={13} />
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...items, ""])}
        style={{
          display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13,
          color: C.primary, background: "transparent", border: "none", cursor: "pointer",
          padding: "4px 0", fontFamily: "inherit", fontWeight: 500, alignSelf: "flex-start",
        }}
      >
        <Icon name="plus" size={14} />
        {addLabel || "Add item"}
      </button>
    </div>
  );
}

function ChoicePills<T extends string>({
  label, options, value, onChange,
}: {
  label?: string; options: readonly T[]; value: T | ""; onChange: (v: T) => void;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {label && <label style={{ fontSize: 13, fontWeight: 500, color: C.textSec }}>{label}</label>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {options.map((opt) => {
          const active = value === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(opt)}
              style={{
                padding: "6px 14px", borderRadius: R.pill, fontSize: 13, fontWeight: 500,
                cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s",
                border: `1.5px solid ${active ? C.primary : C.border}`,
                background: active ? C.primaryLight : C.surface,
                color: active ? C.primary : C.textSec,
              }}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function WorkArrangementCards({
  value, onChange,
}: {
  value: WorkArrangement | ""; onChange: (v: WorkArrangement) => void;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <label style={{ fontSize: 13, fontWeight: 500, color: C.textSec }}>Work arrangement</label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
        {WORK_ARRANGEMENTS.map((opt) => {
          const active = value === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(opt)}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                gap: 8, padding: "16px 12px", borderRadius: R.lg, cursor: "pointer",
                fontFamily: "inherit", transition: "all 0.15s",
                border: `1.5px solid ${active ? C.primary : C.border}`,
                background: active ? C.primaryLight : C.surface,
                color: active ? C.primary : C.textSec,
              }}
            >
              <Icon name={WORK_ARRANGEMENT_ICONS[opt]} size={20} color={active ? C.primary : C.textTer} />
              <span style={{ fontSize: 13, fontWeight: 500 }}>{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SkillTagInput({
  skills, skillInput, onSkillsChange, onInputChange,
}: {
  skills: string[]; skillInput: string;
  onSkillsChange: (s: string[]) => void; onInputChange: (v: string) => void;
}) {
  function addSkill(skill: string) {
    const trimmed = skill.trim();
    if (trimmed && !skills.includes(trimmed)) {
      onSkillsChange([...skills, trimmed]);
    }
    onInputChange("");
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addSkill(skillInput);
    }
    if (e.key === "Backspace" && skillInput === "" && skills.length > 0) {
      onSkillsChange(skills.slice(0, -1));
    }
  }

  const suggestions = SKILL_SUGGESTIONS.filter(
    (s) => !skills.includes(s)
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <label style={{ fontSize: 13, fontWeight: 500, color: C.textSec }}>
        Required skills <span style={{ color: C.red }}>*</span>
      </label>
      <div
        style={{
          display: "flex", flexWrap: "wrap", gap: 6, padding: "8px 10px",
          borderRadius: R.md, border: `1.5px solid ${C.border}`, background: C.surface,
          minHeight: 44, alignItems: "flex-start", cursor: "text",
        }}
        onClick={(e) => {
          const inp = (e.currentTarget as HTMLElement).querySelector("input");
          inp?.focus();
        }}
      >
        {skills.map((skill) => (
          <span
            key={skill}
            style={{
              display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 10px",
              borderRadius: R.pill, fontSize: 12, fontWeight: 500,
              background: C.primaryLight, color: C.primary, border: `1px solid ${C.primaryMid}`,
            }}
          >
            {skill}
            <button
              type="button"
              onClick={() => onSkillsChange(skills.filter((s) => s !== skill))}
              style={{ background: "none", border: "none", cursor: "pointer", padding: 0, color: C.primary, lineHeight: 1 }}
            >
              <Icon name="x" size={12} />
            </button>
          </span>
        ))}
        <input
          value={skillInput}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={skills.length === 0 ? "Type a skill and press Enter…" : ""}
          style={{
            border: "none", outline: "none", fontSize: 13, fontFamily: "inherit",
            background: "transparent", color: C.text, minWidth: 120, flex: 1,
          }}
        />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        <span style={{ fontSize: 12, color: C.textTer, alignSelf: "center" }}>Quick add:</span>
        {suggestions.slice(0, 8).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => addSkill(s)}
            style={{
              padding: "3px 10px", borderRadius: R.pill, fontSize: 12, fontWeight: 500,
              border: `1px solid ${C.border}`, background: C.borderLight, color: C.textSec,
              cursor: "pointer", fontFamily: "inherit", transition: "all 0.12s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = C.primaryLight;
              e.currentTarget.style.color = C.primary;
              e.currentTarget.style.borderColor = C.primary;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = C.borderLight;
              e.currentTarget.style.color = C.textSec;
              e.currentTarget.style.borderColor = C.border;
            }}
          >
            + {s}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Step Progress ────────────────────────────────────────────────────────────

function StepProgress({ current, total }: { current: number; total: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 0, marginBottom: 36 }}>
      {Array.from({ length: total }).map((_, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <div key={i} style={{ display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
              <div
                style={{
                  width: 34, height: 34, borderRadius: R.pill,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontWeight: 600, fontSize: 13, transition: "all 0.2s",
                  background: done ? C.green : active ? C.primary : C.borderLight,
                  color: done || active ? "#fff" : C.textTer,
                  border: `2px solid ${done ? C.green : active ? C.primary : C.border}`,
                }}
              >
                {done ? <Icon name="check" size={15} color="#fff" /> : i + 1}
              </div>
              <span style={{
                fontSize: 11, fontWeight: 500, whiteSpace: "nowrap",
                color: done ? C.green : active ? C.primary : C.textTer,
              }}>
                {STEP_LABELS[i]}
              </span>
            </div>
            {i < total - 1 && (
              <div style={{
                width: 64, height: 2, marginBottom: 20, marginLeft: 2, marginRight: 2,
                background: i < current ? C.green : C.border,
                transition: "background 0.2s",
              }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Step 0: Basics ───────────────────────────────────────────────────────────

function StepBasics({ form, update }: { form: FormState; update: (patch: Partial<FormState>) => void }) {
  const currencySymbol = CURRENCIES.find((c) => c.code === form.currency)?.symbol ?? "₹";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <InputField
        label="Job title"
        value={form.title}
        onChange={(v) => update({ title: v })}
        placeholder="e.g. Senior Software Engineer"
        required
        large
      />

      <ChoicePills
        label="Department"
        options={DEPARTMENTS as unknown as readonly string[]}
        value={form.department}
        onChange={(v) => update({ department: v })}
      />

      <WorkArrangementCards
        value={form.workArrangement}
        onChange={(v) => update({ workArrangement: v })}
      />

      <InputField
        label="Location"
        value={form.location}
        onChange={(v) => update({ location: v })}
        placeholder="e.g. San Francisco, CA or Remote"
      />

      <ChoicePills
        label="Employment type"
        options={EMPLOYMENT_TYPES}
        value={form.employmentType}
        onChange={(v) => update({ employmentType: v })}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <label style={{ fontSize: 13, fontWeight: 500, color: C.textSec }}>Salary range (annual)</label>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
          <span style={{ fontSize: 12, color: C.textTer, flexShrink: 0 }}>Currency:</span>
          <select
            value={form.currency}
            onChange={(e) => update({ currency: e.target.value })}
            style={{
              fontSize: 13, padding: "6px 10px", borderRadius: R.md,
              border: `1.5px solid ${C.border}`, background: C.surface, color: C.text,
              outline: "none", fontFamily: "inherit", cursor: "pointer",
              transition: "border-color 0.15s",
            }}
            onFocus={(e) => (e.currentTarget.style.borderColor = C.primary)}
            onBlur={(e) => (e.currentTarget.style.borderColor = C.border)}
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>{c.label}</option>
            ))}
          </select>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <InputField
            value={form.salaryMin}
            onChange={(v) => update({ salaryMin: v })}
            placeholder={getSalaryPlaceholder("min", form.currency)}
          />
          <InputField
            value={form.salaryMax}
            onChange={(v) => update({ salaryMax: v })}
            placeholder={getSalaryPlaceholder("max", form.currency)}
          />
        </div>
        <p style={{ fontSize: 12, color: C.textTer, margin: 0 }}>
          {getSalaryInputHelp(form.currency, currencySymbol)}
        </p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <label style={{ fontSize: 13, fontWeight: 500, color: C.textSec }}>Hiring urgency</label>
        <div style={{ display: "flex", gap: 10 }}>
          {HIRING_URGENCY.map((opt) => {
            const active = form.urgency === opt;
            const col = URGENCY_COLORS[opt];
            return (
              <button
                key={opt}
                type="button"
                onClick={() => update({ urgency: opt })}
                style={{
                  padding: "6px 18px", borderRadius: R.pill, fontSize: 13, fontWeight: 500,
                  cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s",
                  border: `1.5px solid ${active ? col : C.border}`,
                  background: active ? col + "14" : C.surface,
                  color: active ? col : C.textSec,
                }}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Step 1: Description ──────────────────────────────────────────────────────

function StepDescription({ form, update }: { form: FormState; update: (patch: Partial<FormState>) => void }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <TextAreaField
        label="Job description"
        value={form.jobDescription}
        onChange={(v) => update({ jobDescription: v })}
        placeholder="Describe the role, team culture, and what makes this opportunity exciting…"
        rows={7}
      />

      <DynamicList
        label="Key responsibilities"
        items={form.responsibilities}
        onChange={(v) => update({ responsibilities: v })}
        placeholder="e.g. Lead the design of scalable backend services"
        addLabel="Add responsibility"
      />
    </div>
  );
}

// ─── Step 2: Requirements ─────────────────────────────────────────────────────

function StepRequirements({ form, update }: { form: FormState; update: (patch: Partial<FormState>) => void }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <SkillTagInput
        skills={form.mustHaveSkills}
        skillInput={form.skillInput}
        onSkillsChange={(s) => update({ mustHaveSkills: s })}
        onInputChange={(v) => update({ skillInput: v })}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <label style={{ fontSize: 13, fontWeight: 500, color: C.textSec }}>Years of experience</label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <InputField
            value={form.experienceMin}
            onChange={(v) => update({ experienceMin: v })}
            placeholder="Min years"
          />
          <InputField
            value={form.experienceMax}
            onChange={(v) => update({ experienceMax: v })}
            placeholder="Max years"
          />
        </div>
      </div>

      <DynamicList
        label="Required qualifications"
        items={form.qualifications}
        onChange={(v) => update({ qualifications: v })}
        placeholder="e.g. Bachelor's degree in Computer Science or equivalent"
        addLabel="Add qualification"
      />

      <DynamicList
        label="Nice to have"
        items={form.niceToHave}
        onChange={(v) => update({ niceToHave: v })}
        placeholder="e.g. Experience with real-time systems"
        addLabel="Add nice to have"
      />
    </div>
  );
}

// ─── Step 3: Screening & Communication ───────────────────────────────────────

function StepScreening({ form, update }: { form: FormState; update: (patch: Partial<FormState>) => void }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>

      {/* ATS Auto-Shortlist Threshold */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <label style={{ fontSize: 13, fontWeight: 500, color: C.textSec }}>
          ATS Auto-Shortlist Threshold
        </label>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <input
            type="number"
            min={0}
            max={100}
            value={form.atsThreshold}
            onChange={(e) => update({ atsThreshold: e.target.value })}
            style={{
              width: 100, fontSize: 14, padding: "9px 12px", borderRadius: R.md,
              border: `1.5px solid ${C.border}`, background: C.surface, color: C.text,
              outline: "none", fontFamily: "inherit", transition: "border-color 0.15s",
              boxSizing: "border-box",
            }}
            onFocus={(e) => (e.currentTarget.style.borderColor = C.primary)}
            onBlur={(e) => (e.currentTarget.style.borderColor = C.border)}
          />
          <span style={{ fontSize: 14, color: C.textSec }}>/ 100</span>
        </div>
        <p style={{ fontSize: 12, color: C.textTer, margin: 0 }}>
          Candidates scoring above this threshold will automatically receive interview invitations. Set to 0 to invite all candidates.
        </p>
      </div>

      {/* Invite Expiry */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <label style={{ fontSize: 13, fontWeight: 500, color: C.textSec }}>
          Invite Expiry
        </label>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <input
            type="number"
            min={1}
            value={form.inviteExpiryHours}
            onChange={(e) => update({ inviteExpiryHours: e.target.value })}
            style={{
              width: 100, fontSize: 14, padding: "9px 12px", borderRadius: R.md,
              border: `1.5px solid ${C.border}`, background: C.surface, color: C.text,
              outline: "none", fontFamily: "inherit", transition: "border-color 0.15s",
              boxSizing: "border-box",
            }}
            onFocus={(e) => (e.currentTarget.style.borderColor = C.primary)}
            onBlur={(e) => (e.currentTarget.style.borderColor = C.border)}
          />
          <span style={{ fontSize: 14, color: C.textSec }}>hours</span>
        </div>
        <p style={{ fontSize: 12, color: C.textTer, margin: 0 }}>
          How long interview links remain valid.
        </p>
      </div>

      {/* Email Template */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <label style={{ fontSize: 13, fontWeight: 500, color: C.textSec }}>
          Email Template
        </label>
        <div style={{ display: "flex", gap: 8 }}>
          {(["standard", "custom"] as const).map((opt) => {
            const active = form.emailTemplate === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => update({ emailTemplate: opt })}
                style={{
                  padding: "8px 20px", borderRadius: R.md, fontSize: 13, fontWeight: 500,
                  cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s",
                  border: `1.5px solid ${active ? C.primary : C.border}`,
                  background: active ? C.primaryLight : C.surface,
                  color: active ? C.primary : C.textSec,
                  boxShadow: active ? SH.sm : "none",
                }}
              >
                {opt === "standard" ? "Standard Template" : "Custom Template"}
              </button>
            );
          })}
        </div>

        {form.emailTemplate === "standard" && (
          <div style={{
            padding: "14px 16px", borderRadius: R.lg,
            border: `1px solid ${C.border}`, background: C.borderLight,
            display: "flex", alignItems: "flex-start", gap: 10,
          }}>
            <Icon name="mail" size={16} color={C.textTer} />
            <p style={{ fontSize: 13, color: C.textSec, margin: 0, lineHeight: 1.6 }}>
              Uses Aperture's standard professional email templates for confirmations, invitations, and rejections.
            </p>
          </div>
        )}

        {form.emailTemplate === "custom" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <EmailTemplateEditor
              value={form.customEmailTemplate}
              onChange={(html) => update({ customEmailTemplate: html })}
              placeholder="Write your email here. Use the Insert variable button to add candidate name, role title, and other dynamic fields."
            />
            <p style={{ fontSize: 12, color: C.textTer, margin: 0, lineHeight: 1.5 }}>
              Format with the toolbar. Click <strong>Insert variable</strong> to drop in candidate name, role, interview link, etc. Hit <strong>Preview</strong> to see the email with sample data.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Step 4: Review ───────────────────────────────────────────────────────────

function ReviewRow({ label, value }: { label: string; value: React.ReactNode }) {
  if (!value || (Array.isArray(value) && value.length === 0)) return null;
  return (
    <div style={{ display: "flex", gap: 16, paddingBottom: 14, borderBottom: `1px solid ${C.borderLight}` }}>
      <span style={{ fontSize: 12, fontWeight: 500, color: C.textTer, width: 140, flexShrink: 0, paddingTop: 2 }}>
        {label}
      </span>
      <span style={{ fontSize: 14, color: C.text, flex: 1 }}>{value}</span>
    </div>
  );
}

function StepReview({ form }: { form: FormState }) {
  const currencySymbol = CURRENCIES.find((c) => c.code === form.currency)?.symbol ?? "₹";
  const compensation = buildCompensation(form.salaryMin, form.salaryMax, currencySymbol);
  const experience = buildExperience(form.experienceMin, form.experienceMax);
  const filteredResp = nonEmpty(form.responsibilities);
  const filteredQual = nonEmpty(form.qualifications);
  const filteredNice = nonEmpty(form.niceToHave);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{
        background: C.primaryLight, border: `1px solid ${C.primaryMid}`,
        borderRadius: R.lg, padding: "12px 16px",
        display: "flex", alignItems: "center", gap: 10,
      }}>
        <Icon name="check" size={16} color={C.primary} />
        <span style={{ fontSize: 13, color: C.primary, fontWeight: 500 }}>
          Review your role before publishing. The AI rubric will be generated automatically.
        </span>
      </div>

      <Card>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ paddingBottom: 16, borderBottom: `1px solid ${C.borderLight}` }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: C.text, margin: 0 }}>{form.title || "Untitled Role"}</h2>
            {form.department && (
              <span style={{ fontSize: 13, color: C.primary, fontWeight: 500, marginTop: 4, display: "block" }}>
                {form.department}
              </span>
            )}
          </div>

          <ReviewRow label="Work arrangement" value={form.workArrangement} />
          <ReviewRow label="Location" value={form.location} />
          <ReviewRow label="Employment type" value={form.employmentType} />
          <ReviewRow label="Salary" value={compensation} />
          <ReviewRow label="Hiring urgency" value={form.urgency} />

          {form.jobDescription && (
            <div style={{ paddingBottom: 14, borderBottom: `1px solid ${C.borderLight}` }}>
              <span style={{ fontSize: 12, fontWeight: 500, color: C.textTer, display: "block", marginBottom: 6 }}>
                Description
              </span>
              <p style={{ fontSize: 14, color: C.text, margin: 0, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                {form.jobDescription.length > 300
                  ? form.jobDescription.slice(0, 300) + "…"
                  : form.jobDescription}
              </p>
            </div>
          )}

          {filteredResp.length > 0 && (
            <ReviewRow
              label="Responsibilities"
              value={
                <ul style={{ margin: 0, paddingLeft: 16, lineHeight: 1.8 }}>
                  {filteredResp.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              }
            />
          )}

          {form.mustHaveSkills.length > 0 && (
            <div style={{ paddingBottom: 14, borderBottom: `1px solid ${C.borderLight}` }}>
              <span style={{ fontSize: 12, fontWeight: 500, color: C.textTer, display: "block", marginBottom: 8 }}>
                Required skills
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {form.mustHaveSkills.map((s) => <Tag key={s} active>{s}</Tag>)}
              </div>
            </div>
          )}

          <ReviewRow label="Experience" value={experience} />

          {filteredQual.length > 0 && (
            <ReviewRow
              label="Qualifications"
              value={
                <ul style={{ margin: 0, paddingLeft: 16, lineHeight: 1.8 }}>
                  {filteredQual.map((q, i) => <li key={i}>{q}</li>)}
                </ul>
              }
            />
          )}

          {filteredNice.length > 0 && (
            <ReviewRow
              label="Nice to have"
              value={
                <ul style={{ margin: 0, paddingLeft: 16, lineHeight: 1.8 }}>
                  {filteredNice.map((n, i) => <li key={i}>{n}</li>)}
                </ul>
              }
            />
          )}
        </div>
      </Card>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function NewRolePage() {
  const { isSignedIn } = useAuth();
  const { isAuthReady } = useConvexAuthReady();
  const router = useRouter();
  const company = useQuery(api.companies.getMyCompany, isAuthReady ? {} : "skip");
  const createRole = useMutation(api.roles.createRoleAndEnqueueRubric);

  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [validationError, setValidationError] = useState("");

  function update(patch: Partial<FormState>) {
    setForm((prev) => ({ ...prev, ...patch }));
    setValidationError("");
  }

  function validateStep(s: number): string | null {
    if (s === 0) {
      if (!form.title.trim()) return "Job title is required.";
      if (!form.department) return "Please select a department.";
    }
    return null;
  }

  function handleNext() {
    const err = validateStep(step);
    if (err) { setValidationError(err); return; }
    setValidationError("");
    setStep((s) => Math.min(s + 1, 4));
  }

  function handleBack() {
    setValidationError("");
    setStep((s) => Math.max(s - 1, 0));
  }

  async function handlePublish() {
    if (!company) return;
    const err = validateStep(0);
    if (err) { setValidationError(err); setStep(0); return; }

    setBusy(true);
    setError("");

    const currencySymbol = CURRENCIES.find((c) => c.code === form.currency)?.symbol ?? "₹";
    const compensation = buildCompensation(form.salaryMin, form.salaryMax, currencySymbol);
    const experienceLevel = buildExperience(form.experienceMin, form.experienceMax);
    const filteredResp = nonEmpty(form.responsibilities);
    const filteredQual = nonEmpty(form.qualifications);
    const filteredNice = nonEmpty(form.niceToHave);

    // Build a rich job description combining all description-step fields
    const descParts: string[] = [];
    if (form.jobDescription.trim()) descParts.push(form.jobDescription.trim());
    if (filteredResp.length > 0) {
      descParts.push("Key Responsibilities:\n" + filteredResp.map((r) => `• ${r}`).join("\n"));
    }
    const fullDescription = descParts.join("\n\n");

    // customCriteria = qualifications; knockoutQuestions = [] (not in wizard, kept empty)
    const customCriteria = filteredQual;

    try {
      const result = await createRole({
        companyId: company._id,
        title: form.title.trim(),
        companyName: company.name,
        jobDescription: fullDescription,
        mustHaveSkills: form.mustHaveSkills,
        niceToHaveSkills: filteredNice,
        experienceLevel: experienceLevel,
        location: form.location.trim() || undefined,
        compensation: compensation,
        customCriteria,
        knockoutQuestions: [],
        atsThreshold: form.atsThreshold ? Number(form.atsThreshold) : undefined,
        inviteExpiryHours: form.inviteExpiryHours ? Number(form.inviteExpiryHours) : undefined,
        emailTemplate: form.emailTemplate === "custom" ? form.customEmailTemplate : undefined,
      });
      router.push(`/roles/${result.roleId}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create role");
      setBusy(false);
    }
  }

  if (!isSignedIn) {
    return (
      <>
        <header className="page-header">
          <h1>Create Role</h1>
        </header>
        <div className="panel" style={{ padding: 24 }}>
          <p className="muted">Sign in to create roles.</p>
        </div>
      </>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: C.bg, paddingBottom: 100 }}>
      {/* Header */}
      <header style={{
        background: C.surface, borderBottom: `1px solid ${C.border}`,
        padding: "16px 32px", display: "flex", alignItems: "center", gap: 12,
        position: "sticky", top: 0, zIndex: 10,
      }}>
        <button
          onClick={() => router.back()}
          style={{
            display: "flex", alignItems: "center", gap: 6, fontSize: 13,
            color: C.textSec, background: "none", border: "none", cursor: "pointer",
            fontFamily: "inherit", fontWeight: 500, padding: "6px 10px",
            borderRadius: R.md, transition: "background 0.15s",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = C.borderLight)}
          onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
        >
          <Icon name="arrow-left" size={15} />
          Back
        </button>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 11, fontWeight: 500, color: C.textTer, letterSpacing: "0.06em", textTransform: "uppercase" }}>
            New role
          </div>
          <div style={{ fontSize: 15, fontWeight: 600, color: C.text }}>
            {form.title || "Untitled role"}
          </div>
        </div>
        <button
          onClick={() => {
            setForm(JUNIOR_AGENTIC_AI_PRESET);
            setStep(0);
            setValidationError("");
            setError("");
          }}
          title="Fill the form with a Junior Agentic AI Engineer preset"
          style={{
            display: "flex", alignItems: "center", gap: 6, fontSize: 12,
            fontWeight: 600, color: C.primary, background: C.primaryLight,
            border: `1px solid ${C.primaryMid}`, cursor: "pointer",
            fontFamily: "inherit", padding: "6px 12px", borderRadius: R.pill,
            transition: "background 0.15s",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = C.primaryMid)}
          onMouseLeave={(e) => (e.currentTarget.style.background = C.primaryLight)}
        >
          <Icon name="zap" size={13} />
          Autofill demo
        </button>
        {company?.name && (
          <span style={{ fontSize: 13, color: C.textSec, padding: "4px 12px", borderRadius: R.pill, background: C.borderLight }}>
            {company.name}
          </span>
        )}
      </header>

      {/* Main content */}
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "40px 24px" }}>
        <StepProgress current={step} total={5} />

        {/* Step title */}
        <div style={{ marginBottom: 28 }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: C.text, margin: 0 }}>
            {step === 0 && "Tell us the basics"}
            {step === 1 && "Describe the role"}
            {step === 2 && "Set requirements"}
            {step === 3 && "Screening & communication"}
            {step === 4 && "Review & publish"}
          </h2>
          <p style={{ fontSize: 14, color: C.textSec, marginTop: 6, marginBottom: 0 }}>
            {step === 0 && "Core details that help candidates understand the opportunity."}
            {step === 1 && "Help candidates understand what this role entails day-to-day."}
            {step === 2 && "Define what you need from candidates so we can score them accurately."}
            {step === 3 && "Configure how candidates are auto-shortlisted and how they'll be contacted."}
            {step === 4 && "Everything looks good? Publish to start receiving applications."}
          </p>
        </div>

        {/* Step content */}
        {step === 0 && <StepBasics form={form} update={update} />}
        {step === 1 && <StepDescription form={form} update={update} />}
        {step === 2 && <StepRequirements form={form} update={update} />}
        {step === 3 && <StepScreening form={form} update={update} />}
        {step === 4 && <StepReview form={form} />}

        {/* Validation error */}
        {validationError && (
          <div style={{
            marginTop: 20, padding: "10px 14px", borderRadius: R.md,
            background: C.redLight, border: `1px solid ${C.red}30`,
            display: "flex", alignItems: "center", gap: 8,
          }}>
            <Icon name="alert-tri" size={15} color={C.red} />
            <span style={{ fontSize: 13, color: C.redDark }}>{validationError}</span>
          </div>
        )}

        {error && (
          <div style={{
            marginTop: 20, padding: "10px 14px", borderRadius: R.md,
            background: C.redLight, border: `1px solid ${C.red}30`,
          }}>
            <span style={{ fontSize: 13, color: C.redDark }}>{error}</span>
          </div>
        )}
      </div>

      {/* Bottom nav bar */}
      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0,
        background: C.surface, borderTop: `1px solid ${C.border}`,
        padding: "14px 32px", display: "flex", alignItems: "center",
        justifyContent: "space-between", zIndex: 20,
        boxShadow: "0 -2px 12px rgba(0,0,0,0.06)",
      }}>
        <Btn
          variant="secondary"
          icon="arrow-left"
          onClick={handleBack}
          disabled={step === 0}
        >
          Back
        </Btn>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {/* Dot indicators */}
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              style={{
                width: i === step ? 20 : 6, height: 6,
                borderRadius: R.pill, transition: "all 0.2s",
                background: i === step ? C.primary : i < step ? C.green : C.border,
              }}
            />
          ))}
        </div>

        {step < 4 ? (
          <Btn variant="primary" onClick={handleNext}>
            Continue
            <Icon name="chevron-right" size={15} color="#fff" />
          </Btn>
        ) : (
          <Btn
            variant="primary"
            icon="send"
            onClick={handlePublish}
            disabled={busy || !company}
          >
            {busy ? "Publishing…" : "Publish role"}
          </Btn>
        )}
      </div>
    </div>
  );
}

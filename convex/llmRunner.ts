"use node";

import { internalAction, type ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { generateJson, generateJsonWithFile } from "./llmProvider";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  rubricSchema,
  resumeExtractSchema,
  atsEvaluationSchema,
  interviewPlanSchema,
  interviewEvaluationSchema,
  type AtsEvaluation,
  type InterviewEvaluation,
  type InterviewPlan,
  type ResumeExtract,
  type Rubric,
} from "./llmSchemas";
import { sanitizeVoiceInterviewPlan } from "./interviewPlanVoice";

type Job = Doc<"llmJobs">;
type MustHaveStatus = "strong" | "equivalent" | "partial" | "missing";

function clampScore(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)));
}

function normalizeInterviewEvaluation(evaluation: InterviewEvaluation): InterviewEvaluation {
  const communicationScore = clampScore(evaluation.communicationScore ?? 0);
  const skillDepthScore = clampScore(evaluation.skillDepthScore ?? 0);
  const roleFitScore = clampScore(evaluation.roleFitScore ?? 0);
  const problemSolvingScore = clampScore(evaluation.problemSolvingScore ?? 0);
  const motivationScore = clampScore(evaluation.motivationScore ?? 0);
  const consistencyScore = clampScore(evaluation.consistencyScore ?? 0);
  const resumeConsistencyScore = clampScore(evaluation.resumeConsistencyScore ?? 0);

  const overallScore = clampScore(
    evaluation.overallScore ?? Math.round(
      (communicationScore + skillDepthScore + roleFitScore + problemSolvingScore +
        motivationScore + consistencyScore + resumeConsistencyScore) / 7
    )
  );

  return {
    ...evaluation,
    overallScore,
    recommendation: evaluation.recommendation ?? (
      overallScore >= 80 ? "Strong Fit" : overallScore >= 55 ? "Maybe" : "Low Priority"
    ),
    communicationScore,
    skillDepthScore,
    roleFitScore,
    problemSolvingScore,
    motivationScore,
    consistencyScore,
    resumeConsistencyScore,
    strengths: evaluation.strengths ?? [],
    concerns: evaluation.concerns ?? [],
    claimsNeedingVerification: evaluation.claimsNeedingVerification ?? [],
    reasoning: evaluation.reasoning ?? "Evaluation based on interview transcript evidence.",
  };
}

function usableCandidateTranscript(
  transcript: Array<{ speaker: string; text: string; atMs?: number }>
) {
  return transcript
    .filter((turn) => turn.speaker === "candidate")
    .map((turn) => turn.text.trim())
    .filter((text) => text.length >= 20);
}

function normalizeAtsEvaluation(evaluation: AtsEvaluation): AtsEvaluation {
  const coverage = evaluation.mustHaveCoverage ?? [];
  const missingMustHaves = coverage.length > 0
    ? coverage
        .filter((item) => item.status === "missing")
        .map((item) => item.skill)
    : evaluation.missingMustHaves;
  const score = clampScore(evaluation.score);
  return {
    ...evaluation,
    score,
    recommendation: score >= 80 && missingMustHaves.length === 0
      ? "Strong Fit"
      : score >= 55
        ? "Maybe"
        : "Low Priority",
    mustHaveCoverage: coverage.map((item) => ({
      ...item,
      status: item.status as MustHaveStatus,
    })),
    missingMustHaves,
    skillMatchScore: clampScore(evaluation.skillMatchScore),
    experienceScore: clampScore(evaluation.experienceScore),
    educationScore: clampScore(evaluation.educationScore),
    roleFitScore: clampScore(evaluation.roleFitScore),
    keywordScore: clampScore(evaluation.keywordScore),
  };
}

function unwrapRubricArtifact(value: unknown): unknown {
  if (value !== null && typeof value === "object" && "rubric" in value) {
    return (value as { rubric: unknown }).rubric;
  }
  return value;
}

// --- Job handler dispatch ---

async function handleGenerateRubric(ctx: ActionCtx, job: Job): Promise<string | undefined> {
  const input = job.inputSnapshot as {
    title: string; companyName: string; jobDescription: string;
    mustHaveSkills: string[]; niceToHaveSkills: string[];
    experienceLevel?: string; location?: string; compensation?: string;
    customCriteria: string[]; knockoutQuestions: string[];
  };

  const rubric = await generateJson({
    system: `You create evidence-backed recruiting rubrics for an AI screening ATS. Be consistent, conservative, and auditable.

Return a rubric with:
- mustHaveSkills: array of { skill, weight (0-100), evidenceRequired, aliases, equivalentEvidence }
- niceToHaveSkills: array of { skill, weight (0-100), aliases }
- experienceCriteria: { minYears, preferredYears, relevanceWeight (0-100) }
- scoringGuidelines: string explaining scoring approach
- knockoutCriteria: array of disqualifying conditions

Rubric rules:
- Treat listed skills as capabilities, not exact keyword strings.
- Add common aliases, adjacent tools, vendors, frameworks, and proof patterns to aliases/equivalentEvidence.
- Vendor names are examples unless role text says one vendor is mandatory.
- Do not create knockout criteria from normal skill gaps.

Keep descriptions concise. Limit to 8 must-have skills and 6 nice-to-have skills.`,
    user: JSON.stringify(input, null, 2),
    provider: job.provider,
    maxTokens: 3000,
    schema: rubricSchema,
  });

  const artifactId = await ctx.runMutation(internal.artifacts.saveRoleRubric, {
    roleId: job.entityId,
    provider: job.provider,
    model: job.model,
    rubric
  });
  return String(artifactId);
}

async function handleParseResume(ctx: ActionCtx, job: Job): Promise<string | undefined> {
  const input = job.inputSnapshot as {
    applicationId: string;
    storageId?: string;
    resumeText?: string;
  };

  let extract;
  if (input.storageId) {
    const blob = await ctx.storage.get(input.storageId);
    if (!blob) throw new Error(`Resume file not found: ${input.storageId}`);
    const buffer = Buffer.from(await blob.arrayBuffer());
    const base64 = buffer.toString("base64");
    const mimeType = blob.type || "application/pdf";

    extract = await generateJsonWithFile({
      system: `You extract structured resume evidence from the uploaded document. Store skills with evidence level (expert/intermediate/beginner). Preserve evidence snippets. Flag vague claims without judging intent.

Return:
- skills: array of { name, level, evidence }
- experience: array of { title, company, years, highlights[] }
- education: array of { degree, institution, year? }
- summary: 2-sentence profile summary
- totalYearsExperience: number
- vagueClaims: array of claims lacking evidence`,
      fileBase64: base64,
      fileMimeType: mimeType,
      provider: job.provider,
      maxTokens: 8192,
      schema: resumeExtractSchema,
    });
  } else if (input.resumeText) {
    extract = await generateJson({
      system: `You extract structured resume evidence. Store skills with evidence level (expert/intermediate/beginner). Preserve evidence snippets. Flag vague claims without judging intent.

Return:
- skills: array of { name, level, evidence }
- experience: array of { title, company, years, highlights[] }
- education: array of { degree, institution, year? }
- summary: 2-sentence profile summary
- totalYearsExperience: number
- vagueClaims: array of claims lacking evidence`,
      user: input.resumeText,
      provider: job.provider,
      maxTokens: 8192,
      schema: resumeExtractSchema,
    });
  } else {
    throw new Error("No resume file or text provided");
  }

  const artifactId = await ctx.runMutation(internal.artifacts.saveResumeExtract, {
    applicationId: input.applicationId,
    provider: job.provider,
    model: job.model,
    extract
  });

  const atsInputHash = `ats_${job.entityId}_${job.inputHash}`;
  await ctx.runMutation(internal.llmJobs.enqueueJob, {
    kind: "ats_evaluate",
    entityId: job.entityId,
    entityTable: job.entityTable,
    inputHash: atsInputHash,
    inputSnapshot: { ...input, resumeExtract: extract },
    provider: job.provider,
    model: job.model
  });

  return String(artifactId);
}

async function handleAtsEvaluate(ctx: ActionCtx, job: Job): Promise<string | undefined> {
  const input = job.inputSnapshot as {
    applicationId: string;
    resumeText: string;
    resumeExtract: unknown;
    roleRubric?: unknown;
    customAnswers?: Record<string, string>;
  };

  const app = await ctx.runQuery(internal.applications.getApplicationInternal, {
    applicationId: input.applicationId,
  });
  if (!app) throw new Error(`Application ${input.applicationId} not found`);
  const roleId = String(app.roleId);

  let roleRubric = input.roleRubric;
  if (!roleRubric) {
    roleRubric = await ctx.runQuery(internal.artifacts.getLatestRoleRubricInternal, {
      roleId,
    });
  }
  const rubric = unwrapRubricArtifact(roleRubric);

  const role = await ctx.runQuery(internal.roles.getRoleInternal, {
    roleId: app.roleId as Id<"roles">
  });
  const atsThreshold = role?.atsThreshold ?? 75;

  const rawEvaluation: AtsEvaluation = await generateJson({
    system: `You are Aperture ATS Match Agent. Score candidates against role capabilities using evidence, not exact keyword matching. Missing evidence matters. Do not accuse lying; say claims need verification.

Soft-match rules:
- Match concepts, aliases, equivalent tools, vendor alternatives, and project evidence.
- Vendor examples are not mandatory unless role explicitly says only that vendor counts.
- Do not penalize resume for using a stronger/similar tool name instead of role wording.
- KeywordScore is low-impact evidence quality signal, not a gate.
- Mark a must-have "strong" when direct evidence exists.
- Mark "equivalent" when adjacent/vendor/tool evidence proves same capability.
- Mark "partial" when evidence is plausible but thin.
- Mark "missing" only when no credible evidence exists.
- Put only "missing" items in missingMustHaves.

Examples:
- Amazon Bedrock, Nova, Gemini, OpenAI, Anthropic, or model API integration can satisfy LLM API integration.
- LangGraph, LangChain, tool orchestration, multi-agent systems can satisfy agentic workflow experience.
- Semantic search, embeddings, vector memory, chunking, citations, vector databases can satisfy RAG/retrieval.
- GitHub plus shipped code can partially satisfy Git/version control if Git is not named.

Weights:
- must-have coverage: 40
- nice-to-have coverage: 15
- experience fit: 15
- project relevance: 15
- resume evidence quality: 10
- logistics/custom answers: 5

Calibration:
- A junior candidate with shipped agent/RAG projects and most must-have capabilities should usually be "Maybe" or "Strong Fit", not Low Priority.
- Do not score below 55 unless core role capability evidence is genuinely absent.

You MUST return ALL of these fields:
- score: number (0-100, weighted combination of sub-scores)
- recommendation: one of "Strong Fit", "Maybe", "Low Priority"
- mustHaveCoverage: array of { skill, status ("strong" | "equivalent" | "partial" | "missing"), evidence }
- missingMustHaves: string[] (only must-haves with status "missing")
- matchedSkills: string[] (skills confirmed by evidence)
- strengths: string[] (top 3-5 strengths)
- concerns: string[] (red flags or gaps)
- claimsNeedingVerification: string[] (vague claims)
- reasoning: string (2-3 sentence justification)
- skillMatchScore: number (0-100)
- experienceScore: number (0-100)
- educationScore: number (0-100)
- roleFitScore: number (0-100)
- keywordScore: number (0-100)`,
    user: JSON.stringify({
      roleRubric: rubric ?? { note: "No rubric available; score based on resume quality and completeness" },
      resumeExtract: input.resumeExtract,
      customAnswers: input.customAnswers ?? {}
    }, null, 2),
    provider: job.provider,
    maxTokens: 4096,
    schema: atsEvaluationSchema,
  });
  const evaluation = normalizeAtsEvaluation(rawEvaluation);

  const artifactId = await ctx.runMutation(internal.artifacts.saveAtsEvaluation, {
    applicationId: input.applicationId,
    provider: job.provider,
    model: job.model,
    evaluation
  });

  let status: "Shortlisted" | "ATS Screened";
  const hardMissingMustHaves = evaluation.mustHaveCoverage
    ?.filter((item) => item.status === "missing")
    .map((item) => item.skill) ?? evaluation.missingMustHaves;
  const passedAts = atsThreshold === 0 ||
    (evaluation.score >= atsThreshold && hardMissingMustHaves.length === 0);

  if (passedAts && atsThreshold > 0) {
    status = "Shortlisted";
  } else {
    status = "ATS Screened";
  }

  await ctx.runMutation(internal.applications.updateStatusInternal, {
    applicationId: input.applicationId,
    status,
    atsScore: evaluation.score
  });

  if (passedAts) {
    await ctx.runMutation(internal.llmJobs.enqueueJob, {
      kind: "generate_interview_plan",
      entityId: input.applicationId,
      entityTable: "applications",
      inputHash: `plan_${input.applicationId}_${Date.now()}`,
      inputSnapshot: {
        applicationId: input.applicationId,
        roleId,
        roleRubric: (rubric ?? null) as Rubric | null,
        resumeExtract: input.resumeExtract as ResumeExtract | null,
        atsEvaluation: evaluation,
      durationMinutes: 12,
      },
      provider: job.provider,
      model: job.model,
    });
  }

  return String(artifactId);
}

async function handleGenerateInterviewPlan(ctx: ActionCtx, job: Job): Promise<string | undefined> {
  const input = job.inputSnapshot as {
    applicationId: string;
    roleId?: string;
    roleRubric: unknown;
    resumeExtract: unknown;
    atsEvaluation: unknown;
    durationMinutes?: number;
  };

  const rawPlan = await generateJson({
    system: `You generate a SHORT 4-question screening that a candidate completes before the interview round. Keep it light and conversational — a quick chat about their experience, NOT a technical test, a quiz, or a deep-dive interview.

The questions should draw out what the candidate has actually worked on: which parts of the tech or which features they personally handled, and roughly how they built them. Stay at a natural, high level — do not push for deep internals.

Question rules:
- Return exactly 4 questions. No more, no fewer.
- Questions 1–3 must each reference a specific claim, project, company, role, or skill from THIS candidate's resume. No generic questions.
- Keep each question simple, open, and conversational — answerable in 1–2 minutes of natural talking.
- For the resume questions, ask which part of the tech or which feature they personally handled and roughly how they built it. Do NOT grill on system design, architecture, scaling, optimization, exact metrics, tradeoffs, or "how did you ensure / scale / handle X".
- Question 1: ask them to walk through one specific, high-impact resume claim — what part of it they personally built or handled, and roughly how (category: claim_verification, include resumeClaim).
- Question 2: ask about a specific role or project from the resume — which part of the tech or which feature they personally handled, and how they built it (category: resume_depth).
- Question 3: ask about a specific skill or area the role needs that also appears on their resume — where they used it and what they built with it (category: role_fit).
- Question 4: a light, friendly, forward-looking question asking what recent development in their field they are most excited about right now. Do NOT tie it to the resume and do NOT go deep (category: motivation).
- followUp: ONE short, plain follow-up per question, used only if the first answer is too thin. It is NOT a deeper technical probe.
- evaluationCriteria: describe what a clear, specific answer looks like for this question.
- timeMinutes: budget per question; total must equal durationMinutes.

Scripts:
- openingScript: warm, natural welcome. State the candidate's name and the role, and that this is a short screening before the interview round — about 10 minutes. Nothing else.
- closingScript: brief, warm close. Thank them and say the team will be in touch.

Also return:
- verificationTargets: the specific resume topics these questions touch on
- roleFitCriteria: the must-have capabilities from the rubric
- totalMinutes: sum of question budgets`,
    user: JSON.stringify({
      roleRubric: input.roleRubric,
      resumeExtract: input.resumeExtract,
      atsEvaluation: input.atsEvaluation,
      durationMinutes: input.durationMinutes ?? 10
    }, null, 2),
    provider: job.provider,
    maxTokens: 2200,
    schema: interviewPlanSchema,
  });

  const plan = sanitizeVoiceInterviewPlan(rawPlan as InterviewPlan);

  const artifactId = await ctx.runMutation(internal.artifacts.saveInterviewPlan, {
    applicationId: input.applicationId,
    provider: job.provider,
    model: job.model,
    plan
  });

  const app = await ctx.runQuery(internal.applications.getApplicationInternal, {
    applicationId: input.applicationId,
  });
  if (app) {
    await ctx.runMutation(internal.interviews.autoCreateInvite, {
      applicationId: input.applicationId,
      roleId: input.roleId ?? String(app.roleId),
    });
  }

  return String(artifactId);
}

async function handleEvaluateInterview(ctx: ActionCtx, job: Job): Promise<string | undefined> {
  const input = job.inputSnapshot as {
    applicationId: string;
    sessionId: string;
    roleTitle?: string;
    candidateName?: string;
    roleRubric: Rubric | null;
    resumeExtract: ResumeExtract | null;
    interviewPlan: InterviewPlan | null;
    atsEvaluation?: AtsEvaluation | null;
    transcript: Array<{ speaker: string; text: string; atMs?: number }>;
  };

  const candidateTurns = usableCandidateTranscript(input.transcript);
  if (candidateTurns.length === 0) {
    throw new Error("Interview evaluation unavailable: no usable candidate transcript was recorded");
  }

  const rawEvaluation: InterviewEvaluation = await generateJson({
    system: `You evaluate voice interview transcripts for hiring screening. Evidence only. Use 'claims needing verification' and 'resume consistency concerns', never accuse dishonesty.

If transcript is incomplete, missing, or mostly agent speech, do not invent evidence. Use concerns and claimsNeedingVerification to explain missing evidence.
Do not assign a zero score because of parser/transcription failure. Score only from actual candidate evidence.

You MUST return ALL of these fields:
- overallScore (0-100): holistic interview performance
- recommendation: exactly one of "Strong Fit", "Maybe", "Low Priority"
- communicationScore, skillDepthScore, roleFitScore, problemSolvingScore, motivationScore, consistencyScore, resumeConsistencyScore (each 0-100)
- strengths: array of strings
- concerns: array of strings
- claimsNeedingVerification: array of strings
- bestAnswer: nullable string
- weakestAnswer: nullable string
- reasoning: string explaining the evaluation`,
    user: JSON.stringify({
      roleRubric: input.roleRubric,
      resumeExtract: input.resumeExtract,
      interviewPlan: input.interviewPlan,
      atsEvaluation: input.atsEvaluation ?? null,
      transcript: input.transcript
    }, null, 2),
    provider: job.provider,
    maxTokens: 2400,
    schema: interviewEvaluationSchema,
  });
  const evaluation = normalizeInterviewEvaluation(rawEvaluation);

  const artifactId = await ctx.runMutation(internal.artifacts.saveInterviewEvaluation, {
    applicationId: input.applicationId,
    sessionId: input.sessionId,
    provider: job.provider,
    model: job.model,
    evaluation
  });

  const atsEvaluation = await ctx.runQuery(internal.artifacts.getLatestAtsEvaluationInternal, {
    applicationId: input.applicationId,
  });

  await ctx.runMutation(internal.llmJobs.enqueueJob, {
    kind: "generate_report",
    entityId: job.entityId,
    entityTable: job.entityTable,
    inputHash: `report_${input.sessionId}`,
    inputSnapshot: {
      ...input,
      interviewEvaluation: evaluation,
      atsEvaluation: atsEvaluation?.evaluation ?? null,
      roleTitle: input.roleTitle,
      candidateName: input.candidateName,
    },
    provider: job.provider,
    model: job.model
  });

  await ctx.scheduler.runAfter(0, internal.llmRunner.processNextJob, {});

  return String(artifactId);
}

async function handleGenerateReport(ctx: ActionCtx, job: Job): Promise<string | undefined> {
  const input = job.inputSnapshot as {
    applicationId: string;
    roleTitle?: string;
    candidateName?: string;
    roleRubric: Rubric | null;
    resumeExtract: ResumeExtract | null;
    atsEvaluation?: AtsEvaluation;
    interviewEvaluation: InterviewEvaluation;
  };

  const atsEval = input.atsEvaluation;
  const ivEval = input.interviewEvaluation;

  const report = {
    title: `${input.candidateName ?? "Candidate"} - ${input.roleTitle ?? "Role"} Screening Report`,
    recommendation: ivEval.recommendation,
    scores: {
      ats: atsEval?.score ?? 0,
      overallInterview: ivEval.overallScore,
      communication: ivEval.communicationScore,
      skillDepth: ivEval.skillDepthScore,
      resumeConsistency: ivEval.resumeConsistencyScore,
      roleFit: ivEval.roleFitScore
    },
    strengths: ivEval.strengths,
    concerns: [...(atsEval?.concerns ?? []), ...ivEval.concerns],
    claimsNeedingVerification: [
      ...(atsEval?.claimsNeedingVerification ?? []),
      ...ivEval.claimsNeedingVerification
    ],
    bestAnswer: ivEval.bestAnswer,
    weakestAnswer: ivEval.weakestAnswer,
    missingMustHaves: atsEval?.missingMustHaves ?? []
  };

  const artifactId = await ctx.runMutation(internal.artifacts.saveReport, {
    applicationId: input.applicationId,
    title: report.title,
    recommendation: report.recommendation,
    report
  });

  await ctx.runMutation(internal.applications.updateStatusInternal, {
    applicationId: input.applicationId,
    status: "Reviewed",
    interviewScore: report.scores.overallInterview
  });

  return String(artifactId);
}

// --- Main job processor ---

const HANDLERS: Record<string, (ctx: ActionCtx, job: Job) => Promise<string | undefined>> = {
  generate_rubric: handleGenerateRubric,
  parse_resume: handleParseResume,
  ats_evaluate: handleAtsEvaluate,
  generate_interview_plan: handleGenerateInterviewPlan,
  evaluate_interview: handleEvaluateInterview,
  generate_report: handleGenerateReport
};

export const processNextJob = internalAction({
  args: {},
  handler: async (ctx) => {
    const pendingJobs = await ctx.runQuery(internal.llmJobs.listPendingJobs, {});
    if (pendingJobs.length === 0) return;

    const leaseOwner = `runner_${Date.now()}_${crypto.randomUUID()}`;

    for (const pending of pendingJobs) {
      const job = await ctx.runMutation(internal.llmJobs.claimJob, {
        jobId: pending._id,
        leaseOwner
      });
      if (!job) continue;

      const handler = HANDLERS[job.kind];
      if (!handler) {
        console.error("[llmRunner] unknown_job_kind", {
          jobId: job._id,
          kind: job.kind,
          entityId: job.entityId,
        });
        await ctx.runMutation(internal.llmJobs.failJob, {
          jobId: job._id,
          leaseOwner,
          error: `Unknown job kind: ${job.kind}`
        });
        continue;
      }

      try {
        const startedAt = Date.now();
        console.info("[llmRunner] job_start", {
          jobId: job._id,
          kind: job.kind,
          entityId: job.entityId,
          provider: job.provider,
          attempt: job.attemptCount + 1,
        });
        const artifactId = await handler(ctx, job);
        await ctx.runMutation(internal.llmJobs.completeJob, {
          jobId: job._id,
          leaseOwner,
          resultArtifactId: artifactId
        });
        console.info("[llmRunner] job_success", {
          jobId: job._id,
          kind: job.kind,
          artifactId,
          durationMs: Date.now() - startedAt,
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        console.error("[llmRunner] job_failed", {
          jobId: job._id,
          kind: job.kind,
          entityId: job.entityId,
          error: message,
        });
        await ctx.runMutation(internal.llmJobs.failJob, {
          jobId: job._id,
          leaseOwner,
          error: message
        });
      }
    }
  }
});

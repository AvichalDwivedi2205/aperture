import { z } from "zod";

const flexStringArray = z.union([z.array(z.string()), z.string()]).transform(v =>
  typeof v === "string" ? (v.trim() ? [v] : []) : v
);

// --- Rubric (handleGenerateRubric) ---

export const rubricSchema = z.object({
  mustHaveSkills: z.array(
    z.object({
      skill: z.string(),
      weight: z.number(),
      evidenceRequired: z.string(),
      aliases: flexStringArray.optional(),
      equivalentEvidence: flexStringArray.optional(),
    })
  ),
  niceToHaveSkills: z.array(
    z.object({
      skill: z.string(),
      weight: z.number(),
      aliases: flexStringArray.optional(),
    })
  ),
  experienceCriteria: z.object({
    minYears: z.number(),
    preferredYears: z.number(),
    relevanceWeight: z.number(),
  }),
  scoringGuidelines: z.string(),
  knockoutCriteria: z.array(z.string()),
});
export type Rubric = z.infer<typeof rubricSchema>;

// --- Resume Extract (handleParseResume) ---

const flexNumber = z.union([z.number(), z.string()]).transform(v =>
  typeof v === "string" ? parseFloat(v) || 0 : v
);

export const resumeExtractSchema = z.object({
  skills: z.array(
    z.object({
      name: z.string(),
      level: z.string(),
      evidence: z.string(),
    })
  ),
  experience: z.array(
    z.object({
      title: z.string(),
      company: z.string(),
      years: flexNumber,
      highlights: z.array(z.string()),
    })
  ),
  education: z.array(
    z.object({
      degree: z.string(),
      institution: z.string(),
      year: flexNumber.optional(),
    })
  ),
  summary: z.string(),
  totalYearsExperience: flexNumber,
  vagueClaims: z.array(z.string()),
});
export type ResumeExtract = z.infer<typeof resumeExtractSchema>;

// --- ATS Evaluation (handleAtsEvaluate) ---
// Field names match frontend: candidates/[applicationId]/page.tsx

export const atsEvaluationSchema = z.object({
  score: z.number(),
  recommendation: z.enum(["Strong Fit", "Maybe", "Low Priority"]),
  mustHaveCoverage: z.array(
    z.object({
      skill: z.string(),
      status: z.enum(["strong", "equivalent", "partial", "missing"]),
      evidence: z.string().optional(),
    })
  ),
  missingMustHaves: z.array(z.string()),
  matchedSkills: z.array(z.string()),
  strengths: z.array(z.string()),
  concerns: z.array(z.string()),
  claimsNeedingVerification: z.array(z.string()),
  reasoning: z.string(),
  skillMatchScore: z.number(),
  experienceScore: z.number(),
  educationScore: z.number(),
  roleFitScore: z.number(),
  keywordScore: z.number(),
});
export type AtsEvaluation = z.infer<typeof atsEvaluationSchema>;

// --- Interview Plan (handleGenerateInterviewPlan) ---

export const interviewQuestionCategorySchema = z.enum([
  "claim_verification",
  "resume_depth",
  "technical_depth",
  "product_depth",
  "behavioral",
  "role_fit",
  "problem_solving",
  "communication",
  "motivation",
]);

export const interviewPlanSchema = z.object({
  questions: z.array(
    z.object({
      category: interviewQuestionCategorySchema,
      question: z.string(),
      followUp: z.string().optional(),
      evaluationCriteria: z.string(),
      timeMinutes: z.number(),
      resumeClaim: z.string().optional(),
    })
  ).length(4),
  totalMinutes: z.number(),
  openingScript: z.string(),
  closingScript: z.string(),
  verificationTargets: z.array(z.string()).optional(),
  roleFitCriteria: z.array(z.string()).optional(),
});
export type InterviewPlan = z.infer<typeof interviewPlanSchema>;

// --- Interview Evaluation (handleEvaluateInterview) ---
// Field names match frontend: candidates page + reports page

export const interviewEvaluationSchema = z.object({
  overallScore: z.number(),
  recommendation: z.enum(["Strong Fit", "Maybe", "Low Priority"]),
  communicationScore: z.number(),
  skillDepthScore: z.number(),
  roleFitScore: z.number(),
  problemSolvingScore: z.number(),
  motivationScore: z.number(),
  consistencyScore: z.number(),
  resumeConsistencyScore: z.number(),
  strengths: z.array(z.string()),
  concerns: z.array(z.string()),
  claimsNeedingVerification: z.array(z.string()),
  bestAnswer: z.string().nullable(),
  weakestAnswer: z.string().nullable(),
  reasoning: z.string(),
});
export type InterviewEvaluation = z.infer<typeof interviewEvaluationSchema>;

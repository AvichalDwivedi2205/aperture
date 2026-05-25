import { v } from "convex/values";

export const applicationStatus = v.union(
  v.literal("Applied"),
  v.literal("ATS Screened"),
  v.literal("Shortlisted"),
  v.literal("Plan Failed"),
  v.literal("Interview Invited"),
  v.literal("Interview Completed"),
  v.literal("Evaluation Failed"),
  v.literal("Reviewed"),
  v.literal("Moved Forward"),
  v.literal("Rejected"),
  v.literal("Processing Failed")
);

export const llmJobStatus = v.union(
  v.literal("queued"),
  v.literal("running"),
  v.literal("succeeded"),
  v.literal("failed"),
  v.literal("retrying")
);

export const recruiterRole = v.union(
  v.literal("admin"),
  v.literal("recruiter"),
  v.literal("reviewer")
);

export const customAnswers = v.record(v.string(), v.string());

export const rubric = v.object({
  mustHaveSkills: v.array(v.object({
    skill: v.string(),
    weight: v.number(),
    evidenceRequired: v.string(),
    aliases: v.optional(v.array(v.string())),
    equivalentEvidence: v.optional(v.array(v.string())),
  })),
  niceToHaveSkills: v.array(v.object({
    skill: v.string(),
    weight: v.number(),
    aliases: v.optional(v.array(v.string())),
  })),
  experienceCriteria: v.object({
    minYears: v.number(),
    preferredYears: v.number(),
    relevanceWeight: v.number(),
  }),
  scoringGuidelines: v.string(),
  knockoutCriteria: v.array(v.string()),
});

const flexNumber = v.union(v.number(), v.string());

export const resumeExtract = v.object({
  skills: v.array(v.object({
    name: v.string(),
    level: v.string(),
    evidence: v.string(),
  })),
  experience: v.array(v.object({
    title: v.string(),
    company: v.string(),
    years: flexNumber,
    highlights: v.array(v.string()),
  })),
  education: v.array(v.object({
    degree: v.string(),
    institution: v.string(),
    year: v.optional(flexNumber),
  })),
  summary: v.string(),
  totalYearsExperience: flexNumber,
  vagueClaims: v.array(v.string()),
});

export const atsEvaluation = v.object({
  score: v.number(),
  recommendation: v.union(v.literal("Strong Fit"), v.literal("Maybe"), v.literal("Low Priority")),
  mustHaveCoverage: v.array(v.object({
    skill: v.string(),
    status: v.union(
      v.literal("strong"),
      v.literal("equivalent"),
      v.literal("partial"),
      v.literal("missing")
    ),
    evidence: v.optional(v.string()),
  })),
  missingMustHaves: v.array(v.string()),
  matchedSkills: v.array(v.string()),
  strengths: v.array(v.string()),
  concerns: v.array(v.string()),
  claimsNeedingVerification: v.array(v.string()),
  reasoning: v.string(),
  skillMatchScore: v.number(),
  experienceScore: v.number(),
  educationScore: v.number(),
  roleFitScore: v.number(),
  keywordScore: v.number(),
});

export const interviewPlan = v.object({
  questions: v.array(v.object({
    category: v.union(
      v.literal("claim_verification"),
      v.literal("resume_depth"),
      v.literal("technical_depth"),
      v.literal("product_depth"),
      v.literal("behavioral"),
      v.literal("role_fit"),
      v.literal("problem_solving"),
      v.literal("communication"),
      v.literal("motivation"),
      v.string(),
    ),
    question: v.string(),
    followUp: v.optional(v.string()),
    evaluationCriteria: v.string(),
    timeMinutes: v.number(),
    resumeClaim: v.optional(v.string()),
  })),
  totalMinutes: v.number(),
  openingScript: v.string(),
  closingScript: v.string(),
  verificationTargets: v.optional(v.array(v.string())),
  roleFitCriteria: v.optional(v.array(v.string())),
});

export const interviewEvaluation = v.object({
  overallScore: v.number(),
  recommendation: v.union(v.literal("Strong Fit"), v.literal("Maybe"), v.literal("Low Priority")),
  communicationScore: v.number(),
  skillDepthScore: v.number(),
  roleFitScore: v.number(),
  problemSolvingScore: v.number(),
  motivationScore: v.number(),
  consistencyScore: v.number(),
  resumeConsistencyScore: v.number(),
  strengths: v.array(v.string()),
  concerns: v.array(v.string()),
  claimsNeedingVerification: v.array(v.string()),
  bestAnswer: v.union(v.string(), v.null()),
  weakestAnswer: v.union(v.string(), v.null()),
  reasoning: v.string(),
});

export const report = v.object({
  title: v.string(),
  recommendation: v.string(),
  scores: v.object({
    ats: v.number(),
    overallInterview: v.number(),
    communication: v.number(),
    skillDepth: v.number(),
    resumeConsistency: v.number(),
    roleFit: v.number(),
  }),
  strengths: v.array(v.string()),
  concerns: v.array(v.string()),
  claimsNeedingVerification: v.array(v.string()),
  bestAnswer: v.union(v.string(), v.null()),
  weakestAnswer: v.union(v.string(), v.null()),
  missingMustHaves: v.array(v.string()),
});

const nullableRubric = v.union(rubric, v.null());
const nullableResumeExtract = v.union(resumeExtract, v.null());
const nullableAtsEvaluation = v.union(atsEvaluation, v.null());
const nullableInterviewPlan = v.union(interviewPlan, v.null());

export const transcriptTurn = v.object({
  speaker: v.string(),
  text: v.string(),
  atMs: v.optional(v.number()),
});

export const llmJobInputSnapshot = v.object({
  title: v.optional(v.string()),
  companyName: v.optional(v.string()),
  jobDescription: v.optional(v.string()),
  mustHaveSkills: v.optional(v.array(v.string())),
  niceToHaveSkills: v.optional(v.array(v.string())),
  experienceLevel: v.optional(v.string()),
  location: v.optional(v.string()),
  compensation: v.optional(v.string()),
  customCriteria: v.optional(v.array(v.string())),
  knockoutQuestions: v.optional(v.array(v.string())),
  applicationId: v.optional(v.string()),
  roleId: v.optional(v.string()),
  sessionId: v.optional(v.string()),
  durationMinutes: v.optional(v.number()),
  storageId: v.optional(v.string()),
  resumeText: v.optional(v.string()),
  roleTitle: v.optional(v.string()),
  candidateName: v.optional(v.string()),
  customAnswers: v.optional(customAnswers),
  roleRubric: v.optional(nullableRubric),
  resumeExtract: v.optional(nullableResumeExtract),
  atsEvaluation: v.optional(nullableAtsEvaluation),
  interviewPlan: v.optional(nullableInterviewPlan),
  interviewEvaluation: v.optional(interviewEvaluation),
  transcript: v.optional(v.array(transcriptTurn)),
});

export const scalar = v.union(v.string(), v.number(), v.boolean(), v.null());
export const metadata = v.record(v.string(), v.union(scalar, v.array(scalar)));

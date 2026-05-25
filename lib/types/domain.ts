export type ApplicationStatus =
  | "Applied"
  | "ATS Screened"
  | "Shortlisted"
  | "Plan Failed"
  | "Interview Invited"
  | "Interview Completed"
  | "Evaluation Failed"
  | "Reviewed"
  | "Moved Forward"
  | "Rejected"
  | "Processing Failed"
  | "Needs Manual Review"
  | "Low Priority";

export type EmailType =
  | "application_confirmation"
  | "interview_invite"
  | "interview_reminder"
  | "interview_completion_confirmation"
  | "recruiter_completion_notification";

export type EmailStatus =
  | "queued"
  | "sent"
  | "delivered"
  | "opened"
  | "clicked"
  | "bounced"
  | "complained"
  | "failed";

export type SkillEvidenceLevel =
  | "missing"
  | "mentioned_only"
  | "project_evidence"
  | "professional_evidence"
  | "deep_evidence";

export type RoleRubric = {
  mustHaveSkills: Array<{ name: string; weight: number; evidenceRequired: boolean }>;
  niceToHaveSkills: Array<{ name: string; weight: number }>;
  experience: {
    minYears?: number;
    targetYears?: number;
    seniority?: string;
  };
  logistics: {
    locationPolicy?: string;
    compensationRange?: string;
  };
  knockoutRules: Array<{ question: string; expected: string; required: boolean }>;
  customCriteria: Array<{ name: string; description: string; weight: number }>;
  scoringWeights: {
    mustHave: number;
    niceToHave: number;
    experience: number;
    projectRelevance: number;
    resumeQuality: number;
    logistics: number;
  };
  interviewCompetencies: string[];
};

export type ResumeExtract = {
  skills: Array<{ name: string; evidenceLevel: SkillEvidenceLevel; evidenceText?: string }>;
  projects: Array<{
    name: string;
    summary: string;
    skillsUsed: string[];
    ownershipSignals: string[];
    evidenceText: string;
  }>;
  workExperience: Array<{
    company: string;
    title: string;
    startDate?: string;
    endDate?: string;
    durationMonths?: number;
    evidenceText?: string;
  }>;
  education: Array<{ institution: string; credential?: string; dates?: string; evidenceText?: string }>;
  links: { github?: string; linkedin?: string; portfolio?: string };
  vagueClaims: string[];
  rawEvidenceSummary: string;
};

export type AtsEvaluation = {
  score: number;
  recommendation: "Strong Fit" | "Maybe" | "Low Priority";
  mustHaveCoverage: Array<{
    skill: string;
    status: "strong" | "equivalent" | "partial" | "missing";
    evidence?: string;
  }>;
  missingMustHaves: string[];
  projectRelevance: { score: number; reason: string };
  experienceFit: { score: number; reason: string };
  logisticsFit: { score: number; reason: string };
  resumeQuality: { score: number; reason: string };
  concerns: string[];
  claimsNeedingVerification: string[];
  reasoning: string;
};

export type InterviewPlan = {
  durationMinutes: number;
  openingScript: string;
  questions: Array<{
    id: string;
    kind: "role_specific" | "resume_depth" | "claim_verification" | "problem_solving" | "communication" | "motivation";
    question: string;
    followUpGoal: string;
    evaluates: string[];
  }>;
  closingScript: string;
};

export type InterviewEvaluation = {
  overallScore: number;
  communicationScore: number;
  skillDepthScore: number;
  resumeConsistencyScore: number;
  roleFitScore: number;
  recommendation: "Strong Fit" | "Maybe" | "Low Priority";
  strengths: string[];
  concerns: string[];
  bestAnswer: string;
  weakestAnswer: string;
  claimsNeedingVerification: string[];
  reasoning: string;
};

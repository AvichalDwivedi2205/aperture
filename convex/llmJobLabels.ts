export const FAILURE_APPLICATION_STATUSES = [
  "Plan Failed",
  "Processing Failed",
  "Evaluation Failed",
] as const;

export type FailureApplicationStatus = (typeof FAILURE_APPLICATION_STATUSES)[number];

export const LLM_JOB_LABELS: Record<string, string> = {
  generate_rubric: "Rubric generation",
  parse_resume: "Resume parsing",
  ats_evaluate: "ATS evaluation",
  generate_interview_plan: "Interview plan generation",
  evaluate_interview: "Interview evaluation",
  generate_report: "Report generation",
};

export function llmJobLabel(kind: string): string {
  return LLM_JOB_LABELS[kind] ?? kind.replace(/_/g, " ");
}

export function deadLetterStatusForJobKind(kind: string): FailureApplicationStatus | null {
  switch (kind) {
    case "generate_interview_plan":
      return "Plan Failed";
    case "evaluate_interview":
    case "generate_report":
      return "Evaluation Failed";
    case "parse_resume":
    case "ats_evaluate":
      return "Processing Failed";
    default:
      return null;
  }
}

export function retryResetStatusForJobKind(kind: string): string | null {
  switch (kind) {
    case "generate_interview_plan":
      return "Shortlisted";
    case "parse_resume":
    case "ats_evaluate":
      return "Applied";
    case "evaluate_interview":
    case "generate_report":
      return "Interview Completed";
    default:
      return null;
  }
}

const TERMINAL_STATUSES = new Set(["Moved Forward", "Rejected"]);

export function shouldApplyDeadLetter(appStatus: string): boolean {
  return !TERMINAL_STATUSES.has(appStatus);
}

export function isFailureApplicationStatus(status: string): boolean {
  return (FAILURE_APPLICATION_STATUSES as readonly string[]).includes(status);
}

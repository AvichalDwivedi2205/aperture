import type { InterviewPlan } from "./llmSchemas";

const FALLBACK_OPENING = "Welcome to your screening interview.";
const FALLBACK_CLOSING = "Thank you for your time. We'll be in touch.";
const FALLBACK_QUESTION =
  "Tell me about a project or role from your resume — which part of the tech or feature did you personally handle, and roughly how?";
const FALLBACK_FOLLOWUP =
  "What part of it did you handle yourself?";

function sanitizeText(text: string, fallback: string): string {
  const trimmed = (text ?? "").trim();
  return trimmed || fallback;
}

export function sanitizeVoiceInterviewPlan(plan: InterviewPlan): InterviewPlan {
  const openingScript = sanitizeText(plan.openingScript, FALLBACK_OPENING);
  const closingScript = sanitizeText(plan.closingScript, FALLBACK_CLOSING);

  const questions = plan.questions.map((question) => ({
    ...question,
    question: sanitizeText(question.question, FALLBACK_QUESTION),
    followUp: question.followUp
      ? sanitizeText(question.followUp, FALLBACK_FOLLOWUP)
      : question.followUp,
  }));

  return {
    ...plan,
    openingScript,
    closingScript,
    questions,
  };
}

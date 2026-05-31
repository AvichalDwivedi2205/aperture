import { internalAction, internalMutation, internalQuery, type MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";

const LEGACY_TECH_ROLE_SLUG = "demo-software-developer-final-round";
const SALES_ROLE_SLUG = "demo-sales-development-representative-final-round";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const DAY_MS = 24 * 60 * 60 * 1000;

const TECH_CANDIDATES = [
  ["Aarav Mehta", "Rejected", 38, 44],
  ["Nisha Kapoor", "Rejected", 49, 52],
  ["Rohan Iyer", "Interview Completed", 62, 59],
  ["Meera Shah", "Reviewed", 78, 69],
  ["Kabir Malhotra", "Interview Completed", 82, 75],
  ["Ananya Rao", "Interview Completed", 85, 78],
  ["Dev Khanna", "Moved Forward", 88, 81],
  ["Ishita Verma", "Moved Forward", 91, 86],
  ["Arjun Nair", "Moved Forward", 94, 89],
  ["Sana Mirza", "Moved Forward", 96, 92],
] as const;

const SALES_CANDIDATES = [
  ["Vivan Joshi", "Rejected", 41, 45],
  ["Tara Singh", "Rejected", 52, 54],
  ["Neel Banerjee", "Interview Completed", 64, 61],
  ["Pooja Menon", "Reviewed", 77, 70],
  ["Yash Patel", "Interview Completed", 80, 76],
  ["Riya Desai", "Interview Completed", 84, 78],
  ["Aditya Bose", "Moved Forward", 86, 80],
  ["Kavya Jain", "Moved Forward", 89, 84],
  ["Rahul Sethi", "Moved Forward", 92, 88],
  ["Zara Khan", "Moved Forward", 95, 93],
] as const;

const TECH_CONTACTS = [
  ["aarav.mehta@example.com", "+91 98765 43120", "aarav-mehta-ai"],
  ["nisha.kapoor@example.com", "+91 98102 76431", "nisha-kapoor-engineer"],
  ["rohan.iyer@example.com", "+91 99870 21546", "rohan-iyer-dev"],
  ["meera.shah@example.com", "+91 98204 61937", "meera-shah-ai"],
  ["kabir.malhotra@example.com", "+91 99108 35264", "kabir-malhotra"],
  ["ananya.rao@example.com", "+91 98450 72319", "ananya-rao-agents"],
  ["dev.khanna@example.com", "+91 98990 41682", "dev-khanna-ai"],
  ["ishita.verma@example.com", "+91 97691 53840", "ishita-verma-engineer"],
  ["arjun.nair@example.com", "+91 97461 82035", "arjun-nair-ai"],
  ["sana.mirza@example.com", "+91 99306 14728", "sana-mirza-dev"],
] as const;

const SALES_CONTACTS = [
  ["vivan.joshi@example.com", "+91 98710 63254", "vivan-joshi-sales"],
  ["tara.singh@example.com", "+91 98117 40593", "tara-singh-b2b"],
  ["neel.banerjee@example.com", "+91 98310 72648", "neel-banerjee-growth"],
  ["pooja.menon@example.com", "+91 98460 38127", "pooja-menon-sales"],
  ["yash.patel@example.com", "+91 99090 57416", "yash-patel-sdr"],
  ["riya.desai@example.com", "+91 98250 61843", "riya-desai-b2b"],
  ["aditya.bose@example.com", "+91 98301 45296", "aditya-bose-sales"],
  ["kavya.jain@example.com", "+91 98733 29104", "kavya-jain-growth"],
  ["rahul.sethi@example.com", "+91 98181 76325", "rahul-sethi-sdr"],
  ["zara.khan@example.com", "+91 98921 54087", "zara-khan-sales"],
] as const;

type DemoStatus = Doc<"applications">["status"];
type FinalAssignmentStatus = Doc<"finalRoundAssignments">["status"];

function legacyDemoEmail(role: "tech" | "sales", index: number) {
  return `demo.${role}.${String(index + 1).padStart(2, "0")}@aperture.local`;
}

function candidateContact(role: "tech" | "sales", index: number) {
  return role === "tech" ? TECH_CONTACTS[index] : SALES_CONTACTS[index];
}

function recommendation(score: number) {
  if (score >= 85) return "Strong Fit" as const;
  if (score >= 60) return "Maybe" as const;
  return "Low Priority" as const;
}

function finalRecommendation(score: number) {
  if (score >= 88) return "Strong Hire" as const;
  if (score >= 75) return "Hire" as const;
  if (score >= 58) return "Hold" as const;
  return "Reject" as const;
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function findRecruiter(ctx: MutationCtx, recruiterEmail: string) {
  const recruiters = await ctx.db.query("recruiters").take(200);
  const recruiter = recruiters.find((item) => item.email.toLowerCase() === recruiterEmail.toLowerCase());
  if (!recruiter) {
    throw new Error(`Recruiter ${recruiterEmail} not found. Sign in once and create the company profile first.`);
  }
  return recruiter;
}

async function ensureRole(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  companyName: string,
  kind: "tech" | "sales",
) {
  if (kind === "tech") {
    const roles = await ctx.db.query("roles").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(100);
    const target = roles.find((role) => role.title.trim().toLowerCase() === "junior agentic ai engineer");
    if (!target) throw new Error("Junior Agentic AI Engineer role not found. Create role before demo seed.");
    return target._id;
  }
  const publicSlug = SALES_ROLE_SLUG;
  const existing = await ctx.db.query("roles").withIndex("by_public_slug", (q) => q.eq("publicSlug", publicSlug)).first();
  const now = Date.now();
  const role = {
    companyId,
    title: "Sales Development Representative",
    companyName,
    publicSlug,
    jobDescription: "Run thoughtful outbound conversations, discover buyer pain, handle objections, communicate business value, and close for clear next steps.",
    mustHaveSkills: ["Outbound communication", "Discovery", "Objection handling", "Closing"],
    niceToHaveSkills: ["B2B SaaS", "CRM", "Startup sales"],
    experienceLevel: "Intern to SDR / BDR",
    location: "Remote / Bengaluru",
    compensation: "Competitive",
    customCriteria: ["Adapts under pressure", "Asks strong discovery questions"],
    knockoutQuestions: ["Are you comfortable with cold outreach?"],
    atsThreshold: 65,
    inviteExpiryHours: 72,
    status: "active" as const,
    updatedAt: now,
  };
  if (existing) {
    await ctx.db.patch(existing._id, role);
    return existing._id;
  }
  return ctx.db.insert("roles", { ...role, createdAt: now });
}

async function migrateLegacyTechRole(ctx: MutationCtx, companyId: Id<"companies">, targetRoleId: Id<"roles">) {
  const legacyRole = await ctx.db.query("roles").withIndex("by_public_slug", (q) => q.eq("publicSlug", LEGACY_TECH_ROLE_SLUG)).first();
  if (!legacyRole || legacyRole.companyId !== companyId || legacyRole._id === targetRoleId) return;
  const applications = await ctx.db.query("applications").withIndex("by_role", (q) => q.eq("roleId", legacyRole._id)).take(100);
  for (const application of applications) {
    await ctx.db.patch(application._id, { roleId: targetRoleId });
    const assignments = await ctx.db.query("finalRoundAssignments").withIndex("by_application", (q) => q.eq("applicationId", application._id)).take(10);
    for (const assignment of assignments) await ctx.db.patch(assignment._id, { roleId: targetRoleId });
  }
  const rubrics = await ctx.db.query("roleRubrics").withIndex("by_role", (q) => q.eq("roleId", legacyRole._id)).take(20);
  for (const rubric of rubrics) await ctx.db.delete(rubric._id);
  await ctx.db.delete(legacyRole._id);
}

async function ensureCandidateApplication(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  roleId: Id<"roles">,
  kind: "tech" | "sales",
  index: number,
  name: string,
  status: DemoStatus,
  atsScore: number,
  interviewScore: number,
) {
  const [email, phone, linkedinSlug] = candidateContact(kind, index);
  const now = Date.now() - (10 - index) * 7_200_000;
  let candidate = await ctx.db.query("candidates").withIndex("by_company_email", (q) => q.eq("companyId", companyId).eq("email", email)).first();
  if (!candidate) {
    candidate = await ctx.db.query("candidates").withIndex("by_company_email", (q) => q.eq("companyId", companyId).eq("email", legacyDemoEmail(kind, index))).first();
  }
  if (!candidate) {
    const candidateId = await ctx.db.insert("candidates", {
      companyId,
      name,
      email,
      phone,
      linkedinUrl: `https://www.linkedin.com/in/${linkedinSlug}`,
      portfolioUrl: kind === "tech" ? `https://${linkedinSlug}.example.dev` : undefined,
      createdAt: now,
      updatedAt: now,
    });
    candidate = await ctx.db.get(candidateId);
  } else {
    await ctx.db.patch(candidate._id, {
      name,
      email,
      phone,
      linkedinUrl: `https://www.linkedin.com/in/${linkedinSlug}`,
      portfolioUrl: kind === "tech" ? `https://${linkedinSlug}.example.dev` : undefined,
      updatedAt: now,
    });
  }
  if (!candidate) throw new Error("Could not seed candidate");
  const applications = await ctx.db.query("applications").withIndex("by_candidate", (q) => q.eq("candidateId", candidate!._id)).take(10);
  let application: Doc<"applications"> | null | undefined = applications.find((item) => item.roleId === roleId);
  if (!application) {
    const applicationId = await ctx.db.insert("applications", {
      companyId,
      roleId,
      candidateId: candidate._id,
      status,
      location: index % 2 ? "Bengaluru" : "Remote",
      availability: index % 3 ? "Immediate" : "2 weeks",
      coverNote: `Demo ${kind} applicant with intentionally varied pipeline evidence.`,
      aiScreeningConsentAt: now,
      customAnswers: { motivation: "I enjoy ownership, clear customer outcomes, and measurable improvement." },
      atsScore: atsScore || undefined,
      interviewScore: interviewScore || undefined,
      createdAt: now,
      updatedAt: now,
    });
    application = await ctx.db.get(applicationId);
  } else {
    await ctx.db.patch(application._id, {
      status,
      atsScore: atsScore || undefined,
      interviewScore: interviewScore || undefined,
      updatedAt: now,
    });
  }
  if (!application) throw new Error("Could not seed application");
  if (atsScore > 0) await ensureAts(ctx, application._id, kind, atsScore, now);
  if (interviewScore > 0) await ensureScreening(ctx, application, kind, interviewScore, now);
  return application;
}

async function ensureAts(ctx: MutationCtx, applicationId: Id<"applications">, kind: "tech" | "sales", score: number, now: number) {
  const existing = await ctx.db.query("atsEvaluations").withIndex("by_application", (q) => q.eq("applicationId", applicationId)).first();
  const skills = kind === "tech"
    ? ["Python", "LLM API integration", "Agent workflow design", "Retrieval pipelines"]
    : ["Outbound communication", "Discovery", "Objection handling", "Closing"];
  const evaluation = {
    score,
    recommendation: recommendation(score),
    mustHaveCoverage: skills.map((skill, index) => ({
      skill,
      status: score >= 82 || (score >= 62 && index < 2) ? "strong" as const : score >= 55 ? "partial" as const : "missing" as const,
      evidence: `${skill} evidence found in resume project and experience bullets.`,
    })),
    missingMustHaves: score < 60 ? skills.slice(2) : [],
    matchedSkills: score >= 60 ? skills.slice(0, score >= 82 ? 4 : 3) : skills.slice(0, 1),
    strengths: score >= 75
      ? [`Shows applied ${skills[0]} experience.`, `Resume links work to measurable outcomes.`, `Relevant project evidence supports ${skills[1]}.`]
      : [`Resume shows baseline interest in ${skills[0]}.`],
    concerns: score < 70
      ? ["Needs stronger proof of role-specific execution.", "Some impact claims need concrete examples in screening interview."]
      : ["Confirm depth of ownership during screening interview."],
    claimsNeedingVerification: [
      `Verify personal ownership of ${skills[1]} work.`,
      `Probe depth of ${skills[2]} experience.`,
      "Ask for one concrete failure, debugging path, and lesson learned.",
    ],
    reasoning: `Resume presents a ${score >= 80 ? "strong" : score >= 60 ? "mixed but relevant" : "limited"} match. Score reflects role-specific skills, evidence quality, experience depth, and claims that need live verification.`,
    skillMatchScore: score,
    experienceScore: Math.max(20, score - 6),
    educationScore: Math.min(100, score + 2),
    roleFitScore: Math.max(20, score - 3),
    keywordScore: Math.min(100, score + 4),
  };
  const row = {
    applicationId,
    provider: "demo-seed",
    model: "fixture",
    score,
    recommendation: recommendation(score),
    evaluation,
    createdAt: now,
  };
  if (existing) {
    await ctx.db.patch(existing._id, row);
    return existing._id;
  }
  return ctx.db.insert("atsEvaluations", row);
}

function screeningTranscript(kind: "tech" | "sales"): Array<["agent" | "candidate", string]> {
  return kind === "tech"
    ? [
        ["agent", "Tell me about one agentic AI project you shipped and your exact ownership."],
        ["candidate", "I built a support-triage agent in Python and TypeScript. I owned tool contracts, retrieval, eval cases, and the operator dashboard. It classified requests, fetched policy evidence, then drafted a response for human review."],
        ["agent", "Walk me through the flow when retrieval returns weak evidence."],
        ["candidate", "The agent checks retrieval confidence before drafting. Below threshold, it asks a clarifying question or routes to a human. I log the query, retrieved chunks, tool calls, and decision so failures can be replayed."],
        ["agent", "What failed during development, and how did you debug it?"],
        ["candidate", "Broad chunks caused plausible but wrong answers. I split policy docs by heading, added source metadata, reranking, and regression evals. Accuracy improved, but I would still add production tracing and drift checks."],
        ["agent", "What tradeoff did you make because of time?"],
        ["candidate", "I used a simple queue and manual review instead of autonomous actions. Safer for MVP. Next I would add idempotent retries, tenant isolation tests, and cost dashboards."],
      ]
    : [
        ["agent", "Tell me about a sales conversation where the buyer was not interested at first."],
        ["candidate", "A founder told me they already had a manual process. I asked how much team time it consumed, learned the real pain was slow follow-up, then reframed around speed and missed revenue rather than features."],
        ["agent", "How do you run discovery without turning it into a checklist?"],
        ["candidate", "I start with one business problem, listen for impact, then ask follow-ups around urgency, current process, owner, and decision path. I summarize back before pitching so the buyer can correct me."],
        ["agent", "How do you handle price pushback?"],
        ["candidate", "I do not discount immediately. I clarify whether concern is budget, trust, or weak value. Then I tie cost to a concrete outcome and offer a small pilot with a clear success metric."],
        ["agent", "What is your close at the end of a good first call?"],
        ["candidate", "I ask for a specific next step, owner, and date. If they hesitate, I surface the blocker instead of ending with a vague follow-up."],
      ];
}

function screeningEvaluation(kind: "tech" | "sales", score: number) {
  const high = score >= 80;
  const strengths = kind === "tech"
    ? [
        "Explains personal ownership across agent workflow, retrieval, evals, and UI.",
        "Connects architecture choices to user safety and product outcomes.",
        "Uses concrete debugging steps: chunking changes, reranking, and regression evals.",
        "Names production gaps honestly instead of overclaiming readiness.",
      ]
    : [
        "Leads with buyer pain instead of feature dumping.",
        "Uses discovery questions to uncover impact, urgency, and decision path.",
        "Handles price pushback by diagnosing objection before responding.",
        "Closes for a concrete owner, date, and next step.",
      ];
  const claims = kind === "tech"
    ? [
        "Validate retrieval-confidence routing through project defense.",
        "Probe depth of eval design and failure replay workflow.",
        "Confirm production plan for retries, tenant isolation, and observability.",
      ]
    : [
        "Validate adaptability against an impatient founder persona.",
        "Test price objection response with a cost-conscious buyer.",
        "Confirm closing discipline when buyer stays friendly but non-committal.",
      ];
  return {
    overallScore: score,
    recommendation: recommendation(score),
    communicationScore: Math.min(100, score + 3),
    skillDepthScore: Math.max(0, score - 2),
    roleFitScore: score,
    problemSolvingScore: Math.max(0, score - 4),
    motivationScore: Math.min(100, score + 2),
    consistencyScore: Math.max(0, score - 1),
    resumeConsistencyScore: Math.max(0, score - 1),
    strengths: high ? strengths : strengths.slice(0, score >= 60 ? 3 : 2),
    concerns: [
      kind === "tech"
        ? "Final round should probe system behavior under failure and higher load."
        : "Final round should test behavior under interruption and stronger buyer resistance.",
      ...(score < 80 ? ["Some answers need more quantified evidence and deeper examples."] : []),
    ],
    claimsNeedingVerification: claims,
    bestAnswer: kind === "tech"
      ? "Explained weak-retrieval handling with confidence thresholds, human routing, replay logs, and regression evals."
      : "Explained price pushback by separating budget, trust, and value concerns before proposing a measured pilot.",
    weakestAnswer: score < 80
      ? "Impact could be quantified with clearer baseline and post-change metrics."
      : "Could give more detail on long-term measurement after initial rollout.",
    reasoning: kind === "tech"
      ? `Screening transcript shows ${high ? "strong" : "developing"} fit for agentic AI work. Candidate gives grounded examples across tool orchestration, retrieval quality, evals, debugging, and MVP safety tradeoffs. Final round should verify architecture depth using a real project defense.`
      : `Screening transcript shows ${high ? "strong" : "developing"} sales fundamentals. Candidate listens for buyer pain, reframes value, diagnoses objections, and asks for concrete next steps. Final round should pressure-test adaptability through realistic AI buyer roleplays.`,
  };
}

async function seedScreeningTurns(ctx: MutationCtx, sessionId: Id<"interviewSessions">, applicationId: Id<"applications">, kind: "tech" | "sales", now: number) {
  const existing = await ctx.db.query("interviewTurns").withIndex("by_session", (q) => q.eq("sessionId", sessionId)).take(100);
  if (existing.length >= 8) return;
  for (const turn of existing) await ctx.db.delete(turn._id);
  for (const [turnIndex, [speaker, text]] of screeningTranscript(kind).entries()) {
    await ctx.db.insert("interviewTurns", {
      sessionId,
      speaker,
      participantIdentity: speaker === "agent" ? "aperture-screening-agent" : `candidate:${applicationId}`,
      turnIndex,
      text,
      createdAt: now + turnIndex * 45_000,
    });
  }
}

async function ensureScreening(ctx: MutationCtx, application: Doc<"applications">, kind: "tech" | "sales", score: number, now: number) {
  const existing = await ctx.db.query("interviewEvaluations").withIndex("by_application", (q) => q.eq("applicationId", application._id)).first();
  let sessionId = existing?.sessionId;
  if (!sessionId) {
    const inviteId = await ctx.db.insert("interviewInvites", {
      applicationId: application._id,
      tokenHash: `demo-screening-${application._id}`,
      status: "completed",
      expiresAt: now + 30 * 24 * 60 * 60 * 1000,
      createdAt: now,
      updatedAt: now,
    });
    sessionId = await ctx.db.insert("interviewSessions", {
      inviteId,
      applicationId: application._id,
      livekitRoomName: `demo-screening-${application._id}`,
      status: "completed",
      startedAt: now,
      completedAt: now + 8 * 60 * 1000,
      createdAt: now,
      updatedAt: now + 8 * 60 * 1000,
    });
  }
  await seedScreeningTurns(ctx, sessionId, application._id, kind, now);
  const row = {
    applicationId: application._id,
    sessionId,
    provider: "demo-seed",
    model: "fixture",
    overallScore: score,
    recommendation: recommendation(score),
    evaluation: screeningEvaluation(kind, score),
    createdAt: now + 8 * 60 * 1000,
  };
  if (existing) {
    await ctx.db.patch(existing._id, row);
    return existing._id;
  }
  return ctx.db.insert("interviewEvaluations", row);
}

async function ensureFinalAssignment(
  ctx: MutationCtx,
  application: Doc<"applications">,
  kind: "tech" | "sales",
  status: FinalAssignmentStatus,
  index: number,
) {
  const previous = await ctx.db.query("finalRoundAssignments").withIndex("by_application", (q) => q.eq("applicationId", application._id)).first();
  if (previous) return previous;
  const now = Date.now() - (4 - index) * 3_600_000;
  const assignmentId = await ctx.db.insert("finalRoundAssignments", {
    applicationId: application._id,
    companyId: application.companyId,
    roleId: application.roleId,
    candidateId: application.candidateId,
    type: kind,
    status,
    deadlineAt: now + 7 * 24 * 60 * 60 * 1000,
    durationDays: 7,
    techInterviewMinutes: kind === "tech" ? 35 : undefined,
    salesSessionMinutes: kind === "sales" ? 30 : undefined,
    salesProduct: kind === "sales" ? "Aperture AI Hiring" : undefined,
    salesProductSummary: kind === "sales" ? "Role-specific AI final rounds with evidence-backed hiring packets." : undefined,
    salesTargetCustomer: kind === "sales" ? "Seed-stage startup hiring manager" : undefined,
    salesBuyerType: kind === "sales" ? "Founder and HR lead" : undefined,
    salesSeniority: kind === "sales" ? "SDR" : undefined,
    salesMotion: kind === "sales" ? "Cold pitch, discovery, objection handling" : undefined,
    salesDifficulty: kind === "sales" ? "medium" : undefined,
    salesEvaluationFocus: kind === "sales" ? "Discovery, objection handling, adaptability, closing" : undefined,
    salesDifferentiators: kind === "sales" ? "Grounded final-round evidence and realistic roleplay" : undefined,
    salesPricingNote: kind === "sales" ? "Startup plan starts at $299/month" : undefined,
    salesCompetitors: kind === "sales" ? "Manual recruiter interviews and generic screening tools" : undefined,
    salesCommonObjections: kind === "sales" ? "Price, candidate trust, integration effort" : undefined,
    salesPersonaKeysJson: kind === "sales" ? JSON.stringify(["busy-founder", "skeptical-hr-head", "cost-conscious-manager"]) : undefined,
    createdBy: "demo-seed",
    createdAt: now,
    updatedAt: now,
  });
  const assignment = await ctx.db.get(assignmentId);
  if (!assignment) throw new Error("Could not seed final assignment");
  return assignment;
}

async function seedPersonas(ctx: MutationCtx, companyId: Id<"companies">) {
  const personas = [
    ["busy-founder", "Busy Founder", "Impatient. Wants ROI quickly.", "EXAVITQu4vr4xnSDxMaL", "Demand ROI fast and interrupt rambling.", "#3B82F6"],
    ["skeptical-hr-head", "Skeptical HR Head", "Questions trust and accuracy.", "21m00Tcm4TlvDq8ikWAM", "Challenge trust, accuracy, and adoption claims.", "#F59E0B"],
    ["cost-conscious-manager", "Cost-Conscious Manager", "Pushes back on price.", "AZnzlk1XvdvUeBnXmlld", "Keep returning to budget and measurable savings.", "#16A34A"],
    ["friendly-non-committal", "Friendly but Non-Committal Buyer", "Polite. Avoids decisions.", "MF3mGyEYCl7XYWbV9V6O", "Delay decisions until seller earns a commitment.", "#0D9488"],
    ["technical-evaluator", "Technical Evaluator", "Integration and security focused.", "TxGEqnHWrfWFTfGW9XjX", "Ask precise product, integration, and security questions.", "#64748B"],
    ["aggressive-prospect", "Aggressive Prospect", "Pressure-tests claims.", "VR6AewLTigWG4xSOukaG", "Challenge weak claims without becoming abusive.", "#EF4444"],
  ] as const;
  for (const [key, name, subtitle, voiceId, behaviorPrompt, accentColor] of personas) {
    const existing = await ctx.db.query("salesPersonas").withIndex("by_company_and_key", (q) => q.eq("companyId", companyId).eq("key", key)).first();
    if (!existing) {
      const now = Date.now();
      await ctx.db.insert("salesPersonas", { companyId, key, name, subtitle, voiceId, behaviorPrompt, accentColor, createdAt: now, updatedAt: now });
    }
  }
}

async function seedTechFinalArtifacts(ctx: MutationCtx, assignment: Doc<"finalRoundAssignments">) {
  const existing = await ctx.db.query("projectDossiers").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).first();
  if (existing) return;
  const now = Date.now();
  await ctx.db.insert("techChallenges", {
    assignmentId: assignment._id,
    title: "Build a recruiter evidence workspace",
    brief: "Build a small hiring workspace where recruiters can review candidate evidence, update decisions, and inspect role-specific final-round signals.",
    evaluationCriteria: "Architecture clarity, implementation depth, tradeoffs, security, scalability, and product ownership.",
    source: "ai_draft",
    createdAt: now,
    updatedAt: now,
  });
  const dossierId = await ctx.db.insert("projectDossiers", {
    assignmentId: assignment._id,
    provider: "openai",
    model: "gpt-5-mini",
    projectSummary: "Candidate built a recruiter evidence workspace with role dashboards, candidate packets, and decision workflows.",
    architectureSummary: "Next.js frontend talks to Convex queries and mutations. Clerk protects recruiter routes. Signed candidate links separate public workflows from recruiter access.",
    mainClaimsJson: JSON.stringify(["Implemented signed candidate workflows", "Modeled evidence-backed packets", "Handled loading and failure states"]),
    completionChecklistJson: JSON.stringify(["Recruiter dashboard complete", "Candidate packet view complete", "Decision workflow complete"]),
    assumptionsJson: JSON.stringify(["Single hiring company per recruiter", "Convex provides realtime data updates"]),
    strengthsJson: JSON.stringify(["Clear product ownership", "Good separation between recruiter and candidate surfaces", "Explains tradeoffs concretely"]),
    weaknessesJson: JSON.stringify(["Would add deeper rate limiting before production", "Needs more observability around background jobs"]),
    risksJson: JSON.stringify(["Signed link expiry handling should be tested under retries"]),
    probeAreasJson: JSON.stringify(["Authentication boundaries", "Background-job retries", "Scaling candidate comparison"]),
    createdAt: now,
  });
  const questions = [
    ["Walk me through a recruiter decision update from button click to Convex write.", "System architecture"],
    ["How do you keep signed candidate links separate from recruiter-authenticated routes?", "Security"],
    ["What happens when dossier generation fails after the candidate uploads materials?", "Failure handling"],
    ["How would comparison queries change at ten thousand applicants?", "Scalability"],
  ] as const;
  for (const [questionIndex, [question, probeArea]] of questions.entries()) {
    await ctx.db.insert("projectDossierQuestions", { assignmentId: assignment._id, dossierId, questionIndex, question, probeArea, createdAt: now });
  }
  await ctx.db.insert("finalRoundEvidence", { assignmentId: assignment._id, source: "demo_video", label: "Demo video", evidence: "Candidate showed recruiter dashboard, packet review, and decision update working end-to-end.", createdAt: now });
  await ctx.db.insert("finalRoundEvidence", { assignmentId: assignment._id, source: "technical_doc", label: "Architecture document", evidence: "Document clearly explains Next.js, Convex, Clerk boundaries, retries, and production improvements.", createdAt: now });
}

async function seedSalesScenarios(ctx: MutationCtx, assignment: Doc<"finalRoundAssignments">) {
  const existing = await ctx.db.query("salesScenarios").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).take(5);
  if (existing.length) return;
  const rows = [
    ["busy-founder", "Cold pitch to a busy founder", "Earn permission for discovery within 30 seconds.", "You have thirty seconds. Why should I care?", "Founder is hiring quickly and dislikes generic pitches."],
    ["skeptical-hr-head", "Trust and accuracy objection handling", "Address AI trust concerns and earn a deeper evaluation.", "We have tried AI hiring tools. They created more noise.", "HR leader has seen overpromising vendors."],
    ["cost-conscious-manager", "Price pushback and close", "Tie value to cost and ask for a concrete next step.", "That is too expensive for our team.", "Manager needs measurable savings before committing."],
  ] as const;
  for (const [scenarioIndex, [personaKey, title, objective, openingLine, buyerContext]] of rows.entries()) {
    await ctx.db.insert("salesScenarios", { assignmentId: assignment._id, personaKey, scenarioIndex, title, objective, openingLine, buyerContext, createdAt: Date.now() });
  }
}

async function seedPacket(ctx: MutationCtx, assignment: Doc<"finalRoundAssignments">, score: number) {
  const existing = await ctx.db.query("finalHiringPackets").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).first();
  if (existing) return existing._id;
  const tech = assignment.type === "tech";
  const now = Date.now();
  const scores = tech
    ? { architectureThinking: 91, implementationDepth: 88, scalabilityThinking: 82, debuggingAbility: 86, productOwnership: 94, communication: 90, authenticityOwnershipRisk: 12 }
    : { communication: 92, discovery: 88, objectionHandling: 91, closing: 86, productUnderstanding: 89, adaptability: 93, coachability: 87 };
  const packetId = await ctx.db.insert("finalHiringPackets", {
    assignmentId: assignment._id,
    type: assignment.type,
    recommendation: finalRecommendation(score),
    overallScore: score,
    scoresJson: JSON.stringify(scores),
    summary: tech
      ? "Candidate demonstrates strong ownership of a real product build and can defend architecture decisions with concrete evidence."
      : "Candidate adapts across buyer personalities, asks useful discovery questions, and handles price and trust objections calmly.",
    strengthsJson: JSON.stringify(tech ? ["Strong implementation ownership", "Explains architecture tradeoffs clearly", "Good production instincts"] : ["Adapts pitch to buyer context", "Handles objections without becoming defensive", "Closes for a concrete next step"]),
    concernsJson: JSON.stringify(tech ? ["Needs deeper production observability plan"] : ["Could quantify ROI earlier in cold pitch"]),
    riskFlagsJson: JSON.stringify(tech ? ["Review one tab-switch integrity event separately"] : []),
    followUpQuestionsJson: JSON.stringify(tech ? ["How would you add multi-tenant support?", "What would you instrument first in production?"] : ["How would you sequence a five-touch outbound campaign?", "How do you qualify a low-intent buyer?"]),
    decisionRationale: tech
      ? "Strong Hire because the candidate consistently connects product behavior to implementation decisions and owns limitations honestly."
      : "Strong Hire because the candidate maintains clarity under pressure, discovers pain, and earns a next step across buyer types.",
    integrityReviewRequired: tech,
    createdAt: now,
  });
  await ctx.db.insert("finalPacketItems", { packetId, assignmentId: assignment._id, kind: "evidence", title: tech ? "Architecture defense" : "Skeptical HR objection", detail: tech ? "Candidate traced the protected-route flow from Clerk identity through Convex authorization." : "Candidate acknowledged trust concerns, explained evidence rows, and proposed a limited pilot.", createdAt: now });
  await ctx.db.insert("finalPacketItems", { packetId, assignmentId: assignment._id, kind: "best_moment", title: tech ? "Production ownership" : "Price pushback", detail: tech ? "Candidate named observability as the first production hardening investment." : "Candidate tied plan cost to recruiter hours saved and asked for a pilot.", createdAt: now });
  await ctx.db.insert("finalRoundEvidence", { assignmentId: assignment._id, source: tech ? "project_defense" : "sales_roleplay", label: tech ? "Live project defense" : "Buyer roleplay transcript", evidence: tech ? "Candidate explained security boundary, failure retries, and scalability tradeoffs with concrete project references." : "Candidate adapted across founder, HR, and cost-conscious personas and closed for a concrete pilot.", createdAt: now });
  return packetId;
}

async function seedCompletedSession(ctx: MutationCtx, assignment: Doc<"finalRoundAssignments">, addIntegrityFlag: boolean) {
  const existing = await ctx.db.query("finalRoundSessions").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).first();
  if (existing) return;
  const token = `aperture-demo-${assignment.type}-${assignment._id}`;
  const now = Date.now() - 40 * 60 * 1000;
  const inviteId = await ctx.db.insert("finalRoundInvites", {
    assignmentId: assignment._id,
    purpose: "interview",
    tokenHash: await sha256(token),
    status: "completed",
    expiresAt: now + 30 * 24 * 60 * 60 * 1000,
    createdAt: now,
    updatedAt: now,
  });
  const sessionId = await ctx.db.insert("finalRoundSessions", {
    assignmentId: assignment._id,
    inviteId,
    livekitRoomName: `demo-final-round-${assignment._id}`,
    mode: assignment.type === "tech" ? "tech_defense" : "sales_roleplay",
    status: "completed",
    startedAt: now,
    completedAt: now + 30 * 60 * 1000,
    createdAt: now,
    updatedAt: now + 30 * 60 * 1000,
  });
  if (addIntegrityFlag) {
    await ctx.db.insert("finalRoundIntegrityEvents", { assignmentId: assignment._id, sessionId, kind: "tab_hidden", detail: "Demo integrity event: candidate changed tabs once.", createdAt: now + 9 * 60 * 1000 });
  }
}

export const seedRecruiterDemoData = internalMutation({
  args: { recruiterEmail: v.string() },
  handler: async (ctx, args) => {
    const recruiter = await findRecruiter(ctx, args.recruiterEmail);
    const company = await ctx.db.get(recruiter.companyId);
    if (!company) throw new Error("Recruiter company not found");
    const techRoleId = await ensureRole(ctx, company._id, company.name, "tech");
    const salesRoleId = await ensureRole(ctx, company._id, company.name, "sales");
    await migrateLegacyTechRole(ctx, company._id, techRoleId);
    await seedPersonas(ctx, company._id);
    const techApplications = [];
    const salesApplications = [];
    for (const [index, [name, status, atsScore, interviewScore]] of TECH_CANDIDATES.entries()) {
      techApplications.push(await ensureCandidateApplication(ctx, company._id, techRoleId, "tech", index, name, status, atsScore, interviewScore));
    }
    for (const [index, [name, status, atsScore, interviewScore]] of SALES_CANDIDATES.entries()) {
      salesApplications.push(await ensureCandidateApplication(ctx, company._id, salesRoleId, "sales", index, name, status, atsScore, interviewScore));
    }
    const techStatuses: FinalAssignmentStatus[] = ["submission_invited", "dossier_ready", "defense_invited", "packet_ready"];
    const salesStatuses: FinalAssignmentStatus[] = ["roleplay_invited", "in_progress", "evaluating", "packet_ready"];
    let techPacketAssignment: Doc<"finalRoundAssignments"> | null = null;
    let salesPacketAssignment: Doc<"finalRoundAssignments"> | null = null;
    for (const [offset, status] of techStatuses.entries()) {
      const assignment = await ensureFinalAssignment(ctx, techApplications[offset + 6], "tech", status, offset);
      await seedTechFinalArtifacts(ctx, assignment);
      if (status === "packet_ready") techPacketAssignment = assignment;
    }
    for (const [offset, status] of salesStatuses.entries()) {
      const assignment = await ensureFinalAssignment(ctx, salesApplications[offset + 6], "sales", status, offset);
      await seedSalesScenarios(ctx, assignment);
      if (status === "packet_ready") salesPacketAssignment = assignment;
    }
    if (!techPacketAssignment || !salesPacketAssignment) throw new Error("Could not seed packet assignments");
    await seedCompletedSession(ctx, techPacketAssignment, true);
    await seedCompletedSession(ctx, salesPacketAssignment, false);
    await seedPacket(ctx, techPacketAssignment, 91);
    await seedPacket(ctx, salesPacketAssignment, 92);
    const techRole = await ctx.db.get(techRoleId);
    if (!techRole) throw new Error("Junior Agentic AI Engineer role not found after seed");
    return {
      companyId: company._id,
      techRoleId,
      salesRoleId,
      techRoleApplyUrl: `${APP_URL}/apply/${techRole.publicSlug}`,
      salesRoleApplyUrl: `${APP_URL}/apply/${SALES_ROLE_SLUG}`,
      techPacketUrl: `${APP_URL}/final-rounds/${techPacketAssignment._id}/packet`,
      salesPacketUrl: `${APP_URL}/final-rounds/${salesPacketAssignment._id}/packet`,
      comparisonUrl: `${APP_URL}/compare`,
      techApplications: techApplications.length,
      salesApplications: salesApplications.length,
      techPacketAssignmentId: techPacketAssignment._id,
      salesPacketAssignmentId: salesPacketAssignment._id,
    };
  },
});

export const attachTechSubmission = internalMutation({
  args: {
    assignmentId: v.id("finalRoundAssignments"),
    storageId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("techSubmissions").withIndex("by_assignment", (q) => q.eq("assignmentId", args.assignmentId)).first();
    if (existing) {
      await ctx.db.patch(existing._id, { demoVideoUrl: "https://www.youtube.com/watch?v=ysz5S6PUM-U" });
      return existing._id;
    }
    return ctx.db.insert("techSubmissions", {
      assignmentId: args.assignmentId,
      demoVideoUrl: "https://www.youtube.com/watch?v=ysz5S6PUM-U",
      implementationDocStorageId: args.storageId,
      implementationDocName: "demo-recruiter-evidence-workspace.md",
      implementationDocMimeType: "text/markdown",
      liveProductUrl: "https://demo-evidence-workspace.example.dev",
      aiToolsNote: "Used AI for brainstorming and test-case generation. Candidate reviewed implementation decisions manually.",
      productionImprovements: "Add rate limiting, richer observability, background-job dashboards, and tenant-level authorization tests.",
      submittedAt: Date.now() - 3 * 60 * 60 * 1000,
    });
  },
});

export const hasTechSubmission = internalQuery({
  args: { assignmentId: v.id("finalRoundAssignments") },
  handler: async (ctx, args) => {
    return Boolean(await ctx.db.query("techSubmissions").withIndex("by_assignment", (q) => q.eq("assignmentId", args.assignmentId)).first());
  },
});

export const normalizeTechSubmission = internalMutation({
  args: { assignmentId: v.id("finalRoundAssignments") },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("techSubmissions").withIndex("by_assignment", (q) => q.eq("assignmentId", args.assignmentId)).first();
    if (!existing) return null;
    await ctx.db.patch(existing._id, { demoVideoUrl: "https://www.youtube.com/watch?v=ysz5S6PUM-U" });
    return existing._id;
  },
});

export const verifyRecruiterDemo = internalQuery({
  args: { recruiterEmail: v.string() },
  handler: async (ctx, args) => {
    const recruiters = await ctx.db.query("recruiters").take(200);
    const recruiter = recruiters.find((item) => item.email.toLowerCase() === args.recruiterEmail.toLowerCase());
    if (!recruiter) throw new Error("Recruiter not found");
    const roles = await ctx.db.query("roles").withIndex("by_company", (q) => q.eq("companyId", recruiter.companyId)).take(100);
    const techRole = roles.find((role) => role.title.trim().toLowerCase() === "junior agentic ai engineer");
    const salesRole = roles.find((role) => role.publicSlug === SALES_ROLE_SLUG);
    if (!techRole || !salesRole) throw new Error("Demo roles not found");
    const [techApplications, salesApplications] = await Promise.all([
      ctx.db.query("applications").withIndex("by_role", (q) => q.eq("roleId", techRole._id)).take(50),
      ctx.db.query("applications").withIndex("by_role", (q) => q.eq("roleId", salesRole._id)).take(50),
    ]);
    const assignments = await ctx.db.query("finalRoundAssignments").withIndex("by_company_and_status", (q) => q.eq("companyId", recruiter.companyId).eq("status", "packet_ready")).take(20);
    const packetRows = await Promise.all(assignments.map(async (assignment) => {
      const packet = await ctx.db.query("finalHiringPackets").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).first();
      return { assignmentId: assignment._id, type: assignment.type, overallScore: packet?.overallScore, recommendation: packet?.recommendation };
    }));
    return {
      recruiterEmail: recruiter.email,
      companyId: recruiter.companyId,
      techRole: { id: techRole._id, title: techRole.title, slug: techRole.publicSlug, applicants: techApplications.length },
      salesRole: { id: salesRole._id, title: salesRole.title, slug: salesRole.publicSlug, applicants: salesApplications.length },
      packetReadyFinalists: packetRows,
    };
  },
});

const OPENT_CHALLENGE = {
  title: "OpenT — AI-Powered RAG Learning Platform",
  brief: `Build OpenT, an AI-powered study platform for students that creates personalized learning experiences using RAG.

Required capabilities:
- Personalized learning roadmaps based on goals and current knowledge (OCR for PDFs/images, clarification workflow, optional web search)
- Intelligent content creation: slide-based educational content with theory, examples, and exercises (RAG over workspace documents + optional web search)
- Study tools: quizzes (MCQ, true/false, short answer), flashcards, and AI-generated concise notes
- Deep research agent: multi-source search with citation-backed markdown reports (normal and comprehensive modes)
- Document-based learning through a Convex vector search RAG pipeline (upload, chunk, embed, retrieve, cite)

Tech stack (required unless you justify alternatives in your doc):
- Frontend: Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui
- Backend: Convex (schema, queries, mutations, actions, file storage, vector search)
- AI: LangGraph or equivalent agent orchestration for research/content flows; LLM via OpenRouter or similar

Deliverables for this final round:
1. Working deployed or locally runnable product
2. Public or unlisted YouTube demo walkthrough
3. Technical implementation document (architecture, RAG pipeline, Convex schema, tradeoffs, production improvements)

No GitHub submission required — defend your build live in the Project Defense interview.`,
  evaluationCriteria:
    "RAG pipeline quality (chunking, retrieval, citations), Convex schema and function design, study-tool completeness, agent orchestration, architecture clarity, tradeoffs, security, and production thinking.",
} as const;

function generateInviteToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function createFinalRoundSubmissionInvite(
  ctx: MutationCtx,
  assignmentId: Id<"finalRoundAssignments">,
  durationDays: number,
) {
  const token = generateInviteToken();
  const now = Date.now();
  const expiresAt = now + Math.max(durationDays, 7) * DAY_MS;
  await ctx.db.insert("finalRoundInvites", {
    assignmentId,
    purpose: "submission",
    tokenHash: await sha256(token),
    status: "created",
    expiresAt,
    createdAt: now,
    updatedAt: now,
  });
  return {
    token,
    link: `${APP_URL}/final-round/${token}`,
  };
}

async function sendFinalRoundInviteEmail(
  ctx: MutationCtx,
  assignment: {
    _id: Id<"finalRoundAssignments">;
    companyId: Id<"companies">;
    roleId: Id<"roles">;
    candidateId: Id<"candidates">;
  },
  link: string,
) {
  const [candidate, role] = await Promise.all([
    ctx.db.get(assignment.candidateId),
    ctx.db.get(assignment.roleId),
  ]);
  if (!candidate || !role) return;
  await ctx.scheduler.runAfter(0, internal.emailActions.sendEmail, {
    companyId: String(assignment.companyId),
    roleId: String(assignment.roleId),
    candidateId: String(assignment.candidateId),
    type: "final_round_invite",
    to: candidate.email,
    from: process.env.APERTURE_EMAIL_FROM ?? "Aperture <noreply@aperture.dev>",
    subject: `Final-round invitation — ${role.title} at ${role.companyName}`,
    html: `<p>Hi ${candidate.name},</p><p>Congratulations on passing the screening interview. You have been invited to complete your <strong>technical Project Defense submission</strong> for <strong>${role.title}</strong> at <strong>${role.companyName}</strong>.</p><p><strong>Challenge:</strong> ${OPENT_CHALLENGE.title}</p><p>Submit a demo video, technical implementation document, and optional live product URL by the deadline shown in the portal.</p><p><a href="${link}" style="display:inline-block;padding:12px 24px;background:#3B82F6;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Open final round</a></p><p>— ${role.companyName} Recruiting</p>`,
    idempotencyKey: `final_round_${assignment._id}_submission_${Date.now()}`,
  });
}

async function repairFailedScreeningSession(ctx: MutationCtx, applicationId: Id<"applications">, now: number) {
  const sessions = await ctx.db
    .query("interviewSessions")
    .withIndex("by_application", (q) => q.eq("applicationId", applicationId))
    .collect();
  for (const session of sessions) {
    if (session.status !== "completed") {
      await ctx.db.patch(session._id, {
        status: "completed",
        completedAt: session.completedAt ?? now,
        updatedAt: now,
      });
    }
    const invite = await ctx.db.get(session.inviteId);
    if (invite && invite.status !== "completed") {
      await ctx.db.patch(invite._id, { status: "completed", updatedAt: now });
    }
  }
}

export const setupCandidateFinalRoundDemo = internalMutation({
  args: {
    candidateEmail: v.string(),
    interviewScore: v.optional(v.number()),
    durationDays: v.optional(v.number()),
    sendEmail: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const email = args.candidateEmail.trim().toLowerCase();
    const interviewScore = args.interviewScore ?? 87;
    const durationDays = args.durationDays ?? 7;
    const sendEmail = args.sendEmail ?? true;
    const now = Date.now();

    const candidates = await ctx.db.query("candidates").take(300);
    const candidate = candidates.find((row) => row.email.toLowerCase() === email);
    if (!candidate) throw new Error(`Candidate not found for ${args.candidateEmail}`);

    const applications = await ctx.db
      .query("applications")
      .withIndex("by_candidate", (q) => q.eq("candidateId", candidate._id))
      .collect();
    if (!applications.length) throw new Error("No application found for candidate");

    const application = applications.sort((a, b) => b.updatedAt - a.updatedAt)[0];
    const role = await ctx.db.get(application.roleId);
    if (!role) throw new Error("Role not found for application");

    await repairFailedScreeningSession(ctx, application._id, now);
    await ensureAts(ctx, application._id, "tech", application.atsScore ?? 85, now);
    await ensureScreening(ctx, application, "tech", interviewScore, now);

    const reportTitle = `${candidate.name} - ${role.title} Screening Report`;
    const existingReport = await ctx.db
      .query("reports")
      .withIndex("by_application", (q) => q.eq("applicationId", application._id))
      .first();
    const reportPayload = {
      title: reportTitle,
      recommendation: recommendation(interviewScore),
      report: {
        title: reportTitle,
        recommendation: recommendation(interviewScore),
        scores: {
          ats: application.atsScore ?? 85,
          overallInterview: interviewScore,
          communication: Math.min(100, interviewScore + 3),
          skillDepth: Math.max(0, interviewScore - 2),
          resumeConsistency: Math.max(0, interviewScore - 1),
          roleFit: interviewScore,
        },
        strengths: screeningEvaluation("tech", interviewScore).strengths,
        concerns: screeningEvaluation("tech", interviewScore).concerns,
        claimsNeedingVerification: screeningEvaluation("tech", interviewScore).claimsNeedingVerification,
        bestAnswer: screeningEvaluation("tech", interviewScore).bestAnswer,
        weakestAnswer: screeningEvaluation("tech", interviewScore).weakestAnswer,
        missingMustHaves: [],
      },
      createdAt: now,
    };
    if (existingReport) {
      await ctx.db.patch(existingReport._id, reportPayload);
    } else {
      await ctx.db.insert("reports", {
        applicationId: application._id,
        ...reportPayload,
      });
    }

    await ctx.db.patch(application._id, {
      status: "Moved Forward",
      atsScore: application.atsScore ?? 85,
      interviewScore,
      updatedAt: now,
    });

    const existingAssignment = await ctx.db
      .query("finalRoundAssignments")
      .withIndex("by_application", (q) => q.eq("applicationId", application._id))
      .first();
    if (existingAssignment) {
      const openInvite = await ctx.db
        .query("finalRoundInvites")
        .withIndex("by_assignment", (q) => q.eq("assignmentId", existingAssignment._id))
        .filter((q) => q.eq(q.field("purpose"), "submission"))
        .first();
      return {
        applicationId: application._id,
        candidateId: candidate._id,
        candidateName: candidate.name,
        candidateEmail: candidate.email,
        assignmentId: existingAssignment._id,
        assignmentStatus: existingAssignment.status,
        inviteLink: null,
        inviteToken: null,
        candidateProfileUrl: `${APP_URL}/candidates/${application._id}`,
        dossierUrl: `${APP_URL}/final-rounds/${existingAssignment._id}/dossier`,
        scheduleUrl: `${APP_URL}/candidates/${application._id}/final-round/schedule`,
        challenge: OPENT_CHALLENGE,
        interviewScore,
        applicationStatus: "Moved Forward" as const,
        emailSent: false,
        note: openInvite ? "Final round already exists. Create a new invite from the recruiter dashboard if needed." : "Final round exists without an open submission invite.",
      };
    }

    const assignmentId = await ctx.db.insert("finalRoundAssignments", {
      applicationId: application._id,
      companyId: application.companyId,
      roleId: application.roleId,
      candidateId: candidate._id,
      type: "tech",
      status: "submission_invited",
      deadlineAt: now + durationDays * DAY_MS,
      durationDays,
      techInterviewMinutes: 35,
      createdBy: "demo-setup",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("techChallenges", {
      assignmentId,
      title: OPENT_CHALLENGE.title,
      brief: OPENT_CHALLENGE.brief,
      evaluationCriteria: OPENT_CHALLENGE.evaluationCriteria,
      source: "manual",
      createdAt: now,
      updatedAt: now,
    });

    const invite = await createFinalRoundSubmissionInvite(ctx, assignmentId, durationDays);
    if (sendEmail) {
      await sendFinalRoundInviteEmail(ctx, {
        _id: assignmentId,
        companyId: application.companyId,
        roleId: application.roleId,
        candidateId: candidate._id,
      }, invite.link);
    }

    return {
      applicationId: application._id,
      candidateId: candidate._id,
      candidateName: candidate.name,
      candidateEmail: candidate.email,
      assignmentId,
      assignmentStatus: "submission_invited" as const,
      inviteLink: invite.link,
      inviteToken: invite.token,
      candidateProfileUrl: `${APP_URL}/candidates/${application._id}`,
      dossierUrl: `${APP_URL}/final-rounds/${assignmentId}/dossier`,
      scheduleUrl: `${APP_URL}/candidates/${application._id}/final-round/schedule`,
      challenge: OPENT_CHALLENGE,
      interviewScore,
      applicationStatus: "Moved Forward" as const,
      emailSent: sendEmail,
      note: "Submission portal is empty — use the invite link to demo receiving the assignment and uploading demo video + technical doc.",
    };
  },
});

async function resolveAssignmentByEmailOrId(
  ctx: MutationCtx,
  candidateEmail?: string,
  assignmentId?: Id<"finalRoundAssignments">,
) {
  if (assignmentId) {
    const assignment = await ctx.db.get(assignmentId);
    if (!assignment) throw new Error("Final round assignment not found");
    return assignment;
  }
  if (!candidateEmail?.trim()) throw new Error("candidateEmail or assignmentId required");
  const email = candidateEmail.trim().toLowerCase();
  const candidates = await ctx.db.query("candidates").take(300);
  const candidate = candidates.find((row) => row.email.toLowerCase() === email);
  if (!candidate) throw new Error(`Candidate not found for ${candidateEmail}`);
  const applications = await ctx.db
    .query("applications")
    .withIndex("by_candidate", (q) => q.eq("candidateId", candidate._id))
    .collect();
  if (!applications.length) throw new Error("No application found for candidate");
  const application = applications.sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const assignment = await ctx.db
    .query("finalRoundAssignments")
    .withIndex("by_application", (q) => q.eq("applicationId", application._id))
    .first();
  if (!assignment) throw new Error("No final round assignment found for candidate");
  return assignment;
}

async function seedOpenTStrongHirePacket(ctx: MutationCtx, assignment: Doc<"finalRoundAssignments">, score: number) {
  const existing = await ctx.db
    .query("finalHiringPackets")
    .withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id))
    .first();
  if (existing) {
    await ctx.db.patch(existing._id, {
      recommendation: "Strong Hire",
      overallScore: score,
      summary: "Candidate built a credible OpenT RAG learning platform and defended chunking, retrieval, Convex schema design, and production tradeoffs with strong ownership.",
      decisionRationale: "Strong Hire because the candidate demonstrated end-to-end RAG product execution, grounded architecture reasoning, and honest production hardening plans during project defense.",
    });
    await ctx.db.patch(assignment._id, { status: "packet_ready", updatedAt: Date.now() });
    return existing._id;
  }

  const now = Date.now();
  const scores = {
    architectureThinking: 94,
    implementationDepth: 92,
    scalabilityThinking: 88,
    debuggingAbility: 90,
    productOwnership: 95,
    communication: 91,
    authenticityOwnershipRisk: 10,
  };
  const packetId = await ctx.db.insert("finalHiringPackets", {
    assignmentId: assignment._id,
    type: assignment.type,
    recommendation: "Strong Hire",
    overallScore: score,
    scoresJson: JSON.stringify(scores),
    summary:
      "Candidate built a credible OpenT RAG learning platform and defended chunking, retrieval, Convex schema design, and production tradeoffs with strong ownership.",
    strengthsJson: JSON.stringify([
      "Clear RAG pipeline design with chunk metadata, retrieval confidence, and citation mapping",
      "Strong Convex schema boundaries across workspaces, documents, chunks, and study artifacts",
      "Explains LangGraph orchestration for research and content generation without hand-waving",
      "Honest about production gaps: observability, rate limits, and tenant isolation",
    ]),
    concernsJson: JSON.stringify([
      "Would still pressure-test embedding cost controls at higher document volume",
    ]),
    riskFlagsJson: JSON.stringify([]),
    followUpQuestionsJson: JSON.stringify([
      "How would you shard vector indexes per workspace at 10k+ documents?",
      "What would you instrument first after launch?",
    ]),
    decisionRationale:
      "Strong Hire because the candidate demonstrated end-to-end RAG product execution, grounded architecture reasoning, and honest production hardening plans during project defense.",
    integrityReviewRequired: false,
    createdAt: now,
  });
  const items = [
    {
      kind: "evidence" as const,
      title: "RAG pipeline defense",
      detail:
        "Candidate traced upload → OCR/chunk → embed → vector retrieve → cited generation, including failure handling when retrieval confidence is low.",
    },
    {
      kind: "best_moment" as const,
      title: "Production ownership",
      detail:
        "Named observability, rate limiting, and tenant isolation tests as the first post-MVP investments without overclaiming current readiness.",
    },
    {
      kind: "evidence" as const,
      title: "Study tools integration",
      detail:
        "Explained how quizzes, flashcards, and notes reuse the same grounded content graph instead of one-off prompt calls.",
    },
  ];
  for (const item of items) {
    await ctx.db.insert("finalPacketItems", { packetId, assignmentId: assignment._id, ...item, createdAt: now });
    if (item.kind === "evidence") {
      await ctx.db.insert("finalRoundEvidence", {
        assignmentId: assignment._id,
        source: "project_defense",
        label: item.title,
        evidence: item.detail,
        createdAt: now,
      });
    }
  }
  await ctx.db.patch(assignment._id, { status: "packet_ready", updatedAt: now });
  return packetId;
}

async function seedFinalRoundDefenseTurns(
  ctx: MutationCtx,
  sessionId: Id<"finalRoundSessions">,
  assignmentId: Id<"finalRoundAssignments">,
  now: number,
) {
  const existing = await ctx.db.query("finalRoundTurns").withIndex("by_session", (q) => q.eq("sessionId", sessionId)).take(20);
  if (existing.length >= 4) return;
  for (const turn of existing) await ctx.db.delete(turn._id);
  const transcript = [
    ["agent", "Walk me through your OpenT RAG pipeline when a student uploads a PDF."],
    ["candidate", "Upload lands in Convex storage, OCR runs in an action when needed, then I chunk by headings with overlap and store chunk metadata. Embeddings batch into vector search, and generation only answers from retrieved chunks with inline citations."],
    ["agent", "What happens when retrieval confidence is weak?"],
    ["candidate", "Below threshold the UI asks a clarifying question or says evidence is insufficient instead of hallucinating. I log query, chunks, and confidence so failures can be replayed."],
    ["agent", "What would you harden first for production?"],
    ["candidate", "Rate limits on embed/generate actions, retrieval dashboards, tenant isolation tests, and background job retry visibility."],
  ] as const;
  for (const [turnIndex, [speaker, text]] of transcript.entries()) {
    await ctx.db.insert("finalRoundTurns", {
      sessionId,
      speaker,
      participantIdentity: speaker === "agent" ? "agent:final-round" : `candidate:${assignmentId}`,
      turnIndex,
      text,
      createdAt: now + turnIndex * 50_000,
    });
  }
}

export const completeFinalRoundStrongHireDemo = internalMutation({
  args: {
    candidateEmail: v.optional(v.string()),
    assignmentId: v.optional(v.id("finalRoundAssignments")),
    overallScore: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const assignment = await resolveAssignmentByEmailOrId(ctx, args.candidateEmail, args.assignmentId);
    const score = args.overallScore ?? 92;
    const now = Date.now();
    const application = await ctx.db.get(assignment.applicationId);
    const candidate = await ctx.db.get(assignment.candidateId);

    const sessions = await ctx.db
      .query("finalRoundSessions")
      .withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id))
      .collect();
    let closedSessionId = sessions.find((session) => session.status !== "completed" && session.status !== "failed")?._id
      ?? sessions.sort((a, b) => b.updatedAt - a.updatedAt)[0]?._id;

    for (const session of sessions) {
      if (session.status !== "completed") {
        await ctx.db.patch(session._id, {
          status: "completed",
          completedAt: session.completedAt ?? now,
          updatedAt: now,
        });
        closedSessionId = session._id;
      }
      const invite = await ctx.db.get(session.inviteId);
      if (invite && invite.status !== "completed") {
        await ctx.db.patch(invite._id, { status: "completed", updatedAt: now });
      }
    }

    const openInvites = await ctx.db
      .query("finalRoundInvites")
      .withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id))
      .collect();
    for (const invite of openInvites) {
      if (invite.status !== "completed" && invite.status !== "revoked") {
        await ctx.db.patch(invite._id, { status: "completed", updatedAt: now });
      }
    }

    if (closedSessionId) {
      await seedFinalRoundDefenseTurns(ctx, closedSessionId, assignment._id, now - 30 * 60 * 1000);
    }

    const packetId = await seedOpenTStrongHirePacket(ctx, assignment, score);

    if (application) {
      await ctx.db.patch(application._id, {
        status: "Moved Forward",
        interviewScore: application.interviewScore ?? 87,
        updatedAt: now,
      });
    }

    return {
      assignmentId: assignment._id,
      assignmentStatus: "packet_ready" as const,
      sessionClosed: Boolean(closedSessionId),
      sessionId: closedSessionId ?? null,
      packetId,
      recommendation: "Strong Hire" as const,
      overallScore: score,
      candidateName: candidate?.name,
      candidateEmail: candidate?.email,
      candidateProfileUrl: application ? `${APP_URL}/candidates/${application._id}` : null,
      packetUrl: `${APP_URL}/final-rounds/${assignment._id}/packet`,
      dossierUrl: `${APP_URL}/final-rounds/${assignment._id}/dossier`,
      compareUrl: `${APP_URL}/compare`,
    };
  },
});

export const applyFinalRoundIntegrityReview = internalMutation({
  args: {
    candidateEmail: v.optional(v.string()),
    assignmentId: v.optional(v.id("finalRoundAssignments")),
    recommendation: v.optional(v.union(v.literal("Hold"), v.literal("Hire"), v.literal("Reject"))),
    overallScore: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const assignment = await resolveAssignmentByEmailOrId(ctx, args.candidateEmail, args.assignmentId);
    const recommendation = args.recommendation ?? "Hold";
    const overallScore = args.overallScore ?? 76;
    const now = Date.now();
    const sessionId =
      (await ctx.db.query("finalRoundSessions").withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id)).first())
        ?._id;

    const events = await ctx.db
      .query("finalRoundIntegrityEvents")
      .withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id))
      .collect();

    const cameraOff = events.filter((event) => event.kind === "camera_off");
    const tabHidden = events.filter((event) => event.kind === "tab_hidden");
    const windowBlur = events.filter((event) => event.kind === "window_blur");

    for (const [index, event] of cameraOff.entries()) {
      await ctx.db.patch(event._id, {
        detail:
          index === 0
            ? "Camera turned off mid-defense for ~12 seconds before restoring."
            : "Camera dropped again later in the round; candidate re-enabled video after prompt.",
      });
    }

    for (const [index, event] of tabHidden.entries()) {
      await ctx.db.patch(event._id, {
        detail:
          index === 0
            ? "Tab hidden while Loom screen recorder toolbar was active — candidate left the interview tab."
            : "Additional tab-hidden event while managing Loom recording controls.",
      });
    }

    for (const [index, event] of windowBlur.entries()) {
      if (index > 2) continue;
      await ctx.db.patch(event._id, {
        detail:
          index === 0
            ? "Window focus moved to Loom floating recorder overlay (screen capture toolbar)."
            : "Repeated window blur consistent with interacting with Loom instead of the interview surface.",
      });
    }

    if (sessionId && !events.some((event) => event.detail?.toLowerCase().includes("loom"))) {
      await ctx.db.insert("finalRoundIntegrityEvents", {
        assignmentId: assignment._id,
        sessionId,
        kind: "tab_hidden",
        detail: "Loom screen recording toolbar detected — multiple focus and tab changes flagged during live project defense.",
        createdAt: now - 8 * 60 * 1000,
      });
    }

    const packet = await ctx.db
      .query("finalHiringPackets")
      .withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id))
      .first();
    if (!packet) throw new Error("Final hiring packet not found — complete the final round first");

    const scores = {
      architectureThinking: 88,
      implementationDepth: 86,
      scalabilityThinking: 84,
      debuggingAbility: 85,
      productOwnership: 87,
      communication: 82,
      authenticityOwnershipRisk: 62,
    };

    await ctx.db.patch(packet._id, {
      recommendation,
      overallScore,
      scoresJson: JSON.stringify(scores),
      summary:
        "Strong technical evidence on OpenT RAG architecture, but integrity monitoring recorded repeated Loom toolbar focus changes and multiple camera-off intervals during the live defense.",
      strengthsJson: JSON.stringify([
        "Clear RAG pipeline design with chunk metadata, retrieval confidence, and citation mapping",
        "Solid Convex schema boundaries across workspaces, documents, chunks, and study artifacts",
        "Can explain LangGraph orchestration for research and content generation with concrete examples",
      ]),
      concernsJson: JSON.stringify([
        "Repeated tab-hidden and window-blur events while Loom screen recorder toolbar was active",
        "Camera turned off multiple times mid-defense before restoring",
        "Integrity pattern warrants human review before advancing despite strong submitted materials",
      ]),
      riskFlagsJson: JSON.stringify([
        "Loom screen recorder toolbar caused repeated window-focus and tab-hidden flags",
        "Camera off ×" + String(cameraOff.length) + " during project defense",
        "Tab hidden ×" + String(tabHidden.length) + " while managing external recording UI",
      ]),
      followUpQuestionsJson: JSON.stringify([
        "Why was Loom running during a monitored live defense?",
        "Explain each camera-off interval and what you were doing off-camera",
        "Can you redo a short unmonitored follow-up probe on retrieval failure handling?",
      ]),
      decisionRationale:
        "Hold — technical depth is promising, but Loom-related focus changes and repeated camera-off events during the live defense require separate integrity review before a hire decision.",
      integrityReviewRequired: true,
    });

    const weakMoment = await ctx.db
      .query("finalPacketItems")
      .withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id))
      .filter((q) => q.eq(q.field("kind"), "weak_moment"))
      .first();
    if (!weakMoment) {
      await ctx.db.insert("finalPacketItems", {
        packetId: packet._id,
        assignmentId: assignment._id,
        kind: "weak_moment",
        title: "Integrity monitoring during defense",
        detail:
          "Candidate interacted with a Loom floating recorder, triggering tab-hidden and window-blur flags, and turned the camera off multiple times before restoring.",
        createdAt: now,
      });
    }

    await ctx.db.insert("finalRoundEvidence", {
      assignmentId: assignment._id,
      source: "project_defense",
      label: "Integrity review",
      evidence:
        `${cameraOff.length} camera-off, ${tabHidden.length} tab-hidden, and ${windowBlur.length} window-blur events logged. Loom toolbar activity noted on focus changes.`,
      createdAt: now,
    });

    return {
      assignmentId: assignment._id,
      recommendation,
      overallScore,
      integrityReviewRequired: true,
      integrityEventCount: events.length + 1,
      cameraOffCount: cameraOff.length,
      tabHiddenCount: tabHidden.length,
      windowBlurCount: windowBlur.length,
      packetUrl: `${APP_URL}/final-rounds/${assignment._id}/packet`,
    };
  },
});

export const seedRecruiterDemo = internalAction({
  args: { recruiterEmail: v.string() },
  handler: async (ctx, args): Promise<{
    companyId: Id<"companies">;
    techRoleId: Id<"roles">;
    salesRoleId: Id<"roles">;
    techRoleApplyUrl: string;
    salesRoleApplyUrl: string;
    techPacketUrl: string;
    salesPacketUrl: string;
    comparisonUrl: string;
    techApplications: number;
    salesApplications: number;
    techPacketAssignmentId: Id<"finalRoundAssignments">;
    salesPacketAssignmentId: Id<"finalRoundAssignments">;
  }> => {
    const result = await ctx.runMutation(internal.demoSeed.seedRecruiterDemoData, args);
    const hasSubmission = await ctx.runQuery(internal.demoSeed.hasTechSubmission, { assignmentId: result.techPacketAssignmentId });
    if (!hasSubmission) {
      const markdown = [
        "# Recruiter Evidence Workspace",
        "## Architecture",
        "Next.js renders recruiter and candidate surfaces. Convex stores application state and packets. Clerk protects recruiter routes.",
        "## Tradeoffs",
        "The MVP favors signed links and evidence-backed packets over source-code integrations.",
        "## Production improvements",
        "Add rate limits, observability, tenant isolation tests, and background-job retry dashboards.",
      ].join("\n\n");
      const storageId = await ctx.storage.store(new Blob([markdown], { type: "text/markdown" }));
      await ctx.runMutation(internal.demoSeed.attachTechSubmission, {
        assignmentId: result.techPacketAssignmentId,
        storageId,
      });
    }
    await ctx.runMutation(internal.demoSeed.normalizeTechSubmission, {
      assignmentId: result.techPacketAssignmentId,
    });
    return result;
  },
});

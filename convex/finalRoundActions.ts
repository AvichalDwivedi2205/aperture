"use node";

import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";

const OPENAI_URL = "https://api.openai.com/v1/responses";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENAI_MODEL = process.env.OPENAI_MODEL || process.env.APERTURE_LLM_MODEL || "gpt-5-mini";
const VIDEO_MODEL = "google/gemini-2.5-flash";

function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env: ${name}`);
  return value;
}

function extractJsonText(text: string) {
  const fenced = text.trim().match(/```(?:json)?\s*([\s\S]*?)```/);
  const source = fenced?.[1] ?? text;
  const start = source.indexOf("{");
  const end = source.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error(`LLM returned invalid JSON: ${text.slice(0, 240)}`);
  return JSON.parse(source.slice(start, end + 1)) as Record<string, unknown>;
}

function openAIOutputText(json: Record<string, unknown>) {
  if (typeof json.output_text === "string") return json.output_text;
  const output = Array.isArray(json.output) ? json.output : [];
  return output.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const content = Array.isArray((item as { content?: unknown }).content)
      ? (item as { content: unknown[] }).content
      : [];
    return content.flatMap((part) => {
      if (!part || typeof part !== "object") return [];
      return typeof (part as { text?: unknown }).text === "string"
        ? [(part as { text: string }).text]
        : [];
    });
  }).join("");
}

async function requestJson(url: string, init: RequestInit, label: string) {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`${label} ${response.status}: ${await response.text()}`);
  return await response.json() as Record<string, unknown>;
}

async function callOpenAIJson(system: string, user: string, file?: { name: string; mimeType: string; base64: string }) {
  const userContent: Array<Record<string, unknown>> = [];
  if (file) {
    userContent.push({
      type: "input_file",
      filename: file.name,
      file_data: `data:${file.mimeType};base64,${file.base64}`,
    });
  }
  userContent.push({ type: "input_text", text: user });
  const body: Record<string, unknown> = {
    model: OPENAI_MODEL,
    input: [
      { role: "developer", content: [{ type: "input_text", text: `${system}\nReturn strict JSON only. No markdown.` }] },
      { role: "user", content: userContent },
    ],
    max_output_tokens: 5000,
  };
  if (OPENAI_MODEL.startsWith("gpt-5")) body.reasoning = { effort: process.env.OPENAI_REASONING_EFFORT || "low" };
  const json = await requestJson(OPENAI_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${requireEnv("OPENAI_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }, "OpenAI");
  return extractJsonText(openAIOutputText(json));
}

async function callOpenRouterVideo(videoUrl: string, user: string) {
  const json = await requestJson(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${requireEnv("OPENROUTER_API_KEY")}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.OPENROUTER_SITE_URL || "http://localhost:3000",
      "X-Title": process.env.OPENROUTER_APP_NAME || "Aperture",
    },
    body: JSON.stringify({
      model: VIDEO_MODEL,
      provider: { only: ["google-ai-studio"], allow_fallbacks: false },
      messages: [{
        role: "user",
        content: [
          { type: "text", text: `${user}\nReturn strict JSON only. No markdown.` },
          { type: "video_url", video_url: { url: videoUrl } },
        ],
      }],
      max_tokens: 5000,
      temperature: 0.1,
    }),
  }, "OpenRouter");
  const text = (json.choices as Array<{ message?: { content?: string } }> | undefined)?.[0]?.message?.content ?? "";
  return extractJsonText(text);
}

function text(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function strings(value: unknown) {
  return Array.isArray(value) ? value.map((item) => text(item)).filter(Boolean) : [];
}

function json(value: unknown) {
  return JSON.stringify(value ?? []);
}

function questionRows(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 20).map((item) => {
    const row = item && typeof item === "object" ? item as Record<string, unknown> : {};
    return { question: text(row.question), probeArea: text(row.probeArea, "Technical depth") };
  }).filter((item) => item.question);
}

function packetItems(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 30).map((item) => {
    const row = item && typeof item === "object" ? item as Record<string, unknown> : {};
    const allowed = ["best_moment", "weak_moment", "persona_breakdown", "evidence"] as const;
    const kind = allowed.includes(row.kind as typeof allowed[number]) ? row.kind as typeof allowed[number] : "evidence";
    return { kind, title: text(row.title, "Evidence"), detail: text(row.detail) };
  }).filter((item) => item.detail);
}

export const draftTechChallenge = action({
  args: {
    applicationId: v.id("applications"),
    seniority: v.optional(v.string()),
    requiredSkills: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    const context = await ctx.runQuery(internal.finalRounds.getChallengeDraftContext, {
      applicationId: args.applicationId,
      recruiterTokenIdentifier: identity.tokenIdentifier,
    });
    const response = await callOpenAIJson(
      "Draft a practical technical project challenge for a candidate Project Defense final round. It must test building and defending a real product, not generic DSA. Keep scope hackathon-realistic and recruiter-editable.",
      JSON.stringify({
        company: context.company?.name,
        role: context.role?.title,
        jobDescription: context.role?.jobDescription,
        roleSkills: context.role?.mustHaveSkills,
        seniority: args.seniority || context.role?.experienceLevel,
        requiredSkills: args.requiredSkills,
        output: { title: "string", brief: "string", evaluationCriteria: "string" },
      }),
    );
    return {
      title: text(response.title),
      brief: text(response.brief),
      evaluationCriteria: text(response.evaluationCriteria),
    };
  },
});

export const analyzeTechSubmission = internalAction({
  args: { assignmentId: v.id("finalRoundAssignments") },
  handler: async (ctx, args) => {
    const context = await ctx.runQuery(internal.finalRounds.getTechAnalysisContext, args);
    if (!context.submission || !context.implementationDocUrl) throw new Error("Technical submission not found");
    await ctx.runMutation(internal.finalRounds.recordJobInternal, {
      assignmentId: args.assignmentId,
      kind: "analyze_tech_submission",
      status: "running",
      provider: "openrouter+openai",
      model: `${VIDEO_MODEL}+${OPENAI_MODEL}`,
    });
    const demo = await callOpenRouterVideo(context.submission.demoVideoUrl, [
      "Analyze this technical candidate's product demo video.",
      "Return keys: summary string, claims string[], completionChecklist string[], risks string[].",
      "Ground claims in visible or spoken evidence. Do not assume source-code access.",
    ].join("\n"));
    const fileResponse = await fetch(context.implementationDocUrl);
    if (!fileResponse.ok) throw new Error("Could not load candidate implementation document");
    const fileBase64 = Buffer.from(await fileResponse.arrayBuffer()).toString("base64");
    const document = await callOpenAIJson(
      "You analyze candidate technical implementation documents for a project-defense final round.",
      [
        "Return keys: summary string, architectureSummary string, claims string[], assumptions string[], risks string[].",
        "Assess frontend, backend, database, APIs, authentication, external services, user flows, data model, decisions, tradeoffs, edge cases, failure cases, scalability, security, skipped work, production improvements, and AI tools used.",
        "Do not claim access to source code.",
      ].join("\n"),
      { name: context.submission.implementationDocName, mimeType: context.submission.implementationDocMimeType, base64: fileBase64 },
    );
    const dossier = await callOpenAIJson(
      "Create a grounded Project Dossier for a technical final-round defense. Use only supplied evidence.",
      JSON.stringify({
        challenge: context.challenge,
        demo,
        document,
        output: {
          projectSummary: "string",
          architectureSummary: "string",
          mainClaims: ["string"],
          completionChecklist: ["string"],
          assumptions: ["string"],
          strengths: ["string"],
          weaknesses: ["string"],
          risks: ["string"],
          probeAreas: ["string"],
          questions: [{ question: "candidate-specific technical defense question", probeArea: "string" }],
        },
      }),
    );
    await ctx.runMutation(internal.finalRounds.replaceTechAnalysisInternal, {
      assignmentId: args.assignmentId,
      demo: {
        summary: text(demo.summary),
        claimsJson: json(strings(demo.claims)),
        completionChecklistJson: json(strings(demo.completionChecklist)),
        risksJson: json(strings(demo.risks)),
      },
      document: {
        summary: text(document.summary),
        architectureSummary: text(document.architectureSummary),
        claimsJson: json(strings(document.claims)),
        assumptionsJson: json(strings(document.assumptions)),
        risksJson: json(strings(document.risks)),
      },
      dossier: {
        projectSummary: text(dossier.projectSummary),
        architectureSummary: text(dossier.architectureSummary),
        mainClaimsJson: json(strings(dossier.mainClaims)),
        completionChecklistJson: json(strings(dossier.completionChecklist)),
        assumptionsJson: json(strings(dossier.assumptions)),
        strengthsJson: json(strings(dossier.strengths)),
        weaknessesJson: json(strings(dossier.weaknesses)),
        risksJson: json(strings(dossier.risks)),
        probeAreasJson: json(strings(dossier.probeAreas)),
        questions: questionRows(dossier.questions),
      },
    });
    await ctx.runMutation(internal.finalRounds.recordJobInternal, {
      assignmentId: args.assignmentId,
      kind: "analyze_tech_submission",
      status: "succeeded",
      provider: "openrouter+openai",
      model: `${VIDEO_MODEL}+${OPENAI_MODEL}`,
    });
  },
});

export const generateSalesScenarios = internalAction({
  args: { assignmentId: v.id("finalRoundAssignments") },
  handler: async (ctx, args) => {
    const context = await ctx.runQuery(internal.finalRounds.getTechAnalysisContext, args);
    await ctx.runMutation(internal.finalRounds.recordJobInternal, {
      assignmentId: args.assignmentId,
      kind: "generate_sales_scenarios",
      status: "running",
      provider: "openai",
      model: OPENAI_MODEL,
    });
    const selectedPersonaKeys = JSON.parse(context.assignment.salesPersonaKeysJson || "[]") as string[];
    const response = await callOpenAIJson(
      "Create realistic AI buyer roleplay scenarios for a sales or business-development final round.",
      JSON.stringify({
        product: context.assignment.salesProduct,
        summary: context.assignment.salesProductSummary,
        targetCustomer: context.assignment.salesTargetCustomer,
        buyerType: context.assignment.salesBuyerType,
        seniority: context.assignment.salesSeniority,
        motion: context.assignment.salesMotion,
        difficulty: context.assignment.salesDifficulty,
        evaluationFocus: context.assignment.salesEvaluationFocus,
        differentiators: context.assignment.salesDifferentiators,
        pricingNote: context.assignment.salesPricingNote,
        competitors: context.assignment.salesCompetitors,
        commonObjections: context.assignment.salesCommonObjections,
        selectedPersonaKeys,
        instruction: "Return exactly one scenario per selected persona, in the same order. Use keys scenarios: [{personaKey,title,objective,openingLine,buyerContext}]. Buyer must push back realistically.",
      }),
    );
    const scenarios = Array.isArray(response.scenarios) ? response.scenarios.slice(0, 5).map((item) => {
      const row = item && typeof item === "object" ? item as Record<string, unknown> : {};
      return {
        personaKey: text(row.personaKey),
        title: text(row.title),
        objective: text(row.objective),
        openingLine: text(row.openingLine),
        buyerContext: text(row.buyerContext),
      };
    }).filter((item) => item.personaKey && item.title) : [];
    if (!scenarios.length) throw new Error("OpenAI returned no sales scenarios");
    await ctx.runMutation(internal.finalRounds.replaceSalesScenariosInternal, { assignmentId: args.assignmentId, scenarios });
    await ctx.runMutation(internal.finalRounds.recordJobInternal, {
      assignmentId: args.assignmentId,
      kind: "generate_sales_scenarios",
      status: "succeeded",
      provider: "openai",
      model: OPENAI_MODEL,
    });
  },
});

export const generateFinalPacket = internalAction({
  args: { assignmentId: v.id("finalRoundAssignments") },
  handler: async (ctx, args) => {
    const context = await ctx.runQuery(internal.finalRounds.getPacketContext, args);
    await ctx.runMutation(internal.finalRounds.recordJobInternal, {
      assignmentId: args.assignmentId,
      kind: "generate_final_hiring_packet",
      status: "running",
      provider: "openai",
      model: OPENAI_MODEL,
    });
    const scoreShape = context.assignment.type === "tech"
      ? ["architectureThinking", "implementationDepth", "scalabilityThinking", "debuggingAbility", "productOwnership", "communication", "authenticityOwnershipRisk"]
      : ["communication", "discovery", "objectionHandling", "closing", "productUnderstanding", "adaptability", "coachability"];
    const packet = await callOpenAIJson(
      "Create an evidence-backed final hiring packet. Never infer score evidence that is not present. Integrity events are a separate review flag and must not reduce scores automatically.",
      JSON.stringify({
        finalRoundType: context.assignment.type,
        role: context.role,
        candidate: context.candidate,
        challenge: context.challenge,
        dossier: context.dossier,
        scenarios: context.scenarios,
        transcript: context.turns,
        integrityEvents: context.integrityEvents,
        scoreDimensions: scoreShape,
        output: {
          recommendation: "Strong Hire | Hire | Hold | Reject",
          overallScore: "number 0-100",
          scores: Object.fromEntries(scoreShape.map((key) => [key, "number 0-100"])),
          summary: "string",
          strengths: ["string"],
          concerns: ["string"],
          riskFlags: ["string"],
          followUpQuestions: ["string"],
          decisionRationale: "string",
          items: [{ kind: "best_moment | weak_moment | persona_breakdown | evidence", title: "string", detail: "specific evidence string" }],
        },
      }),
    );
    const recommendation = ["Strong Hire", "Hire", "Hold", "Reject"].includes(text(packet.recommendation))
      ? text(packet.recommendation) as "Strong Hire" | "Hire" | "Hold" | "Reject"
      : "Hold";
    await ctx.runMutation(internal.finalRounds.saveFinalPacketInternal, {
      assignmentId: args.assignmentId,
      recommendation,
      overallScore: typeof packet.overallScore === "number" ? packet.overallScore : Number(packet.overallScore) || 0,
      scoresJson: json(packet.scores),
      summary: text(packet.summary),
      strengthsJson: json(strings(packet.strengths)),
      concernsJson: json(strings(packet.concerns)),
      riskFlagsJson: json(strings(packet.riskFlags)),
      followUpQuestionsJson: json(strings(packet.followUpQuestions)),
      decisionRationale: text(packet.decisionRationale),
      items: packetItems(packet.items),
    });
    await ctx.runMutation(internal.finalRounds.recordJobInternal, {
      assignmentId: args.assignmentId,
      kind: "generate_final_hiring_packet",
      status: "succeeded",
      provider: "openai",
      model: OPENAI_MODEL,
    });
  },
});

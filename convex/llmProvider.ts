"use node";

import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

export type LlmRole = "system" | "user" | "assistant";
type LlmProvider = "openai" | "openrouter" | "gemini";

export type LlmMessage = {
  role: LlmRole;
  content: string;
};

export type LlmGenerateRequest = {
  provider?: string;
  model?: string;
  messages: LlmMessage[];
  temperature?: number;
  maxTokens?: number;
  responseSchema?: Record<string, unknown>;
  jsonSchema?: Record<string, unknown>;
};

export type LlmGenerateResult = {
  provider: string;
  model: string;
  text: string;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env: ${name}`);
  return value;
}

function messagesToPrompt(messages: LlmMessage[]): string {
  return messages.map((m) => `${m.role.toUpperCase()}:\n${m.content}`).join("\n\n");
}

function messagesToResponsesInput(messages: LlmMessage[]) {
  return messages.map((message) => ({
    role: message.role === "system" ? "developer" : message.role,
    content: [{ type: "input_text", text: message.content }],
  }));
}

function extractOpenAIText(json: Record<string, unknown>): string {
  if (typeof json.output_text === "string") return json.output_text;

  const output = Array.isArray(json.output) ? json.output : [];
  const textParts: string[] = [];
  for (const item of output) {
    if (!item || typeof item !== "object") continue;
    const content = Array.isArray((item as { content?: unknown }).content)
      ? (item as { content: unknown[] }).content
      : [];
    for (const part of content) {
      if (!part || typeof part !== "object") continue;
      const maybeText = (part as { text?: unknown }).text;
      if (typeof maybeText === "string") textParts.push(maybeText);
    }
  }
  return textParts.join("");
}

function openAIModel(request: LlmGenerateRequest): string {
  return request.model || process.env.OPENAI_MODEL || process.env.APERTURE_LLM_MODEL || "gpt-5-mini";
}

function openAIReasoningEffort(model: string): string | undefined {
  if (!model.startsWith("gpt-5")) return undefined;
  return process.env.OPENAI_REASONING_EFFORT || "low";
}

function isRetryableHttpStatus(status: number): boolean {
  return status === 408 || status === 409 || status === 425 || status === 429 || status >= 500;
}

function isRetryableNetworkError(err: unknown): boolean {
  if (err && typeof err === "object" && "status" in err) {
    const status = (err as { status?: number }).status;
    if (typeof status === "number") return isRetryableHttpStatus(status);
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /ECONNRESET|ETIMEDOUT|fetch failed|network|timeout|429|5\d\d/i.test(msg);
}

async function postJsonWithRetry(
  url: string,
  init: RequestInit,
  errorLabel: string,
  maxRetries = 2,
): Promise<Record<string, unknown>> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, init);
      if (!response.ok) {
        const body = await response.text();
        const err = new Error(`${errorLabel} ${response.status}: ${body}`);
        (err as Error & { status?: number }).status = response.status;
        throw err;
      }
      return await response.json();
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries && isRetryableNetworkError(err)) {
        await sleep(1000 * (attempt + 1));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function callOpenAI(request: LlmGenerateRequest): Promise<LlmGenerateResult> {
  const model = openAIModel(request);
  const reasoningEffort = openAIReasoningEffort(model);
  const body: Record<string, unknown> = {
    model,
    input: messagesToResponsesInput(request.messages),
    max_output_tokens: request.maxTokens ?? 1400,
  };

  if (reasoningEffort) {
    body.reasoning = { effort: reasoningEffort };
  }

  if (request.jsonSchema) {
    body.text = {
      format: {
        type: "json_schema",
        name: "response",
        schema: request.jsonSchema,
        strict: false,
      },
    };
  }

  const json = await postJsonWithRetry(
    "https://api.openai.com/v1/responses",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${requireEnv("OPENAI_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    "OpenAI",
  );

  return { provider: "openai", model, text: extractOpenAIText(json) };
}

function isRetryableGeminiError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 503 || status === 429 || status === 500) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("UNAVAILABLE") || msg.includes("503") || msg.includes("429") || msg.includes("high demand");
}

async function callGemini(request: LlmGenerateRequest): Promise<LlmGenerateResult> {
  const ai = new GoogleGenAI({ apiKey: requireEnv("GEMINI_API_KEY") });
  const model = request.model || process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const response = await ai.models.generateContent({
    model,
    contents: messagesToPrompt(request.messages),
    config: {
      temperature: request.temperature ?? 0.2,
      maxOutputTokens: request.maxTokens ?? 8192,
      responseMimeType: "application/json",
      thinkingConfig: { thinkingBudget: 1024 },
    }
  });
  return { provider: "gemini", model, text: response.text ?? "" };
}

async function callGeminiWithRetry(
  request: LlmGenerateRequest,
  maxRetries = 2,
): Promise<LlmGenerateResult> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await callGemini(request);
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries && isRetryableGeminiError(err)) {
        await sleep(1000 * (attempt + 1));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function callOpenRouter(request: LlmGenerateRequest): Promise<LlmGenerateResult> {
  const model = request.model || process.env.OPENROUTER_MODEL || "openai/gpt-5-mini";
  const body: Record<string, unknown> = {
    model,
    messages: request.messages,
    temperature: request.temperature ?? 0.2,
    max_tokens: request.maxTokens ?? 1400,
  };
  if (request.jsonSchema) {
    body.response_format = {
      type: "json_schema",
      json_schema: { name: "response", schema: request.jsonSchema, strict: true },
    };
  }
  const json = await postJsonWithRetry(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${requireEnv("OPENROUTER_API_KEY")}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.OPENROUTER_SITE_URL || "http://localhost:3000",
        "X-Title": process.env.OPENROUTER_APP_NAME || "Aperture"
      },
      body: JSON.stringify(body)
    },
    "OpenRouter",
  );
  return {
    provider: "openrouter",
    model,
    text: (json.choices as Array<{ message?: { content?: string } }> | undefined)?.[0]?.message?.content ?? ""
  };
}

function normalizeProvider(provider?: string): LlmProvider {
  if (provider === "openrouter" || provider === "gemini" || provider === "openai") {
    return provider;
  }
  return "openai";
}

function providerFallbackChain(provider?: string): LlmProvider[] {
  const preferred = normalizeProvider(provider || process.env.APERTURE_LLM_PROVIDER);
  if (preferred === "openai") return ["openai", "openrouter", "gemini"];
  if (preferred === "openrouter") return ["openrouter", "gemini"];
  return ["gemini"];
}

async function callProvider(provider: LlmProvider, request: LlmGenerateRequest): Promise<LlmGenerateResult> {
  if (provider === "openai") return callOpenAI(request);
  if (provider === "openrouter") return callOpenRouter(request);
  return callGeminiWithRetry(request);
}

export async function generateText(request: LlmGenerateRequest): Promise<LlmGenerateResult> {
  const providers = providerFallbackChain(request.provider);
  let lastErr: unknown;
  for (const provider of providers) {
    try {
      return await callProvider(provider, request);
    } catch (err) {
      lastErr = err;
      const nextProvider = providers[providers.indexOf(provider) + 1];
      if (nextProvider) {
        console.warn(`${provider} failed, falling back to ${nextProvider}:`, err);
      }
    }
  }
  throw lastErr;
}

function repairTruncatedJson(text: string): string {
  let s = text;
  let openBraces = 0, openBrackets = 0, inString = false, escape = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (escape) { escape = false; continue; }
    if (c === "\\") { escape = true; continue; }
    if (c === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (c === "{") openBraces++;
    else if (c === "}") openBraces--;
    else if (c === "[") openBrackets++;
    else if (c === "]") openBrackets--;
  }
  if (inString) s += '"';
  while (openBrackets > 0) { s += "]"; openBrackets--; }
  while (openBraces > 0) { s += "}"; openBraces--; }
  return s;
}

function extractJsonCandidate(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced?.[1]) return fenced[1].trim();

  const firstObject = trimmed.indexOf("{");
  const lastObject = trimmed.lastIndexOf("}");
  if (firstObject >= 0 && lastObject > firstObject) {
    return trimmed.slice(firstObject, lastObject + 1);
  }

  const firstArray = trimmed.indexOf("[");
  const lastArray = trimmed.lastIndexOf("]");
  if (firstArray >= 0 && lastArray > firstArray) {
    return trimmed.slice(firstArray, lastArray + 1);
  }

  return trimmed;
}

function parseJsonText(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new SyntaxError("Empty LLM response");
  }
  const candidate = extractJsonCandidate(trimmed);
  try {
    return JSON.parse(candidate);
  } catch (firstError) {
    try {
      return JSON.parse(repairTruncatedJson(candidate));
    } catch (secondError) {
      const firstMessage = firstError instanceof Error ? firstError.message : String(firstError);
      const secondMessage = secondError instanceof Error ? secondError.message : String(secondError);
      throw new SyntaxError(`Failed to parse LLM JSON. initial=${firstMessage}; repaired=${secondMessage}; sample=${candidate.slice(0, 240)}`);
    }
  }
}

function unwrapParsedJson(value: unknown, depth = 0): unknown {
  if (depth > 2 || typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[") && !trimmed.startsWith('"')) {
    return value;
  }
  try {
    return unwrapParsedJson(JSON.parse(trimmed), depth + 1);
  } catch {
    return value;
  }
}

function coerceNumbers(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === "string") {
    const n = Number(obj);
    if (!isNaN(n) && obj.trim() !== "") return n;
    return obj;
  }
  if (Array.isArray(obj)) return obj.map(coerceNumbers);
  if (typeof obj === "object") {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      result[k] = coerceNumbers(v);
    }
    return result;
  }
  return obj;
}

export function parseAndCoerceJson(text: string): unknown {
  return coerceNumbers(unwrapParsedJson(parseJsonText(text)));
}

function isJsonValidationError(err: unknown): boolean {
  if (err instanceof z.ZodError) return true;
  if (err instanceof SyntaxError) return true;
  if (err instanceof Error) {
    return err.message.includes("JSON") || err.message.includes("Empty LLM response");
  }
  return false;
}

function parseAndValidateJson<T>(text: string, schema: z.ZodType<T>): T {
  const coerced = parseAndCoerceJson(text);
  return schema.parse(coerced);
}

export async function generateJsonWithFile<T>({
  system,
  fileBase64,
  fileMimeType,
  userText,
  provider,
  maxTokens = 2400,
  schema,
}: {
  system: string;
  fileBase64: string;
  fileMimeType: string;
  userText?: string;
  provider?: string;
  maxTokens?: number;
  schema: z.ZodType<T>;
}): Promise<T> {
  const jsonSchema = zodToJsonSchemaForOpenRouter(schema);
  const schemaText = JSON.stringify(jsonSchema, null, 2);
  const fullSystem = `${system}\n\nReturn strict JSON only. No markdown. All numeric fields MUST be numbers (not strings). Follow this exact JSON schema:\n${schemaText}`;
  const providers = providerFallbackChain(provider);
  let lastError: unknown;

  for (const currentProvider of providers) {
    try {
      if (currentProvider === "openai") {
        return await generateJsonWithOpenAIFile({
          fullSystem,
          fileBase64,
          fileMimeType,
          userText,
          maxTokens,
          jsonSchema,
          schema,
        });
      }

      if (currentProvider === "openrouter") {
        throw new Error("OpenRouter file inputs are not supported for resume extraction");
      }

      return await generateJsonWithGeminiFile({
        fullSystem,
        fileBase64,
        fileMimeType,
        userText,
        maxTokens,
        schema,
      });
    } catch (err) {
      lastError = err;
      const nextProvider = providers[providers.indexOf(currentProvider) + 1];
      if (nextProvider) {
        console.warn(`${currentProvider} file extraction failed, falling back to ${nextProvider}:`, err);
      }
    }
  }

  throw lastError;
}

async function generateJsonWithOpenAIFile<T>({
  fullSystem,
  fileBase64,
  fileMimeType,
  userText,
  maxTokens,
  jsonSchema,
  schema,
}: {
  fullSystem: string;
  fileBase64: string;
  fileMimeType: string;
  userText?: string;
  maxTokens: number;
  jsonSchema: Record<string, unknown>;
  schema: z.ZodType<T>;
}): Promise<T> {
  const model = process.env.OPENAI_MODEL || process.env.APERTURE_LLM_MODEL || "gpt-5-mini";
  const reasoningEffort = openAIReasoningEffort(model);
  const fileData = `data:${fileMimeType};base64,${fileBase64}`;
  const fileContent = fileMimeType.startsWith("image/")
    ? { type: "input_image", image_url: fileData }
    : { type: "input_file", filename: `resume.${fileMimeType.split("/")[1] || "pdf"}`, file_data: fileData };

  const body: Record<string, unknown> = {
    model,
    input: [
      {
        role: "developer",
        content: [{ type: "input_text", text: fullSystem }],
      },
      {
        role: "user",
        content: [
          fileContent,
          { type: "input_text", text: userText ?? "Extract structured data from this document." },
        ],
      },
    ],
    max_output_tokens: maxTokens,
    text: {
      format: {
        type: "json_schema",
        name: "response",
        schema: jsonSchema,
        strict: false,
      },
    },
  };

  if (reasoningEffort) {
    body.reasoning = { effort: reasoningEffort };
  }

  const json = await postJsonWithRetry(
    "https://api.openai.com/v1/responses",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${requireEnv("OPENAI_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    "OpenAI",
  );

  return parseAndValidateJson(extractOpenAIText(json), schema);
}

async function generateJsonWithGeminiFile<T>({
  fullSystem,
  fileBase64,
  fileMimeType,
  userText,
  maxTokens,
  schema,
}: {
  fullSystem: string;
  fileBase64: string;
  fileMimeType: string;
  userText?: string;
  maxTokens: number;
  schema: z.ZodType<T>;
}): Promise<T> {
  const ai = new GoogleGenAI({ apiKey: requireEnv("GEMINI_API_KEY") });
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  const parts: Array<Record<string, unknown>> = [
    { inlineData: { mimeType: fileMimeType, data: fileBase64 } },
    { text: `${fullSystem}\n\n${userText ?? "Extract structured data from this document."}` },
  ];

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts }],
    config: {
      temperature: 0.1,
      maxOutputTokens: maxTokens,
      responseMimeType: "application/json",
      thinkingConfig: { thinkingBudget: 1024 },
    },
  });

  return parseAndValidateJson(response.text ?? "", schema);
}

function zodToJsonSchemaForOpenRouter(schema: z.ZodType): Record<string, unknown> {
  const jsonSchema = z.toJSONSchema(schema, { io: "input" }) as Record<string, unknown>;
  delete jsonSchema.$schema;
  return jsonSchema;
}

export async function generateJson<T>({
  system,
  user,
  provider,
  maxTokens = 1800,
  schema,
}: {
  system: string;
  user: string;
  provider?: string;
  maxTokens?: number;
  schema: z.ZodType<T>;
}): Promise<T> {
  const jsonSchema = zodToJsonSchemaForOpenRouter(schema);
  const schemaText = JSON.stringify(jsonSchema, null, 2);
  const messages: LlmMessage[] = [
    {
      role: "system",
      content: `${system}\n\nReturn strict JSON only. No markdown. All numeric fields MUST be numbers (not strings). Follow this exact JSON schema:\n${schemaText}`,
    },
    { role: "user", content: user },
  ];

  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const result = await generateText({
        provider,
        messages,
        temperature: 0.1,
        maxTokens,
        jsonSchema,
      });
      return parseAndValidateJson(result.text, schema);
    } catch (err) {
      lastError = err;
      if (isJsonValidationError(err) && attempt < maxAttempts - 1) {
        console.warn(`[llmProvider] JSON validation failed (attempt ${attempt + 1}), retrying…`, err);
        await sleep(750 * (attempt + 1));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

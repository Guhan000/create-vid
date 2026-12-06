/**
 * The planner's one language model: Gemini 4 Hydrogen on Atlas, in Gemini's
 * native format (docs/studio/provider-apis.md §1.5). Users never see which
 * model plans. Worker-safe (fetch only).
 *
 * Atlas's request schema (checked 2026-12-06) takes only systemInstruction,
 * contents and generationConfig {maxOutputTokens, temperature}; anything else
 * (responseMimeType, responseSchema, thinkingConfig) is a 400. So the JSON
 * schema rides in the instructions, and the reply is parsed and checked by
 * the caller. Atlas answers in the OpenAI chat.completion shape; Google's
 * own candidates shape is read too.
 */
import type { FetchLike } from "@/lib/providers/types";

export const GEMINI_MODEL = "google/gemini-4-hydrogen";
/** USD per token (Atlas: $1.5 in, $7.5 out, $0.075 cached, per 1M). */
export const GEMINI_PRICE = { input: 1.5e-6, output: 7.5e-6, cached: 0.075e-6 };

export type LlmUsage = { inputTokens: number; outputTokens: number; thoughtTokens: number; cachedTokens: number };

export type LlmJsonRequest = {
  /** Short name for logs and errors ("story", "beats", "check"). */
  task: string;
  system: string;
  user: string;
  /** JSON schema of the reply (also enforced by the caller's parser). */
  schema: object;
  temperature?: number;
  maxOutputTokens?: number;
  /** "high" for writing and planning, "low" for checks. */
  thinking?: "low" | "high";
};

export type LlmJsonResult = { value: unknown; usage: LlmUsage; costUsd: number };

export interface LlmClient {
  readonly id: string;
  json(req: LlmJsonRequest): Promise<LlmJsonResult>;
}

export class LlmError extends Error {
  constructor(
    message: string,
    readonly kind: "config" | "http" | "empty" | "parse" | "blocked",
    readonly status?: number,
  ) {
    super(message);
    this.name = "LlmError";
  }
}

export type LlmPrice = { input: number; output: number; cached: number };

export function llmCostUsd(u: LlmUsage, price: LlmPrice = GEMINI_PRICE): number {
  const fresh = Math.max(0, u.inputTokens - u.cachedTokens);
  const usd = fresh * price.input + u.cachedTokens * price.cached + (u.outputTokens + u.thoughtTokens) * price.output;
  return Math.round(usd * 1e6) / 1e6;
}

/** The system text plus the JSON schema the reply must match (Atlas takes no schema field). */
export function schemaInstruction(system: string, schema: object): string {
  return `${system}\n\nReply with one JSON object only (no prose, no code fence) that matches this JSON schema:\n${JSON.stringify(schema)}`;
}

/** JSON out of a model reply: plain, fenced, or with prose around one object. */
export function parseJsonReply(text: string): unknown {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const body = fenced ? fenced[1] : trimmed;
  try {
    return JSON.parse(body);
  } catch {
    const start = body.indexOf("{");
    const end = body.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(body.slice(start, end + 1));
      } catch {
        /* fall through */
      }
    }
    throw new LlmError("The planner's reply was not valid JSON.", "parse");
  }
}

export type ChatReply = {
  choices?: { message?: { content?: string | { text?: string }[] | null }; finish_reason?: string }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } };
};

/** An OpenAI chat.completion reply → parsed JSON, usage and cost. */
export function chatResult(body: ChatReply, price: LlmPrice): LlmJsonResult {
  const choice = body.choices?.[0];
  const c = choice?.message?.content;
  const text = typeof c === "string" ? c : Array.isArray(c) ? c.map((p) => p?.text ?? "").join("") : "";
  const reason = choice?.finish_reason;
  if (reason === "content_filter" || reason === "sensitive") throw new LlmError(`The planner refused the brief (${reason}).`, "blocked");
  if (!text.trim()) throw new LlmError(`The planner returned nothing${reason ? ` (${reason})` : ""}.`, "empty");
  const u = body.usage ?? {};
  // completion_tokens already include any thinking.
  const usage: LlmUsage = { inputTokens: u.prompt_tokens ?? 0, outputTokens: u.completion_tokens ?? 0, thoughtTokens: 0, cachedTokens: u.prompt_tokens_details?.cached_tokens ?? 0 };
  return { value: parseJsonReply(text), usage, costUsd: llmCostUsd(usage, price) };
}
type GeminiReply = ChatReply & {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number; cachedContentTokenCount?: number };
  // Some gateways wrap the reply.
  data?: GeminiReply;
};

export function geminiAtlas(opts: { apiKey: string; fetch?: FetchLike; baseUrl?: string; model?: string }): LlmClient {
  const key = opts.apiKey?.trim();
  const doFetch = opts.fetch ?? ((input, init) => fetch(input, init));
  const url = `${(opts.baseUrl ?? "https://api.atlascloud.ai").replace(/\/$/, "")}/v1/models/${opts.model ?? GEMINI_MODEL}:generateContent`;

  function call(req: LlmJsonRequest): Promise<Response> {
    const system = schemaInstruction(req.system, req.schema);
    return doFetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: req.user }] }],
        generationConfig: { temperature: req.temperature ?? 0.8, maxOutputTokens: req.maxOutputTokens ?? 32_768 },
      }),
    });
  }

  return {
    id: "gemini-atlas",
    async json(req) {
      if (!key) throw new LlmError("ATLAS_API_KEY is not set for the planner.", "config");
      const res = await call(req);
      if (!res.ok) {
        const detail = (await res.text().catch(() => "")).slice(0, 300);
        throw new LlmError(`Planner call (${req.task}) failed: HTTP ${res.status} ${detail}`, "http", res.status);
      }
      let body = (await res.json()) as GeminiReply;
      if (body.data && !body.candidates && !body.choices) body = body.data;
      if (body.promptFeedback?.blockReason) throw new LlmError(`The planner refused the brief (${body.promptFeedback.blockReason}).`, "blocked");
      if (body.choices?.length) return chatResult(body, GEMINI_PRICE);
      const candidate = body.candidates?.[0];
      const text = (candidate?.content?.parts ?? []).filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join("");
      if (!text.trim()) {
        const reason = candidate?.finishReason;
        throw new LlmError(`The planner returned nothing${reason ? ` (${reason})` : ""}.`, reason === "SAFETY" || reason === "PROHIBITED_CONTENT" ? "blocked" : "empty");
      }
      const m = body.usageMetadata ?? {};
      const usage: LlmUsage = {
        inputTokens: m.promptTokenCount ?? 0,
        outputTokens: m.candidatesTokenCount ?? 0,
        thoughtTokens: m.thoughtsTokenCount ?? 0,
        cachedTokens: m.cachedContentTokenCount ?? 0,
      };
      return { value: parseJsonReply(text), usage, costUsd: llmCostUsd(usage) };
    },
  };
}

/** Test double: replies in order, by task name, or from a function. */
export function scriptedLlm(replies: Record<string, unknown[] | ((req: LlmJsonRequest) => unknown)>): LlmClient & { calls: LlmJsonRequest[] } {
  const calls: LlmJsonRequest[] = [];
  const zero: LlmUsage = { inputTokens: 0, outputTokens: 0, thoughtTokens: 0, cachedTokens: 0 };
  return {
    id: "scripted",
    calls,
    async json(req) {
      calls.push(req);
      const entry = replies[req.task];
      const next = typeof entry === "function" ? entry(req) : entry?.shift();
      if (next === undefined) throw new LlmError(`No scripted reply for ${req.task}.`, "empty");
      if (next instanceof Error) throw next;
      const value = typeof next === "string" ? parseJsonReply(next) : next;
      return { value, usage: zero, costUsd: 0 };
    },
  };
}

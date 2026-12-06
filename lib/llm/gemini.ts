/**
 * The planner's one language model: Gemini 4 Hydrogen on Atlas, in Gemini's
 * native format (docs/studio/provider-apis.md §1.5). Users never see which
 * model plans. Worker-safe (fetch only).
 *
 * Atlas has not documented JSON-schema output or thinking settings, so a
 * call first asks for both and, if Atlas rejects the request (HTTP 400),
 * asks again with plain JSON mode. Replies are always parsed and checked by
 * the caller, whatever the schema support turns out to be.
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

export function llmCostUsd(u: LlmUsage): number {
  const fresh = Math.max(0, u.inputTokens - u.cachedTokens);
  const usd = fresh * GEMINI_PRICE.input + u.cachedTokens * GEMINI_PRICE.cached + (u.outputTokens + u.thoughtTokens) * GEMINI_PRICE.output;
  return Math.round(usd * 1e6) / 1e6;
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

type GeminiReply = {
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

  async function call(req: LlmJsonRequest, full: boolean): Promise<Response> {
    const generationConfig: Record<string, unknown> = {
      responseMimeType: "application/json",
      temperature: req.temperature ?? 0.8,
      maxOutputTokens: req.maxOutputTokens ?? 32_768,
    };
    if (full) {
      generationConfig.responseSchema = req.schema;
      generationConfig.thinkingConfig = { thinkingLevel: req.thinking ?? "high" };
    }
    return doFetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.system }] },
        contents: [{ role: "user", parts: [{ text: req.user }] }],
        generationConfig,
      }),
    });
  }

  return {
    id: "gemini-atlas",
    async json(req) {
      if (!key) throw new LlmError("ATLAS_API_KEY is not set for the planner.", "config");
      let res = await call(req, true);
      if (res.status === 400) res = await call(req, false);
      if (!res.ok) {
        const detail = (await res.text().catch(() => "")).slice(0, 300);
        throw new LlmError(`Planner call (${req.task}) failed: HTTP ${res.status} ${detail}`, "http", res.status);
      }
      let body = (await res.json()) as GeminiReply;
      if (body.data && !body.candidates) body = body.data;
      if (body.promptFeedback?.blockReason) throw new LlmError(`The planner refused the brief (${body.promptFeedback.blockReason}).`, "blocked");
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

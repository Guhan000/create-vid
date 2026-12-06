/**
 * The planner's language model on Atlas, picked by PLANNER_MODEL (default
 * GLM 5.4). Gemini models use Atlas's Gemini route (./gemini); every other
 * model uses Atlas's OpenAI-style chat route. Users never see which model
 * plans. Worker-safe (fetch only).
 *
 * The chat route first asks for JSON mode (response_format json_object); if
 * Atlas rejects that request (HTTP 400) it asks again without it. The JSON
 * schema always rides in the system message, and the caller parses and
 * checks every reply.
 */
import type { FetchLike } from "@/lib/providers/types";
import { chatResult, geminiAtlas, LlmError, schemaInstruction, type ChatReply, type LlmClient, type LlmJsonRequest, type LlmPrice } from "./gemini";

export const DEFAULT_PLANNER_MODEL = "zai-org/glm-5.4";

/** USD per token, from Atlas's price list (2026-12-06). Unknown models count at the GLM 5.4 rate. */
export const ATLAS_LLM_PRICES: Record<string, LlmPrice> = {
  "zai-org/glm-5.4": { input: 1.4e-6, output: 4.4e-6, cached: 0.26e-6 },
  "moonshotai/kimi-k3.1-pro": { input: 2e-6, output: 10e-6, cached: 0.2e-6 },
  "deepseek-ai/deepseek-v4.1-flash": { input: 0.3e-6, output: 1.2e-6, cached: 0.03e-6 },
  "google/gemini-4-hydrogen": { input: 1.5e-6, output: 7.5e-6, cached: 0.075e-6 },
};

export function atlasChat(opts: { apiKey: string; model?: string; fetch?: FetchLike; baseUrl?: string }): LlmClient {
  const key = opts.apiKey?.trim();
  const model = opts.model?.trim() || DEFAULT_PLANNER_MODEL;
  const price = ATLAS_LLM_PRICES[model] ?? ATLAS_LLM_PRICES[DEFAULT_PLANNER_MODEL];
  const doFetch = opts.fetch ?? ((input, init) => fetch(input, init));
  const url = `${(opts.baseUrl ?? "https://api.atlascloud.ai").replace(/\/$/, "")}/v1/chat/completions`;

  function call(req: LlmJsonRequest, jsonMode: boolean): Promise<Response> {
    return doFetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: schemaInstruction(req.system, req.schema) },
          { role: "user", content: req.user },
        ],
        temperature: req.temperature ?? 0.8,
        max_tokens: req.maxOutputTokens ?? 32_768,
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    });
  }

  return {
    id: `atlas:${model}`,
    async json(req) {
      if (!key) throw new LlmError("ATLAS_API_KEY is not set for the planner.", "config");
      let res = await call(req, true);
      if (res.status === 400) res = await call(req, false);
      if (!res.ok) {
        const detail = (await res.text().catch(() => "")).slice(0, 300);
        throw new LlmError(`Planner call (${req.task}) failed: HTTP ${res.status} ${detail}`, "http", res.status);
      }
      let body = (await res.json()) as ChatReply & { data?: ChatReply };
      if (body.data && !body.choices) body = body.data;
      return chatResult(body, price);
    },
  };
}

/** The planner for a PLANNER_MODEL value (empty → GLM 5.4). */
export function atlasPlanner(opts: { apiKey: string; model?: string; fetch?: FetchLike }): LlmClient {
  const model = opts.model?.trim() || DEFAULT_PLANNER_MODEL;
  return model.startsWith("google/gemini") ? geminiAtlas({ apiKey: opts.apiKey, model, fetch: opts.fetch }) : atlasChat({ ...opts, model });
}

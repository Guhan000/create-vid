/**
 * The app's side of the Studio engine API (R1a · A6). The engine is its own
 * Worker (workers/studio-engine.ts); the app reaches it over HTTPS with a
 * shared bearer token:
 * - STUDIO_ENGINE_URL: the engine's URL (dev: creatvid-studio-engine-dev on workers.dev)
 * - STUDIO_ENGINE_TOKEN: the same value as the engine's ENGINE_TOKEN secret
 * Server-side only (actions and route handlers): the token never reaches the browser.
 */

import type { SeriesBible } from "@/lib/engine/series";
import type { Outline } from "@/lib/engine/outline";

export type EngineOutlineSaved = { outline: Outline; chapters: { id: string; number: number; replan: boolean }[]; costUsd: number; fallback: boolean; warnings: string[] };
export class EngineUnavailable extends Error {
  constructor(message: string, readonly status = 503) {
    super(message);
    this.name = "EngineUnavailable";
  }
}

/** An answer the engine refused, with its message for the user. */
export class EngineRefused extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "EngineRefused";
  }
}

export function engineConfigured(): boolean {
  return Boolean(process.env.STUDIO_ENGINE_URL?.trim() && process.env.STUDIO_ENGINE_TOKEN?.trim());
}

async function call<T>(path: string, init: { method: "GET" | "POST"; body?: unknown; timeoutMs?: number }): Promise<T> {
  const base = process.env.STUDIO_ENGINE_URL?.trim().replace(/\/+$/, "");
  const token = process.env.STUDIO_ENGINE_TOKEN?.trim();
  if (!base || !token) throw new EngineUnavailable("The Studio engine isn't connected yet (STUDIO_ENGINE_URL and STUDIO_ENGINE_TOKEN).");
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method: init.method,
      headers: { authorization: `Bearer ${token}`, ...(init.body ? { "content-type": "application/json" } : {}) },
      ...(init.body ? { body: JSON.stringify(init.body) } : {}),
      signal: AbortSignal.timeout(init.timeoutMs ?? 30_000),
      cache: "no-store",
    });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    throw new EngineUnavailable(timedOut ? "The Studio engine took too long to answer. Try again." : "Couldn't reach the Studio engine. Try again.");
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (res.status === 401) throw new EngineUnavailable("The app's engine token doesn't match the engine (STUDIO_ENGINE_TOKEN).");
  if (!res.ok) {
    const message = data && typeof data.error === "string" ? data.error : `The Studio engine answered ${res.status}.`;
    if (res.status >= 500) throw new EngineUnavailable(message, res.status);
    throw new EngineRefused(message, res.status);
  }
  if (!data) throw new EngineUnavailable("The Studio engine sent an empty answer.");
  return data;
}

export type EnginePlanSaved = { estimateCredits: number; costUsd: number; fallback: boolean; warnings: string[]; analysis?: unknown };
export type EngineScriptCheck = {
  verdict: "good" | "fixable" | "needs_work";
  score?: number;
  summary: string;
  strengths: string[];
  issues: { severity: "blocker" | "warning" | "tip"; quote?: string; problem: string; fix: string }[];
  speechSeconds: number;
  targetSeconds: number;
  notes: string[];
  reviewed: boolean;
  costUsd: number;
};
export type EngineScriptRewrite = { script: string; changes: string[]; costUsd: number };
/** Cloudflare Workflow instance status, as the engine passes it through. */
export type EngineRunStatus = {
  status: "queued" | "running" | "paused" | "errored" | "terminated" | "complete" | "waiting" | "waitingForPause" | "unknown";
  error?: { name?: string; message?: string } | string;
  output?: {
    status: "ready" | "partial" | "failed";
    message?: string;
    output?: string;
    creditsCharged?: number;
    costUsd?: number;
    warnings?: string[];
    beats?: { beatId: string; state: string; message?: string }[];
  };
};

export type EngineSeriesDraft = { bible: SeriesBible; summary: string; costUsd: number; fallback: boolean };

export type ScriptBrief = { text: string; targetSeconds: number; format?: string; look?: string; aspect?: string; language?: string; tier?: string };

export const engine = {
  /** Plans the episode and saves the plan on it. Live planning takes up to a minute or two. */
  plan: (episodeId: string, userId: string) => call<EnginePlanSaved>("/episodes/plan", { method: "POST", body: { episodeId, userId }, timeoutMs: 240_000 }),
  /** `keepEdits: false` (R4 · E-D3): "Start over from the plan" on an edited timeline. */
  start: (episodeId: string, userId: string, runId: string, opts: { keepEdits?: boolean } = {}) =>
    call<{ instanceId: string; runId: string }>("/episodes/start", { method: "POST", body: { episodeId, userId, runId, ...(opts.keepEdits === false ? { keepEdits: false } : {}) } }),
  status: (episodeId: string, runId: string) => call<EngineRunStatus>(`/episodes/status?instance=${encodeURIComponent(`ep-${episodeId}-${runId}`)}`, { method: "GET" }),
  checkScript: (brief: ScriptBrief) => call<EngineScriptCheck>("/script/check", { method: "POST", body: brief, timeoutMs: 120_000 }),
  rewriteScript: (brief: ScriptBrief) => call<EngineScriptRewrite>("/script/rewrite", { method: "POST", body: brief, timeoutMs: 180_000 }),
  /** R3: the series bible draft and episode 1's summary, for the Make it a series sheet (D14). */
  seriesDraft: (episodeId: string, userId: string) => call<EngineSeriesDraft>("/series/draft", { method: "POST", body: { episodeId, userId }, timeoutMs: 120_000 }),
  /** R3: makes a saved character's images and/or voice sample (a credit hold settled at the end). */
  character: (castId: string, userId: string, opts: { runId: string; images: boolean; voice: boolean }) =>
    call<{ instanceId: string; runId: string }>("/characters/start", { method: "POST", body: { castId, userId, ...opts } }),
  /** R4 · E8: puts the stored timeline together (assembly credits only). Polled like a render. */
  exportTimeline: (episodeId: string, userId: string, runId: string) => call<{ instanceId: string; runId: string }>("/timeline/export", { method: "POST", body: { episodeId, userId, runId } }),
  /** R7 · L2: joins a long video's chapters (or a season's episodes) into its cut. Polled like a render. */
  cut: (cutId: string, userId: string, runId: string) => call<{ instanceId: string; runId: string }>("/cuts/start", { method: "POST", body: { episodeId: cutId, userId, runId } }),
  /** R7 · L5: Make all: the chapters not made yet, 2 at a time, then the join. Polled like a cut. */
  film: (cutId: string, userId: string, runId: string) => call<{ instanceId: string; runId: string }>("/films/start", { method: "POST", body: { episodeId: cutId, userId, runId } }),
  /** R7 · L4: writes a long video's outline (the planner's, or the user's edit) and its chapters. */
  outline: (cutId: string, userId: string, outline?: unknown) =>
    call<EngineOutlineSaved>("/films/outline", { method: "POST", body: { episodeId: cutId, userId, ...(outline !== undefined ? { outline } : {}) }, timeoutMs: 240_000 }),
  /** R4 · E-D7: new narration audio for these lines, under its own hold. */
  revoice: (body: { episodeId: string; userId: string; runId: string; voiceId: string; languageCode?: string; lines: { id: string; text: string }[] }) =>
    call<EngineRevoice>("/lines/revoice", { method: "POST", body, timeoutMs: 120_000 }),
  /** R4 · E-D8: stock clips for a search (free). */
  stockSearch: (query: string, aspect: string, seconds: number) => call<{ matches: EngineStockMatch[] }>("/stock/search", { method: "POST", body: { query, aspect, seconds }, timeoutMs: 30_000 }),
  stockCopy: (userId: string, match: EngineStockMatch) => call<{ ok: true; src: string; seconds: number }>("/stock/copy", { method: "POST", body: { userId, match }, timeoutMs: 120_000 }),
};

export type EngineRevoice = { ok: true; credits: number; lines: { id: string; src: string; duration: number; words: { text: string; start: number; end: number }[]; text: string; voiceId: string }[] };
export type EngineStockMatch = { provider: string; sourceId: string; sourceUrl: string; downloadUrl: string; seconds: number; width: number; height: number; author: string | null };

/**
 * Driving one provider job (a beat clip, a cast image, a first frame) inside
 * Workflow steps: each step polls for up to `sliceMs` (Workflows count
 * steps), with the daily spend cap and the overdue/abandon deadlines.
 * Shared by beats (episode.ts) and assets (episode-media.ts).
 */
import { abandonJob, advanceJob, overdueJob, type JobProgress, type RunnerDeps } from "@/lib/providers/runner";
import type { AudioClient } from "@/lib/audio/elevenlabs";
import type { LlmClient } from "@/lib/llm/gemini";
import type { CopyOutput, SaveMedia } from "@/lib/providers/copy";
import type { Gate } from "@/lib/providers/jobs";
import { ProviderRequestError, type MediaRequest, type ProviderAdapter, type ProviderId } from "@/lib/providers/types";
import type { Assembler } from "./assemble";
import type { StockSearch } from "./stock";
import { d1JobStore, hasLiveAttempt, providerSpendToday } from "./store";
import type { VoiceOption } from "./voices";

export type StepLike = {
  do<T>(name: string, fn: () => Promise<T>): Promise<T>;
  sleep(name: string, seconds: number): Promise<void>;
};

export type EngineTiming = { pollMs: number; sliceMs: number; overdueAfterMs: number; abandonAfterMs: number };
export const DEFAULT_TIMING: EngineTiming = {
  pollMs: 5_000,
  sliceMs: 150_000,
  overdueAfterMs: 15 * 60_000,
  abandonAfterMs: 60 * 60_000,
};
export const MAX_SLICES = 40;

export type EngineDeps = {
  d1: D1Database;
  adapters: Partial<Record<ProviderId, ProviderAdapter>>;
  mock: boolean;
  gate: Gate;
  copy: CopyOutput;
  /** Stores audio we hold (bytes or a streamed response). */
  save: SaveMedia;
  /** ElevenLabs (live) or the mock; null = no key set, so audio steps fail clearly. */
  audio: AudioClient | null;
  assembler: Assembler;
  /** The account's ElevenLabs voices (R2 snapshot); [] when missing. */
  voices: () => Promise<VoiceOption[]>;
  /** Stock footage search (R2a · A3): mock or Pexels/Pixabay. Undefined = stock clips become stills. */
  stock?: StockSearch;
  /** Public base URL of the media bucket: plan refs given as R2 keys become URLs under it. */
  mediaBaseUrl: string;
  maxUsdPerDay: number;
  /**
   * Frame chaining (CHAIN_FRAMES=on): the URL of one frame of a stored clip
   * (R2 key, seconds). Undefined = chaining off; clips run side by side.
   */
  frameGrab?: (videoKey: string, atSeconds: number) => string;
  /** R3: the planner model for series memory (an episode's summary, the bible update). Null or missing = code, at $0. */
  planner?: LlmClient | null;
  /** R7 · L5: starts one chapter's own episode run (instance `ep-<chapter>-<run>`). Missing = Make all can't run here. */
  startChapter?: (episodeId: string, userId: string, runId: string) => Promise<void>;
  /** R7 · L5: an episode run's Workflow state ("running", "complete", "errored"…), or null when unknown. */
  runState?: (episodeId: string, runId: string) => Promise<string | null>;
  now?: () => Date;
  /** Sleep inside a step between status checks (tests pass a fake). */
  wait?: (ms: number) => Promise<void>;
  timing?: EngineTiming;
};

/** A provider job the engine drives: its render row, request and where the output goes. */
export type JobRef = { renderId: string; request: MediaRequest; estimateUsd: number; outputKey: string };

export type FinalProgress = Extract<JobProgress, { state: "succeeded" | "refused" | "failed" }>;

export const nowMs = (deps: EngineDeps) => (deps.now?.() ?? new Date()).getTime();
export const iso = (deps: EngineDeps) => (deps.now?.() ?? new Date()).toISOString();
export const timing = (deps: EngineDeps) => deps.timing ?? DEFAULT_TIMING;

export function runnerDeps(deps: EngineDeps, job: JobRef, userId: string): RunnerDeps {
  return {
    adapters: deps.adapters,
    mock: deps.mock,
    gate: deps.gate,
    copy: deps.copy,
    now: deps.now,
    store: d1JobStore(deps.d1, { renderId: job.renderId, userId, request: job.request, estimateUsd: job.estimateUsd }),
  };
}

/** One runner step for a job, with the deadline and daily-cap rules. */
export async function advanceOnce(deps: EngineDeps, job: JobRef, userId: string, startedAt: number): Promise<JobProgress> {
  const spec = { key: job.renderId, request: job.request, outputKey: job.outputKey };
  const run = runnerDeps(deps, job, userId);
  const elapsed = nowMs(deps) - startedAt;
  try {
    if (elapsed > timing(deps).abandonAfterMs) return await abandonJob(run, spec, "Gave up after an hour without a result.");
    if (!(await hasLiveAttempt(deps.d1, job.renderId, userId))) {
      const spent = await providerSpendToday(deps.d1, deps.now);
      if (!deps.mock && spent + job.estimateUsd > deps.maxUsdPerDay) {
        return { state: "failed", message: `Daily provider spend cap ($${deps.maxUsdPerDay}) reached. Try again tomorrow or raise PROVIDER_MAX_USD_PER_DAY.` };
      }
    }
    if (elapsed > timing(deps).overdueAfterMs) return await overdueJob(run, spec);
    return await advanceJob(run, spec);
  } catch (err) {
    if (err instanceof ProviderRequestError || (err as { name?: string })?.name === "ProviderRequestError") return { state: "failed", message: (err as Error).message };
    throw err;
  }
}

type Slice = { done: true; progress: FinalProgress } | { done: false; sleepS?: number };

async function slice(deps: EngineDeps, job: JobRef, userId: string, startedAt: number): Promise<Slice> {
  const t = timing(deps);
  const wait = deps.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const sliceEnd = nowMs(deps) + t.sliceMs;
  for (;;) {
    const p = await advanceOnce(deps, job, userId, startedAt);
    if (p.state === "succeeded" || p.state === "refused" || p.state === "failed") return { done: true, progress: p };
    if (p.state === "waiting") return { done: false, sleepS: p.retryAfterS };
    if (nowMs(deps) + t.pollMs >= sliceEnd) return { done: false };
    await wait(t.pollMs);
  }
}

/** Polls a job to its end across steps named `${label} #i`. */
export async function driveJob(step: StepLike, deps: EngineDeps, label: string, job: JobRef, userId: string, startedAt: number): Promise<FinalProgress> {
  for (let i = 0; i < MAX_SLICES; i++) {
    const r = await step.do(`${label} #${i}`, () => slice(deps, job, userId, startedAt));
    if (r.done) return r.progress;
    if (r.sleepS) await step.sleep(`${label} wait #${i}`, r.sleepS);
  }
  return step.do(`${label} give up`, async () => {
    const p = await abandonJob(runnerDeps(deps, job, userId), { key: job.renderId, request: job.request, outputKey: job.outputKey }, "No result in time.");
    return p as FinalProgress;
  });
}

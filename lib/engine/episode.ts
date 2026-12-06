/**
 * One episode render (R1a · A2): plan → credit holds → beats in parallel →
 * settle or refund each beat. Written against a tiny StepLike so the same
 * code runs as a Cloudflare Workflow (workers/studio-engine.ts) and in Node
 * tests. Frames, audio and assembly join in A4–A5.
 *
 * Step results are small JSON. Each beat polls inside a step for up to
 * `sliceMs` (Workflows count steps, so polling every 5 s as separate steps
 * would run out of them), and every step can be replayed safely: the runner
 * re-reads render_jobs, holds are idempotent per render id, and a beat is
 * finalized only once.
 */
import { refundCredits, reserveCredits, settleCredits } from "@/lib/credits/ledger";
import { estimateUsd, validateRequest } from "@/lib/providers/catalog";
import type { CopyOutput } from "@/lib/providers/copy";
import type { Gate } from "@/lib/providers/jobs";
import { abandonJob, advanceJob, overdueJob, type JobProgress, type RunnerDeps } from "@/lib/providers/runner";
import { ProviderRequestError, type ProviderAdapter, type ProviderId, type VideoRequest } from "@/lib/providers/types";
import { creditsForRequest } from "./credits";
import { parseEpisodePlan, PlanError, tierModel, type EpisodePlan, type PlanBeat } from "./plan";
import { d1JobStore, hasLiveAttempt, loadEpisode, providerSpendToday, setEpisodeStatus } from "./store";

export const CREDIT_SOURCE = "studio_render";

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
const MAX_SLICES = 40;

export type EngineDeps = {
  d1: D1Database;
  adapters: Partial<Record<ProviderId, ProviderAdapter>>;
  mock: boolean;
  gate: Gate;
  copy: CopyOutput;
  /** Public base URL of the media bucket: plan refs given as R2 keys become URLs under it. */
  mediaBaseUrl: string;
  maxUsdPerDay: number;
  now?: () => Date;
  /** Sleep inside a step between status checks (tests pass a fake). */
  wait?: (ms: number) => Promise<void>;
  timing?: EngineTiming;
};

export type EpisodeInput = { episodeId: string; userId: string; runId: string };

export type BeatJob = {
  beatId: string;
  shotId: string;
  renderId: string;
  credits: number;
  estimateUsd: number;
  request: VideoRequest;
  outputKey: string;
};

type Prepared =
  | { ok: true; beats: BeatJob[]; estimateCredits: number; skipped: { beatId: string; reason: string }[] }
  | { ok: false; message: string };

export type BeatOutcome = { beatId: string; state: "succeeded" | "refused" | "failed"; message?: string; costUsd?: number; provider?: ProviderId };
export type EpisodeOutcome = {
  status: "ready" | "partial" | "failed";
  message?: string;
  beats: BeatOutcome[];
  creditsCharged: number;
  costUsd: number;
};

const nowMs = (deps: EngineDeps) => (deps.now?.() ?? new Date()).getTime();
const iso = (deps: EngineDeps) => (deps.now?.() ?? new Date()).toISOString();
const timing = (deps: EngineDeps) => deps.timing ?? DEFAULT_TIMING;

export function renderIdFor(input: EpisodeInput, beatId: string): string {
  return `${input.episodeId}:${input.runId}:${beatId}`;
}

const FINAL = new Set(["succeeded", "failed", "cancelled"]);

async function renderStatus(d1: D1Database, renderId: string, userId: string): Promise<string | null> {
  const row = await d1.prepare("SELECT status FROM renders WHERE id = ? AND user_id = ?").bind(renderId, userId).first<{ status: string }>();
  return row?.status ?? null;
}

export function mediaUrl(base: string, ref: string): string {
  return /^https:\/\//.test(ref) ? ref : `${base.replace(/\/$/, "")}/${ref.replace(/^\//, "")}`;
}

export function beatRequest(plan: EpisodePlan, beat: PlanBeat, mediaBaseUrl: string): VideoRequest {
  const model = tierModel(plan);
  const url = (ref: string) => mediaUrl(mediaBaseUrl, ref);
  const refs = beat.refs ?? {};
  return {
    kind: "video",
    model: model.id,
    mode: beat.mode ?? "text",
    prompt: beat.prompt,
    seconds: beat.seconds,
    resolution: model.resolution,
    aspect: plan.aspect,
    ...(refs.firstFrame ? { firstFrameUrl: url(refs.firstFrame) } : {}),
    ...(refs.lastFrame ? { lastFrameUrl: url(refs.lastFrame) } : {}),
    ...(refs.images?.length ? { refImages: refs.images.map(url) } : {}),
    ...(refs.videos?.length ? { refVideos: refs.videos.map(url) } : {}),
    ...(refs.audios?.length ? { refAudios: refs.audios.map(url) } : {}),
    audio: true,
    ...(beat.sensitive ? { sensitive: true } : {}),
    seedKey: beat.id,
  };
}

/** Load and check the plan, write shots and beat renders, work out credits. */
export async function prepareEpisode(deps: EngineDeps, input: EpisodeInput): Promise<Prepared> {
  const { d1 } = deps;
  const episode = await loadEpisode(d1, input.episodeId, input.userId);
  if (!episode) return { ok: false, message: "Episode not found." };
  let plan: EpisodePlan;
  try {
    plan = parseEpisodePlan(JSON.parse(episode.plan));
  } catch (err) {
    return { ok: false, message: err instanceof PlanError || err instanceof SyntaxError ? `The plan can't be rendered: ${err.message}` : String(err) };
  }
  const model = tierModel(plan);
  const beats: BeatJob[] = [];
  const skipped: { beatId: string; reason: string }[] = [];
  for (const [position, beat] of plan.beats.entries()) {
    // One shot per plan position; a re-run keeps shots that are already ready.
    await d1
      .prepare(
        `INSERT INTO studio_shots (id, user_id, episode_id, position, beat_id, source, mode, prompt, dialogue, cast_ids, refs, overlays, tier, model, duration_s, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'planned')
         ON CONFLICT (episode_id, position) DO UPDATE SET
           beat_id = excluded.beat_id, source = excluded.source, mode = excluded.mode, prompt = excluded.prompt,
           dialogue = excluded.dialogue, cast_ids = excluded.cast_ids, refs = excluded.refs, overlays = excluded.overlays,
           tier = excluded.tier, model = excluded.model, duration_s = excluded.duration_s,
           status = CASE WHEN studio_shots.beat_id = excluded.beat_id THEN studio_shots.status ELSE 'planned' END,
           updated_at = ?`,
      )
      .bind(
        crypto.randomUUID(), input.userId, input.episodeId, position, beat.id, beat.source, beat.mode ?? null, beat.prompt,
        JSON.stringify(beat.dialogue), JSON.stringify(beat.castIds), JSON.stringify(beat.refs ?? {}), JSON.stringify(beat.overlays),
        plan.tier, beat.source === "ai_video" ? model.id : null, beat.seconds, iso(deps),
      )
      .run();
    const shot = await d1
      .prepare("SELECT id, status FROM studio_shots WHERE episode_id = ? AND position = ? AND user_id = ?")
      .bind(input.episodeId, position, input.userId)
      .first<{ id: string; status: string }>();
    if (!shot) throw new Error("Shot row missing after upsert");
    // Stock, template and still beats are made in A4/A5. A ready shot is kept,
    // unless this run already rendered it (a replayed step reports it again).
    if (beat.source !== "ai_video") continue;
    const ran = await d1.prepare("SELECT 1 AS x FROM renders WHERE id = ? AND user_id = ?").bind(renderIdFor(input, beat.id), input.userId).first();
    if (shot.status === "ready" && !ran) continue;
    const request = beatRequest(plan, beat, deps.mediaBaseUrl);
    try {
      validateRequest(request);
    } catch (err) {
      const reason = err instanceof ProviderRequestError ? err.message : String(err);
      skipped.push({ beatId: beat.id, reason });
      await d1.prepare("UPDATE studio_shots SET status = 'failed', error = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(reason, iso(deps), shot.id, input.userId).run();
      continue;
    }
    // Globally unique (renders.id and the credit hold reference).
    const renderId = renderIdFor(input, beat.id);
    const credits = creditsForRequest(request);
    await d1
      .prepare(
        `INSERT OR IGNORE INTO renders (id, user_id, episode_id, shot_id, kind, status, duration_s, credits_reserved, charge_ref)
         VALUES (?, ?, ?, ?, 'beat', 'queued', ?, ?, ?)`,
      )
      .bind(renderId, input.userId, input.episodeId, shot.id, beat.seconds, credits, renderId)
      .run();
    beats.push({
      beatId: beat.id,
      shotId: shot.id,
      renderId,
      credits,
      estimateUsd: estimateUsd(request),
      request,
      outputKey: `studio/${input.userId}/episodes/${input.episodeId}/${beat.id}/${renderId}.mp4`,
    });
  }
  const estimateCredits = beats.reduce((s, b) => s + b.credits, 0);
  await setEpisodeStatus(d1, input.episodeId, input.userId, "rendering", { estimateCredits }, deps.now);
  return { ok: true, beats, estimateCredits, skipped };
}

/** One hold per beat. All or nothing: a short balance gives every hold back. */
export async function holdCredits(deps: EngineDeps, input: EpisodeInput, beats: BeatJob[]): Promise<{ ok: true } | { ok: false; message: string }> {
  const held: BeatJob[] = [];
  for (const beat of beats) {
    // A replayed step: beats this run already finished keep their settled/refunded hold.
    if (FINAL.has((await renderStatus(deps.d1, beat.renderId, input.userId)) ?? "")) continue;
    const res = await reserveCredits(
      deps.d1,
      { userId: input.userId, reference: beat.renderId, amount: beat.credits, source: CREDIT_SOURCE, lines: [{ beatId: beat.beatId, model: beat.request.model, seconds: beat.request.seconds }] },
      { now: deps.now?.() },
    );
    if (!res.ok) {
      for (const b of held) {
        await refundCredits(deps.d1, { userId: input.userId, reference: b.renderId, reason: "Episode not started: not enough credits", source: CREDIT_SOURCE }, { now: deps.now?.() });
      }
      await deps.d1
        .prepare("UPDATE renders SET status = 'cancelled', error = ?, updated_at = ? WHERE episode_id = ? AND user_id = ? AND id LIKE ?")
        .bind(res.error ?? "Not enough credits", iso(deps), input.episodeId, input.userId, `${input.episodeId}:${input.runId}:%`)
        .run();
      await setEpisodeStatus(deps.d1, input.episodeId, input.userId, "planned", {}, deps.now);
      return { ok: false, message: res.error ?? "Not enough credits." };
    }
    held.push(beat);
  }
  return { ok: true };
}

function runnerDeps(deps: EngineDeps, beat: BeatJob, userId: string): RunnerDeps {
  return {
    adapters: deps.adapters,
    mock: deps.mock,
    gate: deps.gate,
    copy: deps.copy,
    now: deps.now,
    store: d1JobStore(deps.d1, { renderId: beat.renderId, userId, request: beat.request, estimateUsd: beat.estimateUsd }),
  };
}

/** One runner step for a beat, with the deadline and daily-cap rules. */
async function advanceOnce(deps: EngineDeps, beat: BeatJob, userId: string, startedAt: number): Promise<JobProgress> {
  const spec = { key: beat.renderId, request: beat.request, outputKey: beat.outputKey };
  const run = runnerDeps(deps, beat, userId);
  const elapsed = nowMs(deps) - startedAt;
  try {
    if (elapsed > timing(deps).abandonAfterMs) return await abandonJob(run, spec, "Gave up after an hour without a result.");
    if (!(await hasLiveAttempt(deps.d1, beat.renderId, userId))) {
      const spent = await providerSpendToday(deps.d1, deps.now);
      if (!deps.mock && spent + beat.estimateUsd > deps.maxUsdPerDay) {
        return { state: "failed", message: `Daily provider spend cap ($${deps.maxUsdPerDay}) reached. Try again tomorrow or raise PROVIDER_MAX_USD_PER_DAY.` };
      }
    }
    if (elapsed > timing(deps).overdueAfterMs) return await overdueJob(run, spec);
    return await advanceJob(run, spec);
  } catch (err) {
    if (err instanceof ProviderRequestError) return { state: "failed", message: err.message };
    throw err;
  }
}

/** Settle or refund one beat and record it. Runs once per beat (later calls see a final render). */
async function finalizeBeat(deps: EngineDeps, beat: BeatJob, userId: string, p: Extract<JobProgress, { state: "succeeded" | "refused" | "failed" }>): Promise<BeatOutcome> {
  const { d1 } = deps;
  const done = await d1
    .prepare("SELECT r.status, r.error, s.status AS shot_status FROM renders r JOIN studio_shots s ON s.id = r.shot_id WHERE r.id = ? AND r.user_id = ?")
    .bind(beat.renderId, userId)
    .first<{ status: string; error: string | null; shot_status: string }>();
  if (done && (done.status === "succeeded" || done.status === "failed")) {
    const state = done.status === "succeeded" ? "succeeded" : done.shot_status === "refused" ? "refused" : "failed";
    return { beatId: beat.beatId, state, ...(done.error ? { message: done.error } : {}) };
  }
  const at = iso(deps);
  if (p.state === "succeeded") {
    await settleCredits(d1, { userId, reference: beat.renderId, source: CREDIT_SOURCE }, { now: deps.now?.() });
    const versionId = crypto.randomUUID();
    await d1.batch([
      d1.prepare("UPDATE studio_shot_versions SET selected = 0 WHERE shot_id = ? AND user_id = ?").bind(beat.shotId, userId),
      d1
        .prepare("INSERT INTO studio_shot_versions (id, user_id, shot_id, provider, model, r2_key, cost_usd, credits, selected, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)")
        .bind(versionId, userId, beat.shotId, p.provider, p.routeModelId, p.outputKey, p.costUsd, beat.credits, at),
      d1.prepare("UPDATE render_jobs SET shot_version_id = ? WHERE render_id = ? AND user_id = ? AND status = 'succeeded'").bind(versionId, beat.renderId, userId),
      d1.prepare("UPDATE studio_shots SET status = 'ready', error = NULL, updated_at = ? WHERE id = ? AND user_id = ?").bind(at, beat.shotId, userId),
      d1
        .prepare("UPDATE renders SET status = 'succeeded', r2_key = ?, credits_charged = credits_reserved, error = NULL, updated_at = ?, finished_at = ? WHERE id = ? AND user_id = ?")
        .bind(p.outputKey, at, at, beat.renderId, userId),
    ]);
    return { beatId: beat.beatId, state: "succeeded", costUsd: p.costUsd, provider: p.provider };
  }
  const reason = p.state === "refused" ? `Refused by the model: ${p.message}` : p.message;
  await refundCredits(d1, { userId, reference: beat.renderId, reason: reason.slice(0, 300), source: CREDIT_SOURCE }, { now: deps.now?.() });
  await d1.batch([
    d1.prepare("UPDATE studio_shots SET status = ?, error = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(p.state === "refused" ? "refused" : "failed", reason, at, beat.shotId, userId),
    d1.prepare("UPDATE renders SET status = 'failed', error = ?, updated_at = ?, finished_at = ? WHERE id = ? AND user_id = ?").bind(reason, at, at, beat.renderId, userId),
  ]);
  return { beatId: beat.beatId, state: p.state, message: reason };
}

type SliceResult = { done: true; outcome: BeatOutcome } | { done: false; sleepS?: number };

/** Polls one beat for up to sliceMs inside a single step. */
async function beatSlice(deps: EngineDeps, beat: BeatJob, userId: string, startedAt: number): Promise<SliceResult> {
  const t = timing(deps);
  const wait = deps.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const sliceEnd = nowMs(deps) + t.sliceMs;
  for (;;) {
    const p = await advanceOnce(deps, beat, userId, startedAt);
    if (p.state === "succeeded" || p.state === "refused" || p.state === "failed") {
      return { done: true, outcome: await finalizeBeat(deps, beat, userId, p) };
    }
    if (p.state === "waiting") return { done: false, sleepS: p.retryAfterS };
    if (nowMs(deps) + t.pollMs >= sliceEnd) return { done: false };
    await wait(t.pollMs);
  }
}

async function runBeat(step: StepLike, deps: EngineDeps, beat: BeatJob, userId: string): Promise<BeatOutcome> {
  const startedAt = await step.do(`beat ${beat.beatId} start`, async () => {
    const at = iso(deps);
    if (FINAL.has((await renderStatus(deps.d1, beat.renderId, userId)) ?? "")) return nowMs(deps);
    await deps.d1.batch([
      deps.d1.prepare("UPDATE studio_shots SET status = 'rendering', updated_at = ? WHERE id = ? AND user_id = ? AND status <> 'ready'").bind(at, beat.shotId, userId),
      deps.d1.prepare("UPDATE renders SET status = 'running', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'queued'").bind(at, beat.renderId, userId),
    ]);
    return nowMs(deps);
  });
  for (let i = 0; i < MAX_SLICES; i++) {
    const r = await step.do(`beat ${beat.beatId} #${i}`, () => beatSlice(deps, beat, userId, startedAt));
    if (r.done) return r.outcome;
    if (r.sleepS) await step.sleep(`beat ${beat.beatId} wait #${i}`, r.sleepS);
  }
  return step.do(`beat ${beat.beatId} give up`, async () => {
    const p = await abandonJob(runnerDeps(deps, beat, userId), { key: beat.renderId, request: beat.request, outputKey: beat.outputKey }, "No result in time.");
    return finalizeBeat(deps, beat, userId, p as Extract<JobProgress, { state: "failed" }>);
  });
}

export async function runEpisode(step: StepLike, deps: EngineDeps, input: EpisodeInput): Promise<EpisodeOutcome> {
  const prepared = await step.do("prepare", () => prepareEpisode(deps, input));
  if (!prepared.ok) return { status: "failed", message: prepared.message, beats: [], creditsCharged: 0, costUsd: 0 };
  const held = await step.do("hold credits", () => holdCredits(deps, input, prepared.beats));
  if (!held.ok) return { status: "failed", message: held.message, beats: [], creditsCharged: 0, costUsd: 0 };
  const outcomes = await Promise.all(prepared.beats.map((beat) => runBeat(step, deps, beat, input.userId)));
  return step.do("finish", async () => {
    const all: BeatOutcome[] = [...outcomes, ...prepared.skipped.map((s) => ({ beatId: s.beatId, state: "failed" as const, message: s.reason }))];
    const ok = all.filter((b) => b.state === "succeeded");
    const status: EpisodeOutcome["status"] = ok.length === all.length ? "ready" : ok.length ? "partial" : "failed";
    // A5 assembles; until then an episode with every beat is "ready", a partial one waits for regenerate.
    await setEpisodeStatus(deps.d1, input.episodeId, input.userId, status === "ready" ? "ready" : "failed", {}, deps.now);
    const charged = prepared.beats.filter((b) => ok.some((o) => o.beatId === b.beatId)).reduce((s, b) => s + b.credits, 0);
    return {
      status,
      beats: all,
      creditsCharged: charged,
      costUsd: Math.round(ok.reduce((s, b) => s + (b.costUsd ?? 0), 0) * 10_000) / 10_000,
    };
  });
}

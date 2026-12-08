/**
 * One episode render (R1a · A2–A5), as Workflow steps:
 *
 *   stock        stock clips searched and copied (or turned into stills)
 *   prepare      plan → voices cast → assets planned → shots, renders, credits
 *   hold         one credit hold per beat + one for assembly (all or nothing)
 *   assets       cast headshots + full bodies, voice samples, first frames
 *   finalize     beats re-planned with the references that really exist
 *   beats ∥ narration ∥ music
 *   captions, voice conversion (after the clips exist)
 *   assemble     EDL → studio_timeline → Remotion Lambda → R2
 *   finish       settle or refund the assembly hold, episode ready or failed
 *
 * Written against a tiny StepLike so the same code runs as a Cloudflare
 * Workflow (workers/studio-engine.ts) and in Node tests. Step results are
 * small JSON, and every step can be replayed safely: the runner re-reads
 * render_jobs, holds are idempotent per render id, and a beat or the
 * assembly is finalized only once. A re-run (new runId) only redoes what
 * isn't ready: ready shots, cast references and voices are kept.
 */
import { refundCredits, reserveCredits, settleCredits } from "@/lib/credits/ledger";
import { cutoutReady, estimateUsd, validateRequest } from "@/lib/providers/catalog";
import { ProviderRequestError, type VideoRequest } from "@/lib/providers/types";
import { billedAsset, planAssets, planKeys, type Asset } from "./assets";
import { assemblyCredits, creditsForRequest } from "./credits";
import { buildEdl, END_CARD_SECONDS } from "./edl";
import { driveJob, iso, nowMs, type EngineDeps, type FinalProgress, type StepLike } from "./episode-jobs";
import { runStock } from "./episode-stock";
import { convertBeats, runAssembly, runAssets, runCaptions, runConversions, runMusic, runNarration, STUDIO_CREDIT_SOURCE, type AssetResult } from "./episode-media";
import { mediaUrl } from "./media";
import { beatRequest } from "./beat-request";
import { chainable, chainedBeat, grabChainFrame } from "./chain";
import { parseEpisodePlan, PlanError, tierModel, type EpisodePlan } from "./plan";
import { loadEpisode, setEpisodeStatus } from "./store";
import { castVoices } from "./voices";
import { lockToChapters } from "./outline";
import { chapterPlans } from "./plan-episode";
import { recordEpisodeMemory } from "./series-memory";
import { timelineForRun } from "./timeline-jobs";

export { DEFAULT_TIMING, type EngineDeps, type EngineTiming, type StepLike } from "./episode-jobs";
export { mediaUrl } from "./media";
export { beatRequest } from "./beat-request";

export const CREDIT_SOURCE = STUDIO_CREDIT_SOURCE;

/** `keepEdits` (R4 · E-D3): on an edited timeline, keep the edits (default) or start over from the plan. */
export type EpisodeInput = { episodeId: string; userId: string; runId: string; keepEdits?: boolean };

export type BeatJob = {
  beatId: string;
  shotId: string;
  renderId: string;
  credits: number;
  estimateUsd: number;
  request: VideoRequest;
  outputKey: string;
};

type Hold = { renderId: string; credits: number; lines: Record<string, unknown>[] };
/** A still's picture (or its cut-out) with its own credit hold (R2a · A5). */
type ImageHold = Hold & { name: string; beatId?: string };

type Prepared =
  | {
      ok: true;
      plan: EpisodePlan;
      beats: BeatJob[];
      assets: Asset[];
      /** Beats already ready from an earlier run. */
      keep: string[];
      estimateCredits: number;
      skipped: { beatId: string; reason: string }[];
      assembly: Hold;
      /** Still pictures this run makes, each held and settled on its own. */
      images: ImageHold[];
    }
  | { ok: false; message: string };

export type BeatOutcome = { beatId: string; state: "succeeded" | "refused" | "failed"; message?: string; costUsd?: number; provider?: string };
export type EpisodeOutcome = {
  /** ready = assembled · partial = some clips made, not assembled · failed = nothing made. */
  status: "ready" | "partial" | "failed";
  message?: string;
  beats: BeatOutcome[];
  creditsCharged: number;
  costUsd: number;
  /** R2 key of the finished video. */
  output?: string;
  warnings: string[];
};

export function renderIdFor(input: EpisodeInput, beatId: string): string {
  return `${input.episodeId}:${input.runId}:${beatId}`;
}

const assemblyIdFor = (input: EpisodeInput) => `${input.episodeId}:${input.runId}:assembly`;
const FINAL = new Set(["succeeded", "failed", "cancelled"]);

async function renderStatus(d1: D1Database, renderId: string, userId: string): Promise<string | null> {
  const row = await d1.prepare("SELECT status FROM renders WHERE id = ? AND user_id = ?").bind(renderId, userId).first<{ status: string }>();
  return row?.status ?? null;
}

// Parallax cut-outs run in mock mode, or live once the owner confirmed the model (D4).
const assetCtx = (deps: EngineDeps, input: EpisodeInput) => ({ userId: input.userId, episodeId: input.episodeId, runId: input.runId, mediaBaseUrl: deps.mediaBaseUrl, cutout: deps.mock || cutoutReady() });

/** Load and check the plan, cast voices, plan assets, write shots and renders, work out credits. */
export async function prepareEpisode(deps: EngineDeps, input: EpisodeInput): Promise<Prepared> {
  const { d1 } = deps;
  const episode = await loadEpisode(d1, input.episodeId, input.userId);
  if (!episode) return { ok: false, message: "Episode not found." };
  let parsed: EpisodePlan;
  try {
    parsed = parseEpisodePlan(JSON.parse(episode.plan));
  } catch (err) {
    return { ok: false, message: err instanceof PlanError || err instanceof SyntaxError ? `The plan can't be rendered: ${err.message}` : String(err) };
  }
  // Ready shots stay, unless this run rendered them (a replayed step reports them again).
  const { results: shotRows } = await d1
    .prepare("SELECT position, beat_id, status FROM studio_shots WHERE episode_id = ? AND user_id = ?")
    .bind(input.episodeId, input.userId)
    .all<{ position: number; beat_id: string; status: string }>();
  const keep = new Set<string>();
  for (const [position, beat] of parsed.beats.entries()) {
    const row = shotRows.find((r) => r.position === position);
    if (beat.source !== "ai_video" || row?.beat_id !== beat.id || row.status !== "ready") continue;
    const ran = await d1.prepare("SELECT 1 AS x FROM renders WHERE id = ? AND user_id = ?").bind(renderIdFor(input, beat.id), input.userId).first();
    if (!ran) keep.add(beat.id);
  }
  // R7 · L-D8: a chapter reuses the cast pictures and voices another chapter of the same video already made.
  if (episode.kind === "chapter") parsed = lockToChapters(parsed, await chapterPlans(d1, input.userId, episode.project_id, { except: input.episodeId }));
  const voices = await deps.voices().catch(() => []);
  const { plan, assets } = planAssets(castVoices(parsed, voices), assetCtx(deps, input), undefined, keep);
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
    // Stills are image assets, stock was copied before, graphics are drawn by Remotion.
    if (beat.source !== "ai_video" || keep.has(beat.id)) continue;
    const shot = await d1
      .prepare("SELECT id FROM studio_shots WHERE episode_id = ? AND position = ? AND user_id = ?")
      .bind(input.episodeId, position, input.userId)
      .first<{ id: string }>();
    if (!shot) throw new Error("Shot row missing after upsert");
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
  // Still pictures: one hold each, settled when the picture exists (D18).
  const images: ImageHold[] = [];
  for (const asset of assets.filter(billedAsset)) {
    const credits = creditsForRequest(asset.request);
    if (!credits) continue;
    const renderId = `${input.episodeId}:${input.runId}:${asset.name}`;
    await d1
      .prepare("INSERT OR IGNORE INTO renders (id, user_id, episode_id, kind, status, credits_reserved, charge_ref) VALUES (?, ?, ?, 'image', 'queued', ?, ?)")
      .bind(renderId, input.userId, input.episodeId, credits, renderId)
      .run();
    images.push({ renderId, credits, name: asset.name, ...(asset.beatId ? { beatId: asset.beatId } : {}), lines: [{ image: asset.name, model: asset.request.model }] });
  }
  // Overhead (cast images, frames, voice, captions, Remotion): one hold, settled when the video is assembled.
  const assemblyId = assemblyIdFor(input);
  const overhead = assemblyCredits(plan.beats.map((b) => b.seconds));
  await d1
    .prepare("INSERT OR IGNORE INTO renders (id, user_id, episode_id, kind, status, duration_s, credits_reserved, charge_ref) VALUES (?, ?, ?, 'episode', 'queued', ?, ?, ?)")
    .bind(assemblyId, input.userId, input.episodeId, plan.beats.reduce((a, b) => a + b.seconds, 0), overhead, assemblyId)
    .run();
  const estimateCredits = beats.reduce((s, b) => s + b.credits, 0) + images.reduce((s, h) => s + h.credits, 0) + overhead;
  await setEpisodeStatus(d1, input.episodeId, input.userId, "rendering", { estimateCredits }, deps.now);
  return {
    ok: true,
    plan,
    beats,
    assets,
    keep: [...keep],
    estimateCredits,
    skipped,
    images,
    assembly: { renderId: assemblyId, credits: overhead, lines: [{ assembly: true, seconds: plan.beats.reduce((a, b) => a + b.seconds, 0) }] },
  };
}

/** One hold per beat plus the assembly hold. All or nothing: a short balance gives every hold back. */
export async function holdCredits(deps: EngineDeps, input: EpisodeInput, holds: Hold[]): Promise<{ ok: true } | { ok: false; message: string }> {
  const held: Hold[] = [];
  for (const hold of holds) {
    // A replayed step: renders this run already finished keep their settled/refunded hold.
    if (FINAL.has((await renderStatus(deps.d1, hold.renderId, input.userId)) ?? "")) continue;
    const res = await reserveCredits(
      deps.d1,
      { userId: input.userId, reference: hold.renderId, amount: hold.credits, source: CREDIT_SOURCE, lines: hold.lines },
      { now: deps.now?.() },
    );
    if (!res.ok) {
      for (const h of held) {
        await refundCredits(deps.d1, { userId: input.userId, reference: h.renderId, reason: "Episode not started: not enough credits", source: CREDIT_SOURCE }, { now: deps.now?.() });
      }
      await deps.d1
        .prepare("UPDATE renders SET status = 'cancelled', error = ?, updated_at = ? WHERE episode_id = ? AND user_id = ? AND id LIKE ?")
        .bind(res.error ?? "Not enough credits", iso(deps), input.episodeId, input.userId, `${input.episodeId}:${input.runId}:%`)
        .run();
      await setEpisodeStatus(deps.d1, input.episodeId, input.userId, "planned", {}, deps.now);
      return { ok: false, message: res.error ?? "Not enough credits." };
    }
    held.push(hold);
  }
  return { ok: true };
}

/** Refund a beat that can no longer run and record why. */
async function failBeat(deps: EngineDeps, beat: BeatJob, userId: string, reason: string, state: "failed" | "refused" = "failed"): Promise<BeatOutcome> {
  const { d1 } = deps;
  const at = iso(deps);
  await refundCredits(d1, { userId, reference: beat.renderId, reason: reason.slice(0, 300), source: CREDIT_SOURCE }, { now: deps.now?.() });
  await d1.batch([
    d1.prepare("UPDATE studio_shots SET status = ?, error = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(state, reason, at, beat.shotId, userId),
    d1.prepare("UPDATE renders SET status = 'failed', error = ?, updated_at = ?, finished_at = ? WHERE id = ? AND user_id = ?").bind(reason, at, at, beat.renderId, userId),
  ]);
  return { beatId: beat.beatId, state, message: reason };
}

type Finalized = { plan: EpisodePlan; beats: BeatJob[]; failed: BeatOutcome[]; warnings: string[] };

/** After the assets: re-plan beats with what exists, save the plan (for reuse), record the cast. */
async function finalizeAssets(deps: EngineDeps, input: EpisodeInput, prepared: Extract<Prepared, { ok: true }>, results: Record<string, AssetResult>): Promise<Finalized> {
  const { d1 } = deps;
  const failedKeys = new Set(Object.values(results).filter((r) => !r.ok).map((r) => r.key));
  const have = new Set(planKeys(prepared.plan).filter((k) => !failedKeys.has(k)));
  const measured: EpisodePlan = {
    ...prepared.plan,
    cast: prepared.plan.cast.map((c) => {
      const r = results[`voice-${c.id}`];
      return r?.ok && r.seconds ? { ...c, voiceSampleSeconds: r.seconds } : c;
    }),
  };
  const keep = new Set(prepared.keep);
  const { plan } = planAssets(measured, assetCtx(deps, input), have, keep);
  const beats: BeatJob[] = [];
  const failed: BeatOutcome[] = [];
  for (const job of prepared.beats) {
    const beat = plan.beats.find((b) => b.id === job.beatId)!;
    const request = beatRequest(plan, beat, deps.mediaBaseUrl);
    if (FINAL.has((await renderStatus(d1, job.renderId, input.userId)) ?? "")) {
      beats.push({ ...job, request });
      continue;
    }
    try {
      validateRequest(request);
      beats.push({ ...job, request, estimateUsd: estimateUsd(request) });
      await d1
        .prepare("UPDATE studio_shots SET mode = ?, prompt = ?, refs = ?, updated_at = ? WHERE id = ? AND user_id = ?")
        .bind(beat.mode ?? null, beat.prompt, JSON.stringify(beat.refs ?? {}), iso(deps), job.shotId, input.userId)
        .run();
    } catch (err) {
      const why = Object.values(results).find((r) => !r.ok && r.name === `frame-${job.beatId}`)?.message;
      failed.push(await failBeat(deps, job, input.userId, `${err instanceof Error ? err.message : String(err)}${why ? ` (${why})` : ""}`));
    }
  }
  // Stills, stock and graphics: ready when their picture or clip exists; a still with no picture stops assembly.
  for (const [position, beat] of plan.beats.entries()) {
    if (beat.source === "ai_video") continue;
    const ready = beat.source === "still" ? Boolean(beat.refs?.firstFrame) : beat.source === "stock" ? Boolean(beat.stock?.key) : true;
    const why = ready ? null : beat.source === "still" ? (results[`still-${beat.id}`]?.message ?? "The picture was not made.") : "No stock clip was found.";
    await d1
      .prepare("UPDATE studio_shots SET status = ?, error = ?, refs = ?, updated_at = ? WHERE episode_id = ? AND position = ? AND beat_id = ? AND user_id = ?")
      .bind(ready ? "ready" : "failed", why, JSON.stringify(beat.refs ?? {}), iso(deps), input.episodeId, position, beat.id, input.userId)
      .run();
    if (!ready) failed.push({ beatId: beat.id, state: "failed", message: why ?? "" });
  }
  // The plan keeps the references and voices, so later runs and episodes reuse them.
  await d1.prepare("UPDATE studio_episodes SET plan = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(JSON.stringify(plan), iso(deps), input.episodeId, input.userId).run();
  const episode = await loadEpisode(d1, input.episodeId, input.userId);
  for (const c of plan.cast) {
    if (!c.refs?.headshot) continue;
    await d1
      .prepare(
        `INSERT INTO studio_cast (id, user_id, name, kind, reference_keys, voice_id, notes) VALUES (?, ?, ?, 'character', ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET name = excluded.name, reference_keys = excluded.reference_keys, voice_id = excluded.voice_id, notes = excluded.notes, updated_at = ?`,
      )
      .bind(`${episode?.project_id ?? input.episodeId}:${c.id}`, input.userId, c.name, JSON.stringify([c.refs.headshot, c.refs.fullBody].filter(Boolean)), c.voiceId ?? null, c.look.slice(0, 1000), iso(deps))
      .run();
  }
  const warnings = Object.values(results).filter((r) => !r.ok).map((r) => `${r.name}: ${r.message ?? "failed"}`);
  return { plan, beats, failed, warnings };
}

/** Settle or refund one beat and record it. Runs once per beat (later calls see a final render). */
async function finalizeBeat(deps: EngineDeps, beat: BeatJob, userId: string, p: FinalProgress): Promise<BeatOutcome> {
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
  return failBeat(deps, beat, userId, reason, p.state === "refused" ? "refused" : "failed");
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
  if (FINAL.has((await renderStatus(deps.d1, beat.renderId, userId)) ?? "")) {
    return step.do(`beat ${beat.beatId} done`, () => finalizeBeat(deps, beat, userId, { state: "failed", message: "" }));
  }
  const p = await driveJob(step, deps, `beat ${beat.beatId}`, beat, userId, startedAt);
  return step.do(`beat ${beat.beatId} done`, () => finalizeBeat(deps, beat, userId, p));
}

/**
 * Runs this run's clips. With chaining on, a clip marked as continuing the one
 * before it waits for that clip, then starts from its last frame; every other
 * clip starts at once. A missing previous clip or frame means the clip runs
 * as planned.
 */
async function runBeats(step: StepLike, deps: EngineDeps, input: EpisodeInput, plan: EpisodePlan, jobs: BeatJob[]): Promise<BeatOutcome[]> {
  const started = new Map<string, Promise<BeatOutcome>>();
  for (const job of plan.beats.map((b) => jobs.find((j) => j.beatId === b.id)).filter((j): j is BeatJob => Boolean(j))) {
    const index = plan.beats.findIndex((b) => b.id === job.beatId);
    if (!deps.frameGrab || !chainable(plan, index)) {
      started.set(job.beatId, runBeat(step, deps, job, input.userId));
      continue;
    }
    const prev = plan.beats[index - 1];
    const before = started.get(prev.id);
    started.set(
      job.beatId,
      (async () => {
        const prevOutcome = before ? await before : null;
        if (prevOutcome && prevOutcome.state !== "succeeded") return runBeat(step, deps, job, input.userId);
        const chained = await step.do(`chain ${job.beatId}`, async () => {
          if (FINAL.has((await renderStatus(deps.d1, job.renderId, input.userId)) ?? "")) return null;
          const key = await grabChainFrame(deps, input, prev, job.beatId);
          if (!key) return null;
          const beat = chainedBeat(plan, plan.beats[index], key);
          await deps.d1
            .prepare("UPDATE studio_shots SET mode = ?, prompt = ?, refs = ?, updated_at = ? WHERE id = ? AND user_id = ?")
            .bind(beat.mode ?? null, beat.prompt, JSON.stringify(beat.refs ?? {}), iso(deps), job.shotId, input.userId)
            .run();
          return beatRequest({ ...plan, beats: plan.beats.map((b) => (b.id === beat.id ? beat : b)) }, beat, deps.mediaBaseUrl);
        });
        return runBeat(step, deps, chained ? { ...job, request: chained } : job, input.userId);
      })(),
    );
  }
  return Promise.all(jobs.map((j) => started.get(j.beatId)!));
}

/** Clip URL of every beat with a selected version (this run's and earlier runs'). */
async function clipUrls(deps: EngineDeps, input: EpisodeInput): Promise<Record<string, string>> {
  const { results } = await deps.d1
    .prepare(
      `SELECT s.beat_id, v.r2_key FROM studio_shots s JOIN studio_shot_versions v ON v.shot_id = s.id AND v.selected = 1
       WHERE s.episode_id = ? AND s.user_id = ? AND s.status = 'ready' AND v.r2_key IS NOT NULL`,
    )
    .bind(input.episodeId, input.userId)
    .all<{ beat_id: string; r2_key: string }>();
  return Object.fromEntries(results.map((r) => [r.beat_id, mediaUrl(deps.mediaBaseUrl, r.r2_key)]));
}

export async function runEpisode(step: StepLike, deps: EngineDeps, input: EpisodeInput): Promise<EpisodeOutcome> {
  // Stock clips are found (or turned into stills) before anything is priced.
  await runStock(step, deps, input);
  const prepared = await step.do("prepare", () => prepareEpisode(deps, input));
  if (!prepared.ok) return { status: "failed", message: prepared.message, beats: [], creditsCharged: 0, costUsd: 0, warnings: [] };
  const holds: Hold[] = [
    ...prepared.beats.map((b) => ({ renderId: b.renderId, credits: b.credits, lines: [{ beatId: b.beatId, model: b.request.model, seconds: b.request.seconds }] })),
    ...prepared.images.map(({ renderId, credits, lines }) => ({ renderId, credits, lines })),
    prepared.assembly,
  ];
  const held = await step.do("hold credits", async () => {
    const res = await holdCredits(deps, input, holds);
    // Nothing started: the episode goes back to its plan instead of staying "rendering".
    if (!res.ok) await setEpisodeStatus(deps.d1, input.episodeId, input.userId, "planned", {}, deps.now);
    return res;
  });
  if (!held.ok) return { status: "failed", message: held.message, beats: [], creditsCharged: 0, costUsd: 0, warnings: [] };

  const assetResults = await runAssets(step, deps, input, prepared.assets);
  const fin = await step.do("finalize assets", () => finalizeAssets(deps, input, prepared, assetResults));
  const plan = fin.plan;

  const musicSeconds = plan.beats.reduce((a, b) => a + b.seconds, 0) + (plan.endCard ? END_CARD_SECONDS : 0) + 3;
  const [outcomes, narration, music] = await Promise.all([
    runBeats(step, deps, input, plan, fin.beats),
    runNarration(step, deps, input, plan),
    runMusic(step, deps, input, plan, musicSeconds),
  ]);
  const beatsOut: BeatOutcome[] = [...outcomes, ...fin.failed, ...prepared.skipped.map((s) => ({ beatId: s.beatId, state: "failed" as const, message: s.reason }))];
  const warnings = [...fin.warnings, ...(music.message ? [music.message] : [])];
  const allBeats = beatsOut.every((b) => b.state === "succeeded");
  const narrationOk = narration.every((n) => n.ok);

  let output: string | undefined;
  let message: string | undefined;
  if (!allBeats) {
    message = "Some clips are missing: regenerate them, then the video is put together.";
  } else if (!narrationOk) {
    message = narration.find((n) => !n.ok)?.message ?? "The narration failed.";
  } else {
    const clips = await step.do("clips", () => clipUrls(deps, input));
    const captions = await runCaptions(step, deps, input, plan, clips);
    const converted = convertBeats(plan).length ? await runConversions(step, deps, input, plan, clips) : { voices: {}, sfx: {}, warnings: [] };
    warnings.push(...captions.warnings, ...converted.warnings);
    const edl = await step.do("edl", async () => {
      const built = buildEdl(plan, {
        clips,
        stills: Object.fromEntries(plan.beats.flatMap((b) => (b.source === "still" && b.refs?.firstFrame ? [[b.id, { src: mediaUrl(deps.mediaBaseUrl, b.refs.firstFrame), ...(b.refs.cutout ? { layer: mediaUrl(deps.mediaBaseUrl, b.refs.cutout) } : {}) }]] : []))),
        stock: Object.fromEntries(plan.beats.flatMap((b) => (b.source === "stock" && b.stock?.key ? [[b.id, { src: mediaUrl(deps.mediaBaseUrl, b.stock.key), seconds: b.stock.seconds ?? b.seconds }]] : []))),
        narration: Object.fromEntries(narration.filter((n) => n.ok && n.src).map((n) => [n.beatId, { src: n.src!, seconds: n.seconds ?? 0, words: n.words ?? [] }])),
        voices: converted.voices,
        sfx: converted.sfx,
        dialogue: captions.words,
        ...(music.ok && music.src ? { music: music.src } : {}),
      });
      // R4 · E-D3: an edited timeline is kept (remade clips swap into their slots) unless the run starts over.
      return timelineForRun(deps, input, built);
    });
    const assembled = await runAssembly(step, deps, input, edl, prepared.assembly.renderId);
    if (assembled.ok) output = assembled.key;
    else message = assembled.message;
  }

  const finished = await step.do("finish", async () => {
    const { d1 } = deps;
    const at = iso(deps);
    const assemblyId = prepared.assembly.renderId;
    if (output) {
      if ((await renderStatus(d1, assemblyId, input.userId)) !== "succeeded") {
        await settleCredits(d1, { userId: input.userId, reference: assemblyId, source: CREDIT_SOURCE }, { now: deps.now?.() });
        await d1
          .prepare("UPDATE renders SET status = 'succeeded', r2_key = ?, credits_charged = credits_reserved, error = NULL, updated_at = ?, finished_at = ? WHERE id = ? AND user_id = ?")
          .bind(output, at, at, assemblyId, input.userId)
          .run();
        await d1.prepare("UPDATE render_jobs SET status = 'succeeded', finished_at = ?, updated_at = ? WHERE render_id = ? AND user_id = ? AND status = 'running'").bind(at, at, assemblyId, input.userId).run();
      }
    } else if (!FINAL.has((await renderStatus(d1, assemblyId, input.userId)) ?? "")) {
      await refundCredits(d1, { userId: input.userId, reference: assemblyId, reason: (message ?? "Not assembled").slice(0, 300), source: CREDIT_SOURCE }, { now: deps.now?.() });
      await d1.prepare("UPDATE renders SET status = 'cancelled', error = ?, updated_at = ?, finished_at = ? WHERE id = ? AND user_id = ?").bind(message ?? "Not assembled", at, at, assemblyId, input.userId).run();
      await d1.prepare("UPDATE render_jobs SET status = 'failed', error = ?, finished_at = ?, updated_at = ? WHERE render_id = ? AND user_id = ? AND status = 'running'").bind(message ?? null, at, at, assemblyId, input.userId).run();
    }
    await setEpisodeStatus(d1, input.episodeId, input.userId, output ? "ready" : "failed", {}, deps.now);
    const ok = beatsOut.filter((b) => b.state === "succeeded");
    const charged =
      prepared.beats.filter((b) => ok.some((o) => o.beatId === b.beatId)).reduce((s, b) => s + b.credits, 0) +
      prepared.images.filter((h) => assetResults[h.name]?.ok).reduce((s, h) => s + h.credits, 0) +
      (output ? prepared.assembly.credits : 0);
    const cost = await d1
      .prepare("SELECT COALESCE(SUM(cost_usd), 0) AS usd FROM render_jobs WHERE user_id = ? AND render_id LIKE ? AND status = 'succeeded'")
      .bind(input.userId, `${input.episodeId}:${input.runId}:%`)
      .first<{ usd: number }>();
    const status: EpisodeOutcome["status"] = output ? "ready" : ok.length || prepared.keep.length ? "partial" : "failed";
    return {
      status,
      ...(message ? { message } : {}),
      beats: beatsOut,
      creditsCharged: charged,
      costUsd: Math.round((cost?.usd ?? 0) * 10_000) / 10_000,
      ...(output ? { output } : {}),
      warnings,
    };
  });
  // R3 · C5: a finished series episode gets its summary, and the bible is brought up to date. Never fails the video.
  if (finished.status === "ready") {
    await step.do("series memory", async () => {
      try {
        return await recordEpisodeMemory(deps.d1, deps.planner ?? null, { episodeId: input.episodeId, userId: input.userId }, deps.now?.());
      } catch (err) {
        return { updated: false, costUsd: 0, error: err instanceof Error ? err.message.slice(0, 200) : "failed" };
      }
    });
  }
  return finished;
}

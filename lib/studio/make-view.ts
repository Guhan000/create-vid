/**
 * Everything the Make page shows (R1a · A6), built on the server for the
 * first paint and for each progress poll. Reads D1; asks the engine about a
 * run only while the episode says "rendering", to catch a run that ended
 * without updating it.
 */
import type { EpisodePlan } from "@/lib/engine/plan";
import { assemblyCredits, creditsForRequest } from "@/lib/engine/credits";
import { beatRequest } from "@/lib/engine/beat-request";
import { r2PublicUrl } from "./media";
import { engine, engineConfigured } from "./engine-client";
import { runOf, runStages, type Stage } from "./make";
import { latestOutput, latestRun, loadEpisode, loadShots, nextRunCredits, readyBeats, runRows, runTotals, settleStuck, type MakeEpisode } from "./make-store";

export type BeatView = { id: string; status: string; error: string | null; clipUrl: string | null };
export type CastImages = Record<string, { photo?: string; headshot?: string; fullBody?: string }>;
export type RunView = {
  id: string;
  state: "running" | "done" | "failed";
  stages: Stage[];
  message: string | null;
  startedAt: string | null;
  finishedAt: string | null;
};
export type MakeView = {
  episode: Omit<MakeEpisode, "plan" | "refs"> & { refs: { key: string; url: string }[] };
  plan: EpisodePlan | null;
  beats: BeatView[];
  castImages: CastImages;
  /** Credits the next run holds (clips not made yet + putting it together). */
  nextCredits: number;
  /** Clips already made, kept on the next run. */
  readyBeats: string[];
  /** Credits to make each AI clip, and to put the video together (every run). */
  beatCredits: Record<string, number>;
  assemblyCredits: number;
  run: RunView | null;
  output: { url: string; runId: string; finishedAt: string | null } | null;
  /** R4: the editor changed the timeline, so Render asks to keep the edits or start over (E-D3). */
  timelineEdited: boolean;
  /** R4 (W2): the public link, for the Share button under the finished video. */
  share: { slug: string | null; shared: boolean; idea: boolean };
  /** Owner-only lab numbers. */
  totals?: { usd: number; credits: number };
  engineReady: boolean;
};

const url = (key?: string | null) => (key ? r2PublicUrl(key) : null);

export async function makeView(d1: D1Database, userId: string, episodeId: string, opts: { runHint?: string; withTotals?: boolean } = {}): Promise<MakeView | null> {
  let ep = await loadEpisode(d1, userId, episodeId);
  if (!ep) return null;
  const [shots, last, out, tl, sh] = await Promise.all([
    loadShots(d1, userId, episodeId),
    latestRun(d1, userId, episodeId),
    latestOutput(d1, userId, episodeId),
    d1.prepare("SELECT edited FROM studio_timeline WHERE episode_id = ? AND user_id = ?").bind(episodeId, userId).first<{ edited: number }>().catch(() => null),
    d1.prepare("SELECT share_slug, shared, share_idea FROM studio_episodes WHERE id = ? AND user_id = ?").bind(episodeId, userId).first<{ share_slug: string | null; shared: number; share_idea: number }>().catch(() => null),
  ]);
  const hint = opts.runHint && /^[a-z0-9-]{1,16}$/i.test(opts.runHint) ? opts.runHint : undefined;
  const runId = hint ?? (last ? runOf(last.id) : undefined);

  let message: string | null = null;
  // A run that ended without settling the episode (it crashed, or never got past its first step).
  if (ep.status === "rendering" && runId && engineConfigured()) {
    const st = await engine.status(episodeId, runId).catch(() => null);
    if (st && (st.status === "errored" || st.status === "terminated")) {
      message = typeof st.error === "string" ? st.error : (st.error?.message ?? "The render stopped. Try again.");
      await settleStuck(d1, userId, episodeId, "failed");
    } else if (st?.status === "complete") {
      message = st.output?.message ?? null;
      // Nothing was made (a plan it couldn't run): back to the plan. Otherwise the run failed.
      await settleStuck(d1, userId, episodeId, st.output?.beats?.length ? "failed" : "planned");
    }
    if (st && st.status !== "running" && st.status !== "queued" && st.status !== "waiting") ep = (await loadEpisode(d1, userId, episodeId)) ?? ep;
  }

  const plan = ep.plan;
  let run: RunView | null = null;
  if (runId && plan) {
    const rows = await runRows(d1, userId, episodeId, runId);
    const assembly = rows.find((r) => r.kind === "episode");
    const rendering = ep.status === "rendering";
    const finished = !rendering;
    const ready = readyBeats(plan, shots);
    run = {
      id: runId,
      state: rendering ? "running" : assembly?.status === "succeeded" ? "done" : "failed",
      stages: runStages(rows, {
        beatIds: plan.beats.map((b) => b.id),
        clipsToMake: rendering ? plan.beats.filter((b) => b.source === "ai_video" && !ready.includes(b.id)).length : rows.filter((r) => r.kind === "beat").length,
        narrated: plan.beats.some((b) => b.narration),
        music: Boolean(plan.musicMood && !/^(none|off)$/i.test(plan.musicMood)),
        finished,
      }),
      message: message ?? (finished && assembly?.status !== "succeeded" ? (assembly?.error ?? (rows.length ? null : "The render didn't start. Try again.")) : null),
      startedAt: rows[0]?.created_at ?? null,
      finishedAt: assembly?.finished_at ?? null,
    };
  }

  const castImages: CastImages = {};
  for (const c of plan?.cast ?? []) {
    const r = c.refs ?? (c.sheetKey ? { headshot: c.sheetKey } : undefined);
    if (!r) continue;
    castImages[c.id] = Object.fromEntries(Object.entries(r).flatMap(([k, v]) => (url(v) ? [[k, url(v)!]] : []))) as CastImages[string];
  }

  const base = process.env.R2_PUBLIC_BASE_URL ?? "";
  const { plan: _p, refs, ...rest } = ep;
  void _p;
  return {
    episode: { ...rest, refs: refs.flatMap((key) => (url(key) ? [{ key, url: url(key)! }] : [])) },
    plan,
    beats: (plan?.beats ?? []).map((b, i) => {
      const s = shots.find((x) => x.position === i && x.beat_id === b.id);
      return { id: b.id, status: s?.status ?? "planned", error: s?.error ?? null, clipUrl: s?.status === "ready" ? url(s.r2_key) : null };
    }),
    castImages,
    nextCredits: plan ? nextRunCredits(plan, shots, base) : ep.estimateCredits,
    readyBeats: plan ? readyBeats(plan, shots) : [],
    beatCredits: Object.fromEntries((plan?.beats ?? []).filter((b) => b.source === "ai_video").map((b) => [b.id, creditsForRequest(beatRequest(plan!, b, base))])),
    assemblyCredits: plan ? assemblyCredits(plan.beats.map((b) => b.seconds)) : 0,
    run,
    output: out?.r2_key && url(out.r2_key) ? { url: url(out.r2_key)!, runId: runOf(out.id), finishedAt: out.finished_at } : null,
    timelineEdited: Boolean(tl?.edited),
    share: { slug: sh?.share_slug ?? null, shared: Boolean(sh?.shared), idea: Boolean(sh?.share_idea) },
    ...(opts.withTotals && runId ? { totals: await runTotals(d1, userId, episodeId, runId) } : {}),
    engineReady: engineConfigured(),
  };
}

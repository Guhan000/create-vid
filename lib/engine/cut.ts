/**
 * The cut (R7 · L2): a long video's chapters, or a series' picked episodes,
 * joined into one video on the project's cut episode (kind 'cut', number 0,
 * L-D10). Workflow payload `kind: "cut"` (POST /cuts/start):
 *   join → save the joined timeline on the cut → R4's export (one assembly
 *   hold for the cut's seconds, Lambda, settled or refunded).
 * Polled like an export (instance `ep-<cut id>-<run id>`). Every statement
 * carries user_id.
 */
import type { Edl } from "./edl-types";
import type { EngineDeps, StepLike } from "./episode-jobs";
import { iso } from "./episode-jobs";
import { joinChapters, type JoinChapter, type JoinOptions } from "./join";
import { setEpisodeStatus } from "./store";
import { exportCredits, loadTimeline, runExport, saveEngineTimeline, type ExportOutcome } from "./timeline-jobs";

export type CutInput = { kind: "cut"; episodeId: string; userId: string; runId: string };

/** What a cut is made of, stored on the cut episode's `script` JSON. */
export type CutSettings = {
  /** Season cut: the picked episodes (ids). Absent for a long video: all its chapters. */
  episodes?: string[];
  /** Chapter cards (on by default, L-D11). */
  cards: boolean;
  /** Season cut: Wide for YouTube (L-D13). */
  wide: boolean;
};

export const SEASON_CUT_MAX_SECONDS = 30 * 60;

export function parseCutSettings(raw: unknown): CutSettings {
  let o: unknown = raw;
  if (typeof o === "string") {
    try {
      o = JSON.parse(o);
    } catch {
      o = {};
    }
  }
  const cut = o && typeof o === "object" && !Array.isArray(o) ? (o as { cut?: unknown }).cut : undefined;
  const c = cut && typeof cut === "object" && !Array.isArray(cut) ? (cut as Record<string, unknown>) : {};
  const episodes = Array.isArray(c.episodes) ? [...new Set(c.episodes.filter((x): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x)))].slice(0, 60) : undefined;
  return { ...(episodes ? { episodes } : {}), cards: c.cards !== false, wide: c.wide === true };
}

type CutRow = { id: string; project_id: string; kind: string; status: string; script: string; title: string; format: string; project_title: string };
type PartRow = { id: string; number: number; title: string; status: string; kind: string; output: string | null };

export type JoinSource = { ok: true; cut: CutRow; chapters: JoinChapter[]; opts: JoinOptions; settings: CutSettings } | { ok: false; message: string; status: number };

const OUTPUT = "(SELECT r.r2_key FROM renders r WHERE r.episode_id = e.id AND r.user_id = e.user_id AND r.kind = 'episode' AND r.status = 'succeeded' AND r.r2_key IS NOT NULL ORDER BY r.finished_at DESC, r.id DESC LIMIT 1)";

/** The cut's chapters with their timelines, in order, and how to join them. */
export async function joinSource(d1: D1Database, cutId: string, userId: string): Promise<JoinSource> {
  const cut = await d1
    .prepare(
      `SELECT e.id, e.project_id, e.kind, e.status, e.script, e.title, p.format, p.title AS project_title
       FROM studio_episodes e JOIN studio_projects p ON p.id = e.project_id AND p.user_id = e.user_id WHERE e.id = ? AND e.user_id = ?`,
    )
    .bind(cutId, userId)
    .first<CutRow>();
  if (!cut || cut.kind !== "cut") return { ok: false, message: "That long video isn't there any more.", status: 404 };
  const settings = parseCutSettings(cut.script);
  const season = cut.format === "series";
  const { results } = await d1
    .prepare(`SELECT e.id, e.number, e.title, e.status, e.kind, ${OUTPUT} AS output FROM studio_episodes e WHERE e.project_id = ? AND e.user_id = ? AND e.kind = ? ORDER BY e.number`)
    .bind(cut.project_id, userId, season ? "episode" : "chapter")
    .all<PartRow>();
  const rows = season ? results.filter((r) => settings.episodes?.includes(r.id)) : results;
  if (season && (!settings.episodes?.length || rows.length !== settings.episodes.length)) return { ok: false, message: "Pick the episodes for the season cut again.", status: 409 };
  if (!rows.length) return { ok: false, message: "This long video has no chapters yet.", status: 409 };
  const label = season ? "Episode" : "Chapter";
  const chapters: JoinChapter[] = [];
  for (const r of rows) {
    const tl = r.status === "ready" && r.output ? await loadTimeline(d1, r.id, userId) : null;
    chapters.push({ number: r.number, title: r.title, edl: tl?.edl ?? null, ready: Boolean(r.status === "ready" && r.output && tl) });
  }
  return { ok: true, cut, chapters, settings, opts: { label, title: cut.project_title || cut.title, cards: settings.cards, wide: season && settings.wide } };
}

/** The join, as the app shows its price: the joined timeline, or why it can't be made yet. */
export async function joinPreview(d1: D1Database, cutId: string, userId: string): Promise<{ ok: true; edl: Edl; credits: number } | { ok: false; message: string }> {
  const src = await joinSource(d1, cutId, userId);
  if (!src.ok) return src;
  const joined = joinChapters(src.chapters, src.opts);
  return joined.ok ? { ok: true, edl: joined.edl, credits: exportCredits(joined.edl) } : joined;
}

async function hasCutOutput(d1: D1Database, cutId: string, userId: string): Promise<boolean> {
  return Boolean(await d1.prepare("SELECT 1 AS x FROM renders WHERE episode_id = ? AND user_id = ? AND kind = 'episode' AND status = 'succeeded' AND r2_key IS NOT NULL").bind(cutId, userId).first());
}

/** A cut that stopped before its hold goes back to what it was: ready with its last video, else planned. */
export async function releaseCut(deps: EngineDeps, cutId: string, userId: string): Promise<void> {
  await setEpisodeStatus(deps.d1, cutId, userId, (await hasCutOutput(deps.d1, cutId, userId)) ? "ready" : "planned", {}, deps.now);
}

/** The join step and the export: one assembly hold for the cut's seconds (L-D16). */
export async function runCut(step: StepLike, deps: EngineDeps, input: CutInput): Promise<ExportOutcome> {
  const joined = await step.do("join", async () => {
    const src = await joinSource(deps.d1, input.episodeId, input.userId);
    const out = src.ok ? joinChapters(src.chapters, src.opts) : src;
    if (!out.ok) {
      await releaseCut(deps, input.episodeId, input.userId);
      return { ok: false as const, message: out.message };
    }
    const refused = deps.assembler.refuse?.(out.edl) ?? null;
    if (refused) {
      await releaseCut(deps, input.episodeId, input.userId);
      return { ok: false as const, message: refused };
    }
    // L-D17: the cut row points to the newest; older cut files stay in R2.
    await saveEngineTimeline(deps.d1, input.episodeId, input.userId, out.edl, iso(deps), false);
    await deps.d1
      .prepare("UPDATE studio_episodes SET target_seconds = ?, status = 'rendering', updated_at = ? WHERE id = ? AND user_id = ?")
      .bind(Math.min(3600, Math.max(5, Math.round(out.edl.seconds))), iso(deps), input.episodeId, input.userId)
      .run();
    return { ok: true as const };
  });
  if (!joined.ok) return { status: "failed", message: joined.message, creditsCharged: 0, costUsd: 0, warnings: [], beats: [] };
  return runExport(step, deps, { kind: "export", episodeId: input.episodeId, userId: input.userId, runId: input.runId });
}

/**
 * Long videos on the app side (R7, docs/studio/r7-plan.md): the season cut
 * (L3), and the cut's state for every kind (the video, its YouTube chapters,
 * its run). Every statement carries user_id; the engine does the joining.
 */
import { assemblyCredits } from "@/lib/engine/credits";
import { joinSource, parseCutSettings, SEASON_CUT_MAX_SECONDS, type CutSettings } from "@/lib/engine/cut";
import type { Edl } from "@/lib/engine/edl-types";
import { chapterSeconds, cutSeconds, youtubeChapters } from "@/lib/engine/join";
import { loadTimeline } from "@/lib/engine/timeline-jobs";
import { engine, engineConfigured } from "./engine-client";
import { LONG_TIERS } from "./catalog";
import { CUT_NUMBER } from "./long-kind";
import { runOf } from "./make";
import { parseOutline, type Outline } from "@/lib/engine/outline";
import { parseEpisodePlan, type EpisodePlan } from "@/lib/engine/plan";
import { loadShots, nextRunCredits } from "./make-store";
import { r2PublicUrl } from "./media";

const r1 = (n: number) => Math.round(n * 10) / 10;

/** What a cut holds (L-D16): the assembly rate for its seconds, as an export. No video-model credits. */
export const cutCredits = (chapterLengths: number[], cards = true) => assemblyCredits([cutSeconds(chapterLengths, cards)]);

/** The project's cut episode, if it has one. */
export async function projectCut(d1: D1Database, userId: string, projectId: string): Promise<{ id: string; status: string } | null> {
  return d1.prepare("SELECT id, status FROM studio_episodes WHERE project_id = ? AND user_id = ? AND kind = 'cut'").bind(projectId, userId).first<{ id: string; status: string }>();
}

// ------------------------------------------------------------- season cut (L3)
export type SeasonEpisode = { id: string; number: number; title: string; seconds: number };
export type SeasonCutSheet = { episodes: SeasonEpisode[]; settings: CutSettings; aspect: string; maxSeconds: number };

type ReadyRow = { id: string; number: number; title: string };

async function finishedSeasonEpisodes(d1: D1Database, userId: string, projectId: string): Promise<(ReadyRow & { edl: Edl })[]> {
  const { results } = await d1
    .prepare(
      `SELECT e.id, e.number, e.title FROM studio_episodes e
       WHERE e.project_id = ? AND e.user_id = ? AND e.kind = 'episode' AND e.status = 'ready'
         AND EXISTS (SELECT 1 FROM renders r WHERE r.episode_id = e.id AND r.user_id = e.user_id AND r.kind = 'episode' AND r.status = 'succeeded' AND r.r2_key IS NOT NULL)
       ORDER BY e.number`,
    )
    .bind(projectId, userId)
    .all<ReadyRow>();
  const out: (ReadyRow & { edl: Edl })[] = [];
  for (const r of results) {
    const tl = await loadTimeline(d1, r.id, userId);
    if (tl) out.push({ ...r, edl: tl.edl });
  }
  return out;
}

/** The Make the season cut sheet (L3): the finished episodes (all picked by default), cards, shape and the price inputs. */
export async function seasonCutSheet(d1: D1Database, userId: string, projectId: string): Promise<({ ok: true } & SeasonCutSheet) | { ok: false; error: string }> {
  const p = await d1.prepare("SELECT aspect FROM studio_projects WHERE id = ? AND user_id = ? AND format = 'series'").bind(projectId, userId).first<{ aspect: string }>();
  if (!p) return { ok: false, error: "Series not found." };
  const episodes = (await finishedSeasonEpisodes(d1, userId, projectId)).map((e) => ({ id: e.id, number: e.number, title: e.title || `Episode ${e.number}`, seconds: r1(chapterSeconds(e.edl)) }));
  const cut = await d1.prepare("SELECT script FROM studio_episodes WHERE project_id = ? AND user_id = ? AND kind = 'cut'").bind(projectId, userId).first<{ script: string }>();
  // L-D17: making it again starts from every finished episode, new ones too.
  const settings = cut ? parseCutSettings(cut.script) : { cards: true, wide: false };
  return { ok: true, episodes, settings: { ...settings, episodes: episodes.map((e) => e.id) }, aspect: p.aspect, maxSeconds: SEASON_CUT_MAX_SECONDS };
}

export type SeasonCutInput = { episodes: unknown; cards: unknown; wide: unknown };

/**
 * Creates or updates the series' cut episode with the picks (L3, L-D17). The
 * episodes must be this series' own finished ones, together up to 30 minutes.
 * Refused while the cut is being made. Returns what the cut will hold.
 */
export async function prepareSeasonCut(d1: D1Database, userId: string, projectId: string, raw: SeasonCutInput, now = new Date()): Promise<{ ok: true; cutId: string; credits: number; seconds: number } | { ok: false; error: string }> {
  const series = await d1.prepare("SELECT title FROM studio_projects WHERE id = ? AND user_id = ? AND format = 'series'").bind(projectId, userId).first<{ title: string }>();
  if (!series) return { ok: false, error: "Series not found." };
  const picked = Array.isArray(raw.episodes) ? [...new Set(raw.episodes.filter((x): x is string => typeof x === "string"))] : [];
  if (!picked.length) return { ok: false, error: "Pick at least one episode." };
  const finished = await finishedSeasonEpisodes(d1, userId, projectId);
  const rows = finished.filter((e) => picked.includes(e.id));
  if (rows.length !== picked.length) return { ok: false, error: "Only finished episodes of this series can go in the season cut." };
  const cards = raw.cards !== false;
  const wide = raw.wide === true;
  const lengths = rows.map((e) => chapterSeconds(e.edl));
  const seconds = cutSeconds(lengths, cards);
  if (seconds > SEASON_CUT_MAX_SECONDS) return { ok: false, error: "A season cut can be up to 30 minutes. Leave an episode out." };
  const first = await d1.prepare("SELECT tier, look, aspect, language, caption_style FROM studio_episodes WHERE id = ? AND user_id = ?").bind(rows[0].id, userId).first<{ tier: string; look: string; aspect: string; language: string; caption_style: string }>();
  const script = JSON.stringify({ cut: { episodes: rows.map((e) => e.id), cards, wide } });
  const at = now.toISOString();
  const target = Math.min(3600, Math.max(5, Math.round(seconds)));
  const existing = await projectCut(d1, userId, projectId);
  if (existing?.status === "rendering") return { ok: false, error: "The season cut is being made. Wait for it to finish." };
  let cutId = existing?.id;
  if (cutId) {
    await d1.prepare("UPDATE studio_episodes SET script = ?, target_seconds = ?, title = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(script, target, series.title.slice(0, 120), at, cutId, userId).run();
  } else {
    cutId = crypto.randomUUID();
    await d1
      .prepare(
        `INSERT INTO studio_episodes (id, user_id, project_id, number, title, input_mode, input, script, target_seconds, status, tier, look, aspect, language, caption_style, kind, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'idea', ?, ?, ?, 'planned', ?, ?, ?, ?, ?, 'cut', ?, ?)`,
      )
      .bind(cutId, userId, projectId, CUT_NUMBER, series.title.slice(0, 120), `Season cut of "${series.title}"`, script, target, first?.tier ?? "good", first?.look ?? "auto", wide ? "16:9" : (first?.aspect ?? "9:16"), first?.language ?? "en", first?.caption_style ?? "auto", at, at)
      .run();
  }
  return { ok: true, cutId, credits: cutCredits(lengths, cards), seconds };
}

// ------------------------------------------------------------- the cut's state
export type CutRun = { id: string; state: "running" | "done" | "failed"; message: string | null };
export type CutState = {
  id: string;
  projectId: string;
  status: string;
  title: string;
  /** The newest finished video of the cut (L-D17), with its length. */
  output: { url: string; runId: string; finishedAt: string | null; seconds: number } | null;
  /** "0:00 Chapter 1 · …" lines, only when YouTube would take them (L-D12). */
  youtube: string | null;
  run: CutRun | null;
  share: { slug: string | null; shared: boolean; idea: boolean };
  settings: CutSettings;
};

/** The cut's page state; while it is being made, asks the engine once about a run that ended without settling it. */
export async function cutState(d1: D1Database, userId: string, cutId: string, runHint?: string): Promise<CutState | null> {
  const row = await d1
    .prepare("SELECT id, project_id, status, title, script, share_slug, shared, share_idea FROM studio_episodes WHERE id = ? AND user_id = ? AND kind = 'cut'")
    .bind(cutId, userId)
    .first<{ id: string; project_id: string; status: string; title: string; script: string; share_slug: string | null; shared: number; share_idea: number }>();
  if (!row) return null;
  const last = await d1
    .prepare("SELECT id, status, error, r2_key, duration_s, finished_at FROM renders WHERE episode_id = ? AND user_id = ? AND kind = 'episode' ORDER BY created_at DESC, id DESC LIMIT 1")
    .bind(cutId, userId)
    .first<{ id: string; status: string; error: string | null; r2_key: string | null; duration_s: number | null; finished_at: string | null }>();
  const hint = runHint && /^[a-z0-9-]{1,16}$/i.test(runHint) ? runHint : undefined;
  const runId = hint ?? (last ? runOf(last.id) : undefined);
  let status = row.status;
  let message: string | null = null;
  if (status === "rendering" && runId && engineConfigured()) {
    const st = await engine.status(cutId, runId).catch(() => null);
    if (st && (st.status === "errored" || st.status === "terminated" || st.status === "complete")) {
      message = st.status === "complete" ? (st.output?.message ?? null) : typeof st.error === "string" ? st.error : (st.error?.message ?? "Putting it together stopped. Try again.");
      const done = await d1.prepare("SELECT 1 AS x FROM renders WHERE episode_id = ? AND user_id = ? AND kind = 'episode' AND status = 'succeeded' AND r2_key IS NOT NULL").bind(cutId, userId).first();
      await d1.prepare("UPDATE studio_episodes SET status = ?, updated_at = ? WHERE id = ? AND user_id = ? AND status = 'rendering'").bind(done ? "ready" : "planned", new Date().toISOString(), cutId, userId).run();
      status = done ? "ready" : "planned";
    }
  }
  const out = await d1
    .prepare("SELECT id, r2_key, duration_s, finished_at FROM renders WHERE episode_id = ? AND user_id = ? AND kind = 'episode' AND status = 'succeeded' AND r2_key IS NOT NULL ORDER BY finished_at DESC, id DESC LIMIT 1")
    .bind(cutId, userId)
    .first<{ id: string; r2_key: string; duration_s: number | null; finished_at: string | null }>();
  const tl = out ? await loadTimeline(d1, cutId, userId) : null;
  const url = out ? r2PublicUrl(out.r2_key) : null;
  const thisRun = runId && last && runOf(last.id) === runId ? last : null;
  return {
    id: row.id,
    projectId: row.project_id,
    status,
    title: row.title,
    output: out && url ? { url, runId: runOf(out.id), finishedAt: out.finished_at, seconds: r1(tl?.edl.seconds ?? out.duration_s ?? 0) } : null,
    youtube: tl ? youtubeChapters(tl.edl) : null,
    run: runId
      ? {
          id: runId,
          state: status === "rendering" ? "running" : thisRun?.status === "succeeded" ? "done" : "failed",
          message: message ?? (status !== "rendering" && thisRun && thisRun.status !== "succeeded" ? thisRun.error : null),
        }
      : null,
    share: { slug: row.share_slug, shared: Boolean(row.shared), idea: Boolean(row.share_idea) },
    settings: parseCutSettings(row.script),
  };
}

/** Starts the join on the engine for a cut that is claimed (status rendering). */
export async function startCut(cutId: string, userId: string, runId: string): Promise<void> {
  await engine.cut(cutId, userId, runId);
}

/** Why the cut can't be put together right now (a chapter not made), or its price. */
export async function cutPrice(d1: D1Database, userId: string, cutId: string): Promise<{ ok: true; credits: number; seconds: number } | { ok: false; error: string }> {
  const src = await joinSource(d1, cutId, userId);
  if (!src.ok) return { ok: false, error: src.message };
  const missing = src.chapters.find((c) => !c.ready || !c.edl);
  if (missing) return { ok: false, error: `${src.opts.label} ${missing.number} isn't made yet.` };
  const lengths = src.chapters.map((c) => chapterSeconds(c.edl!));
  return { ok: true, credits: cutCredits(lengths, src.opts.cards !== false), seconds: cutSeconds(lengths, src.opts.cards !== false) };
}

// ------------------------------------------------------------- long video (L4–L6)
export type ClipMix = { ai_video: number; still: number; stock: number; graphic: number };
export type FilmChapter = {
  id: string;
  number: number;
  title: string;
  summary: string;
  /** Planned seconds (the plan's), else the outline's. */
  seconds: number;
  status: string;
  /** What its clips are made of, once planned (R2a chips). */
  mix: ClipMix | null;
  /** Credits its next run holds (0 when it's made), or null until it is planned. */
  credits: number | null;
  /** When its newest video was finished, if it has one (to tell a cut that's out of date). */
  madeAt: string | null;
};
export type FilmView = {
  cutId: string;
  projectId: string;
  title: string;
  status: string;
  kind: "film" | "explainer";
  minutes: number;
  tier: string;
  outline: Outline | null;
  chapters: FilmChapter[];
  /** The join's price (L-D16), from the chapters' seconds. */
  cutCredits: number;
  /** Every chapter not made yet plus the join; null while a chapter isn't planned. */
  total: number | null;
};

const mixOf = (plan: EpisodePlan): ClipMix => {
  const m: ClipMix = { ai_video: 0, still: 0, stock: 0, graphic: 0 };
  for (const b of plan.beats) m[b.source === "template" ? "graphic" : b.source === "still" ? "still" : b.source === "stock" ? "stock" : "ai_video"] += 1;
  return m;
};

/** The long video's page (L6): the outline, each chapter's state and credits, and the total. Null when `cutId` isn't a long video's cut. */
export async function filmView(d1: D1Database, userId: string, cutId: string, mediaBaseUrl = process.env.R2_PUBLIC_BASE_URL ?? ""): Promise<FilmView | null> {
  const cut = await d1
    .prepare(
      `SELECT e.id, e.project_id, e.title, e.status, e.tier, e.script, p.outline, json_extract(p.style_lock, '$.long') AS long
       FROM studio_episodes e JOIN studio_projects p ON p.id = e.project_id AND p.user_id = e.user_id
       WHERE e.id = ? AND e.user_id = ? AND e.kind = 'cut' AND p.format = 'longform'`,
    )
    .bind(cutId, userId)
    .first<{ id: string; project_id: string; title: string; status: string; tier: string; script: string; outline: string; long: string | null }>();
  if (!cut) return null;
  let long: { kind?: unknown; minutes?: unknown } = {};
  try {
    long = cut.long ? JSON.parse(cut.long) : {};
  } catch {
    long = {};
  }
  const kind = long.kind === "explainer" ? "explainer" : "film";
  const minutes = [3, 5, 10].includes(Number(long.minutes)) ? Number(long.minutes) : 3;
  let outline: Outline | null = null;
  try {
    outline = parseOutline(JSON.parse(cut.outline || "{}"), { kind, minutes });
  } catch {
    outline = null;
  }
  const { results } = await d1
    .prepare(
      `SELECT e.id, e.number, e.title, e.status, e.plan, e.target_seconds,
        (SELECT MAX(r.finished_at) FROM renders r WHERE r.episode_id = e.id AND r.user_id = e.user_id AND r.kind = 'episode' AND r.status = 'succeeded' AND r.r2_key IS NOT NULL) AS made_at
       FROM studio_episodes e WHERE e.project_id = ? AND e.user_id = ? AND e.kind = 'chapter' ORDER BY e.number`,
    )
    .bind(cut.project_id, userId)
    .all<{ id: string; number: number; title: string; status: string; plan: string; target_seconds: number; made_at: string | null }>();
  const chapters: FilmChapter[] = [];
  for (const r of results) {
    let plan: EpisodePlan | null = null;
    try {
      const raw = JSON.parse(r.plan || "{}");
      plan = raw && Array.isArray(raw.beats) && raw.beats.length ? parseEpisodePlan(raw) : null;
    } catch {
      plan = null;
    }
    const credits = !plan ? null : r.status === "ready" ? 0 : nextRunCredits(plan, await loadShots(d1, userId, r.id), mediaBaseUrl);
    chapters.push({
      id: r.id,
      number: r.number,
      title: r.title || outline?.chapters[r.number - 1]?.title || `Chapter ${r.number}`,
      summary: outline?.chapters[r.number - 1]?.summary ?? "",
      seconds: plan ? plan.beats.reduce((a, b) => a + b.seconds, 0) : r.target_seconds,
      status: r.status,
      mix: plan ? mixOf(plan) : null,
      credits,
      madeAt: r.made_at,
    });
  }
  const join = cutCredits(chapters.map((c) => c.seconds), parseCutSettings(cut.script).cards);
  const total = chapters.length && chapters.every((c) => c.credits !== null) ? chapters.reduce((a, c) => a + (c.credits ?? 0), 0) + join : null;
  return { cutId: cut.id, projectId: cut.project_id, title: outline?.title || cut.title, status: cut.status, kind, minutes, tier: cut.tier, outline, chapters, cutCredits: join, total };
}

/**
 * Whether the long video's video is out of date: a chapter isn't made, or
 * one was made again after the video was put together.
 */
export function cutOutOfDate(chapters: Pick<FilmChapter, "status" | "madeAt">[], cutFinishedAt: string | null): boolean {
  return chapters.some((c) => c.status !== "ready" || Boolean(cutFinishedAt && c.madeAt && c.madeAt > cutFinishedAt));
}

/**
 * Make all (L-D9), checked before anything starts: Good or Better, nothing
 * being made, every chapter planned, and the balance covers every chapter
 * not made yet plus the join.
 */
export function makeAllCheck(film: Pick<FilmView, "tier" | "status" | "chapters" | "total">, balance: number): { ok: true; credits: number } | { ok: false; error: string; needCredits?: number } {
  if (!(LONG_TIERS as readonly string[]).includes(film.tier)) return { ok: false, error: "Best isn't offered for long videos. Pick Good or Better." };
  if (film.status === "rendering") return { ok: false, error: "This video is being made. Wait for it to finish." };
  if (film.chapters.some((c) => c.status === "rendering")) return { ok: false, error: "A chapter is being made. Wait for it to finish." };
  if (film.total === null) return { ok: false, error: "Plan every chapter first." };
  if (balance < film.total) return { ok: false, error: `This needs ${film.total.toLocaleString("en-US")} credits; you have ${balance.toLocaleString("en-US")}.`, needCredits: film.total };
  return { ok: true, credits: film.total };
}

/** Starts Make all on the engine for a cut that is claimed (status rendering). */
export async function startFilm(cutId: string, userId: string, runId: string): Promise<void> {
  await engine.film(cutId, userId, runId);
}

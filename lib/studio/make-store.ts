/**
 * D1 reads and writes for the Make page and the lab (R1a · A6). Every
 * statement is scoped by user_id; the engine Worker does the rendering.
 */
import { parseEpisodePlan, type EpisodePlan } from "@/lib/engine/plan";
import { pendingCredits } from "@/lib/engine/plan-episode";
import { userDb } from "@/lib/db";
import { rowsForBrief, runOf, type CreateBrief, type RenderRow } from "./make";
import { episodeKind, LISTED_KIND_SQL as LISTED, type EpisodeKind } from "./long-kind";

export type EpisodeRow = {
  id: string;
  project_id: string;
  title: string;
  status: string;
  input_mode: string;
  input: string;
  script: string;
  target_seconds: number;
  tier: string;
  look: string;
  aspect: string;
  plan: string;
  estimate_credits: number;
  summary: string;
  kind: string;
  created_at: string;
  updated_at: string;
};

export type MakeEpisode = {
  id: string;
  projectId: string;
  title: string;
  status: "draft" | "planned" | "rendering" | "ready" | "failed" | "published";
  inputMode: "idea" | "script";
  input: string;
  targetSeconds: number;
  tier: string;
  look: string;
  aspect: string;
  estimateCredits: number;
  /** The user's images from the Create box. */
  refs: string[];
  plan: EpisodePlan | null;
  /** R3: what happened in this episode (written after it is ready; series memory). */
  summary: string;
  /** R7: 'episode', 'chapter' (part of a long video) or 'cut' (the joined video). */
  kind: EpisodeKind;
  createdAt: string;
  updatedAt: string;
};

export type ShotRow = { position: number; beat_id: string; status: string; error: string | null; r2_key: string | null };

function toEpisode(r: EpisodeRow): MakeEpisode {
  let plan: EpisodePlan | null = null;
  try {
    const raw = JSON.parse(r.plan || "{}");
    plan = raw && Array.isArray(raw.beats) && raw.beats.length ? parseEpisodePlan(raw) : null;
  } catch {
    plan = null;
  }
  let refs: string[] = [];
  try {
    const s = JSON.parse(r.script || "{}");
    refs = Array.isArray(s?.refs) ? s.refs.filter((k: unknown) => typeof k === "string") : [];
  } catch {
    refs = [];
  }
  return {
    id: r.id,
    projectId: r.project_id,
    title: r.title,
    status: r.status as MakeEpisode["status"],
    inputMode: r.input_mode === "script" ? "script" : "idea",
    input: r.input,
    targetSeconds: r.target_seconds,
    tier: r.tier,
    look: r.look,
    aspect: r.aspect,
    estimateCredits: r.estimate_credits,
    refs,
    plan,
    summary: r.summary ?? "",
    kind: episodeKind(r.kind),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

const EPISODE_COLS = "id, project_id, title, status, input_mode, input, script, target_seconds, tier, look, aspect, plan, estimate_credits, summary, kind, created_at, updated_at";

/** `studio_presets` rows (global, not per user): they only hide or reorder the presets in code (D7). */
export async function presetRows(d1: D1Database): Promise<{ slug: string; active: number; sort: number }[]> {
  const { results } = await d1.prepare("SELECT slug, active, sort FROM studio_presets").all<{ slug: string; active: number; sort: number }>();
  return results;
}

export async function hiddenPresets(d1: D1Database): Promise<Set<string>> {
  return new Set((await presetRows(d1)).filter((r) => !r.active).map((r) => r.slug));
}

/** The preset a project started from, if any (R2b · B3: "Make another"). */
export async function projectPreset(d1: D1Database, userId: string, projectId: string): Promise<string | null> {
  const row = await d1.prepare("SELECT source_preset FROM studio_projects WHERE id = ? AND user_id = ?").bind(projectId, userId).first<{ source_preset: string | null }>();
  return row?.source_preset ?? null;
}

/** A new project and its first episode, status "draft" (the planner runs next). */
export async function createEpisode(d1: D1Database, userId: string, brief: CreateBrief, opts: { lab?: string } = {}): Promise<string> {
  const db = userDb(d1, userId);
  const rows = rowsForBrief(brief, opts);
  const project = await db.projects.create(rows.project);
  try {
    const episode = await db.episodes.create({ ...rows.episode, projectId: project.id });
    return episode.id;
  } catch (err) {
    await db.projects.remove(project.id).catch(() => {});
    throw err;
  }
}

export async function loadEpisode(d1: D1Database, userId: string, id: string): Promise<MakeEpisode | null> {
  const row = await d1.prepare(`SELECT ${EPISODE_COLS} FROM studio_episodes WHERE id = ? AND user_id = ?`).bind(id, userId).first<EpisodeRow>();
  return row ? toEpisode(row) : null;
}

/** Newest first, for the Library's Studio row and the lab. R7: a long video's chapters are hidden; its cut stands for it. */
export async function listEpisodes(d1: D1Database, userId: string, limit = 24): Promise<MakeEpisode[]> {
  const { results } = await d1.prepare(`SELECT ${EPISODE_COLS} FROM studio_episodes WHERE user_id = ? AND ${LISTED} ORDER BY created_at DESC LIMIT ?`).bind(userId, limit).all<EpisodeRow>();
  return results.map(toEpisode);
}

/** Each shot with its selected clip, if any. */
export async function loadShots(d1: D1Database, userId: string, episodeId: string): Promise<ShotRow[]> {
  const { results } = await d1
    .prepare(
      `SELECT s.position, s.beat_id, s.status, s.error, v.r2_key FROM studio_shots s
       LEFT JOIN studio_shot_versions v ON v.shot_id = s.id AND v.user_id = s.user_id AND v.selected = 1
       WHERE s.episode_id = ? AND s.user_id = ? ORDER BY s.position`,
    )
    .bind(episodeId, userId)
    .all<ShotRow>();
  return results;
}

/** Beats whose clip is made and still matches the plan (the engine keeps these on the next run). */
export function readyBeats(plan: EpisodePlan, shots: ShotRow[]): string[] {
  return plan.beats.filter((b, i) => b.source === "ai_video" && shots.some((s) => s.position === i && s.beat_id === b.id && s.status === "ready")).map((b) => b.id);
}

export function nextRunCredits(plan: EpisodePlan, shots: ShotRow[], mediaBaseUrl: string): number {
  return pendingCredits(plan, readyBeats(plan, shots), mediaBaseUrl);
}

/** The newest run that got as far as holding credits (its assembly row). */
export async function latestRun(d1: D1Database, userId: string, episodeId: string): Promise<RenderRow | null> {
  return d1
    .prepare("SELECT id, kind, status, error, r2_key, created_at, finished_at FROM renders WHERE episode_id = ? AND user_id = ? AND kind = 'episode' ORDER BY created_at DESC, id DESC LIMIT 1")
    .bind(episodeId, userId)
    .first<RenderRow>();
}

/** The newest finished video. */
export async function latestOutput(d1: D1Database, userId: string, episodeId: string): Promise<RenderRow | null> {
  return d1
    .prepare(
      "SELECT id, kind, status, error, r2_key, created_at, finished_at FROM renders WHERE episode_id = ? AND user_id = ? AND kind = 'episode' AND status = 'succeeded' AND r2_key IS NOT NULL ORDER BY finished_at DESC, id DESC LIMIT 1",
    )
    .bind(episodeId, userId)
    .first<RenderRow>();
}

export async function runRows(d1: D1Database, userId: string, episodeId: string, runId: string): Promise<RenderRow[]> {
  const { results } = await d1
    .prepare("SELECT id, kind, status, error, r2_key, created_at, finished_at FROM renders WHERE episode_id = ? AND user_id = ? AND id LIKE ? ORDER BY created_at, id")
    .bind(episodeId, userId, `${episodeId}:${runId}:%`)
    .all<RenderRow>();
  return results.filter((r) => runOf(r.id) === runId);
}

/** What a run cost us (provider spend), and the credits it charged. */
export async function runTotals(d1: D1Database, userId: string, episodeId: string, runId: string): Promise<{ usd: number; credits: number }> {
  const [cost, credits] = await Promise.all([
    d1
      .prepare("SELECT COALESCE(SUM(cost_usd), 0) AS usd FROM render_jobs WHERE user_id = ? AND render_id LIKE ? AND status = 'succeeded'")
      .bind(userId, `${episodeId}:${runId}:%`)
      .first<{ usd: number }>(),
    d1
      .prepare("SELECT COALESCE(SUM(credits_charged), 0) AS credits FROM renders WHERE user_id = ? AND episode_id = ? AND id LIKE ?")
      .bind(userId, episodeId, `${episodeId}:${runId}:%`)
      .first<{ credits: number }>(),
  ]);
  return { usd: Math.round((cost?.usd ?? 0) * 10_000) / 10_000, credits: credits?.credits ?? 0 };
}

/**
 * Saves an edited plan and its estimate, and marks the beats to make again
 * (their shot goes back to "planned", so the next run renders them). Refused
 * while the episode renders.
 */
export async function savePlan(d1: D1Database, userId: string, episodeId: string, plan: EpisodePlan, estimate: number, remake: string[]): Promise<boolean> {
  const at = new Date().toISOString();
  const saved = await d1
    .prepare(
      "UPDATE studio_episodes SET plan = ?, title = ?, estimate_credits = ?, status = CASE WHEN status = 'draft' THEN 'planned' ELSE status END, updated_at = ? WHERE id = ? AND user_id = ? AND status <> 'rendering'",
    )
    .bind(JSON.stringify(plan), plan.title.slice(0, 120), estimate, at, episodeId, userId)
    .run();
  if (!saved.meta.changes) return false;
  await remakeBeats(d1, userId, episodeId, remake);
  return true;
}

/** Shots for these beats go back to "planned": the next run makes them again. */
export async function remakeBeats(d1: D1Database, userId: string, episodeId: string, beatIds: string[]): Promise<void> {
  if (!beatIds.length) return;
  const at = new Date().toISOString();
  await d1.batch(
    beatIds.map((b) =>
      d1.prepare("UPDATE studio_shots SET status = 'planned', error = NULL, updated_at = ? WHERE episode_id = ? AND user_id = ? AND beat_id = ? AND status <> 'rendering'").bind(at, episodeId, userId, b),
    ),
  );
}

/** "rendering" → this status, when the engine is done with a run but the episode wasn't updated (a run that crashed). */
export async function settleStuck(d1: D1Database, userId: string, episodeId: string, status: "failed" | "planned" | "ready"): Promise<void> {
  await d1.prepare("UPDATE studio_episodes SET status = ?, updated_at = ? WHERE id = ? AND user_id = ? AND status = 'rendering'").bind(status, new Date().toISOString(), episodeId, userId).run();
}

/** Marks the episode rendering before the engine starts, so a second click can't start a second run. */
export async function claimRender(d1: D1Database, userId: string, episodeId: string): Promise<boolean> {
  const res = await d1
    .prepare("UPDATE studio_episodes SET status = 'rendering', updated_at = ? WHERE id = ? AND user_id = ? AND status IN ('planned', 'ready', 'failed')")
    .bind(new Date().toISOString(), episodeId, userId)
    .run();
  return res.meta.changes > 0;
}

/** Sets the plan's cast photos from the Create box images, right after planning. */
export async function savePlanOnly(d1: D1Database, userId: string, episodeId: string, plan: EpisodePlan): Promise<void> {
  await d1.prepare("UPDATE studio_episodes SET plan = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(JSON.stringify(plan), new Date().toISOString(), episodeId, userId).run();
}

export type FinishedEpisode = { id: string; title: string; aspect: string; created_at: string; r2_key: string; duration_s: number | null };

const FINISHED = `SELECT e.id, e.title, e.aspect, e.created_at, r.r2_key, r.duration_s FROM studio_episodes e
  JOIN renders r ON r.id = (
    SELECT id FROM renders WHERE episode_id = e.id AND user_id = e.user_id AND kind = 'episode' AND status = 'succeeded' AND r2_key IS NOT NULL
    ORDER BY finished_at DESC, id DESC LIMIT 1)
  WHERE e.user_id = ? AND e.${LISTED}`;

/** Episodes with a finished video, newest first (Schedule, Library). */
export async function finishedEpisodes(d1: D1Database, userId: string, limit = 60): Promise<FinishedEpisode[]> {
  const { results } = await d1.prepare(`${FINISHED} ORDER BY e.created_at DESC LIMIT ?`).bind(userId, limit).all<FinishedEpisode>();
  return results;
}

export async function finishedEpisode(d1: D1Database, userId: string, id: string): Promise<FinishedEpisode | null> {
  return d1.prepare(`${FINISHED} AND e.id = ?`).bind(userId, id).first<FinishedEpisode>();
}

export type LabEpisode = MakeEpisode & { lab: string; totals: { usd: number; credits: number } | null; runSeconds: number | null; output: string | null };

/** Lab comparisons (one episode per tier, same idea), newest group first. */
export async function labEpisodes(d1: D1Database, userId: string, groups = 8): Promise<LabEpisode[]> {
  const { results } = await d1
    .prepare(
      `SELECT ${EPISODE_COLS.split(", ").map((c) => `e.${c}`).join(", ")}, json_extract(p.style_lock, '$.lab') AS lab
       FROM studio_episodes e JOIN studio_projects p ON p.id = e.project_id AND p.user_id = e.user_id
       WHERE e.user_id = ? AND json_extract(p.style_lock, '$.lab') IN (
         SELECT DISTINCT json_extract(p2.style_lock, '$.lab') FROM studio_projects p2
         WHERE p2.user_id = ? AND json_extract(p2.style_lock, '$.lab') IS NOT NULL ORDER BY p2.created_at DESC LIMIT ?)
       ORDER BY e.created_at DESC`,
    )
    .bind(userId, userId, groups)
    .all<EpisodeRow & { lab: string }>();
  return Promise.all(
    results.map(async (r) => {
      const [run, out] = await Promise.all([latestRun(d1, userId, r.id), latestOutput(d1, userId, r.id)]);
      const runId = run ? runOf(run.id) : null;
      return {
        ...toEpisode(r),
        lab: r.lab,
        totals: runId ? await runTotals(d1, userId, r.id, runId) : null,
        runSeconds: run?.finished_at ? Math.round((Date.parse(run.finished_at) - Date.parse(run.created_at)) / 1000) : null,
        output: out?.r2_key ?? null,
      };
    }),
  );
}

/**
 * Series (R3 · C4–C6): Make it a series, the series workspace, writing the
 * next episode, the bible and the release plan. Every statement carries
 * user_id. A series is a project with format 'series'; its episodes are
 * the project's episodes in number order (episode 1 is the video it was
 * made from). Settings that stay the same for every episode live in the
 * project's style_lock: `episodeSeconds`, `cast` (saved characters),
 * `previouslyOn` (C6), next to the format and look.
 */
import { parseEpisodePlan, type EpisodePlan } from "@/lib/engine/plan";
import { nextSlots, parseBible, parseReleasePlan, type ReleasePlan, type SeriesBible } from "@/lib/engine/series";
import { saveFromVideo } from "./characters";
import { MAX_INPUT_CHARS } from "./make";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const parse = (s: string | null | undefined): unknown => {
  try {
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
};
const planOf = (s: string | null | undefined): EpisodePlan | null => {
  try {
    return parseEpisodePlan(parse(s));
  } catch {
    return null;
  }
};

export const SERIES_TITLE_MAX = 80;
export const DIRECTION_MAX = MAX_INPUT_CHARS.idea;
/** Episode lengths offered in the setup sheet (seconds). */
export const EPISODE_LENGTHS = [15, 30, 60, 90] as const;

type SourceRow = { id: string; project_id: string; title: string; status: string; plan: string; target_seconds: number; aspect: string; format: string; style_lock: string; project_title: string };

async function sourceEpisode(d1: D1Database, userId: string, episodeId: string): Promise<SourceRow | null> {
  return d1
    .prepare(
      `SELECT e.id, e.project_id, e.title, e.status, e.plan, e.target_seconds, e.aspect, p.format, p.style_lock, p.title AS project_title
       FROM studio_episodes e JOIN studio_projects p ON p.id = e.project_id AND p.user_id = e.user_id
       WHERE e.id = ? AND e.user_id = ?`,
    )
    .bind(episodeId, userId)
    .first<SourceRow>();
}

export type SeriesSetup = {
  episodeId: string;
  title: string;
  episodeSeconds: number;
  aspect: string;
  cast: { id: string; name: string }[];
  release: ReleasePlan;
  /** Already a series: the sheet links to it instead. */
  seriesId: string | null;
};

/** The setup sheet, filled in from the finished video (C4). */
export async function seriesSetup(d1: D1Database, userId: string, episodeId: string): Promise<{ ok: true; setup: SeriesSetup } | { ok: false; error: string }> {
  const ep = await sourceEpisode(d1, userId, episodeId);
  if (!ep) return { ok: false, error: "Video not found." };
  const plan = planOf(ep.plan);
  if (!plan) return { ok: false, error: "This video has no plan yet." };
  const lengths = [...EPISODE_LENGTHS] as number[];
  const episodeSeconds = lengths.reduce((best, s) => (Math.abs(s - ep.target_seconds) < Math.abs(best - ep.target_seconds) ? s : best), 30);
  return {
    ok: true,
    setup: {
      episodeId,
      title: (plan.title || ep.title || "My series").slice(0, SERIES_TITLE_MAX),
      episodeSeconds,
      aspect: ep.aspect,
      cast: plan.cast.map((c) => ({ id: c.id, name: c.name })),
      release: parseReleasePlan({ cadence: "weekly" }),
      seriesId: ep.format === "series" ? ep.project_id : null,
    },
  };
}

export type MakeSeriesInput = { title: unknown; episodeSeconds: unknown; release: unknown; previouslyOn?: unknown };

/** The setup sheet's fields, checked. */
export function checkSeriesInput(raw: MakeSeriesInput): { ok: true; title: string; episodeSeconds: number; release: ReleasePlan; previouslyOn: boolean } | { ok: false; error: string } {
  const title = typeof raw.title === "string" ? raw.title.replace(/\s+/g, " ").trim() : "";
  if (!title) return { ok: false, error: "Give your series a title." };
  if (title.length > SERIES_TITLE_MAX) return { ok: false, error: `Keep the title under ${SERIES_TITLE_MAX} characters.` };
  const episodeSeconds = Number(raw.episodeSeconds);
  if (!(EPISODE_LENGTHS as readonly number[]).includes(episodeSeconds)) return { ok: false, error: "Pick an episode length." };
  return { ok: true, title, episodeSeconds, release: parseReleasePlan(raw.release), previouslyOn: raw.previouslyOn === true };
}

/**
 * Make it a series (C4): the project becomes format 'series' and the video
 * episode 1. Its cast is saved to the library (D13, as if each had been
 * saved by hand) and locked for the series; the bible draft (D14) and the
 * release plan (D15) are stored. Doing it again returns the same series.
 */
export async function makeSeries(
  d1: D1Database,
  userId: string,
  episodeId: string,
  input: { title: string; episodeSeconds: number; release: ReleasePlan; previouslyOn: boolean; bible: SeriesBible; summary: string },
  now = new Date(),
): Promise<{ ok: true; seriesId: string; savedCast: string[] } | { ok: false; error: string }> {
  const ep = await sourceEpisode(d1, userId, episodeId);
  if (!ep) return { ok: false, error: "Video not found." };
  if (ep.format === "series") return { ok: true, seriesId: ep.project_id, savedCast: [] };
  if (ep.status !== "ready") return { ok: false, error: "Finish the video first, then make it a series." };
  const plan = planOf(ep.plan);
  if (!plan) return { ok: false, error: "This video has no plan yet." };
  const others = await d1.prepare("SELECT COUNT(*) AS n FROM studio_episodes WHERE project_id = ? AND user_id = ? AND id <> ?").bind(ep.project_id, userId, episodeId).first<{ n: number }>();
  if (others?.n) return { ok: false, error: "This video already belongs to a project with other episodes." };
  const at = now.toISOString();

  // The cast goes into the library; episode 1's plan remembers who is who.
  const saved: { castId: string; savedId: string }[] = [];
  for (const c of plan.cast) {
    const r = await saveFromVideo(d1, userId, episodeId, c.id, now);
    if (r.ok) saved.push({ castId: c.id, savedId: r.id });
  }
  const nextPlan: EpisodePlan = { ...plan, cast: plan.cast.map((c) => ({ ...c, ...(saved.find((s) => s.castId === c.id) ? { savedId: saved.find((s) => s.castId === c.id)!.savedId } : {}) })) };

  const lock = isObj(parse(ep.style_lock)) ? (parse(ep.style_lock) as Obj) : {};
  const castIds = [...new Set([...(Array.isArray(lock.cast) ? (lock.cast as string[]) : []), ...saved.map((s) => s.savedId)])];
  const styleLock = { ...lock, format: "episode", episodeSeconds: input.episodeSeconds, cast: castIds, ...(input.previouslyOn ? { previouslyOn: true } : {}) };
  const slot = nextSlots(input.release, now, 1)[0] ?? null;
  const bible = parseBible(input.bible);
  await d1.batch([
    d1.prepare("UPDATE studio_projects SET format = 'series', title = ?, style_lock = ?, status = 'active', updated_at = ? WHERE id = ? AND user_id = ?").bind(input.title, JSON.stringify(styleLock), at, ep.project_id, userId),
    d1.prepare("UPDATE studio_episodes SET plan = ?, summary = CASE WHEN summary = '' THEN ? ELSE summary END, updated_at = ? WHERE id = ? AND user_id = ?").bind(JSON.stringify(nextPlan), input.summary.slice(0, 800), at, episodeId, userId),
    d1
      .prepare(
        `INSERT INTO studio_series_bible (id, user_id, project_id, characters, world, plot_so_far, open_threads, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
         ON CONFLICT (project_id) DO UPDATE SET characters = excluded.characters, world = excluded.world, plot_so_far = excluded.plot_so_far, open_threads = excluded.open_threads, version = studio_series_bible.version + 1, updated_at = excluded.updated_at`,
      )
      .bind(crypto.randomUUID(), userId, ep.project_id, JSON.stringify(bible.characters), JSON.stringify(bible.world), bible.plotSoFar, JSON.stringify(bible.openThreads), at),
    releaseUpsert(d1, userId, ep.project_id, input.release, slot, at),
  ]);
  return { ok: true, seriesId: ep.project_id, savedCast: saved.map((s) => s.savedId) };
}

function releaseUpsert(d1: D1Database, userId: string, projectId: string, r: ReleasePlan, slot: Date | null, at: string) {
  return d1
    .prepare(
      `INSERT INTO studio_release_plan (id, user_id, project_id, cadence, time_local, timezone, platforms, next_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (project_id) DO UPDATE SET cadence = excluded.cadence, time_local = excluded.time_local, timezone = excluded.timezone, platforms = excluded.platforms, next_at = excluded.next_at, updated_at = excluded.updated_at`,
    )
    .bind(crypto.randomUUID(), userId, projectId, r.cadence, r.timeLocal, r.timezone, JSON.stringify(r.platforms), slot?.toISOString() ?? null, at);
}

// ------------------------------------------------------------------ workspace
export type SeriesCard = { id: string; title: string; episodes: number; ready: number; updatedAt: string; coverKey: string | null; aspect: string };

/** `/series`: the user's series, last touched first, with the newest finished episode as the cover. */
export async function listSeries(d1: D1Database, userId: string): Promise<SeriesCard[]> {
  const { results } = await d1
    .prepare(
      `SELECT p.id, p.title, p.aspect, p.updated_at,
              (SELECT COUNT(*) FROM studio_episodes e WHERE e.project_id = p.id AND e.user_id = p.user_id AND e.kind = 'episode') AS episodes,
              (SELECT COUNT(*) FROM studio_episodes e WHERE e.project_id = p.id AND e.user_id = p.user_id AND e.kind = 'episode' AND e.status = 'ready') AS ready,
              (SELECT r.r2_key FROM renders r JOIN studio_episodes e ON e.id = r.episode_id
                 WHERE e.project_id = p.id AND e.kind = 'episode' AND r.user_id = p.user_id AND r.kind = 'episode' AND r.status = 'succeeded' AND r.r2_key IS NOT NULL
                 ORDER BY e.number DESC, r.finished_at DESC LIMIT 1) AS cover
       FROM studio_projects p WHERE p.user_id = ? AND p.format = 'series' AND p.status <> 'archived' ORDER BY p.updated_at DESC`,
    )
    .bind(userId)
    .all<{ id: string; title: string; aspect: string; updated_at: string; episodes: number; ready: number; cover: string | null }>();
  return results.map((r) => ({ id: r.id, title: r.title || "Untitled series", episodes: r.episodes, ready: r.ready, updatedAt: r.updated_at, coverKey: r.cover, aspect: r.aspect }));
}

export type SeriesEpisode = { id: string; number: number; title: string; status: string; summary: string; outputKey: string | null; scheduledAt: string | null };
export type SeriesView = {
  id: string;
  title: string;
  aspect: string;
  episodeSeconds: number;
  look: string;
  tier: string;
  previouslyOn: boolean;
  castIds: string[];
  episodes: SeriesEpisode[];
  bible: SeriesBible & { version: number };
  release: ReleasePlan & { nextAt: string | null };
  /** R4 (W2): the public series page. */
  share: { slug: string | null; shared: boolean; idea: boolean };
};

export async function loadSeries(d1: D1Database, userId: string, projectId: string): Promise<SeriesView | null> {
  const p = await d1
    .prepare("SELECT id, title, aspect, style_lock, share_slug, shared FROM studio_projects WHERE id = ? AND user_id = ? AND format = 'series'")
    .bind(projectId, userId)
    .first<{ id: string; title: string; aspect: string; style_lock: string; share_slug: string | null; shared: number }>();
  if (!p) return null;
  const lock = isObj(parse(p.style_lock)) ? (parse(p.style_lock) as Obj) : {};
  const [{ results: eps }, bible, release] = await Promise.all([
    d1
      .prepare(
        `SELECT e.id, e.number, e.title, e.status, e.summary, e.tier, e.look, e.target_seconds,
                (SELECT r.r2_key FROM renders r WHERE r.episode_id = e.id AND r.user_id = e.user_id AND r.kind = 'episode' AND r.status = 'succeeded' AND r.r2_key IS NOT NULL ORDER BY r.finished_at DESC LIMIT 1) AS output,
                (SELECT MIN(s.scheduled_at) FROM scheduled_posts s WHERE s.episode_id = e.id AND s.user_id = e.user_id AND s.status NOT IN ('cancelled', 'failed')) AS scheduled_at
         FROM studio_episodes e WHERE e.project_id = ? AND e.user_id = ? AND e.kind = 'episode' ORDER BY e.number`,
      )
      .bind(projectId, userId)
      .all<{ id: string; number: number; title: string; status: string; summary: string; tier: string; look: string; target_seconds: number; output: string | null; scheduled_at: string | null }>(),
    d1.prepare("SELECT characters, world, plot_so_far, open_threads, version FROM studio_series_bible WHERE project_id = ? AND user_id = ?").bind(projectId, userId).first<{ characters: string; world: string; plot_so_far: string; open_threads: string; version: number }>(),
    d1.prepare("SELECT cadence, time_local, timezone, platforms, next_at FROM studio_release_plan WHERE project_id = ? AND user_id = ?").bind(projectId, userId).first<{ cadence: string; time_local: string; timezone: string; platforms: string; next_at: string | null }>(),
  ]);
  const first = eps[0];
  const rp = parseReleasePlan(release ? { cadence: release.cadence, timeLocal: release.time_local, timezone: release.timezone, platforms: parse(release.platforms), weekday: weeklyDay(release.next_at, release.timezone) } : {});
  return {
    id: p.id,
    title: p.title || "Untitled series",
    aspect: p.aspect,
    episodeSeconds: typeof lock.episodeSeconds === "number" ? lock.episodeSeconds : (first?.target_seconds ?? 30),
    look: first?.look ?? "auto",
    tier: first?.tier ?? "better",
    previouslyOn: lock.previouslyOn === true,
    castIds: Array.isArray(lock.cast) ? (lock.cast as unknown[]).filter((x): x is string => typeof x === "string") : [],
    episodes: eps.map((e) => ({ id: e.id, number: e.number, title: e.title, status: e.status, summary: e.summary, outputKey: e.output, scheduledAt: e.scheduled_at })),
    bible: { ...parseBible(bible ? { characters: parse(bible.characters), world: parse(bible.world), plotSoFar: bible.plot_so_far, openThreads: parse(bible.open_threads) } : {}), version: bible?.version ?? 0 },
    release: { ...rp, nextAt: release?.next_at ?? null },
    share: { slug: p.share_slug ?? null, shared: Boolean(p.shared), idea: false },
  };
}

/** A weekly plan's day: the weekday of its next slot, in its own time zone. */
function weeklyDay(nextAt: string | null, timezone: string): number | undefined {
  if (!nextAt) return undefined;
  const day = new Intl.DateTimeFormat("en-US", { timeZone: timezone, weekday: "short" }).format(new Date(nextAt));
  const i = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(day);
  return i >= 0 ? i : undefined;
}

/** The Bible tab's edits. The version goes up with every save. */
export async function saveBible(d1: D1Database, userId: string, projectId: string, raw: unknown, now = new Date()): Promise<boolean> {
  const b = parseBible(raw);
  const r = await d1
    .prepare("UPDATE studio_series_bible SET characters = ?, world = ?, plot_so_far = ?, open_threads = ?, version = version + 1, updated_at = ? WHERE project_id = ? AND user_id = ?")
    .bind(JSON.stringify(b.characters), JSON.stringify(b.world), b.plotSoFar, JSON.stringify(b.openThreads), now.toISOString(), projectId, userId)
    .run();
  return r.meta.changes > 0;
}

/** The Schedule tab: cadence, time, time zone, platforms. The next slot is worked out again. */
export async function saveReleasePlan(d1: D1Database, userId: string, projectId: string, raw: unknown, now = new Date()): Promise<{ ok: true; release: ReleasePlan; nextAt: string | null } | { ok: false; error: string }> {
  const owned = await d1.prepare("SELECT id FROM studio_projects WHERE id = ? AND user_id = ? AND format = 'series'").bind(projectId, userId).first();
  if (!owned) return { ok: false, error: "Series not found." };
  const release = parseReleasePlan(raw);
  const slot = nextSlots(release, now, 1, await takenSlots(d1, userId, projectId))[0] ?? null;
  await releaseUpsert(d1, userId, projectId, release, slot, now.toISOString()).run();
  return { ok: true, release, nextAt: slot?.toISOString() ?? null };
}

/** The series' posts already scheduled (so the next slot is a free one). */
async function takenSlots(d1: D1Database, userId: string, projectId: string): Promise<Date[]> {
  const { results } = await d1
    .prepare(
      `SELECT s.scheduled_at FROM scheduled_posts s JOIN studio_episodes e ON e.id = s.episode_id AND e.user_id = s.user_id
       WHERE e.project_id = ? AND s.user_id = ? AND s.status NOT IN ('cancelled', 'failed')`,
    )
    .bind(projectId, userId)
    .all<{ scheduled_at: string }>();
  return results.map((r) => new Date(r.scheduled_at)).filter((d) => !Number.isNaN(d.getTime()));
}

/** The next free release slot and the series' platforms, for an episode's Schedule button. */
export async function nextReleaseSlot(d1: D1Database, userId: string, projectId: string, now = new Date()): Promise<{ at: Date; timezone: string; platforms: string[] } | null> {
  const s = await loadSeries(d1, userId, projectId);
  if (!s) return null;
  const at = nextSlots(s.release, now, 1, await takenSlots(d1, userId, projectId))[0];
  return at ? { at, timezone: s.release.timezone, platforms: s.release.platforms } : null;
}

/** The "Previously on…" switch (C6). */
export async function setPreviouslyOn(d1: D1Database, userId: string, projectId: string, on: boolean, now = new Date()): Promise<boolean> {
  const r = await d1
    .prepare("UPDATE studio_projects SET style_lock = json_set(style_lock, '$.previouslyOn', json(?)), updated_at = ? WHERE id = ? AND user_id = ? AND format = 'series'")
    .bind(on ? "true" : "false", now.toISOString(), projectId, userId)
    .run();
  return r.meta.changes > 0;
}

/**
 * Write episode N (C5): a new episode with the series' settings (length,
 * look, tier, captions, shape from episode 1; cast, voices and music from
 * the project). The user's direction is optional. The Make page plans it,
 * with the bible and the last episode (lib/engine/plan-episode).
 */
export async function writeEpisode(d1: D1Database, userId: string, projectId: string, direction: unknown, now = new Date()): Promise<{ ok: true; id: string; number: number } | { ok: false; error: string }> {
  const s = await loadSeries(d1, userId, projectId);
  if (!s) return { ok: false, error: "Series not found." };
  const text = typeof direction === "string" ? direction.trim() : "";
  if (text.length > DIRECTION_MAX) return { ok: false, error: `Keep it under ${DIRECTION_MAX.toLocaleString("en-US")} characters.` };
  const last = s.episodes[s.episodes.length - 1];
  if (last && last.status !== "ready") return { ok: false, error: `Finish episode ${last.number} first.` };
  const first = await d1.prepare("SELECT tier, look, caption_style, aspect, language FROM studio_episodes WHERE project_id = ? AND user_id = ? AND kind = 'episode' ORDER BY number LIMIT 1").bind(projectId, userId).first<{ tier: string; look: string; caption_style: string; aspect: string; language: string }>();
  const number = (last?.number ?? 0) + 1;
  const id = crypto.randomUUID();
  const at = now.toISOString();
  const input = text || `Episode ${number} of "${s.title}": continue the story from where the last episode ended.`;
  await d1.batch([
    d1
      .prepare(
        `INSERT INTO studio_episodes (id, user_id, project_id, number, title, input_mode, input, script, target_seconds, status, tier, look, aspect, language, caption_style, created_at, updated_at)
         VALUES (?, ?, ?, ?, '', 'idea', ?, '{}', ?, 'draft', ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(id, userId, projectId, number, input, s.episodeSeconds, first?.tier ?? s.tier, first?.look ?? s.look, first?.aspect ?? s.aspect, first?.language ?? "en", first?.caption_style ?? "auto", at, at),
    d1.prepare("UPDATE studio_projects SET updated_at = ? WHERE id = ? AND user_id = ?").bind(at, projectId, userId),
  ]);
  return { ok: true, id, number };
}

/** The episode's series, when it is in one (Make page: the Schedule button and the series link). */
export async function episodeSeries(d1: D1Database, userId: string, episodeId: string): Promise<{ id: string; title: string; number: number } | null> {
  return d1
    .prepare("SELECT p.id, p.title, e.number FROM studio_episodes e JOIN studio_projects p ON p.id = e.project_id AND p.user_id = e.user_id WHERE e.id = ? AND e.user_id = ? AND p.format = 'series'")
    .bind(episodeId, userId)
    .first<{ id: string; title: string; number: number }>();
}

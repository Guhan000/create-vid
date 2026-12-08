/**
 * Public watch pages and sharing (R4 · W1–W3).
 *
 * The reads here are the only Studio reads not scoped by user_id: a visitor
 * has no account. Each one finds a row by its share slug AND `shared = 1`, so
 * an unshared or unknown slug reads as nothing (the page 404s). What they
 * return is the public shape only: no user id, email, credits, plan or
 * prompt. The idea (the episode's input) leaves only through remixSeed, and
 * only when the owner ticked Share my idea (W-D3).
 *
 * The writes (W2) are scoped by user_id like every other Studio write.
 */
import { lengthSeconds, STUDIO_ASPECTS, STUDIO_CAPTIONS, STUDIO_FORMATS, STUDIO_LENGTHS, STUDIO_LOOKS, STUDIO_TIERS, STUDIO_VISUALS } from "./catalog";
import type { StudioAspect, StudioCaption, StudioFormat, StudioLength, StudioLook, StudioTier, StudioVisuals } from "./catalog";
import { frameUrl } from "./frames";
import { r2PublicUrl } from "./media";
import { presetById, presetChoices } from "./presets";

/** W-D2: the watch pages stay out of search engines. Flip this to open them later. */
export const WATCH_INDEXABLE = false;

/** W-D1: 10 characters of base62, random and unguessable (about 59 bits). */
export const SHARE_SLUG = /^[0-9A-Za-z]{10}$/;
const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

export function newShareSlug(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  let out = "";
  // Rejection sampling keeps every character equally likely (248 = 4 × 62).
  while (out.length < 10) {
    for (const b of random(16)) {
      if (b < 248 && out.length < 10) out += BASE62[b % 62];
    }
  }
  return out;
}

// ------------------------------------------------------------------ reads

export type WatchVideo = {
  slug: string;
  title: string;
  videoUrl: string;
  poster: string | null;
  aspect: string;
  /** The series page, when this video is an episode of a shared series. */
  series: { slug: string; title: string } | null;
};

export type WatchSeries = {
  slug: string;
  title: string;
  aspect: string;
  episodes: { number: number; title: string; videoUrl: string; poster: string | null }[];
};

const OUTPUT_SQL = "SELECT r2_key FROM renders r WHERE r.episode_id = e.id AND r.user_id = e.user_id AND r.kind = 'episode' AND r.status = 'succeeded' AND r.r2_key IS NOT NULL ORDER BY r.finished_at DESC, r.id DESC LIMIT 1";

/** A frame from about a second in: the poster. */
export const posterFor = (videoUrl: string) => frameUrl(videoUrl, 1, 720);
/** The link preview (W-D2): the same frame, cut to 1200 × 630. */
export const previewFor = (videoUrl: string) => frameUrl(videoUrl, 1, 1200, 630);

const titleOr = (t: string | null | undefined, fallback: string) => (t ?? "").trim() || fallback;

/** A shared video by its slug, or null (unknown, not shared, or no finished video yet). */
export async function sharedVideo(d1: D1Database, slug: string): Promise<WatchVideo | null> {
  if (!SHARE_SLUG.test(slug)) return null;
  const row = await d1
    .prepare(
      `SELECT e.title, e.aspect, (${OUTPUT_SQL}) AS r2_key, p.format, p.title AS series_title, p.shared AS series_shared, p.share_slug AS series_slug
       FROM studio_episodes e JOIN studio_projects p ON p.id = e.project_id AND p.user_id = e.user_id
       WHERE e.share_slug = ? AND e.shared = 1 AND e.kind <> 'chapter'`,
    )
    .bind(slug)
    .first<{ title: string; aspect: string; r2_key: string | null; format: string; series_title: string; series_shared: number; series_slug: string | null }>();
  const videoUrl = r2PublicUrl(row?.r2_key ?? null);
  if (!row || !videoUrl) return null;
  const series = row.format === "series" && row.series_shared && row.series_slug ? { slug: row.series_slug, title: titleOr(row.series_title, "The series") } : null;
  return { slug, title: titleOr(row.title, "A CreatVid video"), videoUrl, poster: posterFor(videoUrl), aspect: row.aspect, series };
}

/** A shared series by its slug, with its finished episodes in order, or null (also when none is finished yet). */
export async function sharedSeries(d1: D1Database, slug: string): Promise<WatchSeries | null> {
  if (!SHARE_SLUG.test(slug)) return null;
  const project = await d1
    .prepare("SELECT id, user_id, title, aspect FROM studio_projects WHERE share_slug = ? AND shared = 1 AND format = 'series'")
    .bind(slug)
    .first<{ id: string; user_id: string; title: string; aspect: string }>();
  if (!project) return null;
  const { results } = await d1
    .prepare(`SELECT e.number, e.title, (${OUTPUT_SQL}) AS r2_key FROM studio_episodes e WHERE e.project_id = ? AND e.user_id = ? AND e.kind = 'episode' ORDER BY e.number`)
    .bind(project.id, project.user_id)
    .all<{ number: number; title: string; r2_key: string | null }>();
  const episodes = results.flatMap((r) => {
    const videoUrl = r2PublicUrl(r.r2_key);
    return videoUrl ? [{ number: r.number, title: titleOr(r.title, `Episode ${r.number}`), videoUrl, poster: posterFor(videoUrl) }] : [];
  });
  if (!episodes.length) return null;
  return { slug, title: titleOr(project.title, episodes[0].title), aspect: project.aspect, episodes };
}

// ------------------------------------------------------------------ remix (W3)

/** What "Make one like this" fills in: the settings and preset, and the idea only when it was shared. */
export type RemixSeed = {
  format: StudioFormat;
  look: StudioLook;
  length: StudioLength;
  aspect: StudioAspect;
  tier: StudioTier;
  music: boolean;
  captionStyle: StudioCaption;
  visuals: StudioVisuals;
  preset: { id: string; choices: Record<string, string> } | null;
  idea: { mode: "idea" | "script"; text: string } | null;
};

type SeedRow = { input_mode: string; input: string; share_idea: number; target_seconds: number; tier: string; look: string; aspect: string; caption_style: string; style_lock: string; format: string };

const pick = <T extends string>(list: readonly { id: string }[], v: unknown, fallback: T): T => (typeof v === "string" && list.some((x) => x.id === v) ? (v as T) : fallback);

/** The length pill closest to the video's target (anything over 90 s is the long one). */
export function lengthFor(seconds: number): StudioLength {
  const short = STUDIO_LENGTHS.filter((l) => l.id !== "long");
  if (!Number.isFinite(seconds) || seconds <= 0) return "30";
  if (seconds > lengthSeconds("90")) return "long";
  return short.reduce((best, l) => (Math.abs(Number(l.id) - seconds) < Math.abs(Number(best.id) - seconds) ? l : best), short[0]).id;
}

/** Pure: a stored episode and project → the seed. Unknown values fall back to the Create box defaults. */
export function seedFrom(row: SeedRow, opts: { series?: boolean } = {}): RemixSeed {
  let lock: Record<string, unknown> = {};
  try {
    const raw = JSON.parse(row.style_lock || "{}");
    if (raw && typeof raw === "object" && !Array.isArray(raw)) lock = raw as Record<string, unknown>;
  } catch {
    lock = {};
  }
  const p = lock.preset as { id?: unknown; choices?: unknown } | undefined;
  const known = p ? presetById(p.id) : undefined;
  // Only the preset's own chip picks (never a photo or anything else stored beside them).
  const preset = known ? { id: known.id, choices: presetChoices(known, p?.choices && typeof p.choices === "object" ? (p.choices as Record<string, unknown>) : {}) } : null;
  const format = opts.series || row.format === "series" ? "episode" : pick<StudioFormat>(STUDIO_FORMATS, lock.format, "auto");
  const text = row.input.trim();
  return {
    format,
    look: pick<StudioLook>(STUDIO_LOOKS, row.look, "auto"),
    length: lengthFor(row.target_seconds),
    aspect: pick<StudioAspect>(STUDIO_ASPECTS, row.aspect, "9:16"),
    tier: pick<StudioTier>(STUDIO_TIERS, row.tier, "better"),
    music: lock.music !== false,
    captionStyle: pick<StudioCaption>(STUDIO_CAPTIONS, row.caption_style, "auto"),
    visuals: pick<StudioVisuals>(STUDIO_VISUALS, lock.visuals, "auto"),
    preset,
    idea: row.share_idea && text && !opts.series ? { mode: row.input_mode === "script" ? "script" : "idea", text } : null,
  };
}

const SEED_COLS = "e.input_mode, e.input, e.share_idea, e.target_seconds, e.tier, e.look, e.aspect, e.caption_style, p.style_lock, p.format";

/** The seed for a shared video's slug, or a shared series' slug (its first episode, never the idea). Null when not shared. */
export async function remixSeed(d1: D1Database, slug: string): Promise<RemixSeed | null> {
  if (!SHARE_SLUG.test(slug)) return null;
  const video = await d1
    .prepare(`SELECT ${SEED_COLS} FROM studio_episodes e JOIN studio_projects p ON p.id = e.project_id AND p.user_id = e.user_id WHERE e.share_slug = ? AND e.shared = 1 AND e.kind <> 'chapter'`)
    .bind(slug)
    .first<SeedRow>();
  if (video) return seedFrom(video);
  const first = await d1
    .prepare(`SELECT ${SEED_COLS} FROM studio_projects p JOIN studio_episodes e ON e.project_id = p.id AND e.user_id = p.user_id WHERE p.share_slug = ? AND p.shared = 1 AND p.format = 'series' AND e.kind = 'episode' ORDER BY e.number LIMIT 1`)
    .bind(slug)
    .first<SeedRow>();
  return first ? seedFrom(first, { series: true }) : null;
}

/** `/home?from=` and the cv_from cookie carry a slug; anything else is ignored. */
export { REMIX_COOKIE } from "./watch-path";
/** The cookie lasts an hour: long enough to sign up, short enough not to surprise later. */
export const REMIX_COOKIE_MAX_AGE = 60 * 60;
export const remixSlug = (v: unknown): string | null => (typeof v === "string" && SHARE_SLUG.test(v) ? v : null);

/** Where "Make one like this" lands: the Create box on Home with the slug (W3). */
export const remixHome = (slug: string) => `/home?from=${encodeURIComponent(slug)}`;

/** The slug Home prefills from: `?from=` first, then the cookie set by the remix link (it survives sign-up). */
export function remixFrom(query: unknown, cookie: unknown): string | null {
  return remixSlug(Array.isArray(query) ? query[0] : query) ?? remixSlug(cookie);
}

/**
 * The seed as the Create box gets it for this user: a tier their plan doesn't
 * unlock falls back to Better, and a preset that isn't on their shelf is
 * dropped (its settings still fill the box).
 */
export function seedForUser(seed: RemixSeed, opts: { tierOk: (t: StudioTier) => boolean; presets: readonly string[] }): RemixSeed {
  return {
    ...seed,
    tier: opts.tierOk(seed.tier) ? seed.tier : "better",
    preset: seed.preset && opts.presets.includes(seed.preset.id) ? seed.preset : null,
  };
}

// ------------------------------------------------------------------ share controls (W2)

export type ShareState = { slug: string | null; shared: boolean; idea: boolean };
export type ShareResult = { ok: true; share: ShareState } | { ok: false; error: string };

const isUnique = (err: unknown) => /UNIQUE constraint failed/i.test(err instanceof Error ? err.message : String(err));

/** A slug no video or series uses yet. */
async function freeSlug(d1: D1Database, random?: (n: number) => Uint8Array): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const slug = newShareSlug(random);
    const used = await d1.prepare("SELECT 1 AS x FROM studio_episodes WHERE share_slug = ?1 UNION ALL SELECT 1 AS x FROM studio_projects WHERE share_slug = ?1 LIMIT 1").bind(slug).first();
    if (!used) return slug;
  }
  throw new Error("Couldn't make a share link. Try again.");
}

/**
 * Turns a video's sharing on or off, and Share my idea (W-D3). The first time
 * it is shared it gets its slug, which it keeps: off and on again is the
 * same link. Only a finished video can be shared. Scoped by user_id.
 */
export async function setVideoShare(d1: D1Database, userId: string, episodeId: string, patch: { shared?: boolean; idea?: boolean }, random?: (n: number) => Uint8Array): Promise<ShareResult> {
  const row = await d1
    .prepare(`SELECT e.share_slug, e.shared, e.share_idea, e.kind, (${OUTPUT_SQL}) AS r2_key FROM studio_episodes e WHERE e.id = ? AND e.user_id = ?`)
    .bind(episodeId, userId)
    .first<{ share_slug: string | null; shared: number; share_idea: number; kind: string; r2_key: string | null }>();
  if (!row) return { ok: false, error: "Video not found." };
  // R7: a chapter is part of a long video, shared through its cut.
  if (patch.shared && row.kind === "chapter") return { ok: false, error: "Share the whole video instead of one chapter." };
  if (patch.shared && !row.r2_key) return { ok: false, error: "Finish the video first, then share it." };
  const next = { shared: patch.shared ?? Boolean(row.shared), idea: patch.idea ?? Boolean(row.share_idea) };
  for (let attempt = 0; ; attempt++) {
    const slug = row.share_slug ?? (next.shared ? await freeSlug(d1, random) : null);
    try {
      await d1.prepare("UPDATE studio_episodes SET share_slug = ?, shared = ?, share_idea = ? WHERE id = ? AND user_id = ?").bind(slug, next.shared ? 1 : 0, next.idea ? 1 : 0, episodeId, userId).run();
      return { ok: true, share: { slug, ...next } };
    } catch (err) {
      if (!isUnique(err) || row.share_slug || attempt >= 2) throw err;
    }
  }
}

/** Turns a series page on or off (W2). Shares the series page and its finished episodes. Scoped by user_id. */
export async function setSeriesShare(d1: D1Database, userId: string, projectId: string, shared: boolean, random?: (n: number) => Uint8Array): Promise<ShareResult> {
  const row = await d1
    .prepare(
      `SELECT p.share_slug, p.shared, p.format, EXISTS (SELECT 1 FROM studio_episodes e JOIN renders r ON r.episode_id = e.id AND r.user_id = e.user_id AND r.kind = 'episode' AND r.status = 'succeeded' AND r.r2_key IS NOT NULL
       WHERE e.project_id = p.id AND e.user_id = p.user_id) AS ready FROM studio_projects p WHERE p.id = ? AND p.user_id = ?`,
    )
    .bind(projectId, userId)
    .first<{ share_slug: string | null; shared: number; format: string; ready: number }>();
  if (!row || row.format !== "series") return { ok: false, error: "Series not found." };
  if (shared && !row.ready) return { ok: false, error: "Finish an episode first, then share the series." };
  for (let attempt = 0; ; attempt++) {
    const slug = row.share_slug ?? (shared ? await freeSlug(d1, random) : null);
    try {
      await d1.prepare("UPDATE studio_projects SET share_slug = ?, shared = ? WHERE id = ? AND user_id = ?").bind(slug, shared ? 1 : 0, projectId, userId).run();
      return { ok: true, share: { slug, shared, idea: false } };
    } catch (err) {
      if (!isUnique(err) || row.share_slug || attempt >= 2) throw err;
    }
  }
}

/** The share state of the user's own videos (the Library tiles). */
export async function videoShares(d1: D1Database, userId: string, episodeIds: string[]): Promise<Record<string, ShareState>> {
  if (!episodeIds.length) return {};
  const { results } = await d1
    .prepare(`SELECT id, share_slug, shared, share_idea FROM studio_episodes WHERE user_id = ? AND id IN (${episodeIds.map(() => "?").join(", ")})`)
    .bind(userId, ...episodeIds)
    .all<{ id: string; share_slug: string | null; shared: number; share_idea: number }>();
  return Object.fromEntries(results.map((r) => [r.id, { slug: r.share_slug, shared: Boolean(r.shared), idea: Boolean(r.share_idea) }]));
}

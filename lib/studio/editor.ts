/**
 * The editor's D1 reads and writes (R4 · E2). Every statement is scoped by
 * user_id. Saving goes through parseEdl and the timeline's version number:
 * an older version is refused (two tabs: "Changed elsewhere, reload").
 */
import type { Edl } from "@/lib/engine/edl-types";
import { assemblyCredits, creditsForRequest, OVERHEAD_CREDITS_PER_SECOND, revoiceCredits } from "@/lib/engine/credits";
import { beatRequest } from "@/lib/engine/beat-request";
import { parseEpisodePlan, type EpisodePlan, type PlanBeat } from "@/lib/engine/plan";
import { pendingCredits } from "@/lib/engine/plan-episode";
import { parseEdl, type MediaRules } from "./edl-parse";
import { loadEpisode, loadShots, readyBeats, type MakeEpisode } from "./make-store";
import { r2PublicUrl } from "./media";
import { normalizeEdl } from "./timeline-edit";

export type ClipVersion = { id: string; url: string; createdAt: string; selected: boolean };
export type EditorBeat = {
  id: string;
  source: PlanBeat["source"];
  seconds: number;
  summary: string;
  narration: string;
  lines: { speaker: string; text: string }[];
  /** What "Make again" costs (the clip or picture, plus putting the video together), or null when it can't be made again here. */
  remakeCredits: number | null;
};
export type EditorView = {
  episode: { id: string; projectId: string; title: string; status: MakeEpisode["status"]; aspect: string; language: string; tier: string };
  /** null: the video isn't ready to edit yet (no timeline). */
  timeline: { edl: Edl; version: number; edited: boolean } | null;
  beats: EditorBeat[];
  /** Beat id → its takes (AI clips), newest first. */
  versions: Record<string, ClipVersion[]>;
  output: string | null;
  narratorVoiceId: string | null;
  share: { slug: string | null; shared: boolean; idea: boolean };
  series: { id: string; shared: boolean; slug: string | null } | null;
  /** Credits per second of an export (E-D10). */
  exportRate: number;
};

/** The rules for media in this user's timelines. */
export function mediaRules(userId: string): MediaRules {
  const base = (process.env.R2_PUBLIC_BASE_URL ?? "").trim();
  const fixtures = [process.env.STUDIO_FIXTURE_BASE_URL?.trim(), "https://media.creatvid.com/studio-fixtures", base ? `${base.replace(/\/+$/, "")}/studio-fixtures` : undefined].filter((x): x is string => Boolean(x));
  return { userId, mediaBaseUrl: base, fixtureBases: fixtures };
}

type TimelineRow = { edl: string; version: number; edited: number };

export async function timelineRow(d1: D1Database, userId: string, episodeId: string): Promise<{ edl: Edl; version: number; edited: boolean } | null> {
  const row = await d1.prepare("SELECT edl, version, edited FROM studio_timeline WHERE episode_id = ? AND user_id = ?").bind(episodeId, userId).first<TimelineRow>();
  if (!row) return null;
  try {
    const edl = JSON.parse(row.edl) as Edl;
    if (!edl || !Array.isArray(edl.clips) || !Array.isArray(edl.cards)) return null;
    return { edl, version: row.version, edited: Boolean(row.edited) };
  } catch {
    return null;
  }
}

export async function shotVersions(d1: D1Database, userId: string, episodeId: string): Promise<Record<string, ClipVersion[]>> {
  const { results } = await d1
    .prepare(
      `SELECT s.beat_id, v.id, v.r2_key, v.created_at, v.selected FROM studio_shot_versions v JOIN studio_shots s ON s.id = v.shot_id AND s.user_id = v.user_id
       WHERE s.episode_id = ? AND v.user_id = ? AND v.r2_key IS NOT NULL ORDER BY v.created_at DESC`,
    )
    .bind(episodeId, userId)
    .all<{ beat_id: string; id: string; r2_key: string; created_at: string; selected: number }>();
  const out: Record<string, ClipVersion[]> = {};
  for (const r of results) {
    const url = r2PublicUrl(r.r2_key);
    if (url) (out[r.beat_id] ??= []).push({ id: r.id, url, createdAt: r.created_at, selected: Boolean(r.selected) });
  }
  return out;
}

/** The plan with a still's picture dropped, so the next run makes it again. */
export function withStillRemade(plan: EpisodePlan, beatId: string): EpisodePlan {
  return {
    ...plan,
    beats: plan.beats.map((b) => {
      if (b.id !== beatId || b.source !== "still" || !b.refs) return b;
      const { firstFrame: _f, cutout: _c, ...refs } = b.refs;
      void [_f, _c];
      return { ...b, refs };
    }),
  };
}

export async function editorView(d1: D1Database, userId: string, episodeId: string): Promise<EditorView | null> {
  const ep = await loadEpisode(d1, userId, episodeId);
  // R7 · L-D14: the cut isn't edited in v0; its page says to edit a chapter.
  if (!ep || ep.kind === "cut") return null;
  const [row, versions, shots, out, share, project] = await Promise.all([
    timelineRow(d1, userId, episodeId),
    shotVersions(d1, userId, episodeId),
    loadShots(d1, userId, episodeId),
    d1
      .prepare("SELECT r2_key FROM renders WHERE episode_id = ? AND user_id = ? AND kind = 'episode' AND status = 'succeeded' AND r2_key IS NOT NULL ORDER BY finished_at DESC, id DESC LIMIT 1")
      .bind(episodeId, userId)
      .first<{ r2_key: string }>(),
    d1.prepare("SELECT share_slug, shared, share_idea FROM studio_episodes WHERE id = ? AND user_id = ?").bind(episodeId, userId).first<{ share_slug: string | null; shared: number; share_idea: number }>(),
    d1.prepare("SELECT id, format, shared, share_slug FROM studio_projects WHERE id = ? AND user_id = ?").bind(ep.projectId, userId).first<{ id: string; format: string; shared: number; share_slug: string | null }>(),
  ]);
  const plan = ep.plan;
  const base = process.env.R2_PUBLIC_BASE_URL ?? "";
  const ready = plan ? readyBeats(plan, shots) : [];
  const beats: EditorBeat[] = (plan?.beats ?? []).map((b) => {
    let remakeCredits: number | null = null;
    if (plan && b.source === "ai_video") remakeCredits = pendingCredits(plan, ready.filter((x) => x !== b.id), base);
    else if (plan && b.source === "still") remakeCredits = pendingCredits(withStillRemade(plan, b.id), ready, base);
    const name = (id: string) => plan?.cast.find((c) => c.id === id)?.name ?? id;
    return {
      id: b.id,
      source: b.source,
      seconds: b.seconds,
      summary: b.summary ?? "",
      narration: b.narration ?? "",
      lines: b.dialogue.map((l) => ({ speaker: name(l.speaker), text: l.text })),
      remakeCredits,
    };
  });
  return {
    episode: { id: ep.id, projectId: ep.projectId, title: ep.title, status: ep.status, aspect: ep.aspect, language: plan?.language ?? "en", tier: ep.tier },
    timeline: row ? { edl: normalizeEdl(row.edl, plan), version: row.version, edited: row.edited } : null,
    beats,
    versions,
    output: r2PublicUrl(out?.r2_key ?? null),
    narratorVoiceId: plan?.narration?.voiceId ?? null,
    share: { slug: share?.share_slug ?? null, shared: Boolean(share?.shared), idea: Boolean(share?.share_idea) },
    series: project?.format === "series" ? { id: project.id, shared: Boolean(project.shared), slug: project.share_slug } : null,
    exportRate: OVERHEAD_CREDITS_PER_SECOND,
  };
}

export type SaveResult = { ok: true; version: number } | { ok: false; conflict: true; version: number } | { ok: false; conflict: false; error: string };

/**
 * Saves an edited timeline: checked by parseEdl, written only over
 * `baseVersion` (else a conflict with the current version), marked edited.
 */
export async function saveTimeline(d1: D1Database, userId: string, episodeId: string, raw: unknown, baseVersion: number, rules: MediaRules = mediaRules(userId)): Promise<SaveResult> {
  let edl: Edl;
  try {
    edl = parseEdl(raw, rules);
  } catch (err) {
    return { ok: false, conflict: false, error: err instanceof Error ? err.message : "That timeline can't be saved." };
  }
  if (!Number.isInteger(baseVersion) || baseVersion < 1) return { ok: false, conflict: false, error: "The timeline's version is missing." };
  const res = await d1
    // R7 · L-D14: a long video's cut isn't edited (its chapters are).
    .prepare(
      "UPDATE studio_timeline SET edl = ?, version = version + 1, edited = 1, updated_at = ? WHERE episode_id = ? AND user_id = ? AND version = ? AND NOT EXISTS (SELECT 1 FROM studio_episodes e WHERE e.id = studio_timeline.episode_id AND e.kind = 'cut')",
    )
    .bind(JSON.stringify(edl), new Date().toISOString(), episodeId, userId, baseVersion)
    .run();
  if (res.meta.changes) return { ok: true, version: baseVersion + 1 };
  const now = await d1.prepare("SELECT version FROM studio_timeline WHERE episode_id = ? AND user_id = ?").bind(episodeId, userId).first<{ version: number }>();
  if (!now) return { ok: false, conflict: false, error: "This video has no timeline yet." };
  return { ok: false, conflict: true, version: now.version };
}

/** Picks another take of an AI clip (free): it becomes the selected version, and every clip from that beat shows it. */
export async function selectVersion(d1: D1Database, userId: string, episodeId: string, beatId: string, versionId: string): Promise<string | null> {
  const row = await d1
    .prepare(
      `SELECT v.id, v.shot_id, v.r2_key FROM studio_shot_versions v JOIN studio_shots s ON s.id = v.shot_id AND s.user_id = v.user_id
       WHERE v.id = ? AND v.user_id = ? AND s.episode_id = ? AND s.beat_id = ? AND v.r2_key IS NOT NULL`,
    )
    .bind(versionId, userId, episodeId, beatId)
    .first<{ id: string; shot_id: string; r2_key: string }>();
  if (!row) return null;
  await d1.batch([
    d1.prepare("UPDATE studio_shot_versions SET selected = 0 WHERE shot_id = ? AND user_id = ?").bind(row.shot_id, userId),
    d1.prepare("UPDATE studio_shot_versions SET selected = 1 WHERE id = ? AND user_id = ?").bind(row.id, userId),
  ]);
  return r2PublicUrl(row.r2_key);
}

export type EditableVideo = { id: string; title: string; aspect: string; updatedAt: string; edited: boolean; seconds: number; poster: string | null };

/** Videos with a timeline, newest change first (/studio). */
export async function editableVideos(d1: D1Database, userId: string, limit = 30): Promise<EditableVideo[]> {
  const { results } = await d1
    .prepare(
      `SELECT e.id, e.title, e.aspect, t.updated_at, t.edited, json_extract(t.edl, '$.seconds') AS seconds,
         (SELECT r.r2_key FROM renders r WHERE r.episode_id = e.id AND r.user_id = e.user_id AND r.kind = 'episode' AND r.status = 'succeeded' AND r.r2_key IS NOT NULL ORDER BY r.finished_at DESC LIMIT 1) AS r2_key
       FROM studio_timeline t JOIN studio_episodes e ON e.id = t.episode_id AND e.user_id = t.user_id
       WHERE t.user_id = ? AND e.kind = 'episode' ORDER BY t.updated_at DESC LIMIT ?`,
    )
    .bind(userId, limit)
    .all<{ id: string; title: string; aspect: string; updated_at: string; edited: number; seconds: number | null; r2_key: string | null }>();
  return results.map((r) => ({ id: r.id, title: r.title || "Untitled", aspect: r.aspect, updatedAt: r.updated_at, edited: Boolean(r.edited), seconds: Number(r.seconds) || 0, poster: r2PublicUrl(r.r2_key) }));
}

/** Credits for re-voicing these lines (shown before anything is spent). */
export const revoicePrice = (texts: string[]) => texts.reduce((s, t) => s + revoiceCredits(t), 0);

/** The main track's seconds (no end card) and what an export holds for it. */
export function exportPrice(edl: Edl): number {
  const end = edl.cards.find((c) => c.kind === "end");
  return assemblyCredits([Math.max(0, edl.seconds - (end?.seconds ?? 0))]);
}

/**
 * A new AI clip or animated still the editor adds (E-D8) becomes a plan
 * beat at the end of the plan: shots are stored by plan position, so a beat
 * in the middle would mark every later clip to be made again. Its place in
 * the video is the timeline's.
 */
export function planWithNewBeat(plan: EpisodePlan, beat: PlanBeat): EpisodePlan {
  return parseEpisodePlan({ ...plan, beats: [...plan.beats, beat] });
}

export function newBeatId(plan: EpisodePlan): string {
  const used = new Set(plan.beats.map((b) => b.id));
  for (let i = 1; ; i++) if (!used.has(`e${i}`)) return `e${i}`;
}

export const creditsForBeat = (plan: EpisodePlan, beat: PlanBeat) => creditsForRequest(beatRequest(plan, beat, process.env.R2_PUBLIC_BASE_URL ?? ""));

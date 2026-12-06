/**
 * Saved characters (R3 · C1–C2, D11–D13): the user's own cast library in
 * `studio_cast`. Every statement carries user_id. Characters are unlimited
 * (D11); a new one is made by a small engine job (images and a voice
 * sample) that the user pays for, so a row starts as status "making".
 * Uploaded photos need the D12 consent box. A character from a finished
 * video is stored only when the user clicks **Save character** (D13).
 */
import type { EpisodePlan, PlanCast } from "@/lib/engine/plan";
import { parseEpisodePlan } from "@/lib/engine/plan";
import { ownUpload } from "./make";

export type CharacterSource = "upload" | "generated" | "from_video";
export type CharacterStatus = "ready" | "making" | "failed";

export type SavedCharacter = {
  id: string;
  name: string;
  look: string;
  voiceId: string | null;
  voiceSampleKey: string | null;
  headshotKey: string | null;
  fullBodyKey: string | null;
  /** The user's photos (uploads), when the character was made from them. */
  photoKeys: string[];
  source: CharacterSource;
  saved: boolean;
  consent: boolean;
  archived: boolean;
  originEpisodeId: string | null;
  status: CharacterStatus;
  error: string | null;
  createdAt: string;
  updatedAt: string;
};

export const MAX_CHARACTER_PHOTOS = 4;
export const NAME_MAX = 40;
export const LOOK_MAX = 400;

type Row = {
  id: string;
  name: string;
  look: string;
  voice_id: string | null;
  voice_sample_key: string | null;
  headshot_key: string | null;
  full_body_key: string | null;
  reference_keys: string;
  source: string;
  saved: number;
  consent: number;
  archived: number;
  origin_episode_id: string | null;
  status: string;
  error: string | null;
  created_at: string;
  updated_at: string;
};

const COLS = "id, name, look, voice_id, voice_sample_key, headshot_key, full_body_key, reference_keys, source, saved, consent, archived, origin_episode_id, status, error, created_at, updated_at";

function toCharacter(r: Row): SavedCharacter {
  let photos: string[] = [];
  try {
    const raw = JSON.parse(r.reference_keys || "[]");
    photos = Array.isArray(raw) ? raw.filter((k): k is string => typeof k === "string") : [];
  } catch {
    photos = [];
  }
  return {
    id: r.id,
    name: r.name,
    look: r.look,
    voiceId: r.voice_id,
    voiceSampleKey: r.voice_sample_key,
    headshotKey: r.headshot_key,
    fullBodyKey: r.full_body_key,
    photoKeys: photos,
    source: (["upload", "generated", "from_video"].includes(r.source) ? r.source : "generated") as CharacterSource,
    saved: Boolean(r.saved),
    consent: Boolean(r.consent),
    archived: Boolean(r.archived),
    originEpisodeId: r.origin_episode_id,
    status: (["ready", "making", "failed"].includes(r.status) ? r.status : "ready") as CharacterStatus,
    error: r.error,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");
const VOICE_ID = /^[A-Za-z0-9_-]{4,64}$/;

export type CharacterInput = { name: string; look: string; voiceId: string | null; photos: string[]; consent: boolean };

/**
 * A new character from the user's form: a name, then 1–4 photos (with the
 * consent box ticked) or a description of the look, and a voice from the
 * catalog. Photos must be the user's own uploads.
 */
export function checkCharacter(userId: string, raw: Partial<{ name: unknown; look: unknown; voiceId: unknown; photos: unknown; consent: unknown }>): { ok: true; input: CharacterInput } | { ok: false; error: string } {
  const name = clean(raw.name, NAME_MAX + 1);
  if (!name) return { ok: false, error: "Give your character a name." };
  if (name.length > NAME_MAX) return { ok: false, error: `Keep the name under ${NAME_MAX} characters.` };
  const look = clean(raw.look, LOOK_MAX + 1);
  if (look.length > LOOK_MAX) return { ok: false, error: `Keep the look under ${LOOK_MAX} characters.` };
  const given = Array.isArray(raw.photos) ? raw.photos : [];
  if (given.length > MAX_CHARACTER_PHOTOS) return { ok: false, error: `Use up to ${MAX_CHARACTER_PHOTOS} photos.` };
  const photos = given.map((k) => ownUpload(userId, k));
  if (photos.some((k) => !k)) return { ok: false, error: "A photo isn't one of your uploads. Upload it again." };
  if (photos.length && raw.consent !== true) return { ok: false, error: "Tick \"This is me, or I have this person's permission.\" to use the photos." };
  if (!photos.length && !look) return { ok: false, error: "Add photos or describe how your character looks." };
  const voiceId = typeof raw.voiceId === "string" && raw.voiceId ? raw.voiceId : null;
  if (voiceId && !VOICE_ID.test(voiceId)) return { ok: false, error: "Pick a voice from the list." };
  return { ok: true, input: { name, look, voiceId, photos: photos as string[], consent: photos.length > 0 } };
}

/** The library: saved characters, newest first; archived ones only when asked. */
export async function listCharacters(d1: D1Database, userId: string, opts: { archived?: boolean } = {}): Promise<SavedCharacter[]> {
  const { results } = await d1
    .prepare(`SELECT ${COLS} FROM studio_cast WHERE user_id = ? AND kind = 'character' AND saved = 1 AND archived = ? ORDER BY created_at DESC`)
    .bind(userId, opts.archived ? 1 : 0)
    .all<Row>();
  return results.map(toCharacter);
}

export async function getCharacter(d1: D1Database, userId: string, id: string): Promise<SavedCharacter | null> {
  const row = await d1.prepare(`SELECT ${COLS} FROM studio_cast WHERE id = ? AND user_id = ? AND kind = 'character'`).bind(id, userId).first<Row>();
  return row ? toCharacter(row) : null;
}

/** Characters by id that the user owns, saved and ready, in the order asked (the Cast pill). */
export async function charactersById(d1: D1Database, userId: string, ids: string[]): Promise<SavedCharacter[]> {
  if (!ids.length) return [];
  const { results } = await d1
    .prepare(`SELECT ${COLS} FROM studio_cast WHERE user_id = ? AND kind = 'character' AND saved = 1 AND archived = 0 AND status = 'ready' AND id IN (${ids.map(() => "?").join(", ")})`)
    .bind(userId, ...ids)
    .all<Row>();
  const byId = new Map(results.map((r) => [r.id, toCharacter(r)]));
  return ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
}

/** How many of the user's videos use each character (plans carry `savedId`). */
export async function usedIn(d1: D1Database, userId: string, ids: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const id of ids) {
    const row = await d1.prepare("SELECT COUNT(*) AS n FROM studio_episodes WHERE user_id = ? AND instr(plan, ?) > 0").bind(userId, `"savedId":"${id}"`).first<{ n: number }>();
    out[id] = row?.n ?? 0;
  }
  return out;
}

/** A new library character, waiting for its job (status "making"). */
export async function createCharacter(d1: D1Database, userId: string, input: CharacterInput, now = new Date()): Promise<string> {
  const id = crypto.randomUUID();
  const at = now.toISOString();
  await d1
    .prepare(
      `INSERT INTO studio_cast (id, user_id, name, kind, reference_keys, voice_id, look, source, saved, consent, status, created_at, updated_at)
       VALUES (?, ?, ?, 'character', ?, ?, ?, ?, 1, ?, 'making', ?, ?)`,
    )
    .bind(id, userId, input.name, JSON.stringify(input.photos), input.voiceId, input.look, input.photos.length ? "upload" : "generated", input.consent ? 1 : 0, at, at)
    .run();
  return id;
}

export type CharacterEdits = { name?: unknown; look?: unknown; voiceId?: unknown };

/**
 * Name, look and voice. A new look or voice means new images or a new
 * sample: returns what must be made again (the caller starts the job).
 */
export async function updateCharacter(d1: D1Database, userId: string, id: string, edits: CharacterEdits, now = new Date()): Promise<{ ok: true; remake: { images: boolean; voice: boolean } } | { ok: false; error: string }> {
  const c = await getCharacter(d1, userId, id);
  if (!c) return { ok: false, error: "Character not found." };
  if (c.status === "making") return { ok: false, error: "This character is still being made. Edit it when it's done." };
  const name = edits.name === undefined ? c.name : clean(edits.name, NAME_MAX + 1);
  if (!name) return { ok: false, error: "Give your character a name." };
  if (name.length > NAME_MAX) return { ok: false, error: `Keep the name under ${NAME_MAX} characters.` };
  const look = edits.look === undefined ? c.look : clean(edits.look, LOOK_MAX + 1);
  if (look.length > LOOK_MAX) return { ok: false, error: `Keep the look under ${LOOK_MAX} characters.` };
  if (!look && !c.photoKeys.length) return { ok: false, error: "Describe how your character looks." };
  const voiceId = edits.voiceId === undefined ? c.voiceId : typeof edits.voiceId === "string" && edits.voiceId ? edits.voiceId : null;
  if (voiceId && !VOICE_ID.test(voiceId)) return { ok: false, error: "Pick a voice from the list." };
  await d1.prepare("UPDATE studio_cast SET name = ?, look = ?, voice_id = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(name, look, voiceId, now.toISOString(), id, userId).run();
  return { ok: true, remake: { images: look !== c.look, voice: voiceId !== c.voiceId } };
}

export async function archiveCharacter(d1: D1Database, userId: string, id: string, archived = true, now = new Date()): Promise<boolean> {
  const r = await d1.prepare("UPDATE studio_cast SET archived = ?, updated_at = ? WHERE id = ? AND user_id = ? AND kind = 'character'").bind(archived ? 1 : 0, now.toISOString(), id, userId).run();
  return r.meta.changes > 0;
}

/** The character job's result (engine). Keys are kept when not remade. */
export async function finishCharacter(
  d1: D1Database,
  userId: string,
  id: string,
  result: { ok: true; headshotKey?: string; fullBodyKey?: string; voiceSampleKey?: string } | { ok: false; error: string },
  now = new Date(),
): Promise<void> {
  const at = now.toISOString();
  if (!result.ok) {
    await d1.prepare("UPDATE studio_cast SET status = 'failed', error = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(result.error.slice(0, 300), at, id, userId).run();
    return;
  }
  await d1
    .prepare(
      `UPDATE studio_cast SET status = 'ready', error = NULL,
         headshot_key = COALESCE(?, headshot_key), full_body_key = COALESCE(?, full_body_key), voice_sample_key = COALESCE(?, voice_sample_key), updated_at = ?
       WHERE id = ? AND user_id = ?`,
    )
    .bind(result.headshotKey ?? null, result.fullBodyKey ?? null, result.voiceSampleKey ?? null, at, id, userId)
    .run();
}

/** Marks a character as being made again (regenerate, or a new look or voice). False when it is already making. */
export async function startRemake(d1: D1Database, userId: string, id: string, now = new Date()): Promise<boolean> {
  const r = await d1.prepare("UPDATE studio_cast SET status = 'making', error = NULL, updated_at = ? WHERE id = ? AND user_id = ? AND status <> 'making'").bind(now.toISOString(), id, userId).run();
  return r.meta.changes > 0;
}

/**
 * **Save character** on a finished video (D13): the plan's cast member
 * with its images and voice goes into the library. Saving the same one
 * twice returns the saved character.
 */
export async function saveFromVideo(d1: D1Database, userId: string, episodeId: string, castId: string, now = new Date()): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const ep = await d1.prepare("SELECT plan FROM studio_episodes WHERE id = ? AND user_id = ?").bind(episodeId, userId).first<{ plan: string }>();
  if (!ep) return { ok: false, error: "Video not found." };
  let plan: EpisodePlan;
  try {
    plan = parseEpisodePlan(JSON.parse(ep.plan));
  } catch {
    return { ok: false, error: "This video has no plan yet." };
  }
  const c = plan.cast.find((x) => x.id === castId);
  if (!c) return { ok: false, error: "That character isn't in this video." };
  const savedId = (c as PlanCast & { savedId?: string }).savedId;
  if (savedId && (await getCharacter(d1, userId, savedId))) {
    await d1.prepare("UPDATE studio_cast SET saved = 1, archived = 0, updated_at = ? WHERE id = ? AND user_id = ?").bind(now.toISOString(), savedId, userId).run();
    return { ok: true, id: savedId };
  }
  const existing = await d1
    .prepare("SELECT id FROM studio_cast WHERE user_id = ? AND origin_episode_id = ? AND name = ? AND source = 'from_video'")
    .bind(userId, episodeId, c.name)
    .first<{ id: string }>();
  if (existing) {
    await d1.prepare("UPDATE studio_cast SET saved = 1, archived = 0, updated_at = ? WHERE id = ? AND user_id = ?").bind(now.toISOString(), existing.id, userId).run();
    return { ok: true, id: existing.id };
  }
  const headshot = c.refs?.headshot ?? c.sheetKey ?? null;
  if (!headshot && !c.refs?.photo) return { ok: false, error: "Make the video first, so the character has its pictures." };
  const id = crypto.randomUUID();
  const at = now.toISOString();
  // The video's own photo stays a reference; consent is only recorded by the library's upload form.
  const photo = c.refs?.photo ? ownUpload(userId, c.refs.photo) : null;
  await d1
    .prepare(
      `INSERT INTO studio_cast (id, user_id, name, kind, reference_keys, voice_id, look, headshot_key, full_body_key, voice_sample_key, source, saved, consent, origin_episode_id, status, created_at, updated_at)
       VALUES (?, ?, ?, 'character', ?, ?, ?, ?, ?, ?, 'from_video', 1, ?, ?, 'ready', ?, ?)`,
    )
    .bind(id, userId, c.name.slice(0, NAME_MAX), JSON.stringify(photo ? [photo] : []), c.voiceId ?? null, c.look.slice(0, LOOK_MAX), headshot, c.refs?.fullBody ?? null, c.voiceSample ?? null, 0, episodeId, at, at)
    .run();
  return { ok: true, id };
}

import type { DbClient, DbCount, DbMany, DbMaybe, DbOne, DbWrite, Row, Update } from "./client";
import type { VideoGenerationFamilyId } from "../types/database";

// video_generations: one row per video job, from request to finished render.
// Rows are created by the credits function (lib/db/credits.ts) together with
// the credit hold; everything after that goes through here.

type Video = Row<"video_generations">;
/** A column name of video_generations; reads take a list of these. */
export type VideoColumn = keyof Video & string;
/** Columns that are written once (only while still null). */
type WriteOnceColumn = "script_rollout" | "ai_film_plan" | "story_plan" | "edit_decision_list" | "visual_anchor";

function selectList(columns: readonly VideoColumn[]): string {
  return columns.join(", ");
}

// ── reads ────────────────────────────────────────────────────────────────────

export async function getVideoGeneration(db: DbClient, id: string): Promise<DbOne<Video>> {
  return db.from("video_generations").select("*").eq("id", id).single();
}

/** The listed columns of one generation. */
export async function getVideoGenerationFields<K extends VideoColumn>(db: DbClient, id: string, columns: readonly K[]): Promise<DbOne<Pick<Video, K>>> {
  const result = await db.from("video_generations").select(selectList(columns)).eq("id", id).single();
  return result as unknown as DbOne<Pick<Video, K>>;
}

/** Like getVideoGenerationFields, limited to the user's own row. */
export async function getOwnedVideoGenerationFields<K extends VideoColumn>(
  db: DbClient, id: string, userId: string, columns: readonly K[],
): Promise<DbOne<Pick<Video, K>>> {
  const result = await db.from("video_generations").select(selectList(columns)).eq("id", id).eq("user_id", userId).single();
  return result as unknown as DbOne<Pick<Video, K>>;
}

/** One generation's columns; when `userId` is given, only the user's own row. */
export async function getVideoGenerationFieldsForUser<K extends VideoColumn>(
  db: DbClient, id: string, userId: string | undefined, columns: readonly K[],
): Promise<DbOne<Pick<Video, K>>> {
  let query = db.from("video_generations").select(selectList(columns)).eq("id", id);
  if (userId) query = query.eq("user_id", userId);
  const result = await query.single();
  return result as unknown as DbOne<Pick<Video, K>>;
}

/** The user's own generation of one family, or null (e.g. an AI Film to continue as a series). */
export async function findOwnedVideoOfFamily<K extends VideoColumn>(
  db: DbClient, id: string, userId: string, family: VideoGenerationFamilyId, columns: readonly K[],
): Promise<DbMaybe<Pick<Video, K>>> {
  const result = await db.from("video_generations").select(selectList(columns))
    .eq("id", id).eq("user_id", userId).eq("generator_family", family).maybeSingle();
  return result as unknown as DbMaybe<Pick<Video, K>>;
}

/** A completed generation of one family owned by the user, or null. */
export async function findOwnedCompletedVideoOfFamily(
  db: DbClient, id: string, userId: string, family: VideoGenerationFamilyId,
): Promise<DbMaybe<Pick<Video, "id">>> {
  return db.from("video_generations")
    .select("id").eq("id", id).eq("user_id", userId)
    .eq("generator_family", family).eq("status", "completed").maybeSingle();
}

/** The library list: newest first, at most 60. */
export async function listVideoHistory<K extends VideoColumn>(db: DbClient, userId: string, columns: readonly K[]): Promise<DbMany<Pick<Video, K>>> {
  const result = await db.from("video_generations")
    .select(selectList(columns))
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(60);
  return result as unknown as DbMany<Pick<Video, K>>;
}

/** Finished videos the user can schedule, newest first, at most 50. */
export async function listSchedulableVideos(
  db: DbClient, userId: string,
): Promise<DbMany<Pick<Video, "id" | "title" | "prompt" | "video_url" | "video_duration_secs" | "aspect" | "scenes" | "created_at" | "completed_at">>> {
  return db.from("video_generations").select("id, title, prompt, video_url, video_duration_secs, aspect, scenes, created_at, completed_at")
    .eq("user_id", userId).eq("status", "completed")
    .not("video_url", "is", null).order("completed_at", { ascending: false }).limit(50);
}

export async function getOwnedVideoForScheduling(
  db: DbClient, id: string, userId: string,
): Promise<DbMaybe<Pick<Video, "id" | "title" | "prompt" | "video_url" | "video_duration_secs" | "aspect" | "status">>> {
  return db.from("video_generations").select("id, title, prompt, video_url, video_duration_secs, aspect, status")
    .eq("id", id).eq("user_id", userId).maybeSingle();
}

/** Head-only row count (a connectivity check). */
export async function countVideoGenerations(db: DbClient): Promise<DbCount> {
  return db.from("video_generations").select("id", { count: "exact", head: true });
}

// ── writes ───────────────────────────────────────────────────────────────────

export async function updateVideoGeneration(db: DbClient, id: string, patch: Update<"video_generations">): Promise<DbWrite> {
  return db.from("video_generations").update(patch).eq("id", id);
}

/** Writes only while `column` is still null, so the first writer wins and a retry can't overwrite it. */
export async function updateVideoGenerationIfUnset(
  db: DbClient, id: string, column: WriteOnceColumn, patch: Update<"video_generations">,
): Promise<DbWrite> {
  return db.from("video_generations").update(patch).eq("id", id).is(column, null);
}

/** Like updateVideoGenerationIfUnset, limited to the user's own row. */
export async function updateOwnedVideoGenerationIfUnset(
  db: DbClient, id: string, userId: string, column: WriteOnceColumn, patch: Update<"video_generations">,
): Promise<DbWrite> {
  return db.from("video_generations").update(patch).eq("id", id).eq("user_id", userId).is(column, null);
}

/** Only touches a running generation, so a finished one is never revived. */
export async function updateRunningVideoGeneration(db: DbClient, id: string, patch: Update<"video_generations">): Promise<DbWrite> {
  return db.from("video_generations").update(patch).eq("id", id).eq("status", "running");
}

/** Capacity queue: clears the wait, only when the row is still queued. */
export async function clearVideoGenerationQueue(db: DbClient, id: string): Promise<DbWrite> {
  return db.from("video_generations")
    .update({ queue_state: null, queued_at: null })
    .eq("id", id)
    .not("queued_at", "is", null);
}

/** Deletes the user's own generation unless it is still running; returns the deleted id. */
export async function deleteOwnedFinishedVideoGeneration(db: DbClient, id: string, userId: string): Promise<DbMany<Pick<Video, "id">>> {
  return db.from("video_generations")
    .delete()
    .neq("status", "running")
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");
}

/**
 * Fails running generations that are not queued and have not moved since `cutoffIso`.
 * Returns the ids it failed.
 */
export async function failStalledVideoGenerations(
  db: DbClient, cutoffIso: string, message: string, options: { signal?: AbortSignal } = {},
): Promise<DbMany<Pick<Video, "id">>> {
  const query = db.from("video_generations")
    .update({ status: "failed", current_step: null, error_message: message })
    .eq("status", "running")
    .is("queued_at", null)
    .lt("updated_at", cutoffIso)
    .select("id");
  return options.signal ? query.abortSignal(options.signal) : query;
}

/** Fails running generations that have waited in the capacity queue since before `cutoffIso`. */
export async function failQueueTimedOutVideoGenerations(
  db: DbClient, cutoffIso: string, message: string, options: { signal?: AbortSignal } = {},
): Promise<DbMany<Pick<Video, "id">>> {
  const query = db.from("video_generations")
    .update({ status: "failed", current_step: null, error_message: message })
    .eq("status", "running")
    .lt("queued_at", cutoffIso)
    .select("id");
  return options.signal ? query.abortSignal(options.signal) : query;
}

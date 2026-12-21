import type { DbClient, DbCount, DbMany, DbMaybe, DbOne, DbRpc, DbWrite, Row, RpcArgs, Update } from "./client";
import type { ScheduledPostTargetStatus } from "../types/database";

// scheduled_posts + scheduled_post_targets (one target per platform) and the two
// scheduling functions.

type Post = Row<"scheduled_posts">;
type Target = Row<"scheduled_post_targets">;
type PostListItem = Pick<Post, "id" | "video_generation_id" | "title" | "description" | "scheduled_at" | "timezone"
  | "youtube_privacy_status" | "status" | "error_message" | "published_at" | "created_at">;
type TargetListItem = Pick<Target, "id" | "scheduled_post_id" | "platform" | "social_account_id" | "status"
  | "external_post_id" | "external_url" | "error_message" | "settings" | "published_at" | "attempt_count">;

/** Target statuses that can still be cancelled. */
const CANCELLABLE: ScheduledPostTargetStatus[] = ["pending", "queued", "scheduled", "failed"];

// ── scheduled_posts ──────────────────────────────────────────────────────────

export async function createScheduledPostWithTargets(
  db: DbClient, args: RpcArgs<"create_scheduled_post_with_targets">,
): Promise<DbRpc<"create_scheduled_post_with_targets">> {
  return db.rpc("create_scheduled_post_with_targets", args);
}

export async function recomputeScheduledPostStatus(
  db: DbClient, args: RpcArgs<"recompute_scheduled_post_status">,
): Promise<DbRpc<"recompute_scheduled_post_status">> {
  return db.rpc("recompute_scheduled_post_status", args);
}

/** The schedule page list: soonest first, at most 80. */
export async function listScheduledPosts(db: DbClient, userId: string): Promise<DbMany<PostListItem>> {
  return db.from("scheduled_posts")
    .select("id, video_generation_id, title, description, scheduled_at, timezone, youtube_privacy_status, status, error_message, published_at, created_at")
    .eq("user_id", userId)
    .order("scheduled_at", { ascending: true }).limit(80);
}

/** Head-only count of the user's posts still waiting to go out. */
export async function countUpcomingScheduledPosts(db: DbClient, userId: string, nowIso: string): Promise<DbCount> {
  return db.from("scheduled_posts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "scheduled")
    .gte("scheduled_at", nowIso);
}

/** Posts whose time has come, oldest first. */
export async function listDueScheduledPosts(
  db: DbClient, nowIso: string, limit: number,
): Promise<DbMany<Pick<Post, "id" | "user_id" | "video_generation_id" | "scheduled_at">>> {
  return db.from("scheduled_posts")
    .select("id, user_id, video_generation_id, scheduled_at")
    .eq("status", "scheduled")
    .lte("scheduled_at", nowIso)
    .order("scheduled_at", { ascending: true })
    .limit(limit);
}

export async function getScheduledPost(db: DbClient, id: string): Promise<DbOne<Post>> {
  return db.from("scheduled_posts").select("*").eq("id", id).single();
}

// ── scheduled_post_targets ───────────────────────────────────────────────────

export async function listScheduledTargets(db: DbClient, userId: string): Promise<DbMany<TargetListItem>> {
  return db.from("scheduled_post_targets")
    .select("id, scheduled_post_id, platform, social_account_id, status, external_post_id, external_url, error_message, settings, published_at, attempt_count")
    .eq("user_id", userId);
}

export async function getScheduledTarget(db: DbClient, id: string): Promise<DbOne<Target>> {
  return db.from("scheduled_post_targets").select("*").eq("id", id).single();
}

export async function listPendingTargets(db: DbClient, scheduledPostId: string): Promise<DbMany<Pick<Target, "id" | "platform">>> {
  return db.from("scheduled_post_targets")
    .select("id, platform").eq("scheduled_post_id", scheduledPostId).eq("status", "pending");
}

export async function listPostIdsForAccount(db: DbClient, socialAccountId: string, userId: string): Promise<DbMany<Pick<Target, "scheduled_post_id">>> {
  return db.from("scheduled_post_targets").select("scheduled_post_id")
    .eq("social_account_id", socialAccountId).eq("user_id", userId);
}

export async function updateScheduledTarget(db: DbClient, id: string, patch: Update<"scheduled_post_targets">): Promise<DbWrite> {
  return db.from("scheduled_post_targets").update(patch).eq("id", id);
}

/** Moves a pending target to queued; returns the id only when this call won the claim. */
export async function claimPendingTarget(db: DbClient, id: string): Promise<DbMaybe<Pick<Target, "id">>> {
  return db.from("scheduled_post_targets")
    .update({ status: "queued", error_message: null })
    .eq("id", id).eq("status", "pending").select("id").maybeSingle();
}

/** Moves a queued or failed target to uploading; returns the id only when this call won the claim. */
export async function claimTargetForUpload(db: DbClient, id: string, attemptCount: number, attemptAt: string): Promise<DbMaybe<Pick<Target, "id">>> {
  return db.from("scheduled_post_targets")
    .update({
      status: "uploading",
      error_message: null,
      attempt_count: attemptCount,
      last_attempt_at: attemptAt,
    })
    .eq("id", id)
    .in("status", ["queued", "failed"])
    .select("id").maybeSingle();
}

/** Re-queues uploads that stopped before `cutoffIso` (or never recorded an attempt). */
export async function requeueStaleUploads(db: DbClient, cutoffIso: string, message: string): Promise<DbMany<Pick<Target, "scheduled_post_id">>> {
  return db.from("scheduled_post_targets").update({
    status: "pending",
    error_message: message,
  }).eq("status", "uploading")
    .or(`last_attempt_at.is.null,last_attempt_at.lt.${cutoffIso}`)
    .select("scheduled_post_id");
}

/** The user retries a failed target; returns its post id when it was failed. */
export async function retryFailedTarget(db: DbClient, id: string, userId: string): Promise<DbMaybe<Pick<Target, "scheduled_post_id">>> {
  return db.from("scheduled_post_targets")
    .update({ status: "pending", error_message: null }).eq("id", id).eq("user_id", userId).eq("status", "failed")
    .select("scheduled_post_id").maybeSingle();
}

export async function cancelTargetsForPost(db: DbClient, scheduledPostId: string, userId: string): Promise<DbWrite> {
  return db.from("scheduled_post_targets").update({ status: "cancelled", error_message: null })
    .eq("scheduled_post_id", scheduledPostId).eq("user_id", userId)
    .in("status", CANCELLABLE);
}

export async function cancelTargetsForAccount(db: DbClient, socialAccountId: string, userId: string): Promise<DbWrite> {
  return db.from("scheduled_post_targets")
    .update({ status: "cancelled", error_message: null })
    .eq("social_account_id", socialAccountId).eq("user_id", userId)
    .in("status", CANCELLABLE);
}

/** Detaches every target from a disconnected account (keeps the history rows). */
export async function detachTargetsFromAccount(
  db: DbClient, socialAccountId: string, userId: string, patch: Update<"scheduled_post_targets">,
): Promise<DbWrite> {
  return db.from("scheduled_post_targets")
    .update(patch)
    .eq("social_account_id", socialAccountId).eq("user_id", userId);
}

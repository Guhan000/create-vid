/**
 * Every database read and write the social publishing worker makes, behind
 * one interface with two backends:
 * - Supabase: the exact queries the worker has always run (prod, Classic).
 * - D1: the Studio database (dev until cutover), selected when the Worker
 *   has a `DB` binding.
 * Publishing logic (tokens, uploads, retries) stays in social-scheduler.ts
 * and is the same for both.
 */
import { createClient } from "@supabase/supabase-js";
import { recomputeScheduledPostStatusD1 } from "../lib/social/schedule-d1";
import { publicObjectUrl } from "../lib/r2/public-url";
import type {
  Database,
  ScheduledPostRow,
  ScheduledPostTargetRow,
  SocialAccountRow,
  SocialPlatformId,
} from "../lib/types/database";

export type StoreResult = { error: { message: string } | null };

/** The post fields publishing reads, plus an opaque pointer to its video. */
export type PublishPost = Pick<
  ScheduledPostRow,
  "id" | "user_id" | "title" | "description" | "youtube_privacy_status" | "status"
> & { videoRef: string };

/** The video fields publishing reads. */
export type PublishVideo = {
  id: string;
  status: string;
  video_url: string | null;
  video_duration_secs: number | null;
};

export type AccountPatch = Partial<Omit<SocialAccountRow, "id" | "user_id" | "created_at">>;
export type TargetPatch = Partial<Omit<ScheduledPostTargetRow, "id" | "user_id" | "scheduled_post_id" | "created_at">>;

export interface PublishStore {
  updateAccount(id: string, patch: AccountPatch): Promise<StoreResult>;
  /** Unlinks the account's targets and deletes it (Google access was revoked). Throws on failure. */
  removeRevokedAccount(account: SocialAccountRow): Promise<void>;
  /** YouTube accounts last verified at or before `cutoff`, oldest first. Throws on failure. */
  youtubeAccountsToRecheck(cutoff: string, limit: number): Promise<SocialAccountRow[]>;

  updateTarget(id: string, patch: TargetPatch): Promise<StoreResult>;
  /** Applies `patch` only while the target is in one of `from`; true when it did. Throws on failure. */
  claimTarget(id: string, from: string[], patch: TargetPatch): Promise<boolean>;
  /** Puts uploads that stalled since `cutoff` back to pending; returns their post ids. Throws on failure. */
  recoverStaleTargets(cutoff: string, errorMessage: string): Promise<string[]>;
  recompute(postId: string): Promise<void>;

  /** Posts due at or before `now`, oldest first. Throws on failure. */
  duePosts(now: string, limit: number): Promise<{ id: string }[]>;
  /** Pending targets of a post. Throws on failure. */
  pendingTargets(postId: string): Promise<{ id: string; platform: SocialPlatformId }[]>;

  post(id: string): Promise<PublishPost | null>;
  target(id: string): Promise<ScheduledPostTargetRow | null>;
  account(id: string): Promise<SocialAccountRow | null>;
  video(videoRef: string): Promise<PublishVideo | null>;
}

// ---------------------------------------------------------------- Supabase

export function supabasePublishStore(env: { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string }): PublishStore {
  const client = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const recompute = async (postId: string) => {
    await client.rpc("recompute_scheduled_post_status", { p_scheduled_post_id: postId });
  };
  return {
    async updateAccount(id, patch) {
      const { error } = await client.from("social_accounts").update(patch).eq("id", id);
      return { error };
    },
    async removeRevokedAccount(account) {
      const { error: targetError } = await client
        .from("scheduled_post_targets")
        .update({
          social_account_id: null,
          external_post_id: null,
          external_url: null,
          error_message: null,
          metadata: {},
        })
        .eq("social_account_id", account.id)
        .eq("user_id", account.user_id);
      if (targetError) throw new Error(targetError.message);

      const { error: accountError } = await client
        .from("social_accounts")
        .delete()
        .eq("id", account.id);
      if (accountError) throw new Error(accountError.message);
    },
    async youtubeAccountsToRecheck(cutoff, limit) {
      const { data, error } = await client
        .from("social_accounts")
        .select("*")
        .eq("platform", "youtube")
        .in("status", ["connected", "needs_reauth"])
        .lte("last_verified_at", cutoff)
        .order("last_verified_at", { ascending: true })
        .limit(limit);
      if (error) throw new Error(`Could not load YouTube accounts: ${error.message}`);
      return (data ?? []) as SocialAccountRow[];
    },

    async updateTarget(id, patch) {
      const { error } = await client.from("scheduled_post_targets").update(patch).eq("id", id);
      return { error };
    },
    async claimTarget(id, from, patch) {
      const { data, error } = await client
        .from("scheduled_post_targets")
        .update(patch)
        .eq("id", id)
        .in("status", from as ScheduledPostTargetRow["status"][])
        .select("id").maybeSingle();
      if (error) throw new Error(error.message);
      return Boolean(data);
    },
    async recoverStaleTargets(cutoff, errorMessage) {
      const { data, error } = await client.from("scheduled_post_targets").update({
        status: "pending",
        error_message: errorMessage,
      }).eq("status", "uploading")
        .or(`last_attempt_at.is.null,last_attempt_at.lt.${cutoff}`)
        .select("scheduled_post_id");
      if (error) throw new Error(`Could not recover stale publish attempts: ${error.message}`);
      return Array.from(new Set((data ?? []).map((target) => target.scheduled_post_id)));
    },
    recompute,

    async duePosts(now, limit) {
      const { data, error } = await client
        .from("scheduled_posts")
        .select("id, user_id, video_generation_id, scheduled_at")
        .eq("status", "scheduled")
        .lte("scheduled_at", now)
        .order("scheduled_at", { ascending: true })
        .limit(limit);
      if (error) throw new Error(`Could not fetch due scheduled posts: ${error.message}`);
      return data ?? [];
    },
    async pendingTargets(postId) {
      const { data, error } = await client.from("scheduled_post_targets")
        .select("id, platform").eq("scheduled_post_id", postId).eq("status", "pending");
      if (error) throw new Error(`Could not load publish targets: ${error.message}`);
      return (data ?? []) as { id: string; platform: SocialPlatformId }[];
    },

    async post(id) {
      const { data } = await client.from("scheduled_posts").select("*").eq("id", id).single();
      return data ? { ...(data as ScheduledPostRow), videoRef: data.video_generation_id } : null;
    },
    async target(id) {
      const { data } = await client.from("scheduled_post_targets").select("*").eq("id", id).single();
      return (data as ScheduledPostTargetRow | null) ?? null;
    },
    async account(id) {
      const { data } = await client.from("social_accounts").select("*").eq("id", id).single();
      return (data as SocialAccountRow | null) ?? null;
    },
    async video(videoRef) {
      const { data } = await client.from("video_generations").select("*").eq("id", videoRef).single();
      return data ?? null;
    },
  };
}

// ---------------------------------------------------------------- D1

/** Columns the worker may write, per table. JSON columns are stored as text. */
const WRITABLE = {
  social_accounts: new Set([
    "platform_account_id", "display_name", "access_token_encrypted", "refresh_token_encrypted",
    "expires_at", "scopes", "status", "metadata", "last_verified_at",
  ]),
  scheduled_post_targets: new Set([
    "social_account_id", "status", "external_post_id", "external_url", "error_message",
    "settings", "metadata", "attempt_count", "last_attempt_at", "published_at",
  ]),
} as const;
const JSON_COLUMNS = new Set(["scopes", "metadata", "settings"]);

function toSqlValue(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "object") return JSON.stringify(value);
  return value;
}

/** `SET a = ?, b = ?, updated_at = ?` plus its values, refusing unknown columns. */
function setClause(table: keyof typeof WRITABLE, patch: Record<string, unknown>): { sql: string; values: unknown[] } {
  const columns = Object.keys(patch).filter((key) => patch[key] !== undefined);
  for (const column of columns) {
    if (!WRITABLE[table].has(column)) throw new Error(`Column ${table}.${column} is not writable here.`);
  }
  return {
    sql: [...columns.map((c) => `${c} = ?`), "updated_at = ?"].join(", "),
    values: [...columns.map((c) => toSqlValue(patch[c])), new Date().toISOString()],
  };
}

function parseJson(value: unknown, fallback: unknown): unknown {
  if (typeof value !== "string") return value ?? fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function withJson<T>(row: Record<string, unknown> | null): T | null {
  if (!row) return null;
  const out: Record<string, unknown> = { ...row };
  for (const column of JSON_COLUMNS) {
    if (column in out) out[column] = parseJson(out[column], column === "scopes" ? [] : {});
  }
  return out as T;
}

function asError(error: unknown): StoreResult {
  return { error: { message: error instanceof Error ? error.message : String(error) } };
}

/**
 * @param videoBaseUrl public base URL of the bucket that holds rendered videos
 *   (the app's R2_PUBLIC_BASE_URL); stored keys become URLs under it.
 */
export function d1PublishStore(d1: D1Database, videoBaseUrl: string): PublishStore {
  const first = <T>(sql: string, ...values: unknown[]) => d1.prepare(sql).bind(...values).first<T>();
  const videoUrl = (key: string | null) =>
    !key ? null : /^https?:\/\//.test(key) ? key : publicObjectUrl(videoBaseUrl, key);

  return {
    async updateAccount(id, patch) {
      try {
        const set = setClause("social_accounts", patch);
        await d1.prepare(`UPDATE social_accounts SET ${set.sql} WHERE id = ?`).bind(...set.values, id).run();
        return { error: null };
      } catch (error) {
        return asError(error);
      }
    },
    async removeRevokedAccount(account) {
      const now = new Date().toISOString();
      await d1.batch([
        d1.prepare(
          `UPDATE scheduled_post_targets SET social_account_id = NULL, external_post_id = NULL, external_url = NULL,
             error_message = NULL, metadata = '{}', updated_at = ? WHERE social_account_id = ? AND user_id = ?`,
        ).bind(now, account.id, account.user_id),
        d1.prepare("DELETE FROM social_accounts WHERE id = ?").bind(account.id),
      ]);
    },
    async youtubeAccountsToRecheck(cutoff, limit) {
      const { results } = await d1.prepare(
        `SELECT * FROM social_accounts WHERE platform = 'youtube' AND status IN ('connected', 'needs_reauth')
           AND last_verified_at <= ? ORDER BY last_verified_at ASC LIMIT ?`,
      ).bind(cutoff, limit).all<Record<string, unknown>>();
      return results.map((row) => withJson<SocialAccountRow>(row)!);
    },

    async updateTarget(id, patch) {
      try {
        const set = setClause("scheduled_post_targets", patch);
        await d1.prepare(`UPDATE scheduled_post_targets SET ${set.sql} WHERE id = ?`).bind(...set.values, id).run();
        return { error: null };
      } catch (error) {
        return asError(error);
      }
    },
    async claimTarget(id, from, patch) {
      if (!from.length) return false;
      const set = setClause("scheduled_post_targets", patch);
      const row = await first<{ id: string }>(
        `UPDATE scheduled_post_targets SET ${set.sql} WHERE id = ? AND status IN (${from.map(() => "?").join(", ")}) RETURNING id`,
        ...set.values, id, ...from,
      );
      return Boolean(row);
    },
    async recoverStaleTargets(cutoff, errorMessage) {
      const { results } = await d1.prepare(
        `UPDATE scheduled_post_targets SET status = 'pending', error_message = ?, updated_at = ?
           WHERE status = 'uploading' AND (last_attempt_at IS NULL OR last_attempt_at < ?)
           RETURNING scheduled_post_id`,
      ).bind(errorMessage, new Date().toISOString(), cutoff).all<{ scheduled_post_id: string }>();
      return Array.from(new Set(results.map((row) => row.scheduled_post_id)));
    },
    async recompute(postId) {
      try {
        await recomputeScheduledPostStatusD1(d1, postId);
      } catch {
        // Same as the Supabase RPC call: a missing post is not the caller's failure.
      }
    },

    async duePosts(now, limit) {
      const { results } = await d1.prepare(
        "SELECT id FROM scheduled_posts WHERE status = 'scheduled' AND scheduled_at <= ? ORDER BY scheduled_at ASC LIMIT ?",
      ).bind(now, limit).all<{ id: string }>();
      return results;
    },
    async pendingTargets(postId) {
      const { results } = await d1.prepare(
        "SELECT id, platform FROM scheduled_post_targets WHERE scheduled_post_id = ? AND status = 'pending'",
      ).bind(postId).all<{ id: string; platform: SocialPlatformId }>();
      return results;
    },

    async post(id) {
      const row = await first<{
        id: string; user_id: string; title: string; description: string; youtube_privacy_status: string;
        status: string; legacy_video_id: string | null; episode_id: string | null;
      }>(
        `SELECT id, user_id, title, description, youtube_privacy_status, status, legacy_video_id, episode_id
           FROM scheduled_posts WHERE id = ?`,
        id,
      );
      if (!row) return null;
      return {
        id: row.id,
        user_id: row.user_id,
        title: row.title,
        description: row.description,
        youtube_privacy_status: row.youtube_privacy_status as PublishPost["youtube_privacy_status"],
        status: row.status as PublishPost["status"],
        videoRef: row.legacy_video_id ? `legacy:${row.legacy_video_id}` : `episode:${row.episode_id ?? ""}`,
      };
    },
    async target(id) {
      return withJson<ScheduledPostTargetRow>(await first("SELECT * FROM scheduled_post_targets WHERE id = ?", id));
    },
    async account(id) {
      return withJson<SocialAccountRow>(await first("SELECT * FROM social_accounts WHERE id = ?", id));
    },
    async video(videoRef) {
      const [kind, id] = videoRef.split(":");
      if (kind === "legacy" && id) {
        const row = await first<{ id: string; video_key: string | null; duration_seconds: number | null }>(
          "SELECT id, video_key, duration_seconds FROM legacy_videos WHERE id = ?", id,
        );
        if (!row) return null;
        return {
          id: row.id,
          status: row.video_key ? "completed" : "missing",
          video_url: videoUrl(row.video_key),
          video_duration_secs: row.duration_seconds,
        };
      }
      if (kind === "episode" && id) {
        const row = await first<{ r2_key: string; duration_s: number | null }>(
          `SELECT r2_key, duration_s FROM renders WHERE episode_id = ? AND kind IN ('episode', 'longform')
             AND status = 'succeeded' AND r2_key IS NOT NULL ORDER BY coalesce(finished_at, updated_at) DESC LIMIT 1`,
          id,
        );
        if (!row) return null;
        return {
          id,
          status: "completed",
          video_url: videoUrl(row.r2_key),
          video_duration_secs: row.duration_s === null ? null : Math.round(row.duration_s),
        };
      }
      return null;
    },
  };
}

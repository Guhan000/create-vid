// D1 versions of create_scheduled_post_with_targets, recompute_scheduled_post_status and
// consume_tool_rate_limits. The Postgres scheduling functions read the user from auth.uid();
// these take the user id from the caller's session instead.
import { DbFunctionError, leftChars, raise, runWork, trimSpaces, type D1DatabaseLike, type WorkOptions } from "./runtime";

const PLATFORMS = new Set(["youtube", "instagram", "facebook", "threads", "tiktok", "x"]);
const UUID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

type TargetInput = { platform?: string | null; socialAccountId?: string | null; settings?: unknown };

/** create_scheduled_post_with_targets: the post and all its targets are created together. Returns the post id. */
export function createScheduledPostWithTargets(
  db: D1DatabaseLike,
  userId: string | null,
  args: {
    p_video_generation_id: string; p_title: string; p_description: string | null; p_scheduled_at: string;
    p_timezone: string | null; p_youtube_privacy_status: string; p_targets: unknown;
  },
  options?: WorkOptions,
): Promise<string> {
  return runWork(db, async (w) => {
    if (userId == null) raise("Authentication required");
    if (!Array.isArray(args.p_targets)) raise("Targets must be an array");
    const targets = args.p_targets as TargetInput[];
    if (targets.length < 1 || targets.length > 6) raise("Choose between one and six publish targets");
    const platforms = new Set(targets.map((t) => t?.platform).filter((p) => p != null));
    if (platforms.size !== targets.length) raise("Choose at most one account per platform");
    const video = await w.first(
      "SELECT 1 AS x FROM video_generations WHERE id = ? AND user_id = ? AND status = 'completed' AND video_url IS NOT NULL",
      args.p_video_generation_id, userId);
    if (!video) raise("Pick a completed rendered video");
    for (const target of targets) {
      if (!PLATFORMS.has(String(target.platform))) raise("Unsupported social platform");
      const accountId = target.socialAccountId ?? null;
      if (accountId != null && !UUID.test(accountId)) raise(`invalid input syntax for type uuid: "${accountId}"`);
      const account = accountId == null ? null : await w.first(
        "SELECT 1 AS x FROM social_accounts WHERE id = ? AND user_id = ? AND platform = ? AND status = 'connected'",
        accountId.toLowerCase(), userId, target.platform);
      if (!account) raise("A selected social account is unavailable");
    }
    if (args.p_title == null) raise('null value in column "title" of relation "scheduled_posts" violates not-null constraint');
    const postId = crypto.randomUUID();
    const timezone = args.p_timezone == null || trimSpaces(args.p_timezone) === "" ? "UTC" : trimSpaces(args.p_timezone);
    w.insert("scheduled_posts", {
      id: postId, user_id: userId, video_generation_id: args.p_video_generation_id, title: leftChars(trimSpaces(args.p_title), 100),
      description: leftChars(trimSpaces(args.p_description ?? ""), 5000), scheduled_at: args.p_scheduled_at, timezone,
      youtube_privacy_status: args.p_youtube_privacy_status, status: "scheduled", created_at: w.nowIso, updated_at: w.nowIso,
    });
    for (const target of targets) {
      w.insert("scheduled_post_targets", {
        id: crypto.randomUUID(), scheduled_post_id: postId, user_id: userId, platform: target.platform,
        social_account_id: target.socialAccountId?.toLowerCase() ?? null, status: "pending",
        settings: target.settings === undefined ? {} : target.settings, metadata: {}, created_at: w.nowIso, updated_at: w.nowIso,
      });
    }
    return postId;
  }, options);
}

/**
 * recompute_scheduled_post_status: one UPDATE that derives the post status from its targets.
 * `userId` limits it to the user's own posts (Postgres did that through row-level security).
 */
export async function recomputeScheduledPostStatus(db: D1DatabaseLike, userId: string | null, args: { p_scheduled_post_id: string }): Promise<string> {
  const result = await db.prepare(`UPDATE scheduled_posts SET
      status = agg.s,
      error_message = CASE WHEN agg.s IN ('failed', 'partially_published') THEN agg.err ELSE NULL END,
      published_at = CASE WHEN agg.s IN ('published', 'partially_published') THEN agg.pub ELSE scheduled_posts.published_at END
    FROM (SELECT
        CASE
          WHEN count(*) = 0 THEN 'failed'
          WHEN min(status = 'published') = 1 THEN 'published'
          WHEN min(status = 'cancelled') = 1 THEN 'cancelled'
          WHEN max(status = 'uploading') = 1 THEN 'uploading'
          WHEN max(status = 'queued') = 1 THEN 'queued'
          WHEN max(status IN ('pending', 'scheduled')) = 1 THEN 'scheduled'
          WHEN max(status = 'published') = 1 THEN 'partially_published'
          ELSE 'failed'
        END AS s,
        max(error_message) AS err,
        max(published_at) AS pub
      FROM scheduled_post_targets WHERE scheduled_post_id = ?1) AS agg
    WHERE scheduled_posts.id = ?1 AND (?2 IS NULL OR scheduled_posts.user_id = ?2)
    RETURNING status`).bind(args.p_scheduled_post_id, userId).all<{ status: string }>();
  const row = result.results?.[0];
  if (!row) raise("Scheduled post was not found");
  return row.status;
}

export type RateLimitBucket = { key: string; limit: number; window_seconds: number };
export type RateLimitResult = { allowed: boolean; retry_after_seconds: number; remaining: number };

/**
 * consume_tool_rate_limits: counts the request in every bucket, or in none when any bucket is full.
 * One atomic batch: create the window rows, add 1 to all of them only if none is full, read the counts.
 */
export async function consumeToolRateLimits(
  db: D1DatabaseLike, args: { p_buckets: unknown }, options: { now?: () => Date; sweepChance?: number } = {},
): Promise<RateLimitResult> {
  const buckets = args.p_buckets;
  if (!Array.isArray(buckets) || buckets.length === 0) raise("p_buckets must be a non-empty array");
  const now = options.now?.() ?? new Date();
  const nowSec = now.getTime() / 1000;
  const windows = (buckets as Record<string, unknown>[]).map((b) => {
    const key = b?.key == null ? null : String(b.key);
    const limit = b?.limit == null ? null : Math.round(Number(b.limit));
    const window = b?.window_seconds == null ? null : Math.round(Number(b.window_seconds));
    if (key == null || limit == null || window == null || !(limit >= 1) || !(window >= 1)) {
      throw new DbFunctionError(`invalid bucket ${JSON.stringify(b)}`);
    }
    const startSec = Math.floor(nowSec / window) * window;
    return { key, limit, window, startSec, start: new Date(startSec * 1000).toISOString() };
  });
  const values = windows.map(() => "(?, ?, ?)").join(", ");
  const params = windows.flatMap((w) => [w.key, w.start, w.limit]);
  const statements = [
    ...windows.map((w) => db.prepare("INSERT INTO tool_rate_limits (bucket, window_start, hits) VALUES (?, ?, 0) ON CONFLICT DO NOTHING")
      .bind(w.key, w.start)),
    db.prepare(`WITH req (bucket, window_start, lim) AS (VALUES ${values})
      UPDATE tool_rate_limits SET hits = hits + 1
      WHERE (bucket, window_start) IN (SELECT bucket, window_start FROM req)
        AND NOT EXISTS (SELECT 1 FROM req JOIN tool_rate_limits t USING (bucket, window_start) WHERE t.hits >= req.lim)`).bind(...params),
    db.prepare(`WITH req (bucket, window_start, lim) AS (VALUES ${values})
      SELECT req.bucket, req.window_start, t.hits FROM req JOIN tool_rate_limits t USING (bucket, window_start)`).bind(...params),
  ];
  if (Math.random() < (options.sweepChance ?? 0.02)) {
    statements.push(db.prepare("DELETE FROM tool_rate_limits WHERE window_start < ?").bind(new Date(now.getTime() - 2 * 86_400_000).toISOString()));
  }
  const results = await db.batch<{ bucket: string; window_start: string; hits: number }>(statements);
  const allowed = (results[windows.length].meta?.changes ?? 0) > 0;
  const hits = new Map((results[windows.length + 1].results ?? []).map((r) => [`${r.bucket}\u0000${r.window_start}`, r.hits]));
  let retry = 0;
  let remaining: number | null = null;
  for (const w of windows) {
    const counted = hits.get(`${w.key}\u0000${w.start}`) ?? 0;
    const before = allowed ? counted - 1 : counted; // hits as the Postgres loop saw them, before this request
    if (!allowed && before >= w.limit) retry = Math.max(retry, Math.ceil(w.startSec + w.window - nowSec));
    remaining = Math.min(remaining ?? w.limit - before, w.limit - before);
  }
  if (allowed && remaining != null) remaining -= 1;
  return { allowed, retry_after_seconds: retry, remaining: Math.max(remaining ?? 0, 0) };
}

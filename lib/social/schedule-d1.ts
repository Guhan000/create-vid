/**
 * D1 ports of the auto-post scheduling functions:
 * create_scheduled_post_with_targets and recompute_scheduled_post_status.
 *
 * On D1 a post points at exactly one video: an old Classic video
 * (legacy_videos, copied at import) or a Studio episode with a finished
 * render. The caller passes the signed-in user's id, which takes the place
 * of auth.uid() in the Postgres version.
 */
const PLATFORMS = ["youtube", "instagram", "facebook", "threads", "tiktok", "x"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ScheduleTarget = { platform: string; socialAccountId: string; settings?: Record<string, unknown> };
export type ScheduleVideo = { legacyVideoId: string; episodeId?: never } | { episodeId: string; legacyVideoId?: never };

export async function createScheduledPostD1(
  d1: D1Database,
  userId: string,
  input: ScheduleVideo & {
    title: string; description?: string | null; scheduledAt: string; timezone?: string | null;
    youtubePrivacyStatus: string; targets: ScheduleTarget[];
  },
): Promise<string> {
  if (!userId) throw new Error("Authentication required");
  if (!Array.isArray(input.targets)) throw new Error("Targets must be an array");
  const targets = input.targets;
  if (targets.length < 1 || targets.length > 6) throw new Error("Choose between one and six publish targets");
  if (new Set(targets.map((t) => t?.platform)).size !== targets.length) throw new Error("Choose at most one account per platform");

  const scheduledAt = new Date(input.scheduledAt);
  if (Number.isNaN(scheduledAt.getTime())) throw new Error("Invalid schedule time");
  const legacy = "legacyVideoId" in input && input.legacyVideoId ? input.legacyVideoId : null;
  const episode = "episodeId" in input && input.episodeId ? input.episodeId : null;
  if ((legacy === null) === (episode === null)) throw new Error("Pick a completed rendered video");
  const video = legacy
    ? await d1.prepare("SELECT 1 AS x FROM legacy_videos WHERE id = ? AND user_id = ? AND video_key IS NOT NULL").bind(legacy, userId).first()
    : await d1.prepare(
      `SELECT 1 AS x FROM studio_episodes e WHERE e.id = ? AND e.user_id = ? AND EXISTS (
         SELECT 1 FROM renders r WHERE r.episode_id = e.id AND r.user_id = e.user_id
           AND r.kind IN ('episode', 'longform') AND r.status = 'succeeded' AND r.r2_key IS NOT NULL)`,
    ).bind(episode, userId).first();
  if (!video) throw new Error("Pick a completed rendered video");

  for (const t of targets) {
    if (!(PLATFORMS as readonly string[]).includes(t.platform)) throw new Error("Unsupported social platform");
    const ok = typeof t.socialAccountId === "string" && UUID.test(t.socialAccountId) && await d1.prepare(
      "SELECT 1 AS x FROM social_accounts WHERE id = ? AND user_id = ? AND platform = ? AND status = 'connected'",
    ).bind(t.socialAccountId, userId, t.platform).first();
    if (!ok) throw new Error("A selected social account is unavailable");
  }

  const postId = crypto.randomUUID();
  const now = new Date().toISOString();
  await d1.batch([
    d1.prepare(
      `INSERT INTO scheduled_posts (id, user_id, legacy_video_id, episode_id, title, description, scheduled_at, timezone,
         youtube_privacy_status, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?)`,
    ).bind(
      postId, userId, legacy, episode, input.title.trim().slice(0, 100), (input.description ?? "").trim().slice(0, 5000),
      scheduledAt.toISOString(), input.timezone?.trim() || "UTC", input.youtubePrivacyStatus, now, now,
    ),
    ...targets.map((t) => d1.prepare(
      `INSERT INTO scheduled_post_targets (id, scheduled_post_id, user_id, platform, social_account_id, status, settings, metadata, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, '{}', ?, ?)`,
    ).bind(crypto.randomUUID(), postId, userId, t.platform, t.socialAccountId, JSON.stringify(t.settings ?? {}), now, now)),
  ]);
  return postId;
}

/**
 * Rolls target statuses up to the post. One UPDATE ... FROM (aggregate) runs
 * as a single statement, so it never sees a half-updated set of targets.
 */
export async function recomputeScheduledPostStatusD1(d1: D1Database, postId: string): Promise<string> {
  const [, read] = await d1.batch([
    d1.prepare(
      `UPDATE scheduled_posts SET
         status = agg.status,
         error_message = CASE WHEN agg.status IN ('failed', 'partially_published') THEN agg.err ELSE NULL END,
         published_at = CASE WHEN agg.status IN ('published', 'partially_published') THEN agg.pub ELSE scheduled_posts.published_at END,
         updated_at = ?
       FROM (
         SELECT CASE
             WHEN count(*) = 0 THEN 'failed'
             WHEN min(status = 'published') = 1 THEN 'published'
             WHEN min(status = 'cancelled') = 1 THEN 'cancelled'
             WHEN max(status = 'uploading') = 1 THEN 'uploading'
             WHEN max(status = 'queued') = 1 THEN 'queued'
             WHEN max(status IN ('pending', 'scheduled')) = 1 THEN 'scheduled'
             WHEN max(status = 'published') = 1 THEN 'partially_published'
             ELSE 'failed' END AS status,
           max(error_message) AS err, max(published_at) AS pub
         FROM scheduled_post_targets WHERE scheduled_post_id = ?
       ) AS agg
       WHERE scheduled_posts.id = ?`,
    ).bind(new Date().toISOString(), postId, postId),
    d1.prepare("SELECT status FROM scheduled_posts WHERE id = ?").bind(postId),
  ]);
  const row = read.results[0] as { status: string } | undefined;
  if (!row) throw new Error("Scheduled post was not found");
  return row.status;
}

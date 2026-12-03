import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { createdAt, PLATFORMS, sqlList, updatedAt, uuidPk } from "./_shared";
import { user } from "./auth";
import { legacyVideos } from "./legacy";
import { studioEpisodes } from "./studio";

/**
 * Auto-post. Tokens stay AES-256-GCM ciphertext from `lib/social/encryption.ts`
 * (copied as-is; the Worker gets the same SOCIAL_TOKEN_ENCRYPTION_KEY).
 * A post points at exactly one video: an old Classic video or a Studio episode.
 */
const userRef = () => text("user_id").notNull().references(() => user.id, { onDelete: "cascade" });

export const socialAccounts = sqliteTable(
  "social_accounts",
  {
    id: uuidPk(),
    userId: userRef(),
    platform: text("platform").notNull(),
    platformAccountId: text("platform_account_id"),
    displayName: text("display_name"),
    accessTokenEncrypted: text("access_token_encrypted").notNull(),
    refreshTokenEncrypted: text("refresh_token_encrypted"),
    expiresAt: text("expires_at"),
    scopes: text("scopes", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    status: text("status").notNull().default("connected"),
    metadata: text("metadata", { mode: "json" }).$type<Record<string, unknown>>().notNull().default(sql`'{}'`),
    lastVerifiedAt: text("last_verified_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("social_accounts_platform_check", sql`${t.platform} in ${sqlList(PLATFORMS)}`),
    check("social_accounts_status_check", sql`${t.status} in ('connected', 'needs_reauth', 'disconnected')`),
    index("social_accounts_user_idx").on(t.userId, t.platform),
    // Reconnecting the same provider account updates one row (Supabase social_accounts_user_platform_account_uidx).
    uniqueIndex("social_accounts_user_platform_account_uidx").on(t.userId, t.platform, sql`coalesce(${t.platformAccountId}, '')`),
  ],
);

export const scheduledPosts = sqliteTable(
  "scheduled_posts",
  {
    id: uuidPk(),
    userId: userRef(),
    legacyVideoId: text("legacy_video_id").references(() => legacyVideos.id, { onDelete: "cascade" }),
    episodeId: text("episode_id").references(() => studioEpisodes.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    scheduledAt: text("scheduled_at").notNull(),
    timezone: text("timezone").notNull().default("UTC"),
    youtubePrivacyStatus: text("youtube_privacy_status").notNull().default("public"),
    status: text("status").notNull().default("scheduled"),
    errorMessage: text("error_message"),
    publishedAt: text("published_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("scheduled_posts_one_video_check", sql`(${t.legacyVideoId} is null) <> (${t.episodeId} is null)`),
    check("scheduled_posts_privacy_check", sql`${t.youtubePrivacyStatus} in ('public', 'unlisted', 'private')`),
    check("scheduled_posts_status_check", sql`${t.status} in ('scheduled', 'queued', 'uploading', 'published', 'partially_published', 'failed', 'cancelled')`),
    index("scheduled_posts_user_idx").on(t.userId, t.scheduledAt),
    index("scheduled_posts_due_idx").on(t.status, t.scheduledAt),
  ],
);

export const scheduledPostTargets = sqliteTable(
  "scheduled_post_targets",
  {
    id: uuidPk(),
    scheduledPostId: text("scheduled_post_id").notNull().references(() => scheduledPosts.id, { onDelete: "cascade" }),
    userId: userRef(),
    platform: text("platform").notNull(),
    socialAccountId: text("social_account_id").references(() => socialAccounts.id, { onDelete: "set null" }),
    status: text("status").notNull().default("pending"),
    externalPostId: text("external_post_id"),
    externalUrl: text("external_url"),
    errorMessage: text("error_message"),
    settings: text("settings", { mode: "json" }).$type<Record<string, unknown>>().notNull().default(sql`'{}'`),
    metadata: text("metadata", { mode: "json" }).$type<Record<string, unknown>>().notNull().default(sql`'{}'`),
    attemptCount: integer("attempt_count").notNull().default(0),
    lastAttemptAt: text("last_attempt_at"),
    publishedAt: text("published_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("scheduled_post_targets_platform_check", sql`${t.platform} in ${sqlList(PLATFORMS)}`),
    check("scheduled_post_targets_status_check", sql`${t.status} in ('pending', 'queued', 'uploading', 'scheduled', 'published', 'failed', 'cancelled')`),
    check("scheduled_post_targets_attempt_check", sql`${t.attemptCount} >= 0`),
    index("scheduled_post_targets_post_idx").on(t.scheduledPostId),
    uniqueIndex("scheduled_post_targets_post_platform_uidx").on(t.scheduledPostId, t.platform),
    index("scheduled_post_targets_dispatch_idx").on(t.status, t.scheduledPostId).where(sql`status in ('pending', 'failed')`),
    index("scheduled_post_targets_uploading_idx").on(t.lastAttemptAt).where(sql`status = 'uploading'`),
    index("scheduled_post_targets_user_idx").on(t.userId),
  ],
);

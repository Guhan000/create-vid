-- Social parity with Supabase: 'partially_published' post status, one target per
-- platform, one row per connected provider account, scheduler dispatch indexes.
-- SQLite can't change a CHECK in place, so scheduled_posts is rebuilt. D1 always
-- enforces foreign keys (PRAGMA foreign_keys=OFF is ignored), and dropping the old
-- table would cascade-delete its targets, so they are kept aside and restored.
PRAGMA defer_foreign_keys = on;--> statement-breakpoint
CREATE TABLE `__keep_scheduled_post_targets` AS SELECT * FROM `scheduled_post_targets`;--> statement-breakpoint
CREATE TABLE `__new_scheduled_posts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`legacy_video_id` text,
	`episode_id` text,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`scheduled_at` text NOT NULL,
	`timezone` text DEFAULT 'UTC' NOT NULL,
	`youtube_privacy_status` text DEFAULT 'public' NOT NULL,
	`status` text DEFAULT 'scheduled' NOT NULL,
	`error_message` text,
	`published_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`legacy_video_id`) REFERENCES `legacy_videos`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`episode_id`) REFERENCES `studio_episodes`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "scheduled_posts_one_video_check" CHECK(("__new_scheduled_posts"."legacy_video_id" is null) <> ("__new_scheduled_posts"."episode_id" is null)),
	CONSTRAINT "scheduled_posts_privacy_check" CHECK("__new_scheduled_posts"."youtube_privacy_status" in ('public', 'unlisted', 'private')),
	CONSTRAINT "scheduled_posts_status_check" CHECK("__new_scheduled_posts"."status" in ('scheduled', 'queued', 'uploading', 'published', 'partially_published', 'failed', 'cancelled'))
);
--> statement-breakpoint
INSERT INTO `__new_scheduled_posts`("id", "user_id", "legacy_video_id", "episode_id", "title", "description", "scheduled_at", "timezone", "youtube_privacy_status", "status", "error_message", "published_at", "created_at", "updated_at") SELECT "id", "user_id", "legacy_video_id", "episode_id", "title", "description", "scheduled_at", "timezone", "youtube_privacy_status", "status", "error_message", "published_at", "created_at", "updated_at" FROM `scheduled_posts`;--> statement-breakpoint
DROP TABLE `scheduled_posts`;--> statement-breakpoint
ALTER TABLE `__new_scheduled_posts` RENAME TO `scheduled_posts`;--> statement-breakpoint
INSERT INTO `scheduled_post_targets` SELECT * FROM `__keep_scheduled_post_targets` WHERE `id` NOT IN (SELECT `id` FROM `scheduled_post_targets`);--> statement-breakpoint
DROP TABLE `__keep_scheduled_post_targets`;--> statement-breakpoint
PRAGMA defer_foreign_keys = off;--> statement-breakpoint
CREATE INDEX `scheduled_posts_user_idx` ON `scheduled_posts` (`user_id`,`scheduled_at`);--> statement-breakpoint
CREATE INDEX `scheduled_posts_due_idx` ON `scheduled_posts` (`status`,`scheduled_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `scheduled_post_targets_post_platform_uidx` ON `scheduled_post_targets` (`scheduled_post_id`,`platform`);--> statement-breakpoint
CREATE INDEX `scheduled_post_targets_dispatch_idx` ON `scheduled_post_targets` (`status`,`scheduled_post_id`) WHERE status in ('pending', 'failed');--> statement-breakpoint
CREATE INDEX `scheduled_post_targets_uploading_idx` ON `scheduled_post_targets` (`last_attempt_at`) WHERE status = 'uploading';--> statement-breakpoint
CREATE UNIQUE INDEX `social_accounts_user_platform_account_uidx` ON `social_accounts` (`user_id`, `platform`, coalesce(`platform_account_id`, ''));
-- R1a engine (docs/studio/r1a-engine-plan.md §7): shot tiers good/better/best,
-- shot source/mode/refs/overlays/beat id, 'refused' shots, beat/image/audio
-- renders linked to their shot, and render_jobs as the provider runner's
-- attempt log (idempotency key, gate slot, estimate, finish time).
--
-- SQLite can't change a CHECK in place, so render_jobs, renders,
-- studio_shot_versions and studio_shots are rebuilt. D1 always enforces
-- foreign keys and dropping a parent cascades, so every row is copied aside
-- first, children are dropped before parents, and rows are restored parents
-- first. studio_shot_versions is unchanged; it is rebuilt only so dropping
-- studio_shots can't delete its rows. Old tiers map draft→good,
-- standard→better, high/cinema→best.
--
-- studio_episodes only gains columns (no CHECKs: a CHECK would force a
-- rebuild that cascades to shots and scheduled posts; lib/engine validates).
PRAGMA defer_foreign_keys = on;--> statement-breakpoint
CREATE TABLE `__keep_render_jobs` AS SELECT * FROM `render_jobs`;--> statement-breakpoint
CREATE TABLE `__keep_renders` AS SELECT * FROM `renders`;--> statement-breakpoint
CREATE TABLE `__keep_studio_shot_versions` AS SELECT * FROM `studio_shot_versions`;--> statement-breakpoint
CREATE TABLE `__keep_studio_shots` AS SELECT * FROM `studio_shots`;--> statement-breakpoint
DROP TABLE `render_jobs`;--> statement-breakpoint
DROP TABLE `studio_shot_versions`;--> statement-breakpoint
DROP TABLE `renders`;--> statement-breakpoint
DROP TABLE `studio_shots`;--> statement-breakpoint
CREATE TABLE `studio_shots` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`episode_id` text NOT NULL,
	`position` integer NOT NULL,
	`beat_id` text DEFAULT '' NOT NULL,
	`scene_index` integer DEFAULT 0 NOT NULL,
	`source` text DEFAULT 'ai_video' NOT NULL,
	`mode` text,
	`prompt` text DEFAULT '' NOT NULL,
	`dialogue` text DEFAULT '[]' NOT NULL,
	`cast_ids` text DEFAULT '[]' NOT NULL,
	`refs` text DEFAULT '{}' NOT NULL,
	`overlays` text DEFAULT '[]' NOT NULL,
	`tier` text DEFAULT 'better' NOT NULL,
	`model` text,
	`duration_s` real NOT NULL,
	`status` text DEFAULT 'planned' NOT NULL,
	`error` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`episode_id`) REFERENCES `studio_episodes`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "studio_shots_source_check" CHECK("studio_shots"."source" in ('ai_video', 'stock', 'template', 'still')),
	CONSTRAINT "studio_shots_tier_check" CHECK("studio_shots"."tier" in ('good', 'better', 'best')),
	CONSTRAINT "studio_shots_status_check" CHECK("studio_shots"."status" in ('planned', 'rendering', 'ready', 'failed', 'refused')),
	CONSTRAINT "studio_shots_duration_check" CHECK("studio_shots"."duration_s" > 0)
);--> statement-breakpoint
INSERT INTO `studio_shots`("id", "user_id", "episode_id", "position", "scene_index", "prompt", "dialogue", "cast_ids", "tier", "model", "duration_s", "status", "created_at", "updated_at") SELECT "id", "user_id", "episode_id", "position", "scene_index", "prompt", "dialogue", "cast_ids", CASE "tier" WHEN 'draft' THEN 'good' WHEN 'standard' THEN 'better' ELSE 'best' END, "model", "duration_s", "status", "created_at", "updated_at" FROM `__keep_studio_shots`;--> statement-breakpoint
CREATE TABLE `studio_shot_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`shot_id` text NOT NULL,
	`provider` text NOT NULL,
	`model` text NOT NULL,
	`r2_key` text,
	`cost_usd` real DEFAULT 0 NOT NULL,
	`credits` integer DEFAULT 0 NOT NULL,
	`selected` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`shot_id`) REFERENCES `studio_shots`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
INSERT INTO `studio_shot_versions` SELECT * FROM `__keep_studio_shot_versions`;--> statement-breakpoint
CREATE TABLE `renders` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`episode_id` text,
	`shot_id` text,
	`kind` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`r2_key` text,
	`duration_s` real,
	`credits_reserved` integer DEFAULT 0 NOT NULL,
	`credits_charged` integer DEFAULT 0 NOT NULL,
	`charge_ref` text,
	`error` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`finished_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`episode_id`) REFERENCES `studio_episodes`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`shot_id`) REFERENCES `studio_shots`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "renders_kind_check" CHECK("renders"."kind" in ('shot', 'beat', 'image', 'audio', 'episode', 'preview', 'longform')),
	CONSTRAINT "renders_status_check" CHECK("renders"."status" in ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
	CONSTRAINT "renders_credits_check" CHECK("renders"."credits_reserved" >= 0 and "renders"."credits_charged" >= 0)
);--> statement-breakpoint
INSERT INTO `renders`("id", "user_id", "episode_id", "kind", "status", "r2_key", "duration_s", "credits_reserved", "credits_charged", "charge_ref", "error", "created_at", "updated_at", "finished_at") SELECT "id", "user_id", "episode_id", "kind", "status", "r2_key", "duration_s", "credits_reserved", "credits_charged", "charge_ref", "error", "created_at", "updated_at", "finished_at" FROM `__keep_renders`;--> statement-breakpoint
CREATE TABLE `render_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`render_id` text NOT NULL,
	`shot_version_id` text,
	`provider` text NOT NULL,
	`model` text NOT NULL,
	`external_id` text,
	`status` text DEFAULT 'queued' NOT NULL,
	`attempt` integer DEFAULT 1 NOT NULL,
	`idempotency_key` text,
	`gate_held` integer DEFAULT false NOT NULL,
	`estimate_usd` real DEFAULT 0 NOT NULL,
	`cost_usd` real DEFAULT 0 NOT NULL,
	`request` text DEFAULT '{}' NOT NULL,
	`error` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`finished_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`render_id`) REFERENCES `renders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`shot_version_id`) REFERENCES `studio_shot_versions`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "render_jobs_status_check" CHECK("render_jobs"."status" in ('queued', 'submitting', 'running', 'succeeded', 'failed', 'refused', 'ambiguous', 'cancelled', 'skipped'))
);--> statement-breakpoint
INSERT INTO `render_jobs`("id", "user_id", "render_id", "shot_version_id", "provider", "model", "external_id", "status", "attempt", "cost_usd", "request", "error", "created_at", "updated_at") SELECT "id", "user_id", "render_id", "shot_version_id", "provider", "model", "external_id", "status", "attempt", "cost_usd", "request", "error", "created_at", "updated_at" FROM `__keep_render_jobs`;--> statement-breakpoint
DROP TABLE `__keep_render_jobs`;--> statement-breakpoint
DROP TABLE `__keep_renders`;--> statement-breakpoint
DROP TABLE `__keep_studio_shot_versions`;--> statement-breakpoint
DROP TABLE `__keep_studio_shots`;--> statement-breakpoint
CREATE INDEX `studio_shots_user_idx` ON `studio_shots` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `studio_shots_position_unique` ON `studio_shots` (`episode_id`,`position`);--> statement-breakpoint
CREATE INDEX `studio_shot_versions_shot_idx` ON `studio_shot_versions` (`shot_id`);--> statement-breakpoint
CREATE INDEX `studio_shot_versions_user_idx` ON `studio_shot_versions` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `renders_charge_ref_unique` ON `renders` (`charge_ref`);--> statement-breakpoint
CREATE INDEX `renders_user_idx` ON `renders` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `render_jobs_render_idx` ON `render_jobs` (`render_id`);--> statement-breakpoint
CREATE INDEX `render_jobs_created_idx` ON `render_jobs` (`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `render_jobs_external_unique` ON `render_jobs` (`provider`,`external_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `render_jobs_attempt_unique` ON `render_jobs` (`render_id`,`attempt`);--> statement-breakpoint
ALTER TABLE `studio_episodes` ADD `plan` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_episodes` ADD `tier` text DEFAULT 'better' NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_episodes` ADD `look` text DEFAULT 'auto' NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_episodes` ADD `aspect` text DEFAULT '9:16' NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_episodes` ADD `language` text DEFAULT 'en' NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_episodes` ADD `caption_style` text DEFAULT 'auto' NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_episodes` ADD `estimate_credits` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
PRAGMA defer_foreign_keys = off;

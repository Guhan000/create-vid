-- R3 (docs/studio/r2-r3-plan.md C1): saved characters and series memory.
--
-- studio_cast gains what a saved character needs: its look, headshot and
-- full-body images, voice sample, where it came from (upload, generated,
-- from_video), whether it is shown in the library (saved), the D12 consent
-- box, archived, the episode it came from, and its job status. Old rows get
-- saved = 0 (hidden), as a character from a finished video is (D13).
-- studio_episodes gains summary (what happened, for the next episode).
-- Columns only, no CHECKs (a CHECK would rebuild the table); lib/studio
-- validates the values. studio_series_bible and studio_release_plan are
-- used as they are.
ALTER TABLE `studio_cast` ADD `look` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_cast` ADD `headshot_key` text;--> statement-breakpoint
ALTER TABLE `studio_cast` ADD `full_body_key` text;--> statement-breakpoint
ALTER TABLE `studio_cast` ADD `voice_sample_key` text;--> statement-breakpoint
ALTER TABLE `studio_cast` ADD `source` text DEFAULT 'generated' NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_cast` ADD `saved` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_cast` ADD `consent` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_cast` ADD `archived` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_cast` ADD `origin_episode_id` text;--> statement-breakpoint
ALTER TABLE `studio_cast` ADD `status` text DEFAULT 'ready' NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_cast` ADD `error` text;--> statement-breakpoint
CREATE INDEX `studio_cast_library_idx` ON `studio_cast` (`user_id`,`saved`,`archived`);--> statement-breakpoint
ALTER TABLE `studio_episodes` ADD `summary` text DEFAULT '' NOT NULL;
-- R4 (docs/studio/r4-plan.md E1): the editor and the watch page.
--
-- studio_timeline.edited: the editor changed this timeline, so Export and
-- later runs keep it instead of building a fresh one from the plan (E-D2/3).
-- studio_episodes and studio_projects gain share_slug (random, 10 chars,
-- unique; NULL until first shared), shared (off by default) and, for a
-- video, share_idea (the prompt is copied by "Make one like this", off by
-- default). Columns and indexes only, no table rebuild.
ALTER TABLE `studio_episodes` ADD `share_slug` text;--> statement-breakpoint
ALTER TABLE `studio_episodes` ADD `shared` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_episodes` ADD `share_idea` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `studio_episodes_share_slug_unique` ON `studio_episodes` (`share_slug`);--> statement-breakpoint
ALTER TABLE `studio_projects` ADD `share_slug` text;--> statement-breakpoint
ALTER TABLE `studio_projects` ADD `shared` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `studio_projects_share_slug_unique` ON `studio_projects` (`share_slug`);--> statement-breakpoint
ALTER TABLE `studio_timeline` ADD `edited` integer DEFAULT false NOT NULL;
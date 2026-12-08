-- R7 (docs/studio/r7-plan.md L1): long videos.
--
-- studio_episodes.kind: 'episode' (default, every row so far), 'chapter' (a
-- part of a long video, hidden as a video of its own) or 'cut' (number 0:
-- the chapters, or a series' episodes, joined into one video). No CHECK: it
-- would rebuild the table; lib/studio/long validates.
-- studio_projects.outline: a long video's outline (JSON, '{}' otherwise).
-- Columns only, no table rebuild.
ALTER TABLE `studio_episodes` ADD `kind` text DEFAULT 'episode' NOT NULL;--> statement-breakpoint
ALTER TABLE `studio_projects` ADD `outline` text DEFAULT '{}' NOT NULL;

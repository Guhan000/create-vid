-- 3D Character "Story" format (pipeline v2).
--
-- character_format: 'story' = shot-based animated story (Pro Reference shots,
--   character sheets, lip-synced speaking shots); 'talking' = the single
--   talking-to-camera take. NULL on v1 rows (legacy behaviour).
-- story_settings: the user's story inputs (cast, speaking style, camera
--   energy, setting), normalised by lib/character-story/settings.ts.
-- story_plan: the planned shots plus one character sheet per cast member,
--   written by the pipeline (lib/character-story/prepare.ts).

alter table public.video_generations
  add column if not exists character_format text,
  add column if not exists story_settings jsonb,
  add column if not exists story_plan jsonb;

alter table public.video_generations
  drop constraint if exists video_generations_character_format_check;
alter table public.video_generations
  add constraint video_generations_character_format_check
  check (character_format is null or character_format in ('talking', 'story'));

alter table public.video_generations
  drop constraint if exists video_generations_story_settings_check;
alter table public.video_generations
  add constraint video_generations_story_settings_check
  check (story_settings is null or (jsonb_typeof(story_settings) = 'object' and pg_column_size(story_settings) <= 16384));

alter table public.video_generations
  drop constraint if exists video_generations_story_plan_check;
alter table public.video_generations
  add constraint video_generations_story_plan_check
  check (story_plan is null or (jsonb_typeof(story_plan) = 'object' and pg_column_size(story_plan) <= 262144));

comment on column public.video_generations.character_format is
  '3D Character (v2): story = shot-based animated story; talking = single take; NULL = v1.';
comment on column public.video_generations.story_settings is
  '3D Story inputs: cast, speaking style, camera energy, setting.';
comment on column public.video_generations.story_plan is
  '3D Story shot plan and character sheets, written by the pipeline.';

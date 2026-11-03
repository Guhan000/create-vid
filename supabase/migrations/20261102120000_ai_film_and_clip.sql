-- AI Film + AI Clip: two new generator families with no voiceover. Every
-- sound comes from the video model itself.
--
-- ai_film: a prompt (+ 0-3 reference images) becomes one stitched 30/60/90s
--   film with native dialogue and sound.
-- ai_clip: one 1-15s clip from a chosen Replicate model (+ optional start/end
--   frame or reference images).
--
-- Existing rows and families are untouched: the family check only gains two
-- values, the duration check only gains 1-15s for ai_clip rows, and the three
-- new jsonb columns are nullable. Safe to run more than once.

-- 1. generator_family: re-create the check with the two new families. Drop
--    every family list check (whatever its name) but never the duration check
--    below, which also mentions generator_family.
do $$
declare
  conname text;
begin
  for conname in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'video_generations'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%generator_family%'
      and pg_get_constraintdef(c.oid) not ilike '%duration_seconds%'
  loop
    execute format('alter table public.video_generations drop constraint %I', conname);
  end loop;
end $$;

alter table public.video_generations
  add constraint video_generations_generator_family_check
  check (
    generator_family in (
      'faceless',
      'gameplay',
      'fake_text',
      'reddit_text',
      'avatar',
      'talking_character',
      'ai_film',
      'ai_clip'
    )
  );

-- 2. duration_seconds: 30/60/90 for every family as before; AI Clip rows
--    also allow 1-15s. Drops the original inline check (auto-named
--    video_generations_duration_seconds_check) and any earlier copy of this one.
do $$
declare
  conname text;
begin
  for conname in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'video_generations'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%duration_seconds%'
  loop
    execute format('alter table public.video_generations drop constraint %I', conname);
  end loop;
end $$;

alter table public.video_generations
  add constraint video_generations_duration_seconds_check
  check (
    duration_seconds in (30, 60, 90)
    or (generator_family = 'ai_clip' and duration_seconds between 1 and 15)
  );

-- 3. Settings and plan columns (nullable; only the new families write them).
alter table public.video_generations
  add column if not exists ai_film_settings jsonb,
  add column if not exists ai_film_plan jsonb,
  add column if not exists ai_clip_settings jsonb;

alter table public.video_generations
  drop constraint if exists video_generations_ai_film_settings_check;
alter table public.video_generations
  add constraint video_generations_ai_film_settings_check
  check (ai_film_settings is null or (jsonb_typeof(ai_film_settings) = 'object' and pg_column_size(ai_film_settings) <= 16384));

alter table public.video_generations
  drop constraint if exists video_generations_ai_film_plan_check;
alter table public.video_generations
  add constraint video_generations_ai_film_plan_check
  check (ai_film_plan is null or (jsonb_typeof(ai_film_plan) = 'object' and pg_column_size(ai_film_plan) <= 262144));

alter table public.video_generations
  drop constraint if exists video_generations_ai_clip_settings_check;
alter table public.video_generations
  add constraint video_generations_ai_clip_settings_check
  check (ai_clip_settings is null or (jsonb_typeof(ai_clip_settings) = 'object' and pg_column_size(ai_clip_settings) <= 16384));

comment on column public.video_generations.ai_film_settings is
  'AI Film inputs: quality, sound, voice style, 0-3 reference images, optional series parent.';
comment on column public.video_generations.ai_film_plan is
  'AI Film shot plan (title, synopsis, voice cards, shots), written by the pipeline.';
comment on column public.video_generations.ai_clip_settings is
  'AI Clip inputs: model, picked and generated seconds, resolution, aspect, optional images, USD/s snapshot.';

-- Verification (run after applying; read-only):
--   select conname, pg_get_constraintdef(oid) from pg_constraint
--    where conrelid = 'public.video_generations'::regclass
--      and conname in ('video_generations_generator_family_check', 'video_generations_duration_seconds_check',
--                      'video_generations_ai_film_settings_check', 'video_generations_ai_film_plan_check',
--                      'video_generations_ai_clip_settings_check');
--   select column_name, data_type, is_nullable from information_schema.columns
--    where table_schema = 'public' and table_name = 'video_generations'
--      and column_name in ('ai_film_settings', 'ai_film_plan', 'ai_clip_settings');

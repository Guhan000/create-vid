-- Video quality pipeline v2, phases 5-6.
--
-- genre: the user's choice in Moving/Full AI ('auto' = detected from the brief).
-- resolved_genre: the genre the script was actually written for (v2).
-- recurring_subject: the subject the input analysis found recurring across
--   the story (v2). It drives the character-sheet anchor for continuity.

alter table public.video_generations
  add column if not exists genre text not null default 'auto',
  add column if not exists resolved_genre text,
  add column if not exists recurring_subject text;

alter table public.video_generations
  drop constraint if exists video_generations_genre_check;
alter table public.video_generations
  add constraint video_generations_genre_check
  check (genre in (
    'auto', 'mystery', 'horror', 'motivation', 'drama_story', 'history', 'facts',
    'bedtime', 'finance', 'scifi', 'comedy', 'kids_education', 'tech_news', 'travel'
  ));

alter table public.video_generations
  drop constraint if exists video_generations_resolved_genre_check;
alter table public.video_generations
  add constraint video_generations_resolved_genre_check
  check (resolved_genre is null or resolved_genre in (
    'general', 'mystery', 'horror', 'motivation', 'drama_story', 'history', 'facts',
    'bedtime', 'finance', 'scifi', 'comedy', 'kids_education', 'tech_news', 'travel'
  ));

alter table public.video_generations
  drop constraint if exists video_generations_recurring_subject_check;
alter table public.video_generations
  add constraint video_generations_recurring_subject_check
  check (recurring_subject is null or char_length(recurring_subject) <= 300);

comment on column public.video_generations.genre is
  'User genre choice (Moving/Full AI); auto = detected from the brief.';
comment on column public.video_generations.resolved_genre is
  'Genre the v2 script was written for (general when none fits).';
comment on column public.video_generations.recurring_subject is
  'v2: recurring subject from input analysis; drives the continuity character sheet.';

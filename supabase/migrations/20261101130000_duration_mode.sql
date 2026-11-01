-- Video quality pipeline v2, phase 2: natural duration.
--
-- duration_seconds keeps meaning the selected target tier (30/60/90) and the
-- credit tier; the finished length (target ± 7s) lands in video_duration_secs.
-- duration_mode records how the target was chosen: 'fixed' (the user picked
-- it) or 'auto' (estimated from the brief and confirmed before charging).

alter table public.video_generations
  add column if not exists duration_mode text not null default 'fixed';

alter table public.video_generations
  drop constraint if exists video_generations_duration_mode_check;
alter table public.video_generations
  add constraint video_generations_duration_mode_check
  check (duration_mode in ('fixed', 'auto'));

comment on column public.video_generations.duration_mode is
  'How the target duration was chosen: fixed (user) or auto (estimated, confirmed before charging).';

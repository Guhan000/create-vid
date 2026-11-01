-- Video quality pipeline v2, phases 3-4.
--
-- voice_engine: who speaks a v2 UGC/3D take. 'pruna' = the Pro avatar
--   model's own voice reading the script; 'elevenlabs' = our narration audio
--   drives the take. Null on legacy and faceless rows.
-- pruna_voice / pruna_voice_language: the Pruna voice enum values used.
-- scene_sound: v2 Full AI mixes each clip's generated ambient sound under the
--   narration.

alter table public.video_generations
  add column if not exists voice_engine text,
  add column if not exists pruna_voice text,
  add column if not exists pruna_voice_language text,
  add column if not exists scene_sound boolean not null default true;

alter table public.video_generations
  drop constraint if exists video_generations_voice_engine_check;
alter table public.video_generations
  add constraint video_generations_voice_engine_check
  check (voice_engine is null or voice_engine in ('elevenlabs', 'pruna'));

alter table public.video_generations
  drop constraint if exists video_generations_pruna_voice_check;
alter table public.video_generations
  add constraint video_generations_pruna_voice_check
  check (pruna_voice is null or char_length(pruna_voice) between 1 and 64);

comment on column public.video_generations.voice_engine is
  'v2 UGC/3D: elevenlabs (our narration drives the take) or pruna (the model speaks the script).';
comment on column public.video_generations.pruna_voice is
  'Pruna p-video-2-pro-avatar voice enum, e.g. "Zephyr (Female)".';
comment on column public.video_generations.pruna_voice_language is
  'Pruna voice_language enum, e.g. "English (US)".';
comment on column public.video_generations.scene_sound is
  'v2 Full AI: mix each clip''s generated ambient sound under the narration.';

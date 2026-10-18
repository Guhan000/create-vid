-- Source-audio timing diagnostics; no change to existing scenes or transcript JSON.
alter table public.video_generations add column audio_timeline jsonb;
alter table public.video_generations add constraint video_generations_audio_timeline_check
  check (audio_timeline is null or (
    jsonb_typeof(audio_timeline) = 'object'
    and audio_timeline @> '{"version":1,"timebase":"source_audio_seconds"}'::jsonb
  ));
comment on column public.video_generations.audio_timeline is
  'Versioned source-audio scene/shot timing with matched versus estimated diagnostics. Shot timings are not yet rendered.';

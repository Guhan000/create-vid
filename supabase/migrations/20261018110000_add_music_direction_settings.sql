-- Per-generation music direction lives beside the existing volume setting.
-- Nullable palette preserves every older generation and existing retries.
alter table public.video_generations
  add constraint video_generations_music_settings_palette_check
  check (
    music_settings -> 'palette' is null
    or jsonb_typeof(music_settings -> 'palette') = 'object'
  ) not valid;

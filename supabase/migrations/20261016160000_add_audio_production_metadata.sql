-- Nullable provenance fields; no change to existing row ownership/RLS.
alter table public.video_generations
  add column voice_direction jsonb,
  add column music_generation jsonb,
  add constraint video_generations_voice_direction_check check (voice_direction is null or (
    jsonb_typeof(voice_direction) = 'object' and voice_direction @> '{"version":1}'
  )),
  add constraint video_generations_music_generation_check check (music_generation is null or (
    jsonb_typeof(music_generation) = 'object' and music_generation @> '{"version":1}'
  ));

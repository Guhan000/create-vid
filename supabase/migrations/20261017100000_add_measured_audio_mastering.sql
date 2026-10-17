alter table public.video_generations
  add column voice_mastering jsonb,
  add column audio_mastering jsonb,
  add constraint video_generations_voice_mastering_check check (voice_mastering is null or (
    voice_mastering @> '{"version":1,"kind":"voice"}' and jsonb_typeof(voice_mastering->'after') is not distinct from 'object'
  )),
  add constraint video_generations_audio_mastering_check check (audio_mastering is null or (
    audio_mastering @> '{"version":1,"kind":"video"}' and jsonb_typeof(audio_mastering->'after') is not distinct from 'object'
  ));

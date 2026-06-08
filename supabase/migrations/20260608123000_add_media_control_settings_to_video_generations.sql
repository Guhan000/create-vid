-- User-facing media controls for faceless generation.
-- voice_id already being nullable represents "no voiceover".

alter table public.video_generations
  add column if not exists music_settings jsonb not null default '{"volume":0.2}'::jsonb,
  add column if not exists caption_settings jsonb not null default '{"placement":"bottom","textColor":"#FFFFFF","backgroundColor":"transparent"}'::jsonb;

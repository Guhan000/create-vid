alter table public.video_generations
  add column if not exists voice_delivery_style text not null default 'auto';

alter table public.video_generations
  add constraint video_generations_voice_delivery_style_check
  check (voice_delivery_style in ('auto', 'calm', 'warm', 'energetic', 'dramatic', 'authoritative', 'playful'));

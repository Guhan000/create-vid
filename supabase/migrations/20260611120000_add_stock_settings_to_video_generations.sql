-- Stock faceless generations use external stock-video providers. Keep the
-- provider/search contract on the parent row while selected per-scene assets
-- live inside the existing scenes jsonb payload.

alter table public.video_generations
  add column if not exists stock_settings jsonb not null default
    '{"primaryProvider":"pexels","fallbackProvider":"pixabay","searchStrategy":"scene_keywords"}'::jsonb;

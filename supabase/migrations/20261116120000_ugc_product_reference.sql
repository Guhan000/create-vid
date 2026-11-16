-- UGC product reference: the creator holds (or stands beside) the user's
-- uploaded product. Plan: docs/ugc-product-reference-plan.md §5.
--
-- 1. product_references: the user's product library. One row per uploaded
--    main photo, with its vision analysis cached so a repeat ad never pays
--    for it again. Service role only (like video_generation_jobs): every read
--    and write goes through server code that filters by user_id.
-- 2. video_generations.product_reference: per-video product state (null for
--    every existing row and for UGC videos without a product).
--
-- Additive only, nothing existing changes. Safe to run more than once.

create table if not exists public.product_references (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  object_key text not null,
  angle_object_keys text[] not null default '{}',
  name text,
  interaction text,
  analysis jsonb,
  analysis_model text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  constraint product_references_object_key_format
    check (object_key ~ '^references/[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\.(png|jpg|webp)$'),
  constraint product_references_angles_max
    check (coalesce(array_length(angle_object_keys, 1), 0) <= 2),
  constraint product_references_name_length
    check (name is null or char_length(name) <= 60),
  constraint product_references_interaction_check
    check (interaction is null or interaction in ('hold', 'hold_two_hands', 'table', 'beside')),
  constraint product_references_status_check
    check (status in ('pending', 'ready', 'blocked'))
);

-- Re-analysing the same upload updates its row instead of adding a copy.
create unique index if not exists product_references_user_object_key_idx
  on public.product_references (user_id, object_key);

-- "Recent products" in the UGC form.
create index if not exists product_references_user_recent_idx
  on public.product_references (user_id, last_used_at desc);

alter table public.product_references enable row level security;
revoke all on public.product_references from anon, authenticated;
grant all on public.product_references to service_role;

alter table public.video_generations
  add column if not exists product_reference jsonb;

comment on column public.video_generations.product_reference is
  'UGC product reference state (lib/ugc-product/types.ts GenerationProductReference); null when no product.';

-- Check after running (expects 1 table row, 1 column row):
--   select to_regclass('public.product_references');
--   select column_name from information_schema.columns
--    where table_schema = 'public' and table_name = 'video_generations' and column_name = 'product_reference';

-- Social scheduling foundation. YouTube is implemented first; Instagram and
-- TikTok can use the same post/target model when their approvals are ready.

create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('youtube', 'instagram', 'tiktok')),
  platform_account_id text null,
  display_name text null,
  access_token_encrypted text not null,
  refresh_token_encrypted text null,
  expires_at timestamptz null,
  scopes text[] not null default '{}',
  status text not null default 'connected'
    check (status in ('connected', 'needs_reauth', 'disconnected')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.scheduled_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  video_generation_id uuid not null references public.video_generations(id) on delete cascade,
  title text not null,
  description text not null default '',
  scheduled_at timestamptz not null,
  timezone text not null default 'UTC',
  youtube_privacy_status text not null default 'public'
    check (youtube_privacy_status in ('public', 'unlisted', 'private')),
  status text not null default 'scheduled'
    check (status in ('scheduled', 'queued', 'uploading', 'published', 'failed', 'cancelled')),
  error_message text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz null
);

create table if not exists public.scheduled_post_targets (
  id uuid primary key default gen_random_uuid(),
  scheduled_post_id uuid not null references public.scheduled_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('youtube', 'instagram', 'tiktok')),
  social_account_id uuid null references public.social_accounts(id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'queued', 'uploading', 'scheduled', 'published', 'failed', 'cancelled')),
  external_post_id text null,
  external_url text null,
  error_message text null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists social_accounts_user_platform_idx
  on public.social_accounts (user_id, platform);

create unique index if not exists social_accounts_user_platform_account_uidx
  on public.social_accounts (user_id, platform, coalesce(platform_account_id, ''));

create index if not exists scheduled_posts_user_scheduled_idx
  on public.scheduled_posts (user_id, scheduled_at desc);

create index if not exists scheduled_posts_status_idx
  on public.scheduled_posts (status, scheduled_at);

create index if not exists scheduled_post_targets_post_idx
  on public.scheduled_post_targets (scheduled_post_id);

drop trigger if exists social_accounts_set_updated_at on public.social_accounts;
create trigger social_accounts_set_updated_at
  before update on public.social_accounts
  for each row execute procedure public.set_updated_at();

drop trigger if exists scheduled_posts_set_updated_at on public.scheduled_posts;
create trigger scheduled_posts_set_updated_at
  before update on public.scheduled_posts
  for each row execute procedure public.set_updated_at();

drop trigger if exists scheduled_post_targets_set_updated_at on public.scheduled_post_targets;
create trigger scheduled_post_targets_set_updated_at
  before update on public.scheduled_post_targets
  for each row execute procedure public.set_updated_at();

alter table public.social_accounts enable row level security;
alter table public.scheduled_posts enable row level security;
alter table public.scheduled_post_targets enable row level security;

create policy "Users can read own social accounts"
  on public.social_accounts for select
  using (auth.uid() = user_id);

create policy "Users can insert own social accounts"
  on public.social_accounts for insert
  with check (auth.uid() = user_id);

create policy "Users can update own social accounts"
  on public.social_accounts for update
  using (auth.uid() = user_id);

create policy "Users can delete own social accounts"
  on public.social_accounts for delete
  using (auth.uid() = user_id);

create policy "Users can read own scheduled posts"
  on public.scheduled_posts for select
  using (auth.uid() = user_id);

create policy "Users can insert own scheduled posts"
  on public.scheduled_posts for insert
  with check (auth.uid() = user_id);

create policy "Users can update own scheduled posts"
  on public.scheduled_posts for update
  using (auth.uid() = user_id);

create policy "Users can delete own scheduled posts"
  on public.scheduled_posts for delete
  using (auth.uid() = user_id);

create policy "Users can read own scheduled post targets"
  on public.scheduled_post_targets for select
  using (auth.uid() = user_id);

create policy "Users can insert own scheduled post targets"
  on public.scheduled_post_targets for insert
  with check (auth.uid() = user_id);

create policy "Users can update own scheduled post targets"
  on public.scheduled_post_targets for update
  using (auth.uid() = user_id);

create policy "Users can delete own scheduled post targets"
  on public.scheduled_post_targets for delete
  using (auth.uid() = user_id);

-- Expand the YouTube-first scheduler into an independently tracked,
-- multi-platform publishing model. Existing YouTube rows remain valid and
-- continue to fall back to the parent post fields when target settings are {}.

alter table public.scheduled_posts
  drop constraint if exists scheduled_posts_status_check;

alter table public.scheduled_posts
  add constraint scheduled_posts_status_check
  check (status in (
    'scheduled', 'queued', 'uploading', 'published',
    'partially_published', 'failed', 'cancelled'
  ));

alter table public.scheduled_post_targets
  add column if not exists settings jsonb not null default '{}'::jsonb,
  add column if not exists published_at timestamptz null,
  add column if not exists attempt_count integer not null default 0
    check (attempt_count >= 0),
  add column if not exists last_attempt_at timestamptz null;

create unique index if not exists scheduled_post_targets_post_platform_uidx
  on public.scheduled_post_targets (scheduled_post_id, platform);

create index if not exists scheduled_post_targets_dispatch_idx
  on public.scheduled_post_targets (status, scheduled_post_id)
  where status in ('pending', 'failed');

create or replace function public.recompute_scheduled_post_status(
  p_scheduled_post_id uuid
)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_status text;
  v_error text;
  v_published_at timestamptz;
begin
  if not exists (
    select 1
    from public.scheduled_posts
    where id = p_scheduled_post_id
  ) then
    raise exception 'Scheduled post was not found';
  end if;

  select
    case
      when count(*) = 0 then 'failed'
      when bool_and(status = 'published') then 'published'
      when bool_and(status = 'cancelled') then 'cancelled'
      when bool_or(status = 'uploading') then 'uploading'
      when bool_or(status = 'queued') then 'queued'
      when bool_or(status in ('pending', 'scheduled')) then 'scheduled'
      when bool_or(status = 'published') then 'partially_published'
      else 'failed'
    end,
    max(error_message) filter (where error_message is not null),
    max(published_at)
  into v_status, v_error, v_published_at
  from public.scheduled_post_targets
  where scheduled_post_id = p_scheduled_post_id;

  update public.scheduled_posts
  set status = v_status,
      error_message = case
        when v_status in ('failed', 'partially_published') then v_error
        else null
      end,
      published_at = case
        when v_status in ('published', 'partially_published') then v_published_at
        else published_at
      end
  where id = p_scheduled_post_id;

  return v_status;
end;
$$;

create or replace function public.create_scheduled_post_with_targets(
  p_video_generation_id uuid,
  p_title text,
  p_description text,
  p_scheduled_at timestamptz,
  p_timezone text,
  p_youtube_privacy_status text,
  p_targets jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_post_id uuid;
  v_target jsonb;
  v_target_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if jsonb_typeof(p_targets) <> 'array' then
    raise exception 'Targets must be an array';
  end if;

  v_target_count := jsonb_array_length(p_targets);
  if v_target_count < 1 or v_target_count > 3 then
    raise exception 'Choose between one and three publish targets';
  end if;
  if (
    select count(distinct item->>'platform')
    from jsonb_array_elements(p_targets) item
  ) <> v_target_count then
    raise exception 'Choose at most one account per platform';
  end if;
  if not exists (
    select 1
    from public.video_generations
    where id = p_video_generation_id
      and user_id = v_user_id
      and status = 'completed'
      and video_url is not null
  ) then
    raise exception 'Pick a completed rendered video';
  end if;

  for v_target in select value from jsonb_array_elements(p_targets)
  loop
    if (v_target->>'platform') not in ('youtube', 'instagram', 'tiktok') then
      raise exception 'Unsupported social platform';
    end if;
    if not exists (
      select 1
      from public.social_accounts
      where id = (v_target->>'socialAccountId')::uuid
        and user_id = v_user_id
        and platform = v_target->>'platform'
        and status = 'connected'
    ) then
      raise exception 'A selected social account is unavailable';
    end if;
  end loop;

  insert into public.scheduled_posts (
    user_id,
    video_generation_id,
    title,
    description,
    scheduled_at,
    timezone,
    youtube_privacy_status,
    status
  ) values (
    v_user_id,
    p_video_generation_id,
    left(trim(p_title), 100),
    left(trim(coalesce(p_description, '')), 5000),
    p_scheduled_at,
    coalesce(nullif(trim(p_timezone), ''), 'UTC'),
    p_youtube_privacy_status,
    'scheduled'
  ) returning id into v_post_id;

  insert into public.scheduled_post_targets (
    scheduled_post_id,
    user_id,
    platform,
    social_account_id,
    status,
    settings,
    metadata
  )
  select
    v_post_id,
    v_user_id,
    item->>'platform',
    (item->>'socialAccountId')::uuid,
    'pending',
    coalesce(item->'settings', '{}'::jsonb),
    '{}'::jsonb
  from jsonb_array_elements(p_targets) item;

  return v_post_id;
end;
$$;

revoke all on function public.create_scheduled_post_with_targets(
  uuid, text, text, timestamptz, text, text, jsonb
) from public;

grant execute on function public.create_scheduled_post_with_targets(
  uuid, text, text, timestamptz, text, text, jsonb
) to authenticated;

revoke all on function public.recompute_scheduled_post_status(uuid)
  from public;

grant execute on function public.recompute_scheduled_post_status(uuid)
  to authenticated, service_role;

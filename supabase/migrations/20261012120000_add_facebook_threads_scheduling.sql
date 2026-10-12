-- Add Facebook Pages and Threads to the existing shared social scheduler.
-- This is additive: existing YouTube, Instagram, and TikTok rows are unchanged.

alter table public.social_accounts
  drop constraint if exists social_accounts_platform_check;

alter table public.social_accounts
  add constraint social_accounts_platform_check
  check (platform in ('youtube', 'instagram', 'facebook', 'threads', 'tiktok'));

alter table public.scheduled_post_targets
  drop constraint if exists scheduled_post_targets_platform_check;

alter table public.scheduled_post_targets
  add constraint scheduled_post_targets_platform_check
  check (platform in ('youtube', 'instagram', 'facebook', 'threads', 'tiktok'));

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
  if v_target_count < 1 or v_target_count > 5 then
    raise exception 'Choose between one and five publish targets';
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
    if (v_target->>'platform') not in ('youtube', 'instagram', 'facebook', 'threads', 'tiktok') then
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
    user_id, video_generation_id, title, description, scheduled_at,
    timezone, youtube_privacy_status, status
  ) values (
    v_user_id, p_video_generation_id, left(trim(p_title), 100),
    left(trim(coalesce(p_description, '')), 5000), p_scheduled_at,
    coalesce(nullif(trim(p_timezone), ''), 'UTC'),
    p_youtube_privacy_status, 'scheduled'
  ) returning id into v_post_id;

  insert into public.scheduled_post_targets (
    scheduled_post_id, user_id, platform, social_account_id,
    status, settings, metadata
  )
  select
    v_post_id, v_user_id, item->>'platform',
    (item->>'socialAccountId')::uuid, 'pending',
    coalesce(item->'settings', '{}'::jsonb), '{}'::jsonb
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

-- Profiles are identity mirrors created by Auth, not browser-owned records.
-- Keep billing columns server-controlled and repair users created before this trigger.
begin;
set local lock_timeout = '5s';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(to_jsonb(new)->>'email', metadata->>'email'),
    coalesce(metadata->>'full_name', metadata->>'name'),
    coalesce(metadata->>'avatar_url', metadata->>'picture')
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Existing auth users do not fire the insert trigger again. Repair missing rows
-- and synchronize identity fields without touching paid-plan columns.
insert into public.profiles (id, email, full_name, avatar_url)
select
  u.id,
  coalesce(to_jsonb(u)->>'email', u.raw_user_meta_data->>'email'),
  coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
  coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture')
from auth.users u
on conflict (id) do update set
  email = excluded.email,
  full_name = coalesce(excluded.full_name, public.profiles.full_name),
  avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
  updated_at = now();

revoke insert, update, delete on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

commit;

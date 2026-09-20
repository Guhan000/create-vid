-- Recheck connected Google/YouTube accounts independently of token refreshes
-- caused by uploads so revoked access and stale profile data are removed.
alter table public.social_accounts
  add column if not exists last_verified_at timestamptz;

update public.social_accounts
set last_verified_at = created_at
where last_verified_at is null;

alter table public.social_accounts
  alter column last_verified_at set default now(),
  alter column last_verified_at set not null;

create index if not exists social_accounts_verification_due_idx
  on public.social_accounts (last_verified_at)
  where platform = 'youtube';

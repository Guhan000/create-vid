-- Allow users to connect more than one account per platform. Reconnecting the
-- same provider account still updates one row, enforced by the unique index.

alter table public.social_accounts
  drop constraint if exists social_accounts_user_id_platform_key;

create unique index if not exists social_accounts_user_platform_account_uidx
  on public.social_accounts (user_id, platform, coalesce(platform_account_id, ''));

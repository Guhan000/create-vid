-- Affiliate referral attribution (Affonso).
--
-- One row per user, first touch only: the `affonso_referral` cookie value the
-- user had when they signed up (or, if none then, when they first opened a
-- subscription checkout). Subscription checkouts pass it to Dodo as
-- `affonso_referral` metadata; Affonso reads it from its own Dodo webhook.
-- Credit top-ups and plan upgrades never carry it.
--
-- Additive: a new service-role-only table. Nothing existing is changed, and
-- no billing, credit or generation logic reads it.
-- Rollback: drop table public.referral_attributions;
begin;
set local lock_timeout = '5s';

create table public.referral_attributions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  provider text not null default 'affonso' check (provider in ('affonso')),
  referral_id text not null check (referral_id ~ '^[A-Za-z0-9_-]{1,128}$'),
  source text not null check (source in ('signup', 'checkout')),
  captured_at timestamptz not null default now(),
  signup_reported_at timestamptz null
);
alter table public.referral_attributions enable row level security;
revoke all on public.referral_attributions from public, anon, authenticated;
grant all on public.referral_attributions to service_role;

commit;

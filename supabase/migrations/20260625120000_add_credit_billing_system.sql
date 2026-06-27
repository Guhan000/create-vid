-- Credit billing system. Credits are granted by subscription/checkout events
-- and debited when a generation is accepted into the pipeline.

alter table public.profiles
  add column if not exists current_plan_id text null,
  add column if not exists current_billing_interval text null
    check (current_billing_interval in ('monthly', 'yearly'));

create table if not exists public.credit_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  plan_id text null,
  billing_interval text null check (billing_interval in ('monthly', 'yearly')),
  current_period_started_at timestamptz null,
  current_period_ends_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount integer not null,
  balance_after integer not null check (balance_after >= 0),
  type text not null check (type in ('grant', 'debit', 'refund', 'adjustment')),
  source text not null,
  reference_id text null,
  description text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists credit_transactions_user_created_idx
  on public.credit_transactions (user_id, created_at desc);

create unique index if not exists credit_transactions_subscription_reference_uidx
  on public.credit_transactions (user_id, source, reference_id)
  where source = 'subscription' and reference_id is not null;

create unique index if not exists credit_transactions_generation_refund_uidx
  on public.credit_transactions (user_id, source, reference_id)
  where source = 'video_generation_refund' and reference_id is not null;

alter table public.video_generations
  add column if not exists credit_cost integer not null default 0,
  add column if not exists credit_transaction_id uuid null
    references public.credit_transactions(id) on delete set null;

drop trigger if exists credit_accounts_set_updated_at on public.credit_accounts;
create trigger credit_accounts_set_updated_at
  before update on public.credit_accounts
  for each row execute procedure public.set_updated_at();

alter table public.credit_accounts enable row level security;
alter table public.credit_transactions enable row level security;

create policy "Users can read own credit account"
  on public.credit_accounts for select
  using (auth.uid() = user_id);

create policy "Users can read own credit transactions"
  on public.credit_transactions for select
  using (auth.uid() = user_id);

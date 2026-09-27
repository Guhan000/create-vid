-- Additive Dodo integration. No existing balances, plans, media, or history are reset.
create table public.billing_customers (
  provider text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_id text not null,
  created_at timestamptz not null default now(),
  primary key(provider, user_id), unique(provider, customer_id), unique(provider, user_id, customer_id)
);
create table public.billing_checkout_attempts (
  provider text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null default gen_random_uuid(),
  product_id text not null,
  session_id text null,
  checkout_url text null,
  expires_at timestamptz not null default now() + interval '25 hours',
  primary key(provider, user_id)
);
create table public.billing_subscriptions (
  provider text not null,
  subscription_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_id text not null,
  product_id text not null,
  status text not null,
  cancel_at_period_end boolean not null default false,
  period_start timestamptz not null,
  period_end timestamptz not null,
  observed_at timestamptz not null default now(),
  primary key(provider, subscription_id),
  foreign key(provider, user_id, customer_id) references public.billing_customers(provider, user_id, customer_id)
);
create index billing_subscriptions_user_idx on public.billing_subscriptions(user_id, provider);
create table public.billing_webhook_events (
  provider text not null,
  event_id text not null,
  event_type text not null,
  processed_at timestamptz not null default now(),
  primary key(provider, event_id)
);
-- Persist reversals even when they arrive before the original paid webhook.
create table public.billing_payment_reversals (
  provider text not null,
  payment_id text not null,
  reason text not null,
  created_at timestamptz not null default now(),
  primary key(provider, payment_id)
);
alter table public.billing_customers enable row level security;
alter table public.billing_checkout_attempts enable row level security;
alter table public.billing_subscriptions enable row level security;
alter table public.billing_webhook_events enable row level security;
alter table public.billing_payment_reversals enable row level security;
revoke all on public.billing_customers, public.billing_checkout_attempts, public.billing_subscriptions,
  public.billing_webhook_events, public.billing_payment_reversals from public, anon, authenticated;
grant all on public.billing_customers, public.billing_checkout_attempts, public.billing_subscriptions,
  public.billing_webhook_events, public.billing_payment_reversals to service_role;
grant select on public.billing_subscriptions to authenticated;
create policy "Read own billing subscriptions" on public.billing_subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);

create function public.begin_billing_checkout(p_provider text, p_user_id uuid, p_product_id text)
returns public.billing_checkout_attempts language plpgsql security invoker set search_path = '' as $$
declare a public.billing_checkout_attempts;
begin
  perform public.refresh_credit_account(p_user_id);
  if exists(select 1 from public.billing_paid_terms where user_id=p_user_id and revoked_at is null and ends_at>now()) then
    raise exception 'An existing paid term is still active. Manage your subscription instead.';
  end if;
  select * into a from public.billing_checkout_attempts where provider=p_provider and user_id=p_user_id;
  if a.request_id is not null and a.expires_at>now() then
    if a.product_id<>p_product_id then raise exception 'A checkout for another plan is already open. Resume it or wait for it to expire.'; end if;
    return a;
  end if;
  insert into public.billing_checkout_attempts(provider,user_id,product_id)
    values(p_provider,p_user_id,p_product_id)
    on conflict(provider,user_id) do update set product_id=excluded.product_id,
      request_id=excluded.request_id, session_id=null, checkout_url=null, expires_at=excluded.expires_at
    returning * into a;
  return a;
end;
$$;

create function public.apply_provider_paid_term(
  p_user_id uuid, p_provider text, p_payment_reference text, p_plan_id text, p_interval text,
  p_starts_at timestamptz, p_ends_at timestamptz
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare term_id uuid;
begin
  -- Shared with reversal processing. Lock order: payment advisory lock, then account.
  perform pg_advisory_xact_lock(hashtextextended(p_provider || ':' || p_payment_reference, 0));
  if exists(select 1 from public.billing_payment_reversals where provider=p_provider and payment_id=p_payment_reference) then
    return null;
  end if;
  term_id := public.record_paid_credit_term(p_user_id,p_provider,p_payment_reference,p_plan_id,p_interval,p_starts_at,p_ends_at);
  return term_id;
end;
$$;
create function public.reverse_provider_payment(p_provider text,p_payment_id text,p_reason text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_provider || ':' || p_payment_id, 0));
  insert into public.billing_payment_reversals(provider,payment_id,reason)
    values(p_provider,p_payment_id,p_reason) on conflict do nothing;
  if exists(select 1 from public.billing_paid_terms where provider=p_provider and payment_reference=p_payment_id) then
    perform public.revoke_paid_credit_term(p_provider,p_payment_id);
  end if;
end;
$$;
revoke execute on function public.begin_billing_checkout(text,uuid,text),
  public.apply_provider_paid_term(uuid,text,text,text,text,timestamptz,timestamptz),
  public.reverse_provider_payment(text,text,text) from public, anon, authenticated;
grant execute on function public.begin_billing_checkout(text,uuid,text),
  public.apply_provider_paid_term(uuid,text,text,text,text,timestamptz,timestamptz),
  public.reverse_provider_payment(text,text,text) to service_role;

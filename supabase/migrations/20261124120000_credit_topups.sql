-- One-time credit top-ups for active subscribers (Dodo one-time product).
--
-- $50 = 4,000 credits; $50 to $500 per purchase (quantity 1-10); at most
-- $2,000 per user in any rolling 24 hours. Top-up credits are added to
-- credit_accounts.balance only, never to subscription_balance, so they live in
-- the existing non-expiring bucket: refresh_credit_account already wipes only
-- subscription_balance at period end, and reserve_generation_credits already
-- spends plan credits first. Keep the constants in sync with lib/billing/topup.ts.
--
-- Additive. Existing objects changed (bodies copied exactly, new block added):
--   * get_billing_access: an ENDED subscription (cancelled/expired/failed)
--     with no active paid term no longer blocks generation, so top-up credits
--     stay usable after cancelling. planId is null there, so the video queue
--     ranks those users lowest. Every other state returns exactly as before.
--   * reverse_provider_payment: a refund/chargeback of a top-up claws back the
--     top-up credits that are still unspent (never below zero).
-- Nothing here changes balances, ledger rows, paid terms or credit periods.
-- Rollback: docs/billing-topups.md.
begin;
set local lock_timeout = '5s';

create table public.billing_topups (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  quantity integer not null check (quantity between 1 and 10),
  credits integer not null,
  amount_cents integer not null,
  status text not null default 'pending'
    check (status in ('pending', 'superseded', 'closed', 'granted', 'reversed')),
  session_id text null,
  checkout_url text null,
  payment_id text null,
  clawed_back integer null check (clawed_back is null or clawed_back >= 0),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '2 hours',
  granted_at timestamptz null,
  reversed_at timestamptz null,
  check (credits = quantity * 4000),
  check (amount_cents = quantity * 5000),
  unique (provider, payment_id),
  unique (provider, session_id)
);
create index billing_topups_user_idx on public.billing_topups(user_id, created_at desc);
alter table public.billing_topups enable row level security;
revoke all on public.billing_topups from public, anon, authenticated;
grant all on public.billing_topups to service_role;
grant select on public.billing_topups to authenticated;
create policy "Read own credit top-ups" on public.billing_topups for select to authenticated
  using ((select auth.uid()) = user_id);

-- One grant and at most one clawback ledger row per top-up.
create unique index credit_transactions_topup_uidx
  on public.credit_transactions (user_id, source, reference_id)
  where source = 'topup' and reference_id is not null;
create unique index credit_transactions_topup_reversal_uidx
  on public.credit_transactions (user_id, source, reference_id)
  where source = 'topup_reversal' and reference_id is not null;

-- Same body as 20260927150000_add_subscription_upgrades_and_access.sql plus one
-- early branch for ended subscriptions (see header).
create or replace function public.get_billing_access(p_user_id uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare s public.billing_subscriptions; t public.billing_paid_terms; reason text;
begin
 select * into s from public.billing_subscriptions where user_id=p_user_id
 order by (status not in ('cancelled','expired','failed')) desc,period_end desc,observed_at desc limit 1;
 if s.subscription_id is null then return jsonb_build_object('blocked',false); end if;
 select * into t from public.billing_paid_terms where user_id=p_user_id and provider=s.provider
   and starts_at<=now() and ends_at>now() and revoked_at is null order by starts_at desc limit 1;
 -- Ended subscription and no paid term: nothing is owed. Remaining credits
 -- (top-ups never expire) stay spendable; plan credits already expired.
 if s.status in ('cancelled','expired','failed') and t.id is null then
   return jsonb_build_object('blocked',false,'message',null,'subscriptionId',s.subscription_id,
     'status',s.status,'planId',null,'interval',s.billing_interval,
     'renewalAt',s.period_end,'cancelAtPeriodEnd',s.cancel_at_period_end);
 end if;
 if s.status in ('past_due','on_hold','failed') or (s.last_failed_at is not null and (s.last_paid_at is null or s.last_failed_at>s.last_paid_at)) then
   reason:='Payment failed. Update your payment method in Manage billing to resume generation.';
 elsif s.status='paused' then reason:='Your subscription is paused. Resume it in Manage billing.';
 elsif t.id is null then reason:='Generation is paused until a subscription payment is confirmed. Open Manage billing to review your subscription.';
 end if;
 return jsonb_build_object('blocked',reason is not null,'message',reason,'subscriptionId',s.subscription_id,
   'status',s.status,'planId',coalesce(t.plan_id,s.plan_id),'interval',coalesce(t.billing_interval,s.billing_interval),
   'renewalAt',coalesce(t.ends_at,s.period_end),'cancelAtPeriodEnd',s.cancel_at_period_end);
end;
$$;

-- Who may buy a top-up right now, and how much of the rolling 24-hour cap is
-- left. Read-only. Open (pending or superseded, unexpired) checkouts reserve
-- their amount so several open checkouts cannot pass the cap together.
create function public.get_topup_state(p_user_id uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  access jsonb;
  used integer;
  remaining integer;
  resets timestamptz;
  code text;
  msg text;
begin
  access := public.get_billing_access(p_user_id);
  select coalesce(sum(amount_cents), 0),
    min(case when status = 'granted' then granted_at + interval '24 hours' else expires_at end)
    into used, resets
    from public.billing_topups
    where user_id = p_user_id and (
      (status = 'granted' and granted_at > now() - interval '24 hours') or
      (status in ('pending', 'superseded') and expires_at > now()));
  remaining := greatest(0, 200000 - used);
  if coalesce((access->>'blocked')::boolean, false) then
    code := 'billing'; msg := coalesce(access->>'message', 'Resolve your billing issue in Manage billing first.');
  elsif coalesce(access->>'status', '') <> 'active' or not exists(
    select 1 from public.billing_paid_terms where user_id = p_user_id and revoked_at is null
      and starts_at <= now() and ends_at > now()) then
    code := 'subscription'; msg := 'Credit top-ups are available with an active subscription.';
  elsif exists(select 1 from public.billing_topups where user_id = p_user_id and status = 'reversed') then
    code := 'unavailable'; msg := 'Credit top-ups are unavailable on this account. Contact support.';
  elsif remaining < 5000 then
    code := 'daily_limit'; msg := 'You have reached the $2,000 daily top-up limit.';
  end if;
  return jsonb_build_object(
    'eligible', code is null,
    'reason', code,
    'message', msg,
    'usedCents', used,
    'remainingCents', remaining,
    'maxUnitsNow', case when code is null then least(10, remaining / 5000) else 0 end,
    'resetsAt', case when code = 'daily_limit' then resets else null end,
    -- Lets the billing page confirm a just-paid top-up after its redirect.
    'recentGrant', exists(select 1 from public.billing_topups where user_id = p_user_id
      and status = 'granted' and granted_at > now() - interval '30 minutes'));
end;
$$;

-- Opens (or reuses) a top-up checkout row. Serialized per user so parallel
-- requests cannot pass the daily cap together.
create function public.begin_topup_checkout(p_provider text, p_user_id uuid, p_quantity integer)
returns public.billing_topups language plpgsql security invoker set search_path='' as $$
declare r public.billing_topups; state jsonb;
begin
  if p_provider is null or btrim(p_provider) = '' or p_user_id is null then raise exception 'Invalid top-up request'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 10 then
    raise exception 'Choose a top-up between $50 and $500';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('topup:' || p_user_id::text, 0));
  update public.billing_topups set status = 'closed'
    where user_id = p_user_id and status = 'pending' and expires_at <= now();
  state := public.get_topup_state(p_user_id);
  if state->>'reason' in ('billing', 'subscription', 'unavailable') then raise exception '%', state->>'message'; end if;
  -- Reuse the open checkout for the same amount instead of opening another.
  -- Its amount is already counted in the cap.
  select * into r from public.billing_topups
    where user_id = p_user_id and provider = p_provider and status = 'pending' and expires_at > now()
      and quantity = p_quantity and session_id is not null
    order by created_at desc limit 1;
  if r.id is not null then return r; end if;
  -- A different amount replaces the open checkout. A superseded checkout that
  -- is still paid is honored, so it keeps its share of the cap until it expires
  -- (the cap read above already counts it either way).
  update public.billing_topups set status = 'superseded'
    where user_id = p_user_id and status = 'pending';
  if p_quantity * 5000 > (state->>'remainingCents')::integer then
    raise exception 'That amount is over your $2,000 daily top-up limit. You can add up to $% right now.',
      ((state->>'remainingCents')::integer / 5000) * 50;
  end if;
  insert into public.billing_topups(provider, user_id, quantity, credits, amount_cents)
    values (p_provider, p_user_id, p_quantity, p_quantity * 4000, p_quantity * 5000)
    returning * into r;
  return r;
end;
$$;

-- Grants a verified top-up payment once. Lock order matches the other payment
-- paths: payment advisory lock, then the top-up row, then the credit account.
create function public.grant_topup_credits(
  p_provider text, p_payment_id text, p_topup_id uuid, p_user_id uuid, p_quantity integer, p_amount_cents integer
) returns text language plpgsql security invoker set search_path='' as $$
declare r public.billing_topups; a public.credit_accounts;
begin
  if p_provider is null or p_payment_id is null or btrim(p_payment_id) = '' or p_topup_id is null or p_user_id is null then
    raise exception 'Invalid top-up grant';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_provider || ':' || p_payment_id, 0));
  select * into r from public.billing_topups where id = p_topup_id for update;
  if r.id is null or r.provider <> p_provider or r.user_id <> p_user_id then raise exception 'Unknown top-up'; end if;
  if r.quantity <> p_quantity or r.amount_cents <> p_amount_cents then
    raise exception 'Top-up payment does not match its checkout';
  end if;
  if r.payment_id is not null and r.payment_id <> p_payment_id then
    raise exception 'Top-up was already paid by another payment';
  end if;
  if r.status = 'granted' then return 'already_granted'; end if;
  if r.status = 'reversed' then return 'reversed'; end if;
  if exists(select 1 from public.billing_payment_reversals where provider = p_provider and payment_id = p_payment_id) then
    update public.billing_topups set status = 'reversed', payment_id = p_payment_id, reversed_at = now(), clawed_back = 0
      where id = r.id;
    return 'reversed';
  end if;
  perform public.refresh_credit_account(p_user_id);
  -- balance only: subscription_balance is untouched, so these never expire.
  update public.credit_accounts set balance = balance + r.credits where user_id = p_user_id returning * into a;
  insert into public.credit_transactions(user_id, amount, balance_after, type, source, reference_id, description, metadata)
    values (p_user_id, r.credits, a.balance, 'grant', 'topup', r.id::text, 'Credit top-up',
      jsonb_build_object('paymentId', p_payment_id, 'quantity', r.quantity, 'amountCents', r.amount_cents));
  update public.billing_topups set status = 'granted', payment_id = p_payment_id, granted_at = now() where id = r.id;
  return 'granted';
end;
$$;

-- Same body as 20260927150000_add_subscription_upgrades_and_access.sql plus the
-- top-up clawback at the end.
create or replace function public.reverse_provider_payment(p_provider text,p_payment_id text,p_reason text)
returns void language plpgsql security invoker set search_path='' as $$
declare r public.billing_plan_changes; t public.billing_paid_terms; tp public.billing_topups; a public.credit_accounts; clawback integer;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_provider||':'||p_payment_id,0));
 insert into public.billing_payment_reversals(provider,payment_id,reason) values(p_provider,p_payment_id,p_reason) on conflict do nothing;
 if exists(select 1 from public.billing_paid_terms where provider=p_provider and payment_reference=p_payment_id) then
   perform public.revoke_paid_credit_term(p_provider,p_payment_id);
 end if;
 select * into r from public.billing_plan_changes where provider=p_provider and payment_id=p_payment_id;
 if r.id is not null then
   select * into t from public.billing_paid_terms where id=r.term_id;
   perform public.revoke_paid_credit_term(t.provider,t.payment_reference);
 end if;
 -- Top-up: take back what is left of it (spent credits stay spent; never below
 -- zero; plan credits are never touched). A reversal that arrives before the
 -- grant is caught by grant_topup_credits via billing_payment_reversals.
 select * into tp from public.billing_topups where provider=p_provider and payment_id=p_payment_id for update;
 if tp.id is not null and tp.status='granted' then
   select * into a from public.refresh_credit_account(tp.user_id);
   clawback := least(tp.credits, greatest(a.balance - a.subscription_balance, 0));
   if clawback > 0 then
     update public.credit_accounts set balance = balance - clawback where user_id = tp.user_id returning * into a;
     insert into public.credit_transactions(user_id, amount, balance_after, type, source, reference_id, description, metadata)
       values (tp.user_id, -clawback, a.balance, 'adjustment', 'topup_reversal', tp.id::text, 'Credit top-up reversed',
         jsonb_build_object('paymentId', p_payment_id, 'reason', p_reason, 'credits', tp.credits, 'clawedBack', clawback));
   end if;
   update public.billing_topups set status='reversed', reversed_at=now(), clawed_back=clawback where id=tp.id;
 end if;
end;
$$;

revoke execute on function public.get_topup_state(uuid),
  public.begin_topup_checkout(text,uuid,integer),
  public.grant_topup_credits(text,text,uuid,uuid,integer,integer)
  from public, anon, authenticated;
grant execute on function public.get_topup_state(uuid),
  public.begin_topup_checkout(text,uuid,integer),
  public.grant_topup_credits(text,text,uuid,uuid,integer,integer)
  to service_role;
-- create or replace keeps the existing grants on get_billing_access and
-- reverse_provider_payment (service_role only); restated for clarity.
revoke execute on function public.get_billing_access(uuid), public.reverse_provider_payment(text,text,text)
  from public, anon, authenticated;
grant execute on function public.get_billing_access(uuid), public.reverse_provider_payment(text,text,text)
  to service_role;
commit;

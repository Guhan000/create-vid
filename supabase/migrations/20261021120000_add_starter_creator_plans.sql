-- Adds the $29 Starter and $49 Creator plans. 'standard' ($39 / 3,900 credits)
-- stays exactly as it was: it is now a legacy plan kept for existing
-- subscribers, whose renewals still grant 3,900 credits. Nothing here changes
-- balances, ledger rows, paid terms or scheduled credit periods.
--
-- Plan prices and credits live in two helpers so they are no longer repeated
-- as CASE literals inside the grant and upgrade functions. Keep them in sync
-- with BILLING_PLANS in lib/billing/credits.ts.
begin;

-- Allow the new plan ids on paid terms. The original inline CHECK has the
-- default name; drop whichever plan_id check exists rather than assume it.
do $$
declare c record;
begin
  for c in
    select con.conname from pg_constraint con
    where con.conrelid = 'public.billing_paid_terms'::regclass and con.contype = 'c'
      and pg_get_constraintdef(con.oid) like '%plan_id%'
  loop
    execute format('alter table public.billing_paid_terms drop constraint %I', c.conname);
  end loop;
end;
$$;
alter table public.billing_paid_terms add constraint billing_paid_terms_plan_id_check
  check (plan_id in ('starter', 'creator', 'standard', 'pro', 'ultra_pro', 'ultra_meter_1'));

-- Monthly credits per plan. Also the monthly price in cents (100 credits per $1).
create or replace function public.billing_plan_credits(p_plan text) returns integer
language sql immutable security invoker set search_path='' as $$
 select case p_plan when 'starter' then 2900 when 'creator' then 4900 when 'standard' then 3900
   when 'pro' then 8900 when 'ultra_pro' then 19900 when 'ultra_meter_1' then 29900 else null end;
$$;

-- Price of one billing term in cents: one month, or the whole year up front.
create function public.billing_plan_price_cents(p_plan text, p_interval text) returns integer
language sql immutable security invoker set search_path='' as $$
 select case p_interval
   when 'monthly' then public.billing_plan_credits(p_plan)
   when 'yearly' then case p_plan when 'starter' then 28800 when 'creator' then 50400 when 'standard' then 38400
     when 'pro' then 98400 when 'ultra_pro' then 230400 when 'ultra_meter_1' then 338400 else null end
   else null end;
$$;

-- Same body as 20260927120000_harden_credit_lifecycle.sql; credits now come
-- from billing_plan_credits instead of an inline CASE.
create or replace function public.record_paid_credit_term(
  p_user_id uuid, p_provider text, p_payment_reference text, p_plan_id text,
  p_interval text, p_starts_at timestamptz, p_ends_at timestamptz
) returns uuid language plpgsql security invoker set search_path = '' set timezone = 'UTC' as $$
declare
  existing public.billing_paid_terms;
  term_id uuid;
  credits integer;
  months integer;
  period_start timestamptz;
  period_end timestamptz;
begin
  if p_user_id is null or p_provider is null or btrim(p_provider) = '' or
    p_payment_reference is null or btrim(p_payment_reference) = '' or
    p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at then
    raise exception 'Invalid paid term';
  end if;
  credits := public.billing_plan_credits(p_plan_id);
  months := case p_interval when 'monthly' then 1 when 'yearly' then 12 else null end;
  if credits is null or months is null then raise exception 'Unknown plan or interval'; end if;
  -- Accept provider timestamps within one day of the expected boundary (DST).
  if abs(extract(epoch from (p_ends_at - (p_starts_at + make_interval(months => months))))) > 86400 then
    raise exception 'Paid term duration does not match interval';
  end if;
  perform public.refresh_credit_account(p_user_id);
  select * into existing from public.billing_paid_terms where provider = p_provider and payment_reference = p_payment_reference;
  if existing.id is not null then
    if existing.user_id <> p_user_id or existing.plan_id <> p_plan_id or existing.billing_interval <> p_interval
      or existing.starts_at <> p_starts_at or existing.ends_at <> p_ends_at then
      raise exception 'Payment reference already used with different details';
    end if;
    return existing.id;
  end if;
  if exists(select 1 from public.billing_paid_terms where user_id = p_user_id and revoked_at is null
    and starts_at < p_ends_at and ends_at > p_starts_at) then
    raise exception 'Paid terms overlap; schedule plan changes at the paid term end';
  end if;
  insert into public.billing_paid_terms(user_id, provider, payment_reference, plan_id, billing_interval, starts_at, ends_at, monthly_credits)
    values(p_user_id, p_provider, p_payment_reference, p_plan_id, p_interval, p_starts_at, p_ends_at, credits)
    returning id into term_id;
  for i in 0..months - 1 loop
    -- Always derive from the original anniversary: Jan 31 -> Feb 28 -> Mar 31.
    period_start := p_starts_at + make_interval(months => i);
    period_end := case when i = months - 1 then p_ends_at
      else p_starts_at + make_interval(months => i + 1) end;
    insert into public.credit_periods(user_id, term_id, starts_at, ends_at, allowance)
      values(p_user_id, term_id, period_start, period_end, credits);
  end loop;
  perform public.refresh_credit_account(p_user_id);
  return term_id;
end;
$$;

-- Same body as 20260927150000_add_subscription_upgrades_and_access.sql; prices
-- now come from billing_plan_price_cents, and the legacy 'standard' plan can no
-- longer be an upgrade target (the app already refuses it; this is the backstop).
create or replace function public.begin_subscription_upgrade(p_provider text,p_subscription_id text,p_user_id uuid,p_plan_id text,p_interval text,p_product_id text)
returns public.billing_plan_changes language plpgsql security invoker set search_path='' as $$
declare s public.billing_subscriptions; t public.billing_paid_terms; r public.billing_plan_changes; old_price integer; new_price integer;
begin
 perform public.refresh_credit_account(p_user_id);
 if (public.get_billing_access(p_user_id)->>'blocked')::boolean then raise exception 'Resolve your billing issue before upgrading'; end if;
 select * into s from public.billing_subscriptions where provider=p_provider and subscription_id=p_subscription_id and user_id=p_user_id;
 if s.subscription_id is null or s.status<>'active' or s.cancel_at_period_end then raise exception 'An active renewing subscription is required'; end if;
 select * into t from public.billing_paid_terms where provider=p_provider and user_id=p_user_id and revoked_at is null and starts_at<=now() and ends_at>now() order by starts_at desc limit 1;
 if t.id is null then raise exception 'Wait for your subscription payment to be confirmed'; end if;
 if p_interval<>t.billing_interval then raise exception 'Keep the current billing interval when upgrading'; end if;
 if p_plan_id='standard' or public.billing_plan_credits(p_plan_id) is null or public.billing_plan_credits(p_plan_id)<=t.monthly_credits then raise exception 'Only upgrades to a higher plan are allowed'; end if;
 select * into r from public.billing_plan_changes where provider=p_provider and subscription_id=p_subscription_id and status='pending';
 if r.id is not null then
   if r.to_plan_id<>p_plan_id then raise exception 'Another upgrade is pending. Finish or cancel its payment first'; end if;
   return r;
 end if;
 if t.ends_at<=now()+interval '10 minutes' then raise exception 'Please wait for renewal before upgrading'; end if;
 old_price:=public.billing_plan_price_cents(t.plan_id,p_interval);
 new_price:=public.billing_plan_price_cents(p_plan_id,p_interval);
 if old_price is null or new_price is null then raise exception 'Unknown plan or interval'; end if;
 insert into public.billing_plan_changes(provider,subscription_id,user_id,term_id,from_plan_id,to_plan_id,product_id,billing_interval,amount,expires_at)
 values(p_provider,p_subscription_id,p_user_id,t.id,t.plan_id,p_plan_id,p_product_id,p_interval,new_price-old_price,least(now()+interval '23 hours',t.ends_at)) returning * into r;
 return r;
end;
$$;

revoke execute on function public.billing_plan_credits(text), public.billing_plan_price_cents(text,text),
  public.record_paid_credit_term(uuid,text,text,text,text,timestamptz,timestamptz),
  public.begin_subscription_upgrade(text,text,uuid,text,text,text)
  from public, anon, authenticated;
grant execute on function public.billing_plan_credits(text), public.billing_plan_price_cents(text,text),
  public.record_paid_credit_term(uuid,text,text,text,text,timestamptz,timestamptz),
  public.begin_subscription_upgrade(text,text,uuid,text,text,text)
  to service_role;
commit;

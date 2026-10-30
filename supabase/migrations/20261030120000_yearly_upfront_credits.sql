-- Yearly plans grant all twelve months of credits up front: one credit period
-- spanning the paid year with allowance = monthly credits x 12. Unused credits
-- still expire when the period ends, exactly like monthly plans. Monthly plans
-- are unchanged.
--
-- Incremental migration: do not rerun earlier credit migrations. Existing paid
-- terms keep credit_schedule = 'monthly', so a yearly term recorded before this
-- migration finishes its original twelve-period schedule untouched.
begin;
set local lock_timeout = '5s';

alter table public.billing_paid_terms
  add column credit_schedule text not null default 'monthly'
    check (credit_schedule in ('monthly', 'upfront'));

-- Same body as 20261021120000_add_starter_creator_plans.sql, except new terms
-- get exactly one credit period: one month, or the whole year up front.
create or replace function public.record_paid_credit_term(
  p_user_id uuid, p_provider text, p_payment_reference text, p_plan_id text,
  p_interval text, p_starts_at timestamptz, p_ends_at timestamptz
) returns uuid language plpgsql security invoker set search_path = '' set timezone = 'UTC' as $$
declare
  existing public.billing_paid_terms;
  term_id uuid;
  credits integer;
  months integer;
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
  -- monthly_credits stays the per-month plan allowance; upgrades compare tiers with it.
  insert into public.billing_paid_terms(user_id, provider, payment_reference, plan_id, billing_interval, starts_at, ends_at, monthly_credits, credit_schedule)
    values(p_user_id, p_provider, p_payment_reference, p_plan_id, p_interval, p_starts_at, p_ends_at, credits,
      case when months = 12 then 'upfront' else 'monthly' end)
    returning id into term_id;
  insert into public.credit_periods(user_id, term_id, starts_at, ends_at, allowance)
    values(p_user_id, term_id, p_starts_at, p_ends_at, credits * months);
  perform public.refresh_credit_account(p_user_id);
  return term_id;
end;
$$;

-- Same body as 20260927120000_harden_credit_lifecycle.sql; only the grant's
-- ledger description now names yearly up-front grants.
create or replace function public.refresh_credit_account(p_user_id uuid)
returns public.credit_accounts language plpgsql security invoker set search_path = '' as $$
declare
  a public.credit_accounts;
  p public.credit_periods;
  t public.billing_paid_terms;
begin
  insert into public.credit_accounts(user_id) values(p_user_id) on conflict do nothing;
  select * into a from public.credit_accounts where user_id = p_user_id for update;
  -- Expire the old allocation before granting a new one. Legacy credits survive.
  if a.credit_period_id is not null and (
    a.current_period_ends_at <= now() or exists (
      select 1 from public.credit_periods cp join public.billing_paid_terms bt on bt.id = cp.term_id
      where cp.id = a.credit_period_id and bt.revoked_at is not null)) then
    if a.subscription_balance > 0 then
      insert into public.credit_transactions(user_id, amount, balance_after, type, source, reference_id, description)
      values(p_user_id, -a.subscription_balance, a.balance - a.subscription_balance,
        'adjustment', 'subscription_expiry', a.credit_period_id::text, 'Unused subscription credits expired');
    end if;
    update public.credit_accounts set balance = balance - subscription_balance, subscription_balance = 0,
      credit_period_id = null, plan_id = null, billing_interval = null,
      current_period_started_at = null, current_period_ends_at = null
      where user_id = p_user_id returning * into a;
    update public.profiles set current_plan_id = null, current_billing_interval = null where id = p_user_id;
  end if;
  select cp.* into p from public.credit_periods cp join public.billing_paid_terms bt on bt.id = cp.term_id
    where cp.user_id = p_user_id and cp.starts_at <= now() and cp.ends_at > now() and bt.revoked_at is null
    order by cp.starts_at desc limit 1;
  if p.id is not null and p.granted_at is null then
    select * into t from public.billing_paid_terms where id = p.term_id;
    update public.credit_accounts set balance = balance + p.allowance, subscription_balance = p.allowance,
      credit_period_id = p.id, plan_id = t.plan_id, billing_interval = t.billing_interval,
      current_period_started_at = p.starts_at, current_period_ends_at = p.ends_at
      where user_id = p_user_id returning * into a;
    insert into public.credit_transactions(user_id, amount, balance_after, type, source, reference_id, description)
      values(p_user_id, p.allowance, a.balance, 'grant', 'subscription', p.id::text,
        case when t.credit_schedule = 'upfront' then 'Yearly subscription credits' else 'Monthly subscription credits' end);
    update public.credit_periods set granted_at = now() where id = p.id;
    update public.profiles set current_plan_id = t.plan_id, current_billing_interval = t.billing_interval where id = p_user_id;
  end if;
  return a;
end;
$$;

-- Same body as 20260927150000_add_subscription_upgrades_and_access.sql; an
-- up-front yearly term receives twelve months of the tier difference.
create or replace function public.apply_paid_subscription_upgrade(p_request_id uuid,p_payment_id text,p_amount integer)
returns void language plpgsql security invoker set search_path='' as $$
declare r public.billing_plan_changes; t public.billing_paid_terms; a public.credit_accounts; delta integer; allowance integer; mult integer;
begin
 select * into r from public.billing_plan_changes where id=p_request_id;
 if r.id is null then raise exception 'Unknown upgrade'; end if;
 perform pg_advisory_xact_lock(hashtextextended(r.provider||':'||p_payment_id,0));
 select * into a from public.refresh_credit_account(r.user_id);
 select * into r from public.billing_plan_changes where id=p_request_id for update;
 if r.status='applied' and r.payment_id=p_payment_id then return; end if;
 if r.status<>'pending' or (r.payment_id is not null and r.payment_id<>p_payment_id) or p_amount<>r.amount then raise exception 'Invalid upgrade payment'; end if;
 if exists(select 1 from public.billing_payment_reversals where provider=r.provider and payment_id=p_payment_id) then raise exception 'Upgrade payment was reversed'; end if;
 select * into t from public.billing_paid_terms where id=r.term_id;
 if t.revoked_at is not null or t.ends_at<=now() or t.plan_id<>r.from_plan_id then raise exception 'Upgrade requires billing reconciliation'; end if;
 allowance:=public.billing_plan_credits(r.to_plan_id);
 mult:=case when t.credit_schedule='upfront' then 12 else 1 end;
 delta:=(allowance-t.monthly_credits)*mult;
 if delta<=0 then raise exception 'Downgrades are not allowed'; end if;
 if not exists(select 1 from public.credit_periods where id=a.credit_period_id and term_id=t.id) then raise exception 'No current funded period'; end if;
 update public.billing_paid_terms set plan_id=r.to_plan_id,monthly_credits=allowance where id=t.id;
 update public.credit_periods set allowance=public.billing_plan_credits(r.to_plan_id)*mult where term_id=t.id and ends_at>now();
 update public.credit_accounts set balance=balance+delta,subscription_balance=subscription_balance+delta,plan_id=r.to_plan_id
 where user_id=r.user_id returning * into a;
 update public.profiles set current_plan_id=r.to_plan_id where id=r.user_id;
 insert into public.credit_transactions(user_id,amount,balance_after,type,source,reference_id,description,metadata)
 values(r.user_id,delta,a.balance,'grant','subscription_upgrade',r.id::text,'Paid plan upgrade credits',jsonb_build_object('paymentId',p_payment_id,'fromPlan',r.from_plan_id,'toPlan',r.to_plan_id));
 update public.billing_plan_changes set status='applied',payment_id=p_payment_id,applied_at=now() where id=r.id;
end;
$$;

-- Same body as 20260927160000_align_dodo_upgrade_cycles.sql, plus an up-front
-- branch: its single period simply runs to the provider's new cycle end. The
-- monthly-schedule branch (monthly plans, pre-migration yearly terms) is unchanged.
create or replace function public.apply_native_subscription_upgrade(
 p_request_id uuid,p_payment_id text,p_amount integer,p_starts_at timestamptz,p_ends_at timestamptz
) returns void language plpgsql security invoker set search_path='' set timezone='UTC' as $$
declare r public.billing_plan_changes; a public.credit_accounts; cp record;
 months integer; existing_count integer; i integer; first_end timestamptz; schedule text;
begin
 select * into r from public.billing_plan_changes where id=p_request_id;
 if r.id is null then raise exception 'Unknown upgrade'; end if;
 perform pg_advisory_xact_lock(hashtextextended(r.provider||':'||p_payment_id,0));
 select * into a from public.refresh_credit_account(r.user_id);
 select * into r from public.billing_plan_changes where id=p_request_id for update;
 if r.status='applied' then
   if r.payment_id<>p_payment_id then raise exception 'Upgrade payment mismatch'; end if;
   return;
 end if;
 months:=case when r.billing_interval='yearly' then 12 else 1 end;
 if p_starts_at is null or p_ends_at is null or p_starts_at>now()+interval '5 minutes'
    or p_starts_at<r.created_at-interval '5 minutes' or p_starts_at>r.expires_at
    or p_starts_at<a.current_period_started_at or p_ends_at<=now()
    or abs(extract(epoch from (p_ends_at-(p_starts_at+make_interval(months=>months)))))>86400 then
   raise exception 'Invalid provider upgrade cycle';
 end if;
 -- Existing primitive validates amount, tier, ownership, reversal tombstone and
 -- paid term, and adds ONLY the tier delta. Both calls commit as one transaction.
 perform public.apply_paid_subscription_upgrade(p_request_id,p_payment_id,p_amount);
 select credit_schedule into schedule from public.billing_paid_terms where id=r.term_id;
 if schedule='upfront' then
   -- One period covers the whole term; no future periods exist or are created.
   update public.credit_periods set ends_at=p_ends_at where id=a.credit_period_id;
   update public.credit_accounts set current_period_ends_at=p_ends_at where user_id=r.user_id;
 else
   first_end:=case when months=1 then p_ends_at else p_starts_at+interval '1 month' end;
   -- Preserve current period ID and original consumption/refund provenance.
   update public.credit_periods set ends_at=first_end where id=a.credit_period_id;
   update public.credit_accounts set current_period_ends_at=first_end where user_id=r.user_id;
   -- Shift only ungranted future periods. Descending order avoids unique-date
   -- collisions when the new anniversary happens to match an old anniversary.
   existing_count:=0;
   for cp in select id,row_number() over(order by starts_at)::integer as n
     from public.credit_periods where term_id=r.term_id and granted_at is null
       and starts_at>now() order by starts_at desc loop
     existing_count:=greatest(existing_count,cp.n);
     if cp.n>=months then raise exception 'Unexpected future credit schedule'; end if;
     update public.credit_periods set starts_at=p_starts_at+make_interval(months=>cp.n),
       ends_at=case when cp.n=months-1 then p_ends_at else p_starts_at+make_interval(months=>cp.n+1) end
     where id=cp.id;
   end loop;
   if months-1>existing_count then
     for i in existing_count+1..months-1 loop
       insert into public.credit_periods(user_id,term_id,starts_at,ends_at,allowance)
       values(r.user_id,r.term_id,p_starts_at+make_interval(months=>i),
         case when i=months-1 then p_ends_at else p_starts_at+make_interval(months=>i+1) end,
         public.billing_plan_credits(r.to_plan_id));
     end loop;
   end if;
 end if;
 -- Original term start/payment reference remain as an audit trail. Extension is
 -- funded by the verified upgrade; its exact provider cycle is stored separately.
 update public.billing_paid_terms set ends_at=p_ends_at where id=r.term_id;
 update public.billing_plan_changes set provider_period_start=p_starts_at,provider_period_end=p_ends_at where id=r.id;
end;
$$;

revoke execute on function public.record_paid_credit_term(uuid,text,text,text,text,timestamptz,timestamptz),
  public.refresh_credit_account(uuid),
  public.apply_paid_subscription_upgrade(uuid,text,integer),
  public.apply_native_subscription_upgrade(uuid,text,integer,timestamptz,timestamptz)
  from public, anon, authenticated;
grant execute on function public.record_paid_credit_term(uuid,text,text,text,text,timestamptz,timestamptz),
  public.refresh_credit_account(uuid),
  public.apply_paid_subscription_upgrade(uuid,text,integer),
  public.apply_native_subscription_upgrade(uuid,text,integer,timestamptz,timestamptz)
  to service_role;
commit;

-- Incremental migration: do not rerun earlier credit migrations.
begin;
set local lock_timeout = '5s';
alter table public.billing_subscriptions
  add column plan_id text,
  add column billing_interval text check (billing_interval in ('monthly','yearly')),
  add column last_paid_at timestamptz,
  add column last_failed_at timestamptz;

create table public.billing_plan_changes (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  subscription_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  term_id uuid not null references public.billing_paid_terms(id),
  from_plan_id text not null,
  to_plan_id text not null,
  product_id text not null,
  billing_interval text not null check (billing_interval in ('monthly','yearly')),
  amount integer not null check (amount>0),
  status text not null default 'pending' check (status in ('pending','applied','closed')),
  payment_id text,
  payment_url text,
  expires_at timestamptz not null default now()+interval '23 hours',
  created_at timestamptz not null default now(),
  applied_at timestamptz,
  unique(provider,payment_id),
  foreign key(provider,subscription_id) references public.billing_subscriptions(provider,subscription_id)
);
create unique index billing_plan_changes_pending_idx on public.billing_plan_changes(provider,subscription_id) where status='pending';
create index billing_plan_changes_user_idx on public.billing_plan_changes(user_id,created_at);
alter table public.billing_plan_changes enable row level security;
revoke all on public.billing_plan_changes from public,anon,authenticated;
grant all on public.billing_plan_changes to service_role;
grant select on public.billing_plan_changes to authenticated;
create policy "Read own plan changes" on public.billing_plan_changes for select to authenticated using ((select auth.uid())=user_id);

create function public.billing_plan_credits(p_plan text) returns integer
language sql immutable security invoker set search_path='' as $$
 select case p_plan when 'standard' then 3900 when 'pro' then 8900 when 'ultra_pro' then 19900 when 'ultra_meter_1' then 29900 else null end;
$$;

-- The snapshot timestamp is captured BEFORE the provider request, preventing an
-- older in-flight fetch from overwriting a newer observation. Payment markers
-- are managed separately and cannot be cleared by subscription.active alone.
create function public.sync_billing_subscription(p_snapshot jsonb) returns uuid
language plpgsql security invoker set search_path='' as $$
declare uid uuid;
begin
 select user_id into uid from public.billing_customers where provider=p_snapshot->>'provider' and customer_id=p_snapshot->>'customer_id';
 if uid is null then raise exception 'Unknown billing customer'; end if;
 perform public.refresh_credit_account(uid);
 insert into public.billing_subscriptions(provider,subscription_id,user_id,customer_id,product_id,status,cancel_at_period_end,period_start,period_end,observed_at,plan_id,billing_interval)
 values(p_snapshot->>'provider',p_snapshot->>'subscription_id',uid,p_snapshot->>'customer_id',p_snapshot->>'product_id',p_snapshot->>'status',
 (p_snapshot->>'cancel_at_period_end')::boolean,(p_snapshot->>'period_start')::timestamptz,(p_snapshot->>'period_end')::timestamptz,
 (p_snapshot->>'observed_at')::timestamptz,p_snapshot->>'plan_id',p_snapshot->>'billing_interval')
 on conflict(provider,subscription_id) do update set product_id=excluded.product_id,status=excluded.status,
 cancel_at_period_end=excluded.cancel_at_period_end,period_start=excluded.period_start,period_end=excluded.period_end,
 observed_at=excluded.observed_at,plan_id=excluded.plan_id,billing_interval=excluded.billing_interval
 where public.billing_subscriptions.observed_at<=excluded.observed_at;
 return uid;
end;
$$;

create function public.record_subscription_payment_state(p_provider text,p_subscription_id text,p_payment_id text,p_created_at timestamptz,p_success boolean)
returns void language plpgsql security invoker set search_path='' as $$
declare s public.billing_subscriptions;
begin
 select * into s from public.billing_subscriptions where provider=p_provider and subscription_id=p_subscription_id;
 if s.user_id is null then raise exception 'Unknown subscription'; end if;
 perform public.refresh_credit_account(s.user_id);
 if p_success then
   if not exists(select 1 from public.billing_paid_terms where provider=p_provider and payment_reference=p_payment_id and revoked_at is null)
     and not exists(select 1 from public.billing_plan_changes where provider=p_provider and payment_id=p_payment_id and status='applied') then
     raise exception 'Payment has no verified entitlement';
   end if;
   update public.billing_subscriptions set last_paid_at=greatest(last_paid_at,p_created_at)
     where provider=p_provider and subscription_id=p_subscription_id;
 else
   -- A delayed failed event from an older period must not suspend a paid renewal.
   if p_created_at>=s.period_start-interval '5 minutes' then
     update public.billing_subscriptions set last_failed_at=greatest(last_failed_at,p_created_at)
       where provider=p_provider and subscription_id=p_subscription_id;
   end if;
 end if;
end;
$$;

create function public.get_billing_access(p_user_id uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare s public.billing_subscriptions; t public.billing_paid_terms; reason text;
begin
 select * into s from public.billing_subscriptions where user_id=p_user_id
 order by (status not in ('cancelled','expired','failed')) desc,period_end desc,observed_at desc limit 1;
 if s.subscription_id is null then return jsonb_build_object('blocked',false); end if;
 select * into t from public.billing_paid_terms where user_id=p_user_id and provider=s.provider
   and starts_at<=now() and ends_at>now() and revoked_at is null order by starts_at desc limit 1;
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

create function public.begin_subscription_upgrade(p_provider text,p_subscription_id text,p_user_id uuid,p_plan_id text,p_interval text,p_product_id text)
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
 if public.billing_plan_credits(p_plan_id) is null or public.billing_plan_credits(p_plan_id)<=t.monthly_credits then raise exception 'Only upgrades to a higher plan are allowed'; end if;
 select * into r from public.billing_plan_changes where provider=p_provider and subscription_id=p_subscription_id and status='pending';
 if r.id is not null then
   if r.to_plan_id<>p_plan_id then raise exception 'Another upgrade is pending. Finish or cancel its payment first'; end if;
   return r;
 end if;
 if t.ends_at<=now()+interval '10 minutes' then raise exception 'Please wait for renewal before upgrading'; end if;
 old_price:=case when p_interval='monthly' then public.billing_plan_credits(t.plan_id)
   else case t.plan_id when 'standard' then 38400 when 'pro' then 98400 when 'ultra_pro' then 230400 when 'ultra_meter_1' then 338400 end end;
 new_price:=case when p_interval='monthly' then public.billing_plan_credits(p_plan_id)
   else case p_plan_id when 'standard' then 38400 when 'pro' then 98400 when 'ultra_pro' then 230400 when 'ultra_meter_1' then 338400 end end;
 insert into public.billing_plan_changes(provider,subscription_id,user_id,term_id,from_plan_id,to_plan_id,product_id,billing_interval,amount,expires_at)
 values(p_provider,p_subscription_id,p_user_id,t.id,t.plan_id,p_plan_id,p_product_id,p_interval,new_price-old_price,least(now()+interval '23 hours',t.ends_at)) returning * into r;
 return r;
end;
$$;

-- Upgrade payment must already be verified and the provider renewal date restored.
-- Preserve all anniversary dates and consumed credits; only add the tier difference.
create function public.apply_paid_subscription_upgrade(p_request_id uuid,p_payment_id text,p_amount integer)
returns void language plpgsql security invoker set search_path='' as $$
declare r public.billing_plan_changes; t public.billing_paid_terms; a public.credit_accounts; delta integer; allowance integer;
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
 delta:=allowance-t.monthly_credits;
 if delta<=0 then raise exception 'Downgrades are not allowed'; end if;
 if not exists(select 1 from public.credit_periods where id=a.credit_period_id and term_id=t.id) then raise exception 'No current funded period'; end if;
 update public.billing_paid_terms set plan_id=r.to_plan_id,monthly_credits=allowance where id=t.id;
 update public.credit_periods set allowance=public.billing_plan_credits(r.to_plan_id) where term_id=t.id and ends_at>now();
 update public.credit_accounts set balance=balance+delta,subscription_balance=subscription_balance+delta,plan_id=r.to_plan_id
 where user_id=r.user_id returning * into a;
 update public.profiles set current_plan_id=r.to_plan_id where id=r.user_id;
 insert into public.credit_transactions(user_id,amount,balance_after,type,source,reference_id,description,metadata)
 values(r.user_id,delta,a.balance,'grant','subscription_upgrade',r.id::text,'Paid plan upgrade credits',jsonb_build_object('paymentId',p_payment_id,'fromPlan',r.from_plan_id,'toPlan',r.to_plan_id));
 update public.billing_plan_changes set status='applied',payment_id=p_payment_id,applied_at=now() where id=r.id;
end;
$$;

create or replace function public.reserve_generation_credits(p_user_id uuid, p_generation_id uuid, p_amount integer, p_lines jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare a public.credit_accounts; t public.credit_transactions; sub_amount integer; access jsonb;
begin
  if p_amount is null or p_amount <= 0 or p_generation_id is null then raise exception 'Invalid credit reservation'; end if;
  select * into a from public.refresh_credit_account(p_user_id);
  access:=public.get_billing_access(p_user_id);
  if (access->>'blocked')::boolean then
    return jsonb_build_object('ok',false,'balance',a.balance,'error',access->>'message');
  end if;
  select * into t from public.credit_transactions where user_id = p_user_id and source = 'video_generation'
    and type = 'debit' and reference_id = p_generation_id::text;
  if t.id is not null then
    if t.amount <> -p_amount then raise exception 'Reservation amount changed'; end if;
    if t.charge_state = 'refunded' then raise exception 'Generation reservation was refunded'; end if;
    return jsonb_build_object('ok', true, 'transactionId', t.id, 'balance', a.balance);
  end if;
  if a.balance < p_amount then
    return jsonb_build_object('ok', false, 'balance', a.balance, 'error',
      format('Not enough credits. This video needs %s credits, you have %s.', p_amount, a.balance));
  end if;
  sub_amount := least(a.subscription_balance, p_amount);
  update public.credit_accounts set balance = balance - p_amount, subscription_balance = subscription_balance - sub_amount
    where user_id = p_user_id returning * into a;
  insert into public.credit_transactions(user_id, amount, balance_after, type, source, reference_id, description, metadata, charge_state)
    values(p_user_id, -p_amount, a.balance, 'debit', 'video_generation', p_generation_id::text, 'Video generation reservation',
      jsonb_build_object('lines', p_lines, 'subscriptionAmount', sub_amount, 'creditPeriodId', a.credit_period_id), 'reserved')
    returning * into t;
  return jsonb_build_object('ok', true, 'transactionId', t.id, 'balance', a.balance);
end;
$$;


-- A full reversal of an upgrade invalidates the funded upgraded term; support
-- can reconcile monetary refunds separately. It must not leave higher access free.
create or replace function public.reverse_provider_payment(p_provider text,p_payment_id text,p_reason text)
returns void language plpgsql security invoker set search_path='' as $$
declare r public.billing_plan_changes; t public.billing_paid_terms;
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
end;
$$;
revoke execute on function public.billing_plan_credits(text),public.sync_billing_subscription(jsonb),
 public.record_subscription_payment_state(text,text,text,timestamptz,boolean),public.get_billing_access(uuid),
 public.begin_subscription_upgrade(text,text,uuid,text,text,text),public.apply_paid_subscription_upgrade(uuid,text,integer)
 from public,anon,authenticated;
grant execute on function public.billing_plan_credits(text),public.sync_billing_subscription(jsonb),
 public.record_subscription_payment_state(text,text,text,timestamptz,boolean),public.get_billing_access(uuid),
 public.begin_subscription_upgrade(text,text,uuid,text,text,text),public.apply_paid_subscription_upgrade(uuid,text,integer)
 to service_role;
commit;

-- All balance mutations and their statements commit together under an account lock.
-- Existing balances are retained as non-expiring legacy credits; only new paid
-- subscription allocations expire. No existing account is assumed to be paid.
alter table public.credit_accounts
  add column subscription_balance integer not null default 0
    check (subscription_balance >= 0 and subscription_balance <= balance);

alter table public.credit_transactions
  add column charge_state text null check (charge_state in ('reserved', 'settled', 'refunded'));
update public.credit_transactions t set charge_state = case
  when exists (select 1 from public.credit_transactions r where r.user_id = t.user_id
    and r.source = 'video_generation_refund' and r.reference_id = t.reference_id) then 'refunded'
  when exists (select 1 from public.video_generations g where g.id::text = t.reference_id
    and g.user_id = t.user_id and g.status = 'running') then 'reserved'
  else 'settled' end
where t.source = 'video_generation' and t.type = 'debit';
create unique index credit_transactions_generation_debit_uidx
  on public.credit_transactions(user_id, reference_id)
  where source = 'video_generation' and type = 'debit' and reference_id is not null;

-- A term is recorded only by a trusted, future payment webhook after payment
-- verification. Cancellation at term end needs no mutation; refunds/reversals
-- revoke the term. Overlapping terms (including mid-term plan changes) are rejected.
create table public.billing_paid_terms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  payment_reference text not null,
  plan_id text not null check (plan_id in ('standard', 'pro', 'ultra_pro', 'ultra_meter_1')),
  billing_interval text not null check (billing_interval in ('monthly', 'yearly')),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  monthly_credits integer not null check (monthly_credits > 0),
  revoked_at timestamptz null,
  created_at timestamptz not null default now(),
  unique(provider, payment_reference)
);
create index billing_paid_terms_user_period_idx on public.billing_paid_terms(user_id, starts_at, ends_at);
create table public.credit_periods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  term_id uuid not null references public.billing_paid_terms(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  allowance integer not null check (allowance > 0),
  granted_at timestamptz null,
  unique(term_id, starts_at)
);
create index credit_periods_user_dates_idx on public.credit_periods(user_id, starts_at, ends_at);
alter table public.credit_accounts add column credit_period_id uuid null references public.credit_periods(id);
-- Preserve legacy plan metadata. Only a verified credit_period_id denotes paid access.
alter table public.billing_paid_terms enable row level security;
alter table public.credit_periods enable row level security;
create policy "Read own paid terms" on public.billing_paid_terms for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read own credit periods" on public.credit_periods for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.billing_paid_terms, public.credit_periods from public, anon, authenticated;
grant select on public.billing_paid_terms, public.credit_periods to authenticated;
grant all on public.billing_paid_terms, public.credit_periods to service_role;

create function public.refresh_credit_account(p_user_id uuid)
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
      values(p_user_id, p.allowance, a.balance, 'grant', 'subscription', p.id::text, 'Monthly subscription credits');
    update public.credit_periods set granted_at = now() where id = p.id;
    update public.profiles set current_plan_id = t.plan_id, current_billing_interval = t.billing_interval where id = p_user_id;
  end if;
  return a;
end;
$$;

create function public.record_paid_credit_term(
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
  credits := case p_plan_id when 'standard' then 3900 when 'pro' then 8900
    when 'ultra_pro' then 19900 when 'ultra_meter_1' then 29900 else null end;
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

create function public.revoke_paid_credit_term(p_provider text, p_payment_reference text)
returns void language plpgsql security invoker set search_path = '' as $$
declare t public.billing_paid_terms;
begin
  select * into t from public.billing_paid_terms where provider = p_provider and payment_reference = p_payment_reference;
  if t.id is null then raise exception 'Unknown payment; retry after the paid event is recorded'; end if;
  perform public.refresh_credit_account(t.user_id);
  update public.billing_paid_terms set revoked_at = coalesce(revoked_at, now()) where id = t.id;
  perform public.refresh_credit_account(t.user_id);
end;
$$;

create function public.reserve_generation_credits(p_user_id uuid, p_generation_id uuid, p_amount integer, p_lines jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare a public.credit_accounts; t public.credit_transactions; sub_amount integer;
begin
  if p_amount is null or p_amount <= 0 or p_generation_id is null then raise exception 'Invalid credit reservation'; end if;
  select * into a from public.refresh_credit_account(p_user_id);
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

create function public.refund_generation_credits(p_user_id uuid, p_generation_id uuid, p_reason text)
returns void language plpgsql security invoker set search_path = '' as $$
declare a public.credit_accounts; t public.credit_transactions; sub_amount integer; restored_sub integer; restored integer;
begin
  select * into a from public.refresh_credit_account(p_user_id);
  select * into t from public.credit_transactions where user_id = p_user_id and source = 'video_generation'
    and type = 'debit' and reference_id = p_generation_id::text;
  if t.id is null or t.charge_state = 'refunded' then return; end if;
  -- A late/duplicate failure must never refund a delivered video.
  if t.charge_state = 'settled' then return; end if;
  sub_amount := coalesce((t.metadata->>'subscriptionAmount')::integer, 0);
  restored_sub := case when t.metadata->>'creditPeriodId' = a.credit_period_id::text then sub_amount else 0 end;
  restored := -t.amount - sub_amount + restored_sub;
  update public.credit_accounts set balance = balance + restored, subscription_balance = subscription_balance + restored_sub
    where user_id = p_user_id returning * into a;
  insert into public.credit_transactions(user_id, amount, balance_after, type, source, reference_id, description, metadata)
    values(p_user_id, restored, a.balance, 'refund', 'video_generation_refund', p_generation_id::text, p_reason,
      jsonb_build_object('debitId', t.id, 'expiredCredits', sub_amount - restored_sub));
  update public.credit_transactions set charge_state = 'refunded' where id = t.id;
end;
$$;

-- Status changes settle/release reservations in the same database transaction.
-- Existing zero-cost generations continue to work.
create function public.finalize_generation_credits() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare t public.credit_transactions;
begin
  if new.status = old.status then return new; end if;
  if old.status = 'completed' then raise exception 'Completed generation is immutable'; end if;
  if old.status = 'failed' and new.status = 'completed' then raise exception 'Retry with a new generation ID'; end if;
  if new.status in ('completed', 'failed') then
    perform public.refresh_credit_account(new.user_id);
    select * into t from public.credit_transactions where user_id = new.user_id
      and source = 'video_generation' and type = 'debit' and reference_id = new.id::text;
    if new.status = 'completed' then
      if t.charge_state = 'refunded' then raise exception 'Cannot complete a refunded generation'; end if;
      update public.credit_transactions set charge_state = 'settled' where id = t.id;
    else
      perform public.refund_generation_credits(new.user_id, new.id, 'Refund: video generation failed.');
    end if;
  end if;
  return new;
end;
$$;
create trigger video_generation_finalize_credits after update of status on public.video_generations
  for each row execute function public.finalize_generation_credits();

-- Generation writes are already server actions. Move them to the service client
-- so direct REST clients cannot forge prices, statuses, ownership, or refunds.
revoke insert, update, delete on public.video_generations from public, anon, authenticated;
-- Keep financial mirrors in profiles server-controlled as well.
revoke insert, update on public.profiles from public, anon, authenticated;
grant insert(id, email, full_name, avatar_url, updated_at), update(email, full_name, avatar_url, updated_at)
  on public.profiles to authenticated;

-- Optional scheduled catch-up; reads and reservations also refresh lazily, so a
-- missed scheduler run cannot prevent the next paid monthly allocation.
create function public.refresh_due_credit_accounts(p_limit integer default 500)
returns integer language plpgsql security invoker set search_path = '' as $$
declare uid uuid; processed integer := 0;
begin
  for uid in select a.user_id from public.credit_accounts a where
    (a.credit_period_id is not null and a.current_period_ends_at <= now()) or exists (
      select 1 from public.credit_periods cp join public.billing_paid_terms bt on bt.id = cp.term_id
      where cp.user_id = a.user_id and cp.granted_at is null and cp.starts_at <= now()
        and cp.ends_at > now() and bt.revoked_at is null)
    order by a.user_id limit greatest(1, least(p_limit, 1000)) for update of a skip locked
  loop
    perform public.refresh_credit_account(uid);
    processed := processed + 1;
  end loop;
  return processed;
end;
$$;

revoke execute on function public.refresh_credit_account(uuid),
  public.record_paid_credit_term(uuid,text,text,text,text,timestamptz,timestamptz),
  public.revoke_paid_credit_term(text,text), public.reserve_generation_credits(uuid,uuid,integer,jsonb),
  public.refund_generation_credits(uuid,uuid,text), public.finalize_generation_credits(),
  public.refresh_due_credit_accounts(integer) from public, anon, authenticated;
grant execute on function public.refresh_credit_account(uuid),
  public.record_paid_credit_term(uuid,text,text,text,text,timestamptz,timestamptz),
  public.revoke_paid_credit_term(text,text), public.reserve_generation_credits(uuid,uuid,integer,jsonb),
  public.refund_generation_credits(uuid,uuid,text), public.finalize_generation_credits(),
  public.refresh_due_credit_accounts(integer) to service_role;

-- Create the generation and reserve its credits in one transaction. JSON only
-- selects supplied columns so all normal database defaults remain effective.
create function public.create_generation_with_credits(
  p_user_id uuid, p_generation_id uuid, p_amount integer, p_lines jsonb, p_generation jsonb, p_rate_version text default 'legacy'
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare result jsonb; payload jsonb; columns_sql text; existing public.video_generations;
begin
  result := public.reserve_generation_credits(p_user_id, p_generation_id, p_amount, p_lines);
  if not (result->>'ok')::boolean then return result; end if;
  update public.credit_transactions set metadata = metadata || jsonb_build_object('rateVersion', p_rate_version)
    where id = (result->>'transactionId')::uuid and not (metadata ? 'rateVersion');
  select * into existing from public.video_generations where id = p_generation_id;
  if existing.id is not null then
    if existing.user_id <> p_user_id or existing.credit_transaction_id <> (result->>'transactionId')::uuid then
      raise exception 'Generation ID already used';
    end if;
    return result;
  end if;
  payload := p_generation || jsonb_build_object('id', p_generation_id, 'user_id', p_user_id,
    'credit_cost', p_amount, 'credit_transaction_id', result->>'transactionId', 'status', 'running', 'current_step', 'scripting');
  select string_agg(format('%I', key), ', ' order by key) into columns_sql from jsonb_object_keys(payload) key;
  execute format('insert into public.video_generations (%s) select %s from jsonb_populate_record(null::public.video_generations, $1)', columns_sql, columns_sql)
    using payload;
  return result;
end;
$$;
revoke execute on function public.create_generation_with_credits(uuid,uuid,integer,jsonb,jsonb,text) from public, anon, authenticated;
grant execute on function public.create_generation_with_credits(uuid,uuid,integer,jsonb,jsonb,text) to service_role;

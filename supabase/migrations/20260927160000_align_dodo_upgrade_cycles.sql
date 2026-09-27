-- Incremental patch: preserve financial history, follow Dodo's native reset cycle.
begin;
set local lock_timeout = '5s';
alter table public.billing_plan_changes
  add column provider_period_start timestamptz,
  add column provider_period_end timestamptz;

create function public.apply_native_subscription_upgrade(
 p_request_id uuid,p_payment_id text,p_amount integer,p_starts_at timestamptz,p_ends_at timestamptz
) returns void language plpgsql security invoker set search_path='' set timezone='UTC' as $$
declare r public.billing_plan_changes; a public.credit_accounts; cp record;
 months integer; existing_count integer; i integer; first_end timestamptz;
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
 -- Original term start/payment reference remain as an audit trail. Extension is
 -- funded by the verified upgrade; its exact provider cycle is stored separately.
 update public.billing_paid_terms set ends_at=p_ends_at where id=r.term_id;
 update public.billing_plan_changes set provider_period_start=p_starts_at,provider_period_end=p_ends_at where id=r.id;
end;
$$;
revoke all on function public.apply_native_subscription_upgrade(uuid,text,integer,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.apply_native_subscription_upgrade(uuid,text,integer,timestamptz,timestamptz) to service_role;
commit;

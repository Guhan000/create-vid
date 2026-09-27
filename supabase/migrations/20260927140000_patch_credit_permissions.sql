-- Follow-up for databases where 20260927120000 was already applied.
-- Safe to repeat. No columns/tables are recreated and no financial rows change.
-- This patch only adds the PUBLIC-role revocations from the reviewed migration.
-- Removing the old legacy-plan reset cannot restore metadata already cleared.
begin;
set local lock_timeout = '5s';

do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema='public'
    and table_name='credit_accounts' and column_name='subscription_balance')
    or not exists (select 1 from information_schema.columns where table_schema='public'
    and table_name='credit_accounts' and column_name='credit_period_id')
    or not exists (select 1 from information_schema.columns where table_schema='public'
    and table_name='credit_transactions' and column_name='charge_state')
    or to_regclass('public.billing_paid_terms') is null
    or to_regclass('public.credit_periods') is null
    or to_regclass('public.credit_transactions_generation_debit_uidx') is null
    or to_regprocedure('public.refresh_credit_account(uuid)') is null
    or to_regprocedure('public.record_paid_credit_term(uuid,text,text,text,text,timestamp with time zone,timestamp with time zone)') is null
    or to_regprocedure('public.revoke_paid_credit_term(text,text)') is null
    or to_regprocedure('public.reserve_generation_credits(uuid,uuid,integer,jsonb)') is null
    or to_regprocedure('public.refund_generation_credits(uuid,uuid,text)') is null
    or to_regprocedure('public.refresh_due_credit_accounts(integer)') is null
    or to_regprocedure('public.create_generation_with_credits(uuid,uuid,integer,jsonb,jsonb,text)') is null
    or not exists (select 1 from pg_trigger where tgrelid='public.video_generations'::regclass
      and tgname='video_generation_finalize_credits' and not tgisinternal) then
    raise exception 'Credit hardening is incomplete. Stop and inspect which original statements were applied; do not drop columns or blindly rerun the original migration.';
  end if;
end;
$$;

revoke all on public.billing_paid_terms, public.credit_periods from public, anon, authenticated;
grant select on public.billing_paid_terms, public.credit_periods to authenticated;
grant all on public.billing_paid_terms, public.credit_periods to service_role;
revoke insert, update, delete on public.video_generations from public, anon, authenticated;
revoke insert, update on public.profiles from public, anon, authenticated;
grant insert(id, email, full_name, avatar_url, updated_at), update(email, full_name, avatar_url, updated_at)
  on public.profiles to authenticated;
commit;

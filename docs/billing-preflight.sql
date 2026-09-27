-- READ ONLY. Run against a staging copy before the two new billing migrations.
-- Every query is diagnostic; this file makes no schema or data changes.
select user_id, reference_id, count(*) as debit_count
from public.credit_transactions
where source = 'video_generation' and type = 'debit' and reference_id is not null
group by user_id, reference_id having count(*) > 1;

select user_id, balance from public.credit_accounts where balance < 0;

select a.user_id, a.balance, coalesce(sum(t.amount), 0) as ledger_total
from public.credit_accounts a left join public.credit_transactions t on t.user_id = a.user_id
group by a.user_id, a.balance having a.balance <> coalesce(sum(t.amount), 0);

select g.id, g.user_id, g.status, g.created_at, t.id as debit_id
from public.video_generations g
left join public.credit_transactions t on t.user_id=g.user_id and t.reference_id=g.id::text
  and t.source='video_generation' and t.type='debit'
where g.status='running' or (g.status='failed' and t.id is not null and not exists (
  select 1 from public.credit_transactions r where r.user_id=g.user_id
    and r.reference_id=g.id::text and r.source='video_generation_refund'
));

select table_name, grantee, privilege_type from information_schema.role_table_grants
where table_schema='public' and table_name in ('credit_accounts','credit_transactions','profiles','video_generations')
order by table_name, grantee, privilege_type;

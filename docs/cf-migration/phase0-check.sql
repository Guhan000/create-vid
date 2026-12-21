-- CreatVid Cloudflare migration, Phase 0: read-only schema + size check.
--
-- Run in the Supabase SQL editor, once on DEV and once on PROD.
-- It is one SELECT statement: it reads, it never writes.
-- It returns ONE cell of JSON with aggregates only: no emails, names, tokens or other user data.
--
-- Save each result to (gitignored):
--   tmp/cf-migration/phase0-dev.json
--   tmp/cf-migration/phase0-prod.json

with
tbl as (
  select c.oid, c.relname as name
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p')
),
tables as (
  select jsonb_object_agg(t.name, jsonb_build_object(
    'rows', (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', t.name), false, true, '')))[1]::text::bigint,
    'max_row_bytes', coalesce((xpath('/row/m/text()', query_to_xml(format('select max(pg_column_size(x.*)) as m from public.%I x', t.name), false, true, '')))[1]::text::bigint, 0),
    'total_bytes', pg_total_relation_size(t.oid),
    'rls', (select relrowsecurity from pg_class where oid = t.oid),
    'columns', (
      select jsonb_agg(jsonb_build_object(
        'name', a.attname,
        'type', format_type(a.atttypid, a.atttypmod),
        'not_null', a.attnotnull,
        'default', pg_get_expr(d.adbin, d.adrelid),
        'generated', nullif(a.attgenerated::text, '')
      ) order by a.attnum)
      from pg_attribute a
      left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
      where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
    ),
    'constraints', (
      select jsonb_agg(jsonb_build_object('name', conname, 'def', pg_get_constraintdef(oid)) order by conname)
      from pg_constraint where conrelid = t.oid
    ),
    'indexes', (
      select jsonb_agg(indexdef order by indexname)
      from pg_indexes where schemaname = 'public' and tablename = t.name
    ),
    'policies', (
      select jsonb_agg(policyname order by policyname)
      from pg_policies where schemaname = 'public' and tablename = t.name
    )
  )) as v
  from tbl t
),
funcs as (
  select jsonb_agg(jsonb_build_object(
    'name', p.proname,
    'args', pg_get_function_identity_arguments(p.oid),
    'returns', pg_get_function_result(p.oid),
    'security_definer', p.prosecdef,
    'src_md5', md5(p.prosrc)
  ) order by p.proname, pg_get_function_identity_arguments(p.oid)) as v
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
),
trigs as (
  select jsonb_agg(jsonb_build_object(
    'name', tg.tgname,
    'table', ns.nspname || '.' || c.relname,
    'enabled', tg.tgenabled::text,
    'def', pg_get_triggerdef(tg.oid)
  ) order by ns.nspname, c.relname, tg.tgname) as v
  from pg_trigger tg
  join pg_class c on c.oid = tg.tgrelid
  join pg_namespace ns on ns.oid = c.relnamespace
  where not tg.tgisinternal and ns.nspname in ('public', 'auth')
    and (ns.nspname = 'public' or tg.tgname like 'on_auth_user%')
),
other_objects as (
  select jsonb_build_object(
    'views', (select coalesce(jsonb_agg(table_name), '[]') from information_schema.views where table_schema = 'public'),
    'enums', (select coalesce(jsonb_agg(t.typname), '[]') from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typtype = 'e'),
    'sequences', (select coalesce(jsonb_agg(sequence_name), '[]') from information_schema.sequences where sequence_schema = 'public'),
    'extensions', (select jsonb_agg(extname || ' ' || extversion order by extname) from pg_extension),
    'cron_jobs', (select case when to_regclass('cron.job') is null then 'pg_cron not installed' else 'pg_cron installed' end),
    'storage_objects', (select case when to_regclass('storage.objects') is null then 0 else (xpath('/row/c/text()', query_to_xml('select count(*) as c from storage.objects', false, true, '')))[1]::text::bigint end)
  ) as v
),
auth_stats as (
  select jsonb_build_object(
    'users_total', (select count(*) from auth.users),
    'users_email_confirmed', (select count(*) from auth.users where email_confirmed_at is not null),
    'users_no_email', (select count(*) from auth.users where email is null or email = ''),
    'users_with_phone', (select count(*) from auth.users where phone is not null and phone <> ''),
    'users_anonymous', (select count(*) from auth.users where coalesce(is_anonymous, false)),
    'users_banned', (select count(*) from auth.users where banned_until is not null and banned_until > now()),
    'users_with_password', (select count(*) from auth.users where encrypted_password is not null and encrypted_password <> ''),
    'users_signed_in_last_30d', (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days'),
    'duplicate_emails_case_insensitive', (select count(*) from (select lower(email) from auth.users where email is not null group by 1 having count(*) > 1) d),
    'identities_by_provider', (select jsonb_object_agg(provider, n) from (select provider, count(*) n from auth.identities group by 1) i),
    'users_with_google_and_email', (select count(*) from (select user_id from auth.identities group by 1 having count(distinct provider) > 1) m),
    'mfa_factors', (select count(*) from auth.mfa_factors),
    'sessions_active', (select count(*) from auth.sessions where not_after is null or not_after > now()),
    'sessions_used_last_30d', (select count(*) from auth.sessions where coalesce(refreshed_at, updated_at, created_at) > now() - interval '30 days')
  ) as v
),
integrity as (
  select jsonb_build_object(
    'users_without_profile', (select count(*) from auth.users u where not exists (select 1 from public.profiles p where p.id = u.id)),
    'users_without_credit_account', (select count(*) from auth.users u where not exists (select 1 from public.credit_accounts c where c.user_id = u.id)),
    'credit_balance_sum', (select coalesce(sum(balance), 0) from public.credit_accounts),
    'credit_accounts_with_balance', (select count(*) from public.credit_accounts where balance > 0),
    'subscriptions_by_status', (select jsonb_object_agg(status, n) from (select status, count(*) n from public.billing_subscriptions group by 1) s),
    'videos_by_status', (select jsonb_object_agg(status, n) from (select status, count(*) n from public.video_generations group by 1) v),
    'videos_running_now', (select count(*) from public.video_generations where status = 'running'),
    'scheduled_posts_by_status', (select jsonb_object_agg(status, n) from (select status, count(*) n from public.scheduled_posts group by 1) s),
    'social_accounts_by_platform', (select jsonb_object_agg(platform, n) from (select platform, count(*) n from public.social_accounts group by 1) s)
  ) as v
)
select jsonb_build_object(
  'generated_at', now(),
  'server_version', current_setting('server_version'),
  'database_bytes', pg_database_size(current_database()),
  'tables', (select v from tables),
  'functions', (select v from funcs),
  'triggers', (select v from trigs),
  'other_objects', (select v from other_objects),
  'auth', (select v from auth_stats),
  'integrity', (select v from integrity)
) as phase0_report;

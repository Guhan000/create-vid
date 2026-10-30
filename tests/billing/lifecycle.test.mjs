import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
const cases = [];
const test = (name, run) => cases.push({name, run});

// Real PostgreSQL semantics, entirely in memory. No Supabase or provider calls.
let db;
const legacyUser = randomUUID();
await (async () => {
  db = await PGlite.create();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  `);
  for (const file of (await readdir('supabase/migrations')).filter(f => f.endsWith('.sql')).sort()) {
    if (file === '20260927120000_harden_credit_lifecycle.sql') {
      await db.query('insert into auth.users(id) values($1)', [legacyUser]);
      await db.query(`insert into credit_accounts(user_id,balance,plan_id,billing_interval)
        values($1,500,'standard','monthly')`, [legacyUser]);
    }
    await db.exec(await readFile(`supabase/migrations/${file}`, 'utf8'));
  }
})();

const query = (sql, args = []) => db.query(sql, args);
async function user(balance = 0) {
  const id = randomUUID();
  await query('insert into auth.users(id) values($1)', [id]);
  // Most lifecycle scenarios need an explicit fixture balance. Sign-up no longer
  // creates the account row (hard paywall), so upsert it here.
  await query(`insert into credit_accounts(user_id,balance) values($1,$2)
    on conflict (user_id) do update set balance=excluded.balance`, [id, balance]);
  return id;
}
async function account(id) { return (await query('select * from refresh_credit_account($1)', [id])).rows[0]; }
async function create(id, amount = 125, gen = randomUUID(), payload = {}) {
  return (await query('select create_generation_with_credits($1,$2,$3,$4,$5) as result', [id, gen, amount, [], {
    prompt: 'Local database test only', duration_seconds: 30, aspect: '9:16', video_type: 'moving', ...payload,
  }])).rows[0].result;
}
async function paid(id, interval = 'monthly', reference = randomUUID(), start = null, end = null, plan = 'standard') {
  return (await query(`select record_paid_credit_term($1,'test',$2,$3,$4,
    coalesce($5::timestamptz, date_trunc('day', now())),
    coalesce($6::timestamptz, date_trunc('day', now()) + case when $4 = 'yearly' then interval '1 year' else interval '1 month' end)) as id`,
    [id, reference, plan, interval, start, end])).rows[0].id;
}
async function refund(id, gen) { await query("select refund_generation_credits($1,$2,'Test refund')", [id, gen]); }
async function ledgerCount(id, source) {
  return Number((await query('select count(*) n from credit_transactions where user_id=$1 and source=$2', [id, source])).rows[0].n);
}

test('migration preserves legacy balance without assuming a paid subscription', async () => {
  const a = await account(legacyUser);
  assert.equal(a.balance, 500);
  assert.equal(a.subscription_balance, 0);
  assert.equal(a.plan_id, "standard");
  assert.equal(a.credit_period_id, null);
  assert.equal(await ledgerCount(legacyUser, 'signup_bonus'), 0);
});
test('hard paywall: new auth users start at zero credits with no welcome grant', async () => {
  const id = randomUUID();
  await query('insert into auth.users(id) values($1)', [id]);
  const a = await account(id);
  assert.equal(a.balance, 0);
  assert.equal(a.subscription_balance, 0);
  assert.equal(await ledgerCount(id, 'signup_bonus'), 0);
  // Generation is refused until a plan is paid for.
  assert.equal((await create(id, 100)).ok, false);
  assert.equal(Number((await query('select count(*) n from video_generations where user_id=$1', [id])).rows[0].n), 0);
  // The grant function and its index remain, so recreating only the trigger restores it.
  assert.ok((await query("select to_regprocedure('public.grant_new_user_welcome_credits()') p")).rows[0].p);
});
test('atomic reservation and row creation; duplicate submission does not debit twice', async () => {
  const id = await user(500), gen = randomUUID();
  const first = await create(id, 125, gen);
  assert.equal(first.ok, true);
  assert.equal((await create(id, 125, gen)).transactionId, first.transactionId);
  assert.equal((await account(id)).balance, 375);
  assert.equal(await ledgerCount(id, 'video_generation'), 1);
  await assert.rejects(create(id, 126, gen), /amount changed/);
});
test('failed generation insert rolls back both debit and ledger', async () => {
  const id = await user(500);
  await assert.rejects(create(id, 125, randomUUID(), { duration_seconds: 17 }), /check constraint/);
  assert.equal((await account(id)).balance, 500);
  assert.equal(await ledgerCount(id, 'video_generation'), 0);
});
test('generation JSON cannot inject SQL or override ownership and charge state', async () => {
  const id = await user(500), other = await user(), gen = randomUUID();
  await assert.rejects(create(id,125,randomUUID(), {'prompt); drop table public.credit_accounts; --':'malicious key'}), /does not exist/);
  assert.equal((await account(id)).balance,500);
  await create(id,125,gen,{user_id:other,credit_cost:0,status:'completed'});
  const row=(await query('select user_id,credit_cost,status from video_generations where id=$1',[gen])).rows[0];
  assert.deepEqual(row,{user_id:id,credit_cost:125,status:'running'});
  assert.equal((await account(id)).balance,375);
  assert.equal((await account(other)).balance,0);
});
test('insufficient funds never creates a generation; rapid submissions cannot overspend', async () => {
  const id = await user(200);
  // PGlite serializes connections; this validates outcomes, not multi-backend lock contention.
  const results = await Promise.all([create(id), create(id), create(id)]);
  assert.equal(results.filter(r => r.ok).length, 1);
  assert.equal((await account(id)).balance, 75);
  assert.equal(Number((await query('select count(*) n from video_generations where user_id=$1', [id])).rows[0].n), 1);
});
test('failure refunds original debit even if a privileged writer changes displayed credit_cost', async () => {
  const id = await user(500), gen = randomUUID();
  await create(id, 125, gen);
  await query("update video_generations set credit_cost=99999, status='failed' where id=$1", [gen]);
  await refund(id, gen);
  await refund(id, gen);
  assert.equal((await account(id)).balance, 500);
  assert.equal(await ledgerCount(id, 'video_generation_refund'), 1);
  await assert.rejects(create(id, 125, gen), /refunded/);
  await assert.rejects(query("update video_generations set status='completed' where id=$1", [gen]), /Retry with a new/);
});
test('completion settles once and cannot subsequently be refunded', async () => {
  const id = await user(500), gen = randomUUID();
  await create(id, 125, gen);
  await query("update video_generations set status='completed' where id=$1", [gen]);
  await refund(id, gen);
  assert.equal((await account(id)).balance, 375);
  assert.equal((await query('select charge_state from credit_transactions where reference_id=$1', [gen])).rows[0].charge_state, 'settled');
  await assert.rejects(query("update video_generations set status='failed' where id=$1", [gen]), /immutable/);
});
const termDescription = async id => (await query("select description from credit_transactions where user_id=$1 and source='subscription' order by created_at desc limit 1", [id])).rows[0].description;
test('annual payment grants all twelve months up front in one period', async () => {
  const id = await user(100), ref = randomUUID();
  const term = await paid(id, 'yearly', ref);
  assert.equal(await paid(id, 'yearly', ref), term);
  assert.equal((await account(id)).balance, 100 + 3900 * 12);
  assert.equal((await account(id)).subscription_balance, 3900 * 12);
  const periods = (await query('select allowance from credit_periods where term_id=$1', [term])).rows;
  assert.deepEqual(periods.map(p => p.allowance), [3900 * 12]);
  const t = (await query('select credit_schedule, monthly_credits from billing_paid_terms where id=$1', [term])).rows[0];
  assert.deepEqual(t, { credit_schedule: 'upfront', monthly_credits: 3900 });
  assert.equal(await ledgerCount(id, 'subscription'), 1);
  assert.equal(await termDescription(id), 'Yearly subscription credits');
  await assert.rejects(paid(id, 'yearly', ref, null, null, 'pro'), /different details/);
  await assert.rejects(paid(id), /overlap/);
});
test('every plan grants credits x 12 yearly and credits x 1 monthly, always as one period', async () => {
  for (const [plan, credits] of [['starter',2900], ['creator',4900], ['standard',3900], ['pro',8900], ['ultra_pro',19900], ['ultra_meter_1',29900]]) {
    for (const [interval, months, schedule] of [['monthly', 1, 'monthly'], ['yearly', 12, 'upfront']]) {
      const id = await user();
      const term = await paid(id, interval, randomUUID(), null, null, plan);
      assert.equal((await account(id)).balance, credits * months);
      assert.equal(Number((await query('select count(*) n from credit_periods where term_id=$1', [term])).rows[0].n), 1);
      assert.equal((await query('select credit_schedule from billing_paid_terms where id=$1', [term])).rows[0].credit_schedule, schedule);
      assert.equal(await termDescription(id), interval === 'yearly' ? 'Yearly subscription credits' : 'Monthly subscription credits');
    }
  }
});
test('the yearly credit period matches the provider term exactly, leap year included', async () => {
  const id = await user();
  const term = await paid(id, 'yearly', randomUUID(), '2028-01-31T12:00:00Z', '2029-01-31T12:00:00Z');
  const { rows } = await query("select to_char(starts_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI') s, to_char(ends_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI') e from credit_periods where term_id=$1", [term]);
  assert.deepEqual(rows, [{ s: '2028-01-31 12:00', e: '2029-01-31 12:00' }]);
});
test('a late-processed yearly payment grants once; revoked term cannot refill', async () => {
  const id = await user(77), ref = randomUUID();
  const dates = (await query("select (date_trunc('day',now())-interval '4 months')::text s, (date_trunc('day',now())+interval '8 months')::text e")).rows[0];
  await paid(id, 'yearly', ref, dates.s, dates.e);
  assert.equal((await account(id)).balance, 77 + 3900 * 12);
  assert.equal(await ledgerCount(id,'subscription'), 1);
  await account(id);
  assert.equal(await ledgerCount(id,'subscription'), 1);
  await query("select revoke_paid_credit_term('test',$1)", [ref]);
  assert.equal((await account(id)).balance, 77);
  await paid(id, 'yearly', ref, dates.s, dates.e);
  assert.equal((await account(id)).balance, 77);
});
test('yearly renewal expires leftover credits, then grants a fresh twelve months once', async () => {
  const id = await user(100);
  const first = await paid(id, 'yearly');
  await create(id, 1000);
  // Move the first year into the past: fixture dates only, never the clock.
  await query("update billing_paid_terms set starts_at=starts_at-interval '1 year', ends_at=ends_at-interval '1 year' where id=$1", [first]);
  await query("update credit_periods set starts_at=starts_at-interval '1 year', ends_at=ends_at-interval '1 year' where term_id=$1", [first]);
  await query("update credit_accounts set current_period_started_at=current_period_started_at-interval '1 year', current_period_ends_at=current_period_ends_at-interval '1 year' where user_id=$1", [id]);
  await paid(id, 'yearly');
  const a = await account(id);
  assert.equal(a.balance, 100 + 3900 * 12);
  assert.equal(a.subscription_balance, 3900 * 12);
  assert.equal(await ledgerCount(id, 'subscription_expiry'), 1);
  assert.equal((await query("select amount from credit_transactions where user_id=$1 and source='subscription_expiry'", [id])).rows[0].amount, -(3900 * 12 - 1000));
  assert.equal(await ledgerCount(id, 'subscription'), 2);
  await query('select refresh_due_credit_accounts(500)');
  assert.equal((await account(id)).balance, 100 + 3900 * 12);
});
test('expiry refresh grants next period once; old subscription refunds cannot resurrect expired credits', async () => {
  const id = await user(50), gen = randomUUID();
  // Two consecutive paid months: the second is granted when the first expires.
  await paid(id);
  const next = await paid(id, 'monthly', randomUUID(),
    (await query("select (date_trunc('day', now()) + interval '1 month')::text d")).rows[0].d,
    (await query("select (date_trunc('day', now()) + interval '2 months')::text d")).rows[0].d);
  await create(id, 3900, gen);
  // Move fixture boundaries, never override the production clock or RPC arguments.
  const old = (await account(id)).credit_period_id;
  await query("update credit_periods set starts_at=now()-interval '2 months', ends_at=now()-interval '1 month' where id=$1", [old]);
  await query("update credit_accounts set current_period_ends_at=now()-interval '1 month' where user_id=$1", [id]);
  await query("update credit_periods set starts_at=now()-interval '1 hour' where term_id=$1", [next]);
  assert.equal((await account(id)).balance,3950);
  await refund(id, gen);
  assert.equal((await account(id)).balance,3950);
  assert.equal(await ledgerCount(id,'subscription'),2);
});
test('unpaid renewal expires subscription balance but preserves legacy credits', async () => {
  const id=await user(50);
  await paid(id,'monthly');
  const a=await account(id);
  await query("update credit_periods set starts_at=now()-interval '2 months', ends_at=now()-interval '1 month' where id=$1",[a.credit_period_id]);
  await query("update credit_accounts set current_period_ends_at=now()-interval '1 month' where user_id=$1",[id]);
  assert.equal((await account(id)).balance,50);
  assert.equal((await account(id)).plan_id,null);
  assert.equal(await ledgerCount(id,'subscription_expiry'),1);
});
test('refund restores mixed legacy/subscription amounts once', async()=>{
  const id=await user(200),gen=randomUUID();
  await paid(id);
  await create(id,4000,gen);
  assert.equal((await account(id)).balance,100);
  await refund(id,gen);
  assert.equal((await account(id)).balance,4100);
  assert.equal((await account(id)).subscription_balance,3900);
});
test('browser roles cannot forge charges, paid terms, profile plans, or generation state', async()=>{
  const id=await user(500),gen=randomUUID();
  await create(id,125,gen);
  await db.exec('set role authenticated');
  await query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
  try {
    await assert.rejects(query('select refresh_credit_account($1)',[id]),/permission denied/);
    await assert.rejects(query("select record_paid_credit_term($1,'fake','fake','standard','monthly',now(),now()+interval '1 month')",[id]),/permission denied/);
    await assert.rejects(query('update video_generations set credit_cost=99999 where id=$1',[gen]),/permission denied/);
    await assert.rejects(query("update video_generations set status='failed' where id=$1",[gen]),/permission denied/);
    await assert.rejects(query("update profiles set current_plan_id='pro' where id=$1",[id]),/permission denied/);
    await assert.rejects(query("update profiles set full_name='Blocked' where id=$1",[id]),/permission denied/);
    const rows=(await query('select * from credit_accounts')).rows;
    assert.equal(rows.length,1);
    assert.equal(rows[0].user_id,id);
  } finally { await db.exec('reset role'); }
});
test('auth trigger creates profiles while browser profile writes stay revoked', async()=>{
  const id=randomUUID();
  await query(`insert into auth.users(id,raw_user_meta_data) values($1,$2)`,[id,{
    email:'new@example.test',full_name:'New User',avatar_url:'https://example.test/avatar.png'
  }]);
  const profile=(await query('select * from profiles where id=$1',[id])).rows[0];
  assert.equal(profile.email,'new@example.test');
  assert.equal(profile.full_name,'New User');
  assert.equal(profile.current_plan_id,null);
  await db.exec('set role authenticated');
  try {
    await assert.rejects(query("insert into profiles(id,email) values($1,'forged@example.test')",[randomUUID()]),/permission denied/);
    await assert.rejects(query("update profiles set full_name='Forged' where id=$1",[id]),/permission denied/);
  } finally { await db.exec('reset role'); }
});
test('service role can run full lifecycle and scheduler with least privileges', async()=>{
  const id=await user(),gen=randomUUID();
  await db.exec('set role service_role');
  try {
    await paid(id);
    await create(id,125,gen);
    await query("update video_generations set status='failed' where id=$1",[gen]);
    assert.equal((await account(id)).balance,3900);
    await query('select refresh_due_credit_accounts(500)');
  } finally { await db.exec('reset role'); }
});

test('checkout retries reuse a lease and block a different product or an existing paid term', async () => {
  const id = await user();
  const begin = async product => (await query("select * from begin_billing_checkout('dodo:test_mode',$1,$2)", [id,product])).rows[0];
  const a = await begin('monthly');
  assert.equal((await begin('monthly')).request_id, a.request_id);
  await assert.rejects(begin('yearly'), /another plan/);
  await query("update billing_checkout_attempts set expires_at=now()-interval '1 second' where user_id=$1", [id]);
  assert.notEqual((await begin('yearly')).request_id, a.request_id);
  await paid(id);
  await assert.rejects(begin('yearly'), /existing paid term/);
});
test('reversal before payment blocks a late grant; duplicate reversals are harmless', async () => {
  const id = await user(100), payment = randomUUID();
  await query("select reverse_provider_payment('dodo:test_mode',$1,'refund')", [payment]);
  await query("select reverse_provider_payment('dodo:test_mode',$1,'refund')", [payment]);
  const result = await query("select apply_provider_paid_term($1,'dodo:test_mode',$2,'standard','yearly',now(),now()+interval '1 year') id",[id,payment]);
  assert.equal(result.rows[0].id,null);
  assert.equal((await account(id)).balance,100);
});
test('paid reversal removes current subscription credits and all future annual grants', async () => {
  const id = await user(100), payment = randomUUID();
  await query("select apply_provider_paid_term($1,'dodo:test_mode',$2,'standard','yearly',now(),now()+interval '1 year')",[id,payment]);
  assert.equal((await account(id)).balance,100+3900*12);
  await query("select reverse_provider_payment('dodo:test_mode',$1,'refund')", [payment]);
  assert.equal((await account(id)).balance,100);
  await query("select apply_provider_paid_term($1,'dodo:test_mode',$2,'standard','yearly',now(),now()+interval '1 year')",[id,payment]);
  assert.equal((await account(id)).balance,100);
});
test('Dodo tables and RPCs reject browser writes, customer mappings cannot cross users', async () => {
  const a = await user(), b = await user();
  await query("insert into billing_customers(provider,user_id,customer_id) values ('dodo:test_mode',$1,'a'),('dodo:test_mode',$2,'b')",[a,b]);
  await assert.rejects(query("insert into billing_subscriptions(provider,subscription_id,user_id,customer_id,product_id,status,period_start,period_end) values('dodo:test_mode','sub',$1,'b','p','active',now(),now()+interval '1 month')",[a]),/foreign key/);
  await db.exec('set role authenticated');
  try {
    await assert.rejects(query("select begin_billing_checkout('dodo:test_mode',$1,'p')",[a]),/permission denied/);
    await assert.rejects(query("select apply_provider_paid_term($1,'dodo:test_mode','fake','standard','monthly',now(),now()+interval '1 month')",[a]),/permission denied/);
    await assert.rejects(query("select reverse_provider_payment('dodo:test_mode','fake','fake')"),/permission denied/);
    await assert.rejects(query("insert into billing_webhook_events values('fake','fake','fake',now())"),/permission denied/);
    await assert.rejects(query("select * from billing_customers"),/permission denied/);
  } finally { await db.exec('reset role'); }
});

test('follow-up permission patch can run twice without changing financial data', async () => {
  const id = await user(100);
  await paid(id);
  const gen = randomUUID();
  await create(id, 125, gen);
  const snapshot = async () => (await query(`select jsonb_build_object(
    'accounts',(select jsonb_agg(to_jsonb(a) order by user_id) from credit_accounts a),
    'transactions',(select jsonb_agg(to_jsonb(t) order by id) from credit_transactions t),
    'terms',(select jsonb_agg(to_jsonb(t) order by id) from billing_paid_terms t),
    'periods',(select jsonb_agg(to_jsonb(p) order by id) from credit_periods p)) data`)).rows[0].data;
  const before = await snapshot();
  await db.exec('grant update on public.profiles, public.video_generations to public');
  const patch = await readFile('supabase/migrations/20260927140000_patch_credit_permissions.sql','utf8');
  await db.exec(patch);
  await db.exec(patch);
  assert.deepEqual(await snapshot(), before);
  assert.equal((await query("select has_table_privilege('authenticated','public.video_generations','UPDATE') allowed")).rows[0].allowed,false);
});


async function subscriptionUser(interval='yearly',plan='standard') {
  const id=await user(100), sub=randomUUID(), customer=randomUUID(), ref=randomUUID();
  await query("insert into billing_customers(provider,user_id,customer_id) values('test',$1,$2)",[id,customer]);
  const term=await paid(id,interval,ref,null,null,plan);
  const t=(await query('select * from billing_paid_terms where id=$1',[term])).rows[0];
  const snapshot={provider:'test',subscription_id:sub,customer_id:customer,product_id:plan,status:'active',cancel_at_period_end:false,period_start:t.starts_at,period_end:t.ends_at,observed_at:new Date().toISOString(),plan_id:plan,billing_interval:interval};
  await query('select sync_billing_subscription($1)',[snapshot]);
  return {id,sub,term,ref,snapshot};
}
async function access(id) { return (await query('select get_billing_access($1) data',[id])).rows[0].data; }
async function upgrade(u,plan='pro',interval='yearly') {
  return (await query("select * from begin_subscription_upgrade('test',$1,$2,$3,$4,$3)",[u.sub,u.id,plan,interval])).rows[0];
}
test('all tiers permit only higher tiers, keep cadence, and serialize pending upgrades',async()=>{
  // Ordered by credits. 'standard' is the legacy $39 plan: it can still upgrade,
  // but nobody can upgrade into it.
  const plans=['starter','standard','creator','pro','ultra_pro','ultra_meter_1'];
  const yearlyCents={starter:28800,standard:38400,creator:50400,pro:98400,ultra_pro:230400,ultra_meter_1:338400};
  const monthlyCents={starter:2900,standard:3900,creator:4900,pro:8900,ultra_pro:19900,ultra_meter_1:29900};
  for(const interval of ['monthly','yearly']) for(let i=0;i<plans.length;i++) for(let j=0;j<plans.length;j++) {
    const u=await subscriptionUser(interval,plans[i]);
    if(j<=i || plans[j]==='standard') await assert.rejects(upgrade(u,plans[j],interval),/Only upgrades/);
    else {
      const a=await upgrade(u,plans[j],interval);
      assert.equal((await upgrade(u,plans[j],interval)).id,a.id);
      const cents=interval==='monthly'?monthlyCents:yearlyCents;
      assert.equal(a.amount,cents[plans[j]]-cents[plans[i]]);
    }
  }
  const u=await subscriptionUser();
  await assert.rejects(upgrade(u,'pro','monthly'),/billing interval/);
  await upgrade(u);
  await assert.rejects(upgrade(u,'ultra_pro'),/Another upgrade/);
  await assert.rejects(query("select begin_subscription_upgrade('test',$1,$2,'pro','yearly','pro')",[u.sub,await user()]),/active renewing/);
});
test('paid annual upgrade adds twelve months of tier delta, preserves consumption and period dates',async()=>{
  const u=await subscriptionUser();
  await create(u.id,125);
  const before=(await query('select starts_at,ends_at from credit_periods where term_id=$1 order by starts_at',[u.term])).rows;
  const a=await upgrade(u), payment=randomUUID();
  await assert.rejects(query('select apply_paid_subscription_upgrade($1,$2,1)',[a.id,payment]),/Invalid upgrade/);
  await query('select apply_paid_subscription_upgrade($1,$2,$3)',[a.id,payment,a.amount]);
  await query('select apply_paid_subscription_upgrade($1,$2,$3)',[a.id,payment,a.amount]);
  const balance=await account(u.id);
  assert.equal(balance.balance,100+8900*12-125);
  assert.equal(balance.subscription_balance,8900*12-125);
  assert.equal(balance.plan_id,'pro');
  assert.deepEqual((await query('select starts_at,ends_at from credit_periods where term_id=$1 order by starts_at',[u.term])).rows,before);
  assert.deepEqual((await query('select allowance from credit_periods where term_id=$1',[u.term])).rows.map(p=>p.allowance),[8900*12]);
  assert.equal((await query('select monthly_credits from billing_paid_terms where id=$1',[u.term])).rows[0].monthly_credits,8900);
  assert.equal(await ledgerCount(u.id,'subscription_upgrade'),1);
  await query("select reverse_provider_payment('test',$1,'full upgrade refund')",[payment]);
  assert.equal((await account(u.id)).balance,100);
  assert.equal((await access(u.id)).blocked,true);
});
test('native monthly and annual upgrades use provider dates, keep usage, and replay once',async()=>{
 for(const interval of ['monthly','yearly']) {
  const u=await subscriptionUser(interval);await create(u.id,125);
  const r=await upgrade(u,'pro',interval), payment=randomUUID();
  const dates=(await query("select now() as start,now()+case when $1='yearly' then interval '1 year' else interval '1 month' end as finish",[interval])).rows[0];
  const args=[r.id,payment,r.amount,dates.start,dates.finish];
  await query('select apply_native_subscription_upgrade($1,$2,$3,$4,$5)',args);
  await query('select apply_native_subscription_upgrade($1,$2,$3,$4,$5)',args);
  const mult=interval==='yearly'?12:1;
  const a=await account(u.id);assert.equal(a.balance,100+8900*mult-125);
  assert.equal(a.current_period_ends_at.getTime(),dates.finish.getTime());
  const term=(await query('select ends_at from billing_paid_terms where id=$1',[u.term])).rows[0];
  assert.equal(term.ends_at.getTime(),dates.finish.getTime());
  const future=(await query('select * from credit_periods where term_id=$1 and ends_at>now() order by starts_at',[u.term])).rows;
  // Both cadences hold one period, which now runs to the provider's new cycle end.
  assert.equal(future.length,1);
  assert.equal(future[0].ends_at.getTime(),dates.finish.getTime());
  assert.equal(future[0].allowance,8900*mult);
  assert.equal(await ledgerCount(u.id,'subscription_upgrade'),1);
  const saved=(await query('select provider_period_start,provider_period_end from billing_plan_changes where id=$1',[r.id])).rows[0];
  assert.equal(saved.provider_period_start.getTime(),dates.start.getTime());
  await query("select reverse_provider_payment('test',$1,'full upgrade refund')",[payment]);
  assert.equal((await account(u.id)).balance,100);
 }
});
test('midyear native upgrade stretches the up-front period to the new cycle end without adding periods',async()=>{
 const u=await subscriptionUser();
 await query("update billing_paid_terms set starts_at=starts_at-interval '6 months',ends_at=ends_at-interval '6 months' where id=$1",[u.term]);
 await query("update credit_periods set starts_at=starts_at-interval '6 months',ends_at=ends_at-interval '6 months' where term_id=$1",[u.term]);
 await query("update credit_accounts set current_period_started_at=current_period_started_at-interval '6 months',current_period_ends_at=current_period_ends_at-interval '6 months' where user_id=$1",[u.id]);
 const before=(await query('select id,starts_at from credit_periods where term_id=$1',[u.term])).rows;
 await create(u.id,500);
 const r=await upgrade(u),payment=randomUUID();
 const finish=(await query("select now()+interval '1 year' f")).rows[0].f;
 await query("select apply_native_subscription_upgrade($1,$2,$3,now(),$4)",[r.id,payment,r.amount,finish]);
 const after=(await query('select id,starts_at,ends_at,allowance from credit_periods where term_id=$1',[u.term])).rows;
 assert.equal(after.length,1);
 assert.equal(after[0].id,before[0].id);
 assert.equal(after[0].starts_at.getTime(),before[0].starts_at.getTime());
 assert.equal(after[0].ends_at.getTime(),finish.getTime());
 const a=await account(u.id);
 assert.equal(a.subscription_balance,3900*12-500+(8900-3900)*12);
 assert.equal(a.current_period_ends_at.getTime(),finish.getTime());
 assert.equal(await ledgerCount(u.id,'subscription'),1);
});
test('a yearly term recorded before the up-front change keeps its monthly schedule, refresh and upgrade path',async()=>{
 const id=await user(100), sub=randomUUID(), customer=randomUUID(), ref=randomUUID();
 await query("insert into billing_customers(provider,user_id,customer_id) values('test',$1,$2)",[id,customer]);
 // Recreate a pre-migration term: credit_schedule defaults to 'monthly', twelve monthly periods.
 const t=(await query(`insert into billing_paid_terms(user_id,provider,payment_reference,plan_id,billing_interval,starts_at,ends_at,monthly_credits)
   values($1,'test',$2,'standard','yearly',date_trunc('day',now()),date_trunc('day',now())+interval '1 year',3900) returning *`,[id,ref])).rows[0];
 assert.equal(t.credit_schedule,'monthly');
 await query(`insert into credit_periods(user_id,term_id,starts_at,ends_at,allowance)
   select $1,$2,$3::timestamptz+make_interval(months=>i),$3::timestamptz+make_interval(months=>i+1),3900 from generate_series(0,11) i`,[id,t.id,t.starts_at]);
 assert.equal((await account(id)).balance,4000);
 assert.equal(await termDescription(id),'Monthly subscription credits');
 await query('select sync_billing_subscription($1)',[{provider:'test',subscription_id:sub,customer_id:customer,product_id:'standard',status:'active',cancel_at_period_end:false,period_start:t.starts_at,period_end:t.ends_at,observed_at:new Date().toISOString(),plan_id:'standard',billing_interval:'yearly'}]);
 const r=await upgrade({id,sub},'pro','yearly'), payment=randomUUID();
 await query("select apply_native_subscription_upgrade($1,$2,$3,now(),now()+interval '1 year')",[r.id,payment,r.amount]);
 // Old behaviour: one month of tier delta now, twelve monthly periods at the new allowance.
 assert.equal((await account(id)).balance,100+8900);
 assert.equal((await query('select count(*)::int n from credit_periods where term_id=$1 and ends_at>now() and allowance=8900',[t.id])).rows[0].n,12);
});
test('native upgrade rejects invalid cycle atomically before granting credits',async()=>{
 const u=await subscriptionUser(),r=await upgrade(u);
 await assert.rejects(query("select apply_native_subscription_upgrade($1,$2,$3,now(),now()+interval '1 month')",[r.id,randomUUID(),r.amount]),/Invalid provider/);
 assert.equal((await account(u.id)).balance,100+3900*12);
 assert.equal((await query('select status from billing_plan_changes where id=$1',[r.id])).rows[0].status,'pending');
});
test('reversed and expired upgrades cannot grant credits',async()=>{
  const u=await subscriptionUser(), a=await upgrade(u), payment=randomUUID();
  await query("select reverse_provider_payment('test',$1,'reversal before success')",[payment]);
  await assert.rejects(query('select apply_paid_subscription_upgrade($1,$2,$3)',[a.id,payment,a.amount]),/reversed/);
  assert.equal((await account(u.id)).balance,100+3900*12);
  await query("update billing_paid_terms set ends_at=now()-interval '1 second' where id=$1",[u.term]);
  await assert.rejects(query('select apply_paid_subscription_upgrade($1,$2,$3)',[a.id,randomUUID(),a.amount]),/reconciliation/);
});
test('failed recurring payment pauses generation despite legacy credits; active alone cannot recover',async()=>{
  const u=await subscriptionUser();
  const created=new Date().toISOString();
  await query("select record_subscription_payment_state('test',$1,'failed-renewal',$2,false)",[u.sub,created]);
  assert.equal((await access(u.id)).blocked,true);
  const result=await create(u.id);
  assert.equal(result.ok,false);
  assert.match(result.error,/Payment failed/);
  assert.equal(await ledgerCount(u.id,'video_generation'),0);
  await query('select sync_billing_subscription($1)',[{...u.snapshot,observed_at:new Date().toISOString(),status:'active'}]);
  assert.equal((await access(u.id)).blocked,true);
  await assert.rejects(query("select record_subscription_payment_state('test',$1,'unverified',$2,true)",[u.sub,created]),/no verified/);
  await query("select record_subscription_payment_state('test',$1,$2,$3,true)",[u.sub,u.ref,new Date(Date.parse(created)+1000).toISOString()]);
  assert.equal((await access(u.id)).blocked,false);
  assert.equal((await create(u.id)).ok,true);
  await query("select record_subscription_payment_state('test',$1,'stale-failure',$2,false)",[u.sub,created]);
  assert.equal((await access(u.id)).blocked,false);
});
test('past-due, on-hold, paused and expired terms block access; paid cancellation retains access',async()=>{
  const u=await subscriptionUser();
  for(const status of ['past_due','on_hold','paused','failed']) {
    await query('update billing_subscriptions set status=$1 where subscription_id=$2',[status,u.sub]);
    assert.equal((await access(u.id)).blocked,true,status);
  }
  await query("update billing_subscriptions set status='cancelled' where subscription_id=$1",[u.sub]);
  assert.equal((await access(u.id)).blocked,false);
  await query("update billing_paid_terms set ends_at=now()-interval '1 second' where id=$1",[u.term]);
  assert.equal((await access(u.id)).blocked,true);
});
test('out-of-order snapshots cannot overwrite a newer subscription state',async()=>{
  const u=await subscriptionUser(), now=Date.now();
  await query('select sync_billing_subscription($1)',[{...u.snapshot,status:'past_due',observed_at:new Date(now+1000).toISOString()}]);
  await query('select sync_billing_subscription($1)',[{...u.snapshot,status:'active',observed_at:new Date(now).toISOString()}]);
  assert.equal((await access(u.id)).status,'past_due');
});
test('browser cannot write upgrades or unlock access',async()=>{
  const u=await subscriptionUser();
  await db.exec('set role authenticated');
  try {
    await assert.rejects(upgrade(u),/permission denied/);
    await assert.rejects(query('select get_billing_access($1)',[u.id]),/permission denied/);
    await assert.rejects(query("update billing_subscriptions set last_failed_at=null where user_id=$1",[u.id]),/permission denied/);
    await assert.rejects(query("update billing_plan_changes set status='applied' where user_id=$1",[u.id]),/permission denied/);
  } finally { await db.exec('reset role'); }
});

let failed=0;
for(const {name,run} of cases) { try { await run(); console.log("PASS",name); } catch(e) { failed++; console.error("FAIL",name,e); } }
console.log("Billing database scenarios:",cases.length,"Failures:",failed); await db.close(); process.exitCode=failed?1:0;

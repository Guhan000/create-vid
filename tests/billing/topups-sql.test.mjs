import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

// Credit top-up SQL (20261124120000_credit_topups.sql) on a real Postgres
// (PGlite) after every migration: grants, cap, reversals, ended subscriptions,
// and that get_billing_access is unchanged for every other billing state.
const db = await PGlite.create();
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
for (const file of (await readdir("supabase/migrations")).filter((f) => f.endsWith(".sql")).sort()) {
  await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));
}
// The pre-top-up get_billing_access, verbatim, for side-by-side comparison.
const original = await readFile("supabase/migrations/20260927150000_add_subscription_upgrades_and_access.sql", "utf8");
const start = original.indexOf("create function public.get_billing_access");
await db.exec(original.slice(start, original.indexOf("$$;", start) + 3)
  .replace("public.get_billing_access(", "public.get_billing_access_original("));

const P = "dodo:test_mode";
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const json = async (sql, params) => Object.values(await one(sql, params))[0];
const account = (u) => one("select balance, subscription_balance from credit_accounts where user_id=$1", [u]);
const access = (u) => json("select public.get_billing_access($1) as v", [u]);
const accessOriginal = (u) => json("select public.get_billing_access_original($1) as v", [u]);
const state = (u) => json("select public.get_topup_state($1) as v", [u]);

/** A user on Pro monthly with a current paid term (8,900 plan credits). */
async function subscriber({ status = "active", term = true } = {}) {
  const u = randomUUID(), cus = `cus_${u}`, sub = `sub_${u}`;
  await db.query("insert into auth.users(id) values($1)", [u]);
  await db.query("insert into billing_customers(provider,user_id,customer_id) values($1,$2,$3)", [P, u, cus]);
  await db.query(`insert into billing_subscriptions(provider,subscription_id,user_id,customer_id,product_id,status,period_start,period_end,plan_id,billing_interval)
    values($1,$2,$3,$4,'pdt_pro',$5,now()-interval '1 day',now()-interval '1 day'+interval '1 month','pro','monthly')`, [P, sub, u, cus, status]);
  if (term) {
    await db.query(`select public.apply_provider_paid_term($1,$2,$3,'pro','monthly',now()-interval '1 day',now()-interval '1 day'+interval '1 month')`,
      [u, P, `pay_plan_${u}`]);
  }
  return { u, sub };
}
async function buy(u, quantity, paymentId = `pay_${randomUUID()}`) {
  const row = await one("select * from public.begin_topup_checkout($1,$2,$3)", [P, u, quantity]);
  await db.query("update billing_topups set session_id=$2, checkout_url='https://test.dodopayments.com/x' where id=$1", [row.id, `cs_${row.id}`]);
  const { grant_topup_credits: result } = await one("select public.grant_topup_credits($1,$2,$3,$4,$5,$6)",
    [P, paymentId, row.id, u, quantity, quantity * 5000]);
  return { row, paymentId, result };
}
/** Simulates the paid term ending (what happens after a cancellation). */
async function endTerm(u, sub, status = "cancelled") {
  await db.query("update billing_paid_terms set ends_at=now()-interval '1 second' where user_id=$1", [u]);
  await db.query("update credit_periods set ends_at=now()-interval '1 second' where user_id=$1", [u]);
  await db.query("update credit_accounts set current_period_ends_at=now()-interval '1 second' where user_id=$1", [u]);
  await db.query("update billing_subscriptions set status=$2 where subscription_id=$1", [sub, status]);
  await db.query("select public.refresh_credit_account($1)", [u]);
}
const reserve = (u, amount) => json("select public.reserve_generation_credits($1,$2,$3,'[]'::jsonb) as v", [u, randomUUID(), amount]);

const cases = [];
const test = (name, run) => cases.push({ name, run });

test("get_billing_access is unchanged for every non-ended state", async () => {
  const states = [
    await subscriber(),
    await subscriber({ status: "past_due" }),
    await subscriber({ status: "on_hold", term: false }),
    await subscriber({ status: "paused" }),
    await subscriber({ status: "active", term: false }),
    await subscriber({ status: "cancelled" }), // cancelled now, paid term still running
  ];
  const failed = await subscriber();
  await db.query("update billing_subscriptions set last_failed_at=now(), last_paid_at=now()-interval '1 hour' where subscription_id=$1", [failed.sub]);
  states.push(failed);
  for (const { u } of states) assert.deepEqual(await access(u), await accessOriginal(u));
  assert.equal((await access(states[0].u)).blocked, false);
  assert.equal((await access(states[0].u)).planId, "pro");
  for (const s of states.slice(1, 5)) assert.equal((await access(s.u)).blocked, true);
  const noSubscription = randomUUID();
  await db.query("insert into auth.users(id) values($1)", [noSubscription]);
  assert.deepEqual(await access(noSubscription), await accessOriginal(noSubscription));
});

test("a top-up grants once into the non-expiring bucket", async () => {
  const { u } = await subscriber();
  assert.deepEqual(await account(u), { balance: 8900, subscription_balance: 8900 });
  const s = await state(u);
  assert.equal(s.eligible, true);
  assert.equal(s.remainingCents, 200000);
  assert.equal(s.maxUnitsNow, 10);
  const { row, paymentId, result } = await buy(u, 2);
  assert.equal(result, "granted");
  assert.deepEqual(await account(u), { balance: 16900, subscription_balance: 8900 });
  const again = await one("select public.grant_topup_credits($1,$2,$3,$4,2,10000) as r", [P, paymentId, row.id, u]);
  assert.equal(again.r, "already_granted");
  assert.deepEqual(await account(u), { balance: 16900, subscription_balance: 8900 });
  const ledger = await db.query("select amount, type from credit_transactions where user_id=$1 and source='topup'", [u]);
  assert.deepEqual(ledger.rows, [{ amount: 8000, type: "grant" }]);
  await assert.rejects(db.query("select public.grant_topup_credits($1,$2,$3,$4,3,15000)", [P, paymentId, row.id, u]), /does not match/);
  await assert.rejects(db.query("select public.grant_topup_credits($1,'pay_other',$2,$3,2,10000)", [P, row.id, u]), /another payment/);
  // Plan credits are spent first.
  const spent = await reserve(u, 9000);
  assert.equal(spent.ok, true);
  assert.deepEqual(await account(u), { balance: 7900, subscription_balance: 0 });
});

test("quantity bounds and the $2,000 rolling cap", async () => {
  const { u } = await subscriber();
  await assert.rejects(db.query("select public.begin_topup_checkout($1,$2,0)", [P, u]), /between \$50 and \$500/);
  await assert.rejects(db.query("select public.begin_topup_checkout($1,$2,11)", [P, u]), /between \$50 and \$500/);
  for (let i = 0; i < 3; i++) assert.equal((await buy(u, 10)).result, "granted");
  // $1,500 used: $500 left, so $500 is fine but an open $500 checkout reserves it.
  const open = await one("select * from public.begin_topup_checkout($1,$2,10)", [P, u]);
  await db.query("update billing_topups set session_id='cs_open' where id=$1", [open.id]);
  assert.equal((await state(u)).reason, "daily_limit");
  // Same amount reuses the open checkout instead of opening another.
  const reused = await one("select * from public.begin_topup_checkout($1,$2,10)", [P, u]);
  assert.equal(reused.id, open.id);
  // A different amount supersedes it, but the superseded one still counts.
  await assert.rejects(db.query("select public.begin_topup_checkout($1,$2,1)", [P, u]), /daily top-up limit/);
  // Once the open checkout expires, its share is free again.
  await db.query("update billing_topups set expires_at=now()-interval '1 second' where id=$1", [open.id]);
  const s = await state(u);
  assert.equal(s.eligible, true);
  assert.equal(s.remainingCents, 50000);
  assert.equal((await buy(u, 10)).result, "granted");
  assert.equal((await state(u)).reason, "daily_limit");
  assert.equal((await state(u)).maxUnitsNow, 0);
  assert.ok((await state(u)).resetsAt);
  await assert.rejects(db.query("select public.begin_topup_checkout($1,$2,1)", [P, u]), /daily top-up limit/);
  // A stale paid checkout is still honored even past the cap (money was taken).
  assert.equal((await one("select public.grant_topup_credits($1,'pay_stale',$2,$3,10,50000) as r", [P, open.id, u])).r, "granted");
});

test("reversal claws back only unspent top-up credits and flags the account", async () => {
  const { u } = await subscriber();
  const { paymentId } = await buy(u, 1);
  assert.equal((await reserve(u, 11900)).ok, true); // 8,900 plan + 3,000 top-up spent
  assert.deepEqual(await account(u), { balance: 1000, subscription_balance: 0 });
  await db.query("select public.reverse_provider_payment($1,$2,'Payment dispute lost or accepted')", [P, paymentId]);
  assert.deepEqual(await account(u), { balance: 0, subscription_balance: 0 });
  const row = await one("select status, clawed_back from billing_topups where payment_id=$1", [paymentId]);
  assert.deepEqual(row, { status: "reversed", clawed_back: 1000 });
  await db.query("select public.reverse_provider_payment($1,$2,'again')", [P, paymentId]);
  assert.deepEqual(await account(u), { balance: 0, subscription_balance: 0 });
  assert.equal((await state(u)).reason, "unavailable");
  await assert.rejects(db.query("select public.begin_topup_checkout($1,$2,1)", [P, u]), /unavailable/);
});

test("reversal never touches plan credits", async () => {
  const { u } = await subscriber();
  const { paymentId } = await buy(u, 1);
  await db.query("select public.reverse_provider_payment($1,$2,'Full payment refund')", [P, paymentId]);
  assert.deepEqual(await account(u), { balance: 8900, subscription_balance: 8900 });
});

test("a reversal that arrives before the grant blocks it", async () => {
  const { u } = await subscriber();
  const row = await one("select * from public.begin_topup_checkout($1,$2,1)", [P, u]);
  await db.query("select public.reverse_provider_payment($1,'pay_early','Full payment refund')", [P]);
  const r = await one("select public.grant_topup_credits($1,'pay_early',$2,$3,1,5000) as r", [P, row.id, u]);
  assert.equal(r.r, "reversed");
  assert.deepEqual(await account(u), { balance: 8900, subscription_balance: 8900 });
});

test("after the plan ends, top-ups stay and are spendable", async () => {
  const { u, sub } = await subscriber();
  await buy(u, 1);
  await endTerm(u, sub);
  assert.deepEqual(await account(u), { balance: 4000, subscription_balance: 0 });
  const a = await access(u);
  assert.equal(a.blocked, false);
  assert.equal(a.planId, null);
  assert.equal(a.status, "cancelled");
  assert.equal(a.message, null);
  assert.equal((await accessOriginal(u)).blocked, true, "previously blocked");
  const s = await state(u);
  assert.equal(s.eligible, false);
  assert.equal(s.reason, "subscription");
  await assert.rejects(db.query("select public.begin_topup_checkout($1,$2,1)", [P, u]), /active subscription/);
  const spent = await reserve(u, 3000);
  assert.equal(spent.ok, true);
  assert.deepEqual(await account(u), { balance: 1000, subscription_balance: 0 });
  // A failed last renewal on an ended subscription does not lock the credits.
  await db.query("update billing_subscriptions set last_failed_at=now() where subscription_id=$1", [sub]);
  assert.equal((await access(u)).blocked, false);
  for (const status of ["expired", "failed"]) {
    await db.query("update billing_subscriptions set status=$2 where subscription_id=$1", [sub, status]);
    assert.equal((await access(u)).blocked, false, status);
  }
});

test("blocked billing states cannot buy", async () => {
  for (const opts of [{ status: "past_due" }, { status: "paused" }, { status: "active", term: false }]) {
    const { u } = await subscriber(opts);
    const s = await state(u);
    assert.equal(s.eligible, false, JSON.stringify(opts));
    await assert.rejects(db.query("select public.begin_topup_checkout($1,$2,1)", [P, u]));
  }
  const { u, sub } = await subscriber();
  await db.query("update billing_subscriptions set cancel_at_period_end=true where subscription_id=$1", [sub]);
  assert.equal((await state(u)).eligible, true, "scheduled cancellation can still buy");
});

let failed = 0;
for (const { name, run } of cases) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}\n`, error);
  }
}
if (failed) process.exit(1);
console.log(`${cases.length} credit top-up SQL tests passed (PGlite).`);

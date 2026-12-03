// Studio credit ledger (M3) on an in-memory D1: same behavior as the Supabase
// credit functions, plus concurrency and "the ledger always adds up".
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = "false";
process.env.WRANGLER_SEND_METRICS = "false";
const proxy = await getPlatformProxy({ configPath: "wrangler.studio-test.jsonc", persist: false, envFiles: [] });

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

try {
  const d1 = proxy.env.DB;
  for (const file of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) {
      if (stmt.trim()) await d1.prepare(stmt).run();
    }
  }
  const L = await loadScriptModule("lib/credits/ledger.ts");
  const at = (s) => ({ now: new Date(s) });
  const one = (sql, ...a) => d1.prepare(sql).bind(...a).first();
  const all = async (sql, ...a) => (await d1.prepare(sql).bind(...a).all()).results;
  let n = 0;
  async function newUser() {
    const id = crypto.randomUUID();
    await d1.prepare("insert into user (id, email) values (?, ?)").bind(id, `u${++n}@example.test`).run();
    return id;
  }
  const acct = (u) => one("select * from credit_accounts where user_id = ?", u);
  async function addsUp(u) {
    const a = await acct(u);
    const s = await one("select coalesce(sum(amount), 0) as s from credit_transactions where user_id = ?", u);
    assert.equal(s.s, a.balance, "sum of ledger rows must equal the balance");
    assert.ok(a.subscription_balance >= 0 && a.subscription_balance <= a.balance);
  }
  async function topup(u, quantity = 1) {
    const id = crypto.randomUUID();
    await d1.prepare("insert into billing_topups (id, provider, user_id, quantity, credits, amount_cents, expires_at) values (?, 'dodo', ?, ?, ?, ?, ?)")
      .bind(id, u, quantity, quantity * 4000, quantity * 5000, "2030-01-01T00:00:00.000Z").run();
    return id;
  }
  const term = (u, ref, extra = {}) => ({
    userId: u, provider: "dodo", paymentReference: ref, planId: "creator", interval: "monthly",
    startsAt: "2026-12-01T00:00:00Z", endsAt: "2027-01-01T00:00:00Z", ...extra,
  });

  // ------------------------------------------------------------ paid terms
  const U = await newUser();
  let termId;

  await test("monthly term grants the plan credits once and sets the plan", async () => {
    termId = await L.recordPaidTerm(d1, term(U, "pay_1"), at("2026-12-05T00:00:00Z"));
    const a = await acct(U);
    assert.equal(a.balance, 4900);
    assert.equal(a.subscription_balance, 4900);
    assert.equal(a.plan_id, "creator");
    assert.equal((await one("select current_plan_id from user where id = ?", U)).current_plan_id, "creator");
    await L.refreshAccount(d1, U, at("2026-12-06T00:00:00Z"));
    assert.equal((await acct(U)).balance, 4900);
    await addsUp(U);
  });

  await test("same payment again returns the same term (Supabase timestamp format accepted)", async () => {
    const again = await L.recordPaidTerm(d1, term(U, "pay_1", { startsAt: "2026-12-01 00:00:00+00:00" }), at("2026-12-05T00:00:00Z"));
    assert.equal(again, termId);
    assert.equal((await acct(U)).balance, 4900);
  });

  await test("same payment with different details, bad duration, overlap, unknown plan: rejected", async () => {
    await assert.rejects(L.recordPaidTerm(d1, term(U, "pay_1", { planId: "pro" })), /different details/);
    await assert.rejects(L.recordPaidTerm(d1, term(U, "pay_x", { endsAt: "2027-01-05T00:00:00Z" })), /duration/);
    await assert.rejects(L.recordPaidTerm(d1, term(U, "pay_2", { startsAt: "2026-12-15T00:00:00Z", endsAt: "2027-01-15T00:00:00Z" }), at("2026-12-05T00:00:00Z")), /overlap/);
    await assert.rejects(L.recordPaidTerm(d1, term(U, "pay_3", { planId: "nope" })), /Unknown plan/);
  });

  await test("month-end dates clamp like Postgres (Jan 31 + 1 month = Feb 28)", () => {
    assert.equal(L.addMonthsUtc(new Date("2027-01-31T10:00:00Z"), 1).toISOString(), "2027-02-28T10:00:00.000Z");
    assert.equal(L.addMonthsUtc(new Date("2026-12-15T00:00:00Z"), 12).toISOString(), "2027-12-15T00:00:00.000Z");
  });

  await test("yearly term grants 12 months up front", async () => {
    const Y = await newUser();
    await L.recordPaidTerm(d1, term(Y, "pay_y", { interval: "yearly", endsAt: "2027-12-01T00:00:00Z" }), at("2026-12-02T00:00:00Z"));
    assert.equal((await acct(Y)).balance, 4900 * 12);
    const t = await one("select credit_schedule, monthly_credits from billing_paid_terms where payment_reference = 'pay_y'");
    assert.deepEqual({ ...t }, { credit_schedule: "upfront", monthly_credits: 4900 });
    await addsUp(Y);
  });

  // ------------------------------------------------------------ spending
  let hold;
  await test("reserve holds credits, plan credits first; same reference is idempotent", async () => {
    hold = await L.reserveCredits(d1, { userId: U, reference: "gen_1", amount: 1000, lines: [{ key: "render" }] }, at("2026-12-10T00:00:00Z"));
    assert.equal(hold.ok, true);
    assert.equal(hold.balance, 3900);
    const again = await L.reserveCredits(d1, { userId: U, reference: "gen_1", amount: 1000 }, at("2026-12-10T00:00:00Z"));
    assert.equal(again.transactionId, hold.transactionId);
    assert.equal((await acct(U)).subscription_balance, 3900);
    await assert.rejects(L.reserveCredits(d1, { userId: U, reference: "gen_1", amount: 999 }), /amount changed/);
  });

  await test("not enough credits: refused with the same message as today", async () => {
    const r = await L.reserveCredits(d1, { userId: U, reference: "gen_big", amount: 999999 }, at("2026-12-10T00:00:00Z"));
    assert.deepEqual(r, { ok: false, balance: 3900, error: "Not enough credits. This video needs 999999 credits, you have 3900." });
  });

  await test("settle charges the hold; a later refund can't undo a delivered job", async () => {
    await L.settleCredits(d1, { userId: U, reference: "gen_1" }, at("2026-12-10T01:00:00Z"));
    await L.refundCredits(d1, { userId: U, reference: "gen_1", reason: "late failure" }, at("2026-12-10T02:00:00Z"));
    assert.equal((await acct(U)).balance, 3900);
    assert.equal((await one("select charge_state from credit_transactions where id = ?", hold.transactionId)).charge_state, "settled");
  });

  await test("failed job: refund returns the hold once", async () => {
    await L.reserveCredits(d1, { userId: U, reference: "gen_2", amount: 500 }, at("2026-12-11T00:00:00Z"));
    assert.equal((await acct(U)).balance, 3400);
    await L.refundCredits(d1, { userId: U, reference: "gen_2", reason: "Refund: video generation failed." }, at("2026-12-11T00:05:00Z"));
    await L.refundCredits(d1, { userId: U, reference: "gen_2", reason: "dup" }, at("2026-12-11T00:06:00Z"));
    const a = await acct(U);
    assert.equal(a.balance, 3900);
    assert.equal(a.subscription_balance, 3900);
    await assert.rejects(L.settleCredits(d1, { userId: U, reference: "gen_2" }), /refunded/);
    await addsUp(U);
  });

  await test("top-up: granted once, never expires with the plan", async () => {
    const tp = await topup(U);
    const r1 = await L.grantTopupCredits(d1, { provider: "dodo", paymentId: "tp_pay_1", topupId: tp, userId: U, quantity: 1, amountCents: 5000 }, at("2026-12-12T00:00:00Z"));
    const r2 = await L.grantTopupCredits(d1, { provider: "dodo", paymentId: "tp_pay_1", topupId: tp, userId: U, quantity: 1, amountCents: 5000 }, at("2026-12-12T00:00:00Z"));
    assert.deepEqual([r1, r2], ["granted", "already_granted"]);
    const a = await acct(U);
    assert.equal(a.balance, 7900);
    assert.equal(a.subscription_balance, 3900);
    await assert.rejects(L.grantTopupCredits(d1, { provider: "dodo", paymentId: "tp_pay_1", topupId: tp, userId: U, quantity: 2, amountCents: 10000 }), /does not match/);
  });

  await test("refund after the plan period rolled over: expired plan credits stay expired", async () => {
    await L.reserveCredits(d1, { userId: U, reference: "gen_3", amount: 2000 }, at("2026-12-31T23:00:00Z"));
    // 2000 held: all from plan credits (3900 → 1900). Period ends; 1900 unused plan credits expire.
    await L.refreshAccount(d1, U, at("2027-01-01T00:00:01Z"));
    let a = await acct(U);
    assert.equal(a.balance, 7900 - 2000 - 1900);
    assert.equal(a.subscription_balance, 0);
    assert.equal(a.plan_id, null);
    assert.equal((await one("select current_plan_id from user where id = ?", U)).current_plan_id, null);
    await L.refundCredits(d1, { userId: U, reference: "gen_3", reason: "failed" }, at("2027-01-01T00:10:00Z"));
    a = await acct(U);
    assert.equal(a.balance, 4000, "only the top-up credits remain");
    const r = await one("select metadata from credit_transactions where source = 'video_generation_refund' and reference_id = 'gen_3'");
    assert.equal(JSON.parse(r.metadata).expiredCredits, 2000);
    await addsUp(U);
  });

  await test("top-up refunded later: take back what's left of it (never plan credits)", async () => {
    await L.reserveCredits(d1, { userId: U, reference: "gen_4", amount: 1500 }, at("2027-01-02T00:00:00Z"));
    await L.reverseProviderPayment(d1, "dodo", "tp_pay_1", "refund", at("2027-01-03T00:00:00Z"));
    const a = await acct(U);
    assert.equal(a.balance, 0);
    const t = await one("select status, clawed_back from billing_topups where payment_id = 'tp_pay_1'");
    assert.deepEqual({ ...t }, { status: "reversed", clawed_back: 2500 });
    await addsUp(U);
  });

  await test("top-up refunded before the grant arrives: never granted", async () => {
    const V = await newUser();
    const tp = await topup(V);
    await L.reverseProviderPayment(d1, "dodo", "tp_pay_early", "chargeback", at("2027-01-01T00:00:00Z"));
    const r = await L.grantTopupCredits(d1, { provider: "dodo", paymentId: "tp_pay_early", topupId: tp, userId: V, quantity: 1, amountCents: 5000 });
    assert.equal(r, "reversed");
    assert.equal((await acct(V)).balance, 0);
  });

  await test("subscription payment refunded: term revoked, its unused plan credits expire", async () => {
    const W = await newUser();
    await L.applyProviderPaidTerm(d1, term(W, "pay_w"), at("2026-12-02T00:00:00Z"));
    await L.reserveCredits(d1, { userId: W, reference: "w1", amount: 900 }, at("2026-12-03T00:00:00Z"));
    await L.reverseProviderPayment(d1, "dodo", "pay_w", "refund", at("2026-12-04T00:00:00Z"));
    const a = await acct(W);
    assert.equal(a.balance, 0);
    assert.equal(a.plan_id, null);
    assert.ok((await one("select revoked_at from billing_paid_terms where payment_reference = 'pay_w'")).revoked_at);
    assert.equal(await L.applyProviderPaidTerm(d1, term(W, "pay_w"), at("2026-12-05T00:00:00Z")), null, "a reversed payment never re-creates a term");
    await addsUp(W);
  });

  await test("revoking an old term doesn't grant the current period twice", async () => {
    const X = await newUser();
    await L.recordPaidTerm(d1, term(X, "x_old", { startsAt: "2026-11-01T00:00:00Z", endsAt: "2026-12-01T00:00:00Z" }), at("2026-11-02T00:00:00Z"));
    await L.recordPaidTerm(d1, term(X, "x_new"), at("2026-11-20T00:00:00Z"));
    await L.revokePaidTerm(d1, "dodo", "x_old", at("2026-12-02T00:00:00Z"));
    const grants = await all("select amount from credit_transactions where user_id = ? and source = 'subscription'", X);
    assert.equal(grants.length, 2);
    assert.equal((await acct(X)).balance, 4900);
    await addsUp(X);
  });

  await test("cron refresh grants due periods and expires ended ones", async () => {
    const Z = await newUser();
    await L.recordPaidTerm(d1, term(Z, "z_1", { startsAt: "2027-02-01T00:00:00Z", endsAt: "2027-03-01T00:00:00Z" }), at("2027-01-20T00:00:00Z"));
    assert.equal((await acct(Z)).balance, 0, "future period not granted yet");
    const processed = await L.refreshDueAccounts(d1, 500, at("2027-02-01T00:00:01Z"));
    assert.ok(processed >= 1);
    assert.equal((await acct(Z)).balance, 4900);
    await L.refreshDueAccounts(d1, 500, at("2027-03-01T00:00:01Z"));
    assert.equal((await acct(Z)).balance, 0);
    await addsUp(Z);
  });

  // ------------------------------------------------------------ access
  await test("billing access: blocked on failed payment / pause / unpaid; open when ended with no term", async () => {
    const B = await newUser();
    await d1.prepare("insert into billing_customers (provider, user_id, customer_id) values ('dodo', ?, ?)").bind(B, `cus_${B}`).run();
    const sub = (status, extra = "") => d1.prepare(`insert or replace into billing_subscriptions (provider, subscription_id, user_id, customer_id, product_id, status, period_start, period_end${extra ? ", last_failed_at" : ""}) values ('dodo', 'sub_b', ?, ?, 'prod', ?, '2026-12-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z'${extra ? ", ?" : ""})`)
      .bind(...[B, `cus_${B}`, status, ...(extra ? [extra] : [])]).run();
    assert.deepEqual(await L.getBillingAccess(d1, B), { blocked: false });
    await sub("active");
    let r = await L.getBillingAccess(d1, B, at("2026-12-05T00:00:00Z"));
    assert.equal(r.blocked, true);
    assert.match(r.message, /until a subscription payment is confirmed/);
    await L.recordPaidTerm(d1, term(B, "pay_b"), at("2026-12-02T00:00:00Z"));
    r = await L.getBillingAccess(d1, B, at("2026-12-05T00:00:00Z"));
    assert.equal(r.blocked, false);
    assert.equal(r.planId, "creator");
    await sub("on_hold");
    r = await L.getBillingAccess(d1, B, at("2026-12-05T00:00:00Z"));
    assert.match(r.message, /Payment failed/);
    const blocked = await L.reserveCredits(d1, { userId: B, reference: "b1", amount: 10 }, at("2026-12-05T00:00:00Z"));
    assert.equal(blocked.ok, false);
    await sub("paused");
    assert.match((await L.getBillingAccess(d1, B, at("2026-12-05T00:00:00Z"))).message, /paused/);
    await sub("cancelled");
    r = await L.getBillingAccess(d1, B, at("2027-02-01T00:00:00Z"));
    assert.equal(r.blocked, false);
    assert.equal(r.planId, null);
  });

  // ------------------------------------------------------------ concurrency
  await test("20 jobs at once against 4000 credits: exactly 13 × 300 go through, never below zero", async () => {
    const C = await newUser();
    const tp = await topup(C);
    await L.grantTopupCredits(d1, { provider: "dodo", paymentId: "tp_c", topupId: tp, userId: C, quantity: 1, amountCents: 5000 });
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => L.reserveCredits(d1, { userId: C, reference: `c_${i}`, amount: 300 })));
    assert.equal(results.filter((r) => r.ok).length, 13);
    assert.equal((await acct(C)).balance, 100);
    await addsUp(C);
  });

  await test("same job submitted 10 times at once: charged once", async () => {
    const D = await newUser();
    const tp = await topup(D);
    await L.grantTopupCredits(d1, { provider: "dodo", paymentId: "tp_d", topupId: tp, userId: D, quantity: 1, amountCents: 5000 });
    const results = await Promise.all(Array.from({ length: 10 }, () => L.reserveCredits(d1, { userId: D, reference: "same", amount: 700 })));
    assert.equal(new Set(results.map((r) => r.transactionId)).size, 1);
    assert.equal((await acct(D)).balance, 3300);
    await addsUp(D);
  });

  await test("grant and refund of the same top-up racing: credits end at zero either way", async () => {
    const E = await newUser();
    const tp = await topup(E);
    await Promise.all([
      L.grantTopupCredits(d1, { provider: "dodo", paymentId: "tp_e", topupId: tp, userId: E, quantity: 1, amountCents: 5000 }),
      L.reverseProviderPayment(d1, "dodo", "tp_e", "chargeback"),
    ]);
    // The reversal can land before the grant attached its payment id; one more
    // reversal pass (Dodo retries webhooks) must settle it at zero.
    await L.reverseProviderPayment(d1, "dodo", "tp_e", "chargeback");
    assert.equal((await acct(E)).balance, 0);
    assert.equal((await one("select status from billing_topups where id = ?", tp)).status, "reversed");
    await addsUp(E);
  });
} finally {
  await proxy.dispose();
}

if (failed) { console.error(`\n${failed} failed`); process.exit(1); }
console.log("\nstudio credits: all passed");

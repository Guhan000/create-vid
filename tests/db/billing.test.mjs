// Studio billing (M3b) on an in-memory D1: the ported Supabase billing
// functions (checkout, subscription sync, payment state, top-ups, upgrades)
// and the D1 billing store the Dodo code uses under NEXT_PUBLIC_AUTH_BACKEND=studio.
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
  const F = await loadScriptModule("lib/billing/d1/functions.ts");
  const { createD1BillingStore } = await loadScriptModule("lib/billing/store/d1.ts");
  const store = createD1BillingStore(async () => d1);
  const one = (sql, ...a) => d1.prepare(sql).bind(...a).first();
  const P = "dodo:test_mode";
  const HOUR = 3_600_000;
  let n = 0;

  async function newUser() {
    const id = crypto.randomUUID();
    await d1.prepare("insert into user (id, email) values (?, ?)").bind(id, `b${++n}@example.test`).run();
    await store.saveCustomer(P, id, `cus_${n}`);
    return { id, customer: `cus_${n}`, sub: `sub_${n}` };
  }
  /** An active monthly subscriber whose term started a day ago (real clock, like the store). */
  async function subscriber(planId = "creator") {
    const u = await newUser();
    const start = new Date(Date.now() - 24 * HOUR);
    const end = L.addMonthsUtc(start, 1);
    u.term = await L.applyProviderPaidTerm(d1, {
      userId: u.id, provider: P, paymentReference: `pay_${u.sub}`, planId, interval: "monthly",
      startsAt: start.toISOString(), endsAt: end.toISOString(),
    });
    u.start = start; u.end = end;
    u.snapshot = {
      provider: P, subscription_id: u.sub, customer_id: u.customer, product_id: `prod_${planId}`, status: "active",
      cancel_at_period_end: false, period_start: start.toISOString(), period_end: end.toISOString(),
      observed_at: new Date().toISOString(), plan_id: planId, billing_interval: "monthly",
    };
    await store.syncSubscription(u.snapshot);
    return u;
  }
  const balance = async (u) => (await one("select balance from credit_accounts where user_id = ?", u)).balance;

  // ------------------------------------------------------------ customers + webhook log
  await test("customer mapping: first write wins, never overwritten", async () => {
    const u = await newUser();
    await store.saveCustomer(P, u.id, "cus_other");
    assert.equal(await store.customerId(P, u.id), u.customer);
    assert.equal(await store.customerId("dodo:live_mode", u.id), null);
  });

  await test("webhook events: recorded once, seen afterwards", async () => {
    assert.equal(await store.eventProcessed(P, "evt_1"), false);
    await store.markEventProcessed(P, "evt_1", "payment.succeeded");
    await store.markEventProcessed(P, "evt_1", "payment.succeeded");
    assert.equal(await store.eventProcessed(P, "evt_1"), true);
  });

  // ------------------------------------------------------------ plan checkout
  await test("checkout: reuses the open attempt, refuses another plan, reopens after expiry", async () => {
    const u = await newUser();
    const a = await store.beginCheckout(P, u.id, "prod_creator");
    assert.ok(a.request_id && a.session_id === null);
    assert.ok(Date.parse(a.expires_at) > Date.now() + 24 * HOUR);
    await store.setCheckoutSession(P, u.id, a.request_id, "cks_1", "https://checkout.example/1");
    const again = await store.beginCheckout(P, u.id, "prod_creator");
    assert.equal(again.request_id, a.request_id);
    assert.equal(again.checkout_url, "https://checkout.example/1");
    await assert.rejects(store.beginCheckout(P, u.id, "prod_pro"), /another plan is already open/);
    await store.expireCheckout(P, u.id, a.request_id);
    const fresh = await store.beginCheckout(P, u.id, "prod_pro");
    assert.notEqual(fresh.request_id, a.request_id);
    assert.equal(fresh.session_id, null);
  });

  await test("checkout: refused while a paid term is active", async () => {
    const u = await subscriber();
    await assert.rejects(store.beginCheckout(P, u.id, "prod_pro"), /existing paid term/);
  });

  // ------------------------------------------------------------ subscriptions
  await test("subscription sync: unknown customer refused; older snapshot never overwrites a newer one", async () => {
    const u = await subscriber();
    await assert.rejects(store.syncSubscription({ ...u.snapshot, customer_id: "cus_nobody" }), /Unknown billing customer/);
    const t = Date.now();
    await store.syncSubscription({ ...u.snapshot, status: "past_due", observed_at: new Date(t + 1000).toISOString() });
    await store.syncSubscription({ ...u.snapshot, status: "active", observed_at: new Date(t).toISOString() });
    assert.equal((await store.billingAccess(u.id)).status, "past_due");
    assert.deepEqual((await store.subscriptions(P, u.id, { open: true })).map((s) => s.status), ["past_due"]);
    assert.equal((await store.subscriptions(P, u.id, { status: "active" })).length, 0);
  });

  await test("payment state: failure blocks, verified success unblocks, stale failure ignored", async () => {
    const u = await subscriber();
    const created = new Date().toISOString();
    assert.equal((await store.billingAccess(u.id)).blocked, false);
    await store.recordPaymentState(P, u.sub, "pay_failed", created, false);
    assert.equal((await store.billingAccess(u.id)).blocked, true);
    await assert.rejects(store.recordPaymentState(P, u.sub, "pay_unverified", created, true), /no verified entitlement/);
    await store.recordPaymentState(P, u.sub, `pay_${u.sub}`, new Date(Date.parse(created) + 1000).toISOString(), true);
    assert.equal((await store.billingAccess(u.id)).blocked, false);
    // From before this period started (minus the 5-minute grace): ignored.
    await store.recordPaymentState(P, u.sub, "pay_old", new Date(u.start.getTime() - 10 * 60_000).toISOString(), false);
    assert.equal((await store.billingAccess(u.id)).blocked, false);
    await assert.rejects(store.recordPaymentState(P, "sub_nope", "x", created, false), /Unknown subscription/);
  });

  // ------------------------------------------------------------ top-ups
  await test("top-ups: subscribers only, with the same messages as today", async () => {
    const u = await newUser();
    const s = await store.topupState(u.id);
    assert.equal(s.eligible, false);
    assert.equal(s.reason, "subscription");
    await assert.rejects(store.beginTopupCheckout(P, u.id, 1), /active subscription/);
    const sub = await subscriber();
    await assert.rejects(store.beginTopupCheckout(P, sub.id, 0), /between \$50 and \$500/);
    await assert.rejects(store.beginTopupCheckout(P, sub.id, 11), /between \$50 and \$500/);
  });

  await test("top-ups: same amount resumes its checkout; a new amount supersedes; $2,000/day cap holds", async () => {
    const u = await subscriber();
    const s0 = await store.topupState(u.id);
    assert.equal(s0.eligible, true);
    assert.equal(s0.maxUnitsNow, 10);
    const a = await store.beginTopupCheckout(P, u.id, 10);
    assert.equal(a.amount_cents, 50000);
    await store.setTopupSession(a.id, "cks_a", "https://checkout.example/a");
    assert.equal((await store.beginTopupCheckout(P, u.id, 10)).id, a.id);
    const b = await store.beginTopupCheckout(P, u.id, 10 - 1);
    assert.notEqual(b.id, a.id);
    assert.equal((await store.topup(a.id)).status, "superseded");
    // Superseded checkouts can still be paid, so they keep counting toward the cap.
    await store.setTopupSession(b.id, "cks_b", "https://checkout.example/b");
    const c = await store.beginTopupCheckout(P, u.id, 10);
    await store.setTopupSession(c.id, "cks_c", "https://checkout.example/c");
    assert.equal((await store.topupState(u.id)).usedCents, 50000 + 45000 + 50000);
    const e = await store.beginTopupCheckout(P, u.id, 9);
    await store.setTopupSession(e.id, "cks_e", "https://checkout.example/e");
    const state = await store.topupState(u.id);
    assert.equal(state.usedCents, 190000);
    assert.equal(state.maxUnitsNow, 2);
    await assert.rejects(store.beginTopupCheckout(P, u.id, 3), /daily top-up limit\. You can add up to \$100/);
    const d = await store.beginTopupCheckout(P, u.id, 2);
    await store.setTopupSession(d.id, "cks_d", "https://checkout.example/d");
    const full = await store.topupState(u.id);
    assert.equal(full.reason, "daily_limit");
    assert.ok(full.resetsAt);
    // Closing an unpaid checkout frees its share.
    await store.closeOpenTopup(d.id);
    assert.equal((await store.topupState(u.id)).eligible, true);
  });

  await test("top-ups: grant through the store once; reconcile lists only open, sessioned checkouts", async () => {
    const u = await subscriber();
    const before = await balance(u.id);
    const t = await store.beginTopupCheckout(P, u.id, 2);
    assert.deepEqual(await store.recentOpenTopups(P, u.id, new Date(Date.now() - HOUR).toISOString(), 5), []);
    await store.setTopupSession(t.id, "cks_g", "https://checkout.example/g");
    assert.equal((await store.recentOpenTopups(P, u.id, new Date(Date.now() - HOUR).toISOString(), 5)).length, 1);
    const grant = { provider: P, paymentId: "pay_topup_g", topupId: t.id, userId: u.id, quantity: 2, amountCents: 10000 };
    assert.equal(await store.grantTopup(grant), "granted");
    assert.equal(await store.grantTopup(grant), "already_granted");
    assert.equal(await balance(u.id), before + 8000);
    assert.equal((await store.topupState(u.id)).recentGrant, true);
    assert.deepEqual(await store.recentOpenTopups(P, u.id, new Date(Date.now() - HOUR).toISOString(), 5), []);
  });

  await test("top-ups: a refunded top-up disables further top-ups", async () => {
    const u = await subscriber();
    const t = await store.beginTopupCheckout(P, u.id, 1);
    await store.setTopupSession(t.id, "cks_r", "https://checkout.example/r");
    await store.grantTopup({ provider: P, paymentId: "pay_topup_r", topupId: t.id, userId: u.id, quantity: 1, amountCents: 5000 });
    await store.reversePayment(P, "pay_topup_r", "refund");
    assert.equal(await store.paymentReversed(P, "pay_topup_r"), true);
    const s = await store.topupState(u.id);
    assert.equal(s.reason, "unavailable");
    await assert.rejects(store.beginTopupCheckout(P, u.id, 1), /unavailable on this account/);
  });

  // ------------------------------------------------------------ upgrades
  await test("upgrade: priced as the plan difference; one pending per subscription; no downgrades", async () => {
    const u = await subscriber("creator");
    const req = { provider: P, subscriptionId: u.sub, userId: u.id, interval: "monthly" };
    await assert.rejects(store.beginSubscriptionUpgrade({ ...req, planId: "starter", productId: "prod_starter" }), /higher plan/);
    await assert.rejects(store.beginSubscriptionUpgrade({ ...req, planId: "standard", productId: "prod_standard" }), /higher plan/);
    await assert.rejects(store.beginSubscriptionUpgrade({ ...req, interval: "yearly", planId: "pro", productId: "prod_pro_y" }), /billing interval/);
    const r = await store.beginSubscriptionUpgrade({ ...req, planId: "pro", productId: "prod_pro" });
    assert.equal(r.amount, 8900 - 4900);
    assert.equal(r.from_plan_id, "creator");
    assert.equal((await store.beginSubscriptionUpgrade({ ...req, planId: "pro", productId: "prod_pro" })).id, r.id);
    await assert.rejects(store.beginSubscriptionUpgrade({ ...req, planId: "ultra_pro", productId: "prod_ultra" }), /Another upgrade is pending/);
    assert.equal((await store.pendingPlanChange(P, u.sub, u.id)).id, r.id);
    await store.closePendingPlanChange(r.id);
    assert.equal(await store.pendingPlanChange(P, u.sub, u.id), null);
    assert.equal(F.planPriceCents("pro", "yearly"), 98400);
  });

  await test("upgrade paid: tier difference granted once, term follows the provider's new cycle", async () => {
    const u = await subscriber("creator");
    const before = await balance(u.id);
    const r = await store.beginSubscriptionUpgrade({ provider: P, subscriptionId: u.sub, userId: u.id, planId: "pro", interval: "monthly", productId: "prod_pro" });
    await store.setPlanChangePayment(r.id, { payment_id: "pay_up", payment_url: "https://pay.example/up" });
    const starts = new Date(Date.now() - 1000), ends = L.addMonthsUtc(starts, 1);
    const apply = { requestId: r.id, paymentId: "pay_up", amount: 4000, startsAt: starts.toISOString(), endsAt: ends.toISOString() };
    await assert.rejects(store.applyNativeUpgrade({ ...apply, amount: 3999 }), /Invalid upgrade payment/);
    await store.applyNativeUpgrade(apply);
    await store.applyNativeUpgrade(apply); // webhook replay
    assert.equal(await balance(u.id), before + 4000);
    const change = await store.planChange(r.id, P);
    assert.equal(change.status, "applied");
    const term = await store.paidTerm(u.term);
    assert.equal(term.plan_id, "pro");
    assert.equal(term.ends_at, ends.toISOString());
    assert.equal((await one("select current_plan_id from user where id = ?", u.id)).current_plan_id, "pro");
    assert.equal((await one("select current_period_ends_at as e from credit_accounts where user_id = ?", u.id)).e, ends.toISOString());
    const sum = await one("select coalesce(sum(amount), 0) as s from credit_transactions where user_id = ?", u.id);
    assert.equal(sum.s, await balance(u.id));
    // The upgrade payment counts as a verified entitlement for payment state.
    await store.recordPaymentState(P, u.sub, "pay_up", new Date().toISOString(), true);
  });

  await test("upgrade payment reversed before it applies: never granted", async () => {
    const u = await subscriber("creator");
    const before = await balance(u.id);
    const r = await store.beginSubscriptionUpgrade({ provider: P, subscriptionId: u.sub, userId: u.id, planId: "pro", interval: "monthly", productId: "prod_pro" });
    await store.reversePayment(P, "pay_up_rev", "refund");
    const starts = new Date(Date.now() - 1000);
    await assert.rejects(
      store.applyNativeUpgrade({ requestId: r.id, paymentId: "pay_up_rev", amount: 4000, startsAt: starts.toISOString(), endsAt: L.addMonthsUtc(starts, 1).toISOString() }),
      /reversed|busy/,
    );
    assert.equal(await balance(u.id), before);
    assert.equal((await store.planChange(r.id, P)).status, "pending");
  });

  await test("upgrade with a provider cycle that doesn't fit: refused, nothing granted", async () => {
    const u = await subscriber("creator");
    const before = await balance(u.id);
    const r = await store.beginSubscriptionUpgrade({ provider: P, subscriptionId: u.sub, userId: u.id, planId: "pro", interval: "monthly", productId: "prod_pro" });
    const starts = new Date(Date.now() - 1000);
    await assert.rejects(
      store.applyNativeUpgrade({ requestId: r.id, paymentId: "pay_up_bad", amount: 4000, startsAt: starts.toISOString(), endsAt: new Date(starts.getTime() + 10 * 86_400_000).toISOString() }),
      /Invalid provider upgrade cycle/,
    );
    assert.equal(await balance(u.id), before);
  });
} finally {
  await proxy.dispose();
}
console.log(failed ? `\n${failed} failed` : "\nall billing tests passed");
process.exitCode = failed ? 1 : 0;

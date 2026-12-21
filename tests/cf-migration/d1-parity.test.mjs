// Phase 3 parity: every scenario runs on Postgres (the real SQL functions, PGlite) and on a local
// D1 (lib/db/d1, workerd via getPlatformProxy). Every step's return value or error message must
// match, and so must all 21 tables afterwards. Offline: nothing remote is touched.
//   node tests/cf-migration/d1-parity.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { createLocalSupabase } from "../../scripts/cf-migration/local-postgres.mjs";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import { createLocalD1 } from "./d1-local.mjs";
import { DAY, fixedId, HOUR, makeBaseEngines, MIN, normalise as normaliseWith } from "./parity-common.mjs";

const lib = await loadScriptModule("lib/db/d1/index.ts");
const pg = await createLocalSupabase();
const d1 = await createLocalD1();
test.after(async () => {
  await pg.close();
  await d1.dispose();
});

const TABLES = Object.keys(lib.COLUMN_KINDS).sort();

// Fixed ids, labelled by name in the comparison.
const id = fixedId;
const FIXED = {
  userA: id(1), userB: id(2), userC: id(3),
  gen1: id(11), gen2: id(12), gen3: id(13), gen4: id(14), genDone: id(15), genRunning: id(16),
  termA: id(21), periodA: id(22), termB: id(23), periodB: id(24), termY: id(25),
  p0: id(26), p1: id(27), p2: id(28), p3: id(29),
  ytA: id(31), ttA: id(32), igB: id(33), ttOff: id(34),
};
const LABEL_OF = new Map(Object.entries(FIXED).map(([name, value]) => [value, name]));
const { userA: A, userB: B, userC: C } = FIXED;

const VOID = new Set(["apply_native_subscription_upgrade", "record_subscription_payment_state", "refund_generation_credits", "reverse_provider_payment"]);
const ROW = new Set(["begin_billing_checkout", "begin_subscription_upgrade", "begin_topup_checkout", "refresh_credit_account"]);

const D1_FN = {
  refresh_credit_account: (db, a) => lib.refreshCreditAccount(db, a),
  reserve_generation_credits: (db, a) => lib.reserveGenerationCredits(db, a),
  create_generation_with_credits: (db, a) => lib.createGenerationWithCredits(db, a),
  refund_generation_credits: (db, a) => lib.refundGenerationCredits(db, a),
  refresh_due_credit_accounts: (db, a) => lib.refreshDueCreditAccounts(db, a),
  apply_provider_paid_term: (db, a) => lib.applyProviderPaidTerm(db, a),
  reverse_provider_payment: (db, a) => lib.reverseProviderPayment(db, a),
  sync_billing_subscription: (db, a) => lib.syncBillingSubscription(db, a),
  record_subscription_payment_state: (db, a) => lib.recordSubscriptionPaymentState(db, a),
  get_billing_access: (db, a) => lib.getBillingAccess(db, a),
  get_topup_state: (db, a) => lib.getTopupState(db, a),
  begin_topup_checkout: (db, a) => lib.beginTopupCheckout(db, a),
  grant_topup_credits: (db, a) => lib.grantTopupCredits(db, a),
  begin_billing_checkout: (db, a) => lib.beginBillingCheckout(db, a),
  begin_subscription_upgrade: (db, a) => lib.beginSubscriptionUpgrade(db, a),
  apply_native_subscription_upgrade: (db, a) => lib.applyNativeSubscriptionUpgrade(db, a),
  create_scheduled_post_with_targets: (db, a, ctx) => lib.createScheduledPostWithTargets(db, ctx.userId ?? null, a),
  recompute_scheduled_post_status: (db, a) => lib.recomputeScheduledPostStatus(db, null, a),
  consume_tool_rate_limits: (db, a) => lib.consumeToolRateLimits(db, a, { sweepChance: 0 }),
};

const errorMessage = (error) => String(error?.message ?? error).replace(/^D1_ERROR: /, "").replace(/: SQLITE_\w+.*$/s, "");
const jsonParam = (v) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v);

// ---- the two engines, behind one interface ----

const base = makeBaseEngines({ lib, pg, d1, tables: TABLES, labelOf: LABEL_OF });

const postgres = {
  ...base.postgres,
  async call(fn, args, ctx = {}) {
    await pg.query("select set_config('request.jwt.claim.sub', $1, false)", [ctx.userId ?? ""]);
    const keys = Object.keys(args);
    const { rows } = await pg.query(`select * from public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})`,
      keys.map((k) => jsonParam(args[k])));
    if (VOID.has(fn)) return null;
    return ROW.has(fn) ? rows[0] : rows[0][fn];
  },
  async updateStatus(videoId, status) {
    await pg.query("update public.video_generations set status = $2 where id = $1", [videoId, status]);
  },
};

const cloudflare = {
  ...base.cloudflare,
  async call(fn, args, ctx = {}) {
    const value = await D1_FN[fn](d1.db, args, ctx);
    return VOID.has(fn) ? null : value;
  },
  async updateStatus(videoId, status) {
    await lib.updateVideoGenerationsWithCredits(d1.db, { id: videoId }, { status });
  },
};

const normalise = (snapshot, steps, t0) => normaliseWith(snapshot, steps, t0, { tables: TABLES, kinds: lib.COLUMN_KINDS, labelOf: LABEL_OF });

function context(engine, t0) {
  const steps = [];
  const at = (offset) => new Date(t0 + offset).toISOString();
  const s = {
    t0, at,
    months: (n, offset = 0) => lib.addMonths(at(offset), n),
    users: (...ids) => engine.users(...ids),
    seed: (table, rows) => engine.seed(table, rows),
    set: (table, where, patch) => engine.set(table, where, patch),
    steps,
    async call(fn, args, ctx) {
      try {
        const value = await engine.call(fn, args, ctx);
        steps.push({ fn, value });
        return value;
      } catch (error) {
        steps.push({ fn, error: errorMessage(error) });
        return undefined;
      }
    },
    async updateStatus(videoId, status) {
      try {
        await engine.updateStatus(videoId, status);
        steps.push({ status, ok: true });
      } catch (error) {
        steps.push({ status, error: errorMessage(error) });
      }
    },
    // A customer, an active monthly subscription and its paid term (paid an hour ago).
    async activePlan(user, { plan = "starter", payment = `pay_${LABEL_OF.get(user)}`, interval = "monthly", sub = `sub_${LABEL_OF.get(user)}` } = {}) {
      const cus = `cus_${LABEL_OF.get(user)}`;
      const months = interval === "yearly" ? 12 : 1;
      await engine.seed("billing_customers", [{ provider: "dodo", user_id: user, customer_id: cus }]);
      await engine.seed("billing_subscriptions", [{
        provider: "dodo", subscription_id: sub, user_id: user, customer_id: cus, product_id: `prod_${plan}`, status: "active",
        cancel_at_period_end: false, period_start: at(-HOUR), period_end: s.months(months, -HOUR), observed_at: at(-HOUR),
        plan_id: plan, billing_interval: interval,
      }]);
      return s.call("apply_provider_paid_term", {
        p_user_id: user, p_provider: "dodo", p_payment_reference: payment, p_plan_id: plan, p_interval: interval,
        p_starts_at: at(-HOUR), p_ends_at: s.months(months, -HOUR),
      });
    },
  };
  return s;
}

const scenarios = [];
const scenario = (name, run, options = {}) => scenarios.push({ name, run, options });

async function runOn(engine, sc) {
  await engine.reset();
  const t0 = Date.now();
  const s = context(engine, t0);
  await sc.run(s);
  const steps = sc.options.mapStep ? s.steps.map(sc.options.mapStep) : s.steps;
  return normalise(await engine.snapshot(), steps, t0);
}

const GEN = { prompt: "A short video", duration_seconds: 30, aspect: "9:16", generator_family: "faceless", video_type: "moving" };
const create = (s, user, gen, amount, extra = {}) => s.call("create_generation_with_credits", {
  p_user_id: user, p_generation_id: gen, p_amount: amount, p_lines: [{ item: "base", credits: amount }], p_generation: { ...GEN, ...extra },
  p_rate_version: "v2",
});

scenario("refresh creates an empty account for a new user", async (s) => {
  await s.users(A);
  await s.call("refresh_credit_account", { p_user_id: A });
  await s.call("refresh_credit_account", { p_user_id: A });
});

scenario("a monthly term grants credits; reservations are idempotent and capped by the balance", async (s) => {
  await s.users(A);
  await s.activePlan(A);
  await s.call("get_billing_access", { p_user_id: A });
  const reserve = (gen, amount) => s.call("reserve_generation_credits", { p_user_id: A, p_generation_id: gen, p_amount: amount, p_lines: [{ item: "x" }] });
  await reserve(FIXED.gen1, 100);
  await reserve(FIXED.gen1, 100);
  await reserve(FIXED.gen1, 120);
  await reserve(FIXED.gen2, 999_999);
  await reserve(FIXED.gen3, 0);
  await s.call("refresh_credit_account", { p_user_id: A });
});

scenario("create_generation_with_credits: one hold and one row, double submit safe, ids not reusable", async (s) => {
  await s.users(A, B);
  await s.activePlan(A, { plan: "creator" });
  await create(s, A, FIXED.gen1, 300);
  await create(s, A, FIXED.gen1, 300);
  await create(s, B, FIXED.gen1, 300); // B has no credits
  await s.activePlan(B);
  await create(s, B, FIXED.gen1, 300); // id belongs to A
  await create(s, A, FIXED.gen2, 50, { not_a_column: 1 });
  await create(s, A, FIXED.gen3, 50, { music_settings: { volume: 0.5 }, script_mode: true, duration_mode: "auto" });
});

scenario("status changes settle or refund; completed and refunded generations are locked", async (s) => {
  await s.users(A);
  await s.activePlan(A, { plan: "creator" });
  for (const gen of [FIXED.gen1, FIXED.gen2, FIXED.gen3, FIXED.gen4]) await create(s, A, gen, 200);
  await s.updateStatus(FIXED.gen1, "failed");
  await s.updateStatus(FIXED.gen2, "completed");
  await s.updateStatus(FIXED.gen2, "failed");
  await s.updateStatus(FIXED.gen1, "completed");
  await s.call("refund_generation_credits", { p_user_id: A, p_generation_id: FIXED.gen2, p_reason: "late failure" });
  await s.call("refund_generation_credits", { p_user_id: A, p_generation_id: FIXED.gen1, p_reason: "again" });
  await s.call("refund_generation_credits", { p_user_id: A, p_generation_id: FIXED.gen3, p_reason: "manual" });
  await s.updateStatus(FIXED.gen3, "completed");
  await s.set("video_generations", { id: FIXED.gen4 }, { queue_state: { gate: "render", position: 1 }, queued_at: s.at(0) });
  await s.updateStatus(FIXED.gen4, "failed");
});

scenario("ended periods expire plan credits; the due sweep grants new periods", async (s) => {
  await s.users(A, B, C);
  await s.seed("billing_paid_terms", [
    { id: FIXED.termA, user_id: A, provider: "dodo", payment_reference: "pay_old", plan_id: "starter", billing_interval: "monthly",
      starts_at: s.months(-1, -HOUR), ends_at: s.at(-HOUR), monthly_credits: 2900, credit_schedule: "monthly" },
    { id: FIXED.termB, user_id: B, provider: "dodo", payment_reference: "pay_b", plan_id: "pro", billing_interval: "monthly",
      starts_at: s.at(-HOUR), ends_at: s.months(1, -HOUR), monthly_credits: 8900, credit_schedule: "monthly" },
  ]);
  await s.seed("credit_periods", [
    { id: FIXED.periodA, user_id: A, term_id: FIXED.termA, starts_at: s.months(-1, -HOUR), ends_at: s.at(-HOUR), allowance: 2900,
      granted_at: s.months(-1, -HOUR) },
    { id: FIXED.periodB, user_id: B, term_id: FIXED.termB, starts_at: s.at(-HOUR), ends_at: s.months(1, -HOUR), allowance: 8900 },
  ]);
  await s.seed("credit_accounts", [
    { user_id: A, balance: 3000, subscription_balance: 2900, credit_period_id: FIXED.periodA, plan_id: "starter", billing_interval: "monthly",
      current_period_started_at: s.months(-1, -HOUR), current_period_ends_at: s.at(-HOUR) },
    { user_id: B, balance: 50 },
    { user_id: C, balance: 10 },
  ]);
  await s.call("refresh_due_credit_accounts", { p_limit: 10 });
  await s.call("refresh_due_credit_accounts", { p_limit: 10 });
});

scenario("a failed video after the period rolled over refunds only credits that have not expired", async (s) => {
  await s.users(A);
  await s.seed("billing_paid_terms", [
    { id: FIXED.termA, user_id: A, provider: "dodo", payment_reference: "pay_old", plan_id: "starter", billing_interval: "monthly",
      starts_at: s.months(-1, -HOUR), ends_at: s.at(-HOUR), monthly_credits: 2900, credit_schedule: "monthly" },
    { id: FIXED.termB, user_id: A, provider: "dodo", payment_reference: "pay_new", plan_id: "starter", billing_interval: "monthly",
      starts_at: s.at(-HOUR), ends_at: s.months(1, -HOUR), monthly_credits: 2900, credit_schedule: "monthly" },
  ]);
  await s.seed("credit_periods", [
    { id: FIXED.periodA, user_id: A, term_id: FIXED.termA, starts_at: s.months(-1, -HOUR), ends_at: s.at(-HOUR), allowance: 2900,
      granted_at: s.months(-1, -HOUR) },
    { id: FIXED.periodB, user_id: A, term_id: FIXED.termB, starts_at: s.at(-HOUR), ends_at: s.months(1, -HOUR), allowance: 2900 },
  ]);
  await s.seed("credit_accounts", [{
    user_id: A, balance: 2650, subscription_balance: 2600, credit_period_id: FIXED.periodA, plan_id: "starter", billing_interval: "monthly",
    current_period_started_at: s.months(-1, -HOUR), current_period_ends_at: s.at(-HOUR),
  }]);
  // Reserved 300 before the period ended: 300 from plan credits, the rest none.
  await s.seed("credit_transactions", [{
    user_id: A, amount: -300, balance_after: 2650, type: "debit", source: "video_generation", reference_id: FIXED.gen1,
    description: "Video generation reservation", charge_state: "reserved",
    metadata: { lines: null, subscriptionAmount: 300, creditPeriodId: FIXED.periodA },
  }, {
    user_id: A, amount: -100, balance_after: 2550, type: "debit", source: "video_generation", reference_id: FIXED.gen2,
    description: "Video generation reservation", charge_state: "reserved",
    metadata: { lines: null, subscriptionAmount: 40, creditPeriodId: FIXED.periodA },
  }]);
  await s.seed("video_generations", [FIXED.gen1, FIXED.gen2].map((gen) => ({ id: gen, user_id: A, ...GEN, status: "running" })));
  await s.updateStatus(FIXED.gen1, "failed");
  await s.call("refund_generation_credits", { p_user_id: A, p_generation_id: FIXED.gen2, p_reason: "worker gave up" });
});

scenario("a reversed payment revokes its term and blocks it from being applied again", async (s) => {
  await s.users(A);
  await s.activePlan(A);
  await s.call("reserve_generation_credits", { p_user_id: A, p_generation_id: FIXED.gen1, p_amount: 100, p_lines: null });
  await s.call("reverse_provider_payment", { p_provider: "dodo", p_payment_id: "pay_userA", p_reason: "refund" });
  await s.call("reverse_provider_payment", { p_provider: "dodo", p_payment_id: "pay_userA", p_reason: "refund" });
  await s.call("apply_provider_paid_term", {
    p_user_id: A, p_provider: "dodo", p_payment_reference: "pay_userA", p_plan_id: "starter", p_interval: "monthly",
    p_starts_at: s.at(-HOUR), p_ends_at: s.months(1, -HOUR),
  });
  await s.call("record_subscription_payment_state", {
    p_provider: "dodo", p_subscription_id: "sub_userA", p_payment_id: "pay_userA", p_created_at: s.at(0), p_success: true,
  });
  await s.call("get_billing_access", { p_user_id: A });
  await s.call("reverse_provider_payment", { p_provider: "dodo", p_payment_id: "pay_unknown", p_reason: "chargeback" });
});

scenario("paid terms: yearly upfront, duplicates, overlaps and invalid input", async (s) => {
  await s.users(A);
  const term = (extra) => s.call("apply_provider_paid_term", {
    p_user_id: A, p_provider: "dodo", p_payment_reference: "pay_y", p_plan_id: "creator", p_interval: "yearly",
    p_starts_at: s.at(-HOUR), p_ends_at: s.months(12, -HOUR), ...extra,
  });
  await term();
  await term();
  await term({ p_plan_id: "pro" });
  await term({ p_payment_reference: "pay_m", p_interval: "monthly", p_ends_at: s.months(1, -HOUR) });
  await term({ p_payment_reference: "pay_bad", p_interval: "monthly", p_starts_at: s.at(DAY * 400), p_ends_at: s.at(DAY * 440) });
  await term({ p_payment_reference: "pay_gold", p_plan_id: "gold" });
  await term({ p_payment_reference: "pay_neg", p_ends_at: s.at(-2 * HOUR) });
  await term({ p_payment_reference: "pay_blank", p_provider: "  " });
  await s.call("refresh_credit_account", { p_user_id: A });
});

scenario("subscription sync keeps the newest snapshot; payment state drives billing access", async (s) => {
  await s.users(A);
  await s.seed("billing_customers", [{ provider: "dodo", user_id: A, customer_id: "cus_a" }]);
  const snap = (extra) => s.call("sync_billing_subscription", { p_snapshot: {
    provider: "dodo", subscription_id: "sub_a", customer_id: "cus_a", product_id: "prod_starter", status: "active",
    cancel_at_period_end: false, period_start: s.at(-HOUR), period_end: s.months(1, -HOUR), observed_at: s.at(-30 * MIN),
    plan_id: "starter", billing_interval: "monthly", ...extra,
  } });
  const payment = (paymentId, offset, success) => s.call("record_subscription_payment_state", {
    p_provider: "dodo", p_subscription_id: "sub_a", p_payment_id: paymentId, p_created_at: s.at(offset), p_success: success,
  });
  const access = () => s.call("get_billing_access", { p_user_id: A });
  await snap();
  await snap({ observed_at: s.at(-50 * MIN), status: "on_hold" });
  await access();
  await s.call("apply_provider_paid_term", {
    p_user_id: A, p_provider: "dodo", p_payment_reference: "pay_1", p_plan_id: "starter", p_interval: "monthly",
    p_starts_at: s.at(-HOUR), p_ends_at: s.months(1, -HOUR),
  });
  await access();
  await payment("pay_1", -20 * MIN, false);
  await access();
  await payment("pay_1", -10 * MIN, true);
  await access();
  await payment("pay_1", -3 * HOUR, false);
  await payment("pay_nothing", 0, true);
  await snap({ observed_at: s.at(-5 * MIN), cancel_at_period_end: "true" });
  await access();
  await snap({ observed_at: s.at(-MIN), status: "paused" });
  await access();
  await snap({ customer_id: "cus_unknown" });
  await s.call("record_subscription_payment_state", {
    p_provider: "dodo", p_subscription_id: "sub_missing", p_payment_id: "x", p_created_at: s.at(0), p_success: true,
  });
});

scenario("top-ups: checkout reuse, daily cap, grants, duplicate grants and reversals", async (s) => {
  await s.users(A, B);
  const state = (user = A) => s.call("get_topup_state", { p_user_id: user });
  const begin = (quantity, user = A) => s.call("begin_topup_checkout", { p_provider: "dodo", p_user_id: user, p_quantity: quantity });
  const grant = (topup, payment, extra = {}) => s.call("grant_topup_credits", {
    p_provider: "dodo", p_payment_id: payment, p_topup_id: topup?.id, p_user_id: A, p_quantity: topup?.quantity, p_amount_cents: topup?.amount_cents, ...extra,
  });
  await state();
  await begin(1); // no subscription
  await s.activePlan(A);
  await state();
  await begin(0);
  const first = await begin(2);
  await begin(2); // no session yet: replaced
  const second = await begin(2);
  await s.set("billing_topups", { id: second.id }, { session_id: "cs_2" });
  await begin(2); // reused
  const third = await begin(3);
  await grant(third, "pay_t1");
  await grant(third, "pay_t1");
  await grant(third, "pay_t9");
  await grant(third, "pay_t1", { p_quantity: 4 });
  await grant(first, "pay_t2", { p_user_id: B });
  await state();
  await begin(10); // over the daily cap
  await s.call("reverse_provider_payment", { p_provider: "dodo", p_payment_id: "pay_t3", p_reason: "chargeback" });
  await grant(second, "pay_t3"); // reversed before it was granted
  await s.call("reserve_generation_credits", { p_user_id: A, p_generation_id: FIXED.gen1, p_amount: 2000, p_lines: null });
  await s.call("reverse_provider_payment", { p_provider: "dodo", p_payment_id: "pay_t1", p_reason: "chargeback" });
  await state();
  await begin(1);
});

scenario("subscription checkout: one open attempt per user", async (s) => {
  await s.users(A);
  const begin = (product) => s.call("begin_billing_checkout", { p_provider: "dodo", p_user_id: A, p_product_id: product });
  await begin("prod_starter");
  await begin("prod_starter");
  await begin("prod_pro");
  await s.set("billing_checkout_attempts", { user_id: A }, { expires_at: s.at(-MIN) });
  await begin("prod_pro");
  await s.activePlan(A);
  await begin("prod_pro");
});

scenario("monthly upgrade: begin, apply on the provider's new cycle, duplicates and mismatches", async (s) => {
  await s.users(A);
  await s.activePlan(A);
  const begin = (plan, interval = "monthly") => s.call("begin_subscription_upgrade", {
    p_provider: "dodo", p_subscription_id: "sub_userA", p_user_id: A, p_plan_id: plan, p_interval: interval, p_product_id: `prod_${plan}`,
  });
  await begin("starter");
  await begin("standard");
  await begin("creator", "yearly");
  const change = await begin("creator");
  await begin("creator");
  await begin("pro");
  const apply = (payment, extra = {}) => s.call("apply_native_subscription_upgrade", {
    p_request_id: change?.id, p_payment_id: payment, p_amount: change?.amount, p_starts_at: s.at(0), p_ends_at: s.months(1), ...extra,
  });
  await apply("pay_up", { p_amount: 1 });
  await apply("pay_up", { p_starts_at: s.at(HOUR) });
  await apply("pay_up");
  await apply("pay_up");
  await apply("pay_other");
  await s.call("record_subscription_payment_state", {
    p_provider: "dodo", p_subscription_id: "sub_userA", p_payment_id: "pay_up", p_created_at: s.at(0), p_success: true,
  });
  await s.call("reverse_provider_payment", { p_provider: "dodo", p_payment_id: "pay_up", p_reason: "refund" });
});

scenario("legacy yearly term with monthly periods: upgrade shifts future periods and adds the rest", async (s) => {
  await s.users(A);
  await s.seed("billing_customers", [{ provider: "dodo", user_id: A, customer_id: "cus_a" }]);
  await s.seed("billing_subscriptions", [{
    provider: "dodo", subscription_id: "sub_y", user_id: A, customer_id: "cus_a", product_id: "prod_starter_y", status: "active",
    cancel_at_period_end: false, period_start: s.at(-DAY), period_end: s.months(12, -DAY), observed_at: s.at(-DAY),
    plan_id: "starter", billing_interval: "yearly",
  }]);
  await s.seed("billing_paid_terms", [{
    id: FIXED.termY, user_id: A, provider: "dodo", payment_reference: "pay_y", plan_id: "starter", billing_interval: "yearly",
    starts_at: s.at(-DAY), ends_at: s.months(12, -DAY), monthly_credits: 2900, credit_schedule: "monthly",
  }]);
  await s.seed("credit_periods", [FIXED.p0, FIXED.p1, FIXED.p2, FIXED.p3].map((pid, n) => ({
    id: pid, user_id: A, term_id: FIXED.termY, starts_at: s.months(n, -DAY), ends_at: s.months(n + 1, -DAY), allowance: 2900,
    ...(n === 0 ? { granted_at: s.at(-DAY) } : {}),
  })));
  await s.seed("credit_accounts", [{
    user_id: A, balance: 2900, subscription_balance: 2900, credit_period_id: FIXED.p0, plan_id: "starter", billing_interval: "yearly",
    current_period_started_at: s.at(-DAY), current_period_ends_at: s.months(1, -DAY),
  }]);
  const change = await s.call("begin_subscription_upgrade", {
    p_provider: "dodo", p_subscription_id: "sub_y", p_user_id: A, p_plan_id: "creator", p_interval: "yearly", p_product_id: "prod_creator_y",
  });
  await s.call("apply_native_subscription_upgrade", {
    p_request_id: change?.id, p_payment_id: "pay_up_y", p_amount: change?.amount, p_starts_at: s.at(0), p_ends_at: s.months(12),
  });
  await s.call("refresh_credit_account", { p_user_id: A });
});

scenario("scheduled posts: validation, creation and status roll-up", async (s) => {
  await s.users(A, B);
  await s.seed("video_generations", [
    { id: FIXED.genDone, user_id: A, prompt: "p", duration_seconds: 30, aspect: "9:16", status: "completed", video_url: "https://x/v.mp4" },
    { id: FIXED.genRunning, user_id: A, prompt: "p", duration_seconds: 30, aspect: "9:16", status: "running" },
  ]);
  await s.seed("social_accounts", [
    { id: FIXED.ytA, user_id: A, platform: "youtube", access_token_encrypted: "x" },
    { id: FIXED.ttA, user_id: A, platform: "tiktok", access_token_encrypted: "x" },
    { id: FIXED.igB, user_id: B, platform: "instagram", access_token_encrypted: "x" },
    { id: FIXED.ttOff, user_id: A, platform: "threads", access_token_encrypted: "x", status: "disconnected" },
  ]);
  const post = (targets, extra = {}, userId = A) => s.call("create_scheduled_post_with_targets", {
    p_video_generation_id: FIXED.genDone, p_title: "  My title  ", p_description: null, p_scheduled_at: s.at(DAY),
    p_timezone: " ", p_youtube_privacy_status: "unlisted", p_targets: targets, ...extra,
  }, { userId });
  const yt = { platform: "youtube", socialAccountId: FIXED.ytA, settings: { privacy: "unlisted" } };
  const tt = { platform: "tiktok", socialAccountId: FIXED.ttA };
  await post([yt], {}, null);
  await post({ platform: "youtube" });
  await post([]);
  await post([yt, { ...yt }]);
  await post([yt], { p_video_generation_id: FIXED.genRunning });
  await post([{ platform: "myspace", socialAccountId: FIXED.ytA }]);
  await post([{ platform: "instagram", socialAccountId: FIXED.igB }]);
  await post([{ platform: "threads", socialAccountId: FIXED.ttOff }]);
  await post([{ platform: "youtube", socialAccountId: "not-a-uuid" }]);
  const postId = await post([yt, tt], { p_title: "x".repeat(150), p_timezone: "America/New_York" });
  const recompute = () => s.call("recompute_scheduled_post_status", { p_scheduled_post_id: postId });
  await recompute();
  await s.set("scheduled_post_targets", { scheduled_post_id: postId, platform: "youtube" }, { status: "uploading" });
  await recompute();
  await s.set("scheduled_post_targets", { scheduled_post_id: postId, platform: "youtube" }, { status: "published", published_at: s.at(2 * MIN) });
  await s.set("scheduled_post_targets", { scheduled_post_id: postId, platform: "tiktok" }, { status: "failed", error_message: "token expired" });
  await recompute();
  await s.set("scheduled_post_targets", { scheduled_post_id: postId, platform: "tiktok" }, { status: "published", published_at: s.at(3 * MIN), error_message: null });
  await recompute();
  await s.call("recompute_scheduled_post_status", { p_scheduled_post_id: FIXED.gen1 });
});

scenario("tool rate limits count in every bucket or none", async (s) => {
  const buckets = [{ key: "ip:1", limit: 2, window_seconds: 3600 }, { key: "user:1", limit: 3, window_seconds: 86400 }];
  for (let i = 0; i < 3; i += 1) await s.call("consume_tool_rate_limits", { p_buckets: buckets });
  await s.call("consume_tool_rate_limits", { p_buckets: [{ key: "user:1", limit: 3, window_seconds: 86400 }] });
  await s.call("consume_tool_rate_limits", { p_buckets: [{ key: "user:1", limit: 3, window_seconds: 86400 }] });
  await s.call("consume_tool_rate_limits", { p_buckets: [] });
}, {
  // The retry delay depends on the exact second each engine ran; compare whether there is one.
  mapStep: (step) => (step.value && "retry_after_seconds" in step.value
    ? { ...step, value: { ...step.value, retry_after_seconds: step.value.retry_after_seconds > 0 } }
    : step.error?.startsWith("invalid bucket") ? { ...step, error: "invalid bucket" } : step),
});

for (const sc of scenarios) {
  test(sc.name, async () => {
    const expected = await runOn(postgres, sc);
    const actual = await runOn(cloudflare, sc);
    assert.deepEqual(actual.steps, expected.steps, "step results (d1 vs postgres)");
    assert.deepEqual(actual.tables, expected.tables, "tables after the scenario (d1 vs postgres)");
  });
}

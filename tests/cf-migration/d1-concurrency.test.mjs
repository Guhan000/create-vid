// Phase 3: races on a local D1. Parallel calls must leave the same state one call would:
// double submits, duplicate webhooks, a race for the last credits, failure reported twice.
//   node tests/cf-migration/d1-concurrency.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import { createLocalD1 } from "./d1-local.mjs";

const lib = await loadScriptModule("lib/db/d1/index.ts");
const d1 = await createLocalD1();
const db = d1.db;
test.after(() => d1.dispose());

const A = "00000000-0000-4000-8000-000000000001";
const B = "00000000-0000-4000-8000-000000000002";
const gen = (n) => `00000000-0000-4000-8000-1000000000${String(n).padStart(2, "0")}`;
const HOUR = 3_600_000;
const iso = (offset = 0) => new Date(Date.now() + offset).toISOString();
const GEN = { prompt: "p", duration_seconds: 30, aspect: "9:16", generator_family: "faceless" };

async function insert(table, row) {
  const cols = Object.keys(row);
  await db.prepare(`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`)
    .bind(...cols.map((c) => lib.encodeColumn(table, c, row[c]))).run();
}
const one = async (sql, ...params) => (await db.prepare(sql).bind(...params).all()).results[0];
const count = async (sql, ...params) => (await one(sql, ...params)).n;

async function freshUser(user = A) {
  await d1.reset();
  await db.prepare('INSERT INTO "user" (id) VALUES (?)').bind(user).run();
}

/** An active monthly plan (paid an hour ago) with its credits granted. */
async function activePlan(user, plan = "creator", payment = "pay_plan") {
  await insert("billing_customers", { provider: "dodo", user_id: user, customer_id: `cus_${user}` });
  await insert("billing_subscriptions", {
    provider: "dodo", subscription_id: `sub_${user}`, user_id: user, customer_id: `cus_${user}`, product_id: "prod", status: "active",
    cancel_at_period_end: false, period_start: iso(-HOUR), period_end: lib.addMonths(iso(-HOUR), 1), observed_at: iso(-HOUR),
  });
  await lib.applyProviderPaidTerm(db, {
    p_user_id: user, p_provider: "dodo", p_payment_reference: payment, p_plan_id: plan, p_interval: "monthly",
    p_starts_at: iso(-HOUR), p_ends_at: lib.addMonths(iso(-HOUR), 1),
  });
}
const balance = async (user = A) => (await one("SELECT balance FROM credit_accounts WHERE user_id = ?", user)).balance;

test("double submit: six parallel creates of one video hold credits once and insert one row", async () => {
  await freshUser();
  await activePlan(A);
  const before = await balance();
  const results = await Promise.all(Array.from({ length: 6 }, () => lib.createGenerationWithCredits(db, {
    p_user_id: A, p_generation_id: gen(1), p_amount: 300, p_lines: null, p_generation: GEN,
  })));
  assert.ok(results.every((r) => r.ok && r.transactionId === results[0].transactionId));
  assert.equal(await count("SELECT count(*) n FROM credit_transactions WHERE type = 'debit'"), 1);
  assert.equal(await count("SELECT count(*) n FROM video_generations"), 1);
  assert.equal(await balance(), before - 300);
});

test("race for the last credits: of five parallel 100-credit videos with 250 credits, exactly two start", async () => {
  await freshUser();
  await insert("credit_accounts", { user_id: A, balance: 250 });
  const results = await Promise.all([1, 2, 3, 4, 5].map((n) => lib.reserveGenerationCredits(db, {
    p_user_id: A, p_generation_id: gen(n), p_amount: 100, p_lines: null,
  })));
  assert.equal(results.filter((r) => r.ok).length, 2);
  assert.ok(results.filter((r) => !r.ok).every((r) => /^Not enough credits/.test(r.error)));
  assert.equal(await balance(), 50);
  assert.equal(await count("SELECT count(*) n FROM credit_transactions WHERE type = 'debit'"), 2);
});

test("ten parallel videos for one user all go through (retries absorb the contention)", async () => {
  await freshUser();
  await insert("credit_accounts", { user_id: A, balance: 5000 });
  const results = await Promise.all(Array.from({ length: 10 }, (_, i) => lib.createGenerationWithCredits(db, {
    p_user_id: A, p_generation_id: gen(i + 1), p_amount: 100, p_lines: null, p_generation: GEN,
  })));
  assert.ok(results.every((r) => r.ok));
  assert.equal(await balance(), 4000);
  const ledger = (await db.prepare("SELECT balance_after FROM credit_transactions ORDER BY balance_after DESC").all()).results.map((r) => r.balance_after);
  assert.deepEqual(ledger, [4900, 4800, 4700, 4600, 4500, 4400, 4300, 4200, 4100, 4000], "each debit saw the previous one");
});

test("failure reported four times in parallel refunds once", async () => {
  await freshUser();
  await activePlan(A);
  await lib.createGenerationWithCredits(db, { p_user_id: A, p_generation_id: gen(1), p_amount: 300, p_lines: null, p_generation: GEN });
  const before = await balance();
  await Promise.all(Array.from({ length: 4 }, () => lib.updateVideoGenerationsWithCredits(db, { id: gen(1) }, { status: "failed" })));
  assert.equal(await count("SELECT count(*) n FROM credit_transactions WHERE type = 'refund'"), 1);
  assert.equal(await balance(), before + 300);
});

test("complete and fail racing: the video ends one way, and credits match that way", async () => {
  await freshUser();
  await activePlan(A);
  await lib.createGenerationWithCredits(db, { p_user_id: A, p_generation_id: gen(1), p_amount: 300, p_lines: null, p_generation: GEN });
  const settled = await Promise.allSettled([
    lib.updateVideoGenerationsWithCredits(db, { id: gen(1) }, { status: "completed" }),
    lib.updateVideoGenerationsWithCredits(db, { id: gen(1) }, { status: "failed" }),
  ]);
  const video = await one("SELECT status FROM video_generations WHERE id = ?", gen(1));
  const debit = await one("SELECT charge_state FROM credit_transactions WHERE type = 'debit'");
  const refunds = await count("SELECT count(*) n FROM credit_transactions WHERE type = 'refund'");
  if (video.status === "completed") {
    assert.equal(debit.charge_state, "settled");
    assert.equal(refunds, 0);
    assert.match(String(settled[1].reason?.message), /Completed generation is immutable/);
  } else {
    assert.equal(debit.charge_state, "refunded");
    assert.equal(refunds, 1);
    assert.match(String(settled[0].reason?.message), /Retry with a new generation ID/);
  }
});

test("duplicate payment webhooks: one paid term, one grant", async () => {
  await freshUser();
  const args = {
    p_user_id: A, p_provider: "dodo", p_payment_reference: "pay_dup", p_plan_id: "pro", p_interval: "monthly",
    p_starts_at: iso(-HOUR), p_ends_at: lib.addMonths(iso(-HOUR), 1),
  };
  const ids = await Promise.all(Array.from({ length: 5 }, () => lib.applyProviderPaidTerm(db, args)));
  assert.equal(new Set(ids).size, 1);
  assert.equal(await count("SELECT count(*) n FROM billing_paid_terms"), 1);
  assert.equal(await count("SELECT count(*) n FROM credit_transactions WHERE source = 'subscription'"), 1);
  assert.equal(await balance(), 8900);
});

test("duplicate top-up webhooks: granted once, the rest already_granted", async () => {
  await freshUser();
  await activePlan(A);
  const topup = await lib.beginTopupCheckout(db, { p_provider: "dodo", p_user_id: A, p_quantity: 1 });
  const before = await balance();
  const results = await Promise.all(Array.from({ length: 6 }, () => lib.grantTopupCredits(db, {
    p_provider: "dodo", p_payment_id: "pay_t", p_topup_id: topup.id, p_user_id: A, p_quantity: 1, p_amount_cents: 5000,
  })));
  assert.deepEqual(results.sort(), ["already_granted", "already_granted", "already_granted", "already_granted", "already_granted", "granted"]);
  assert.equal(await balance(), before + 4000);
});

test("a chargeback racing its top-up grant never leaves the credits behind", async () => {
  for (let round = 0; round < 4; round += 1) {
    await freshUser();
    await activePlan(A);
    const topup = await lib.beginTopupCheckout(db, { p_provider: "dodo", p_user_id: A, p_quantity: 1 });
    const before = await balance();
    await Promise.all([
      lib.grantTopupCredits(db, { p_provider: "dodo", p_payment_id: "pay_cb", p_topup_id: topup.id, p_user_id: A, p_quantity: 1, p_amount_cents: 5000 }),
      lib.reverseProviderPayment(db, { p_provider: "dodo", p_payment_id: "pay_cb", p_reason: "chargeback" }),
    ]);
    assert.equal((await one("SELECT status FROM billing_topups WHERE id = ?", topup.id)).status, "reversed");
    assert.equal(await balance(), before);
  }
});

test("two parallel top-up checkouts for different amounts leave one pending", async () => {
  await freshUser();
  await activePlan(A);
  await Promise.all([1, 2, 3].map((q) => lib.beginTopupCheckout(db, { p_provider: "dodo", p_user_id: A, p_quantity: q })));
  assert.equal(await count("SELECT count(*) n FROM billing_topups WHERE status = 'pending'"), 1);
  assert.equal(await count("SELECT count(*) n FROM billing_topups WHERE status = 'superseded'"), 2);
});

test("rate limits: of ten parallel requests with a limit of three, exactly three pass", async () => {
  await freshUser();
  const results = await Promise.all(Array.from({ length: 10 }, () => lib.consumeToolRateLimits(db, {
    p_buckets: [{ key: "ip:race", limit: 3, window_seconds: 3600 }, { key: "global", limit: 100, window_seconds: 3600 }],
  })));
  assert.equal(results.filter((r) => r.allowed).length, 3);
  assert.equal((await one("SELECT hits FROM tool_rate_limits WHERE bucket = 'global'")).hits, 3, "denied requests count nowhere");
});

test("recompute_scheduled_post_status only touches the caller's own posts", async () => {
  await freshUser();
  await db.prepare('INSERT INTO "user" (id) VALUES (?)').bind(B).run();
  await insert("video_generations", { id: gen(1), user_id: A, ...GEN, status: "completed", video_url: "https://x/v.mp4" });
  await insert("scheduled_posts", { id: gen(2), user_id: A, video_generation_id: gen(1), title: "t", scheduled_at: iso(HOUR) });
  await assert.rejects(lib.recomputeScheduledPostStatus(db, B, { p_scheduled_post_id: gen(2) }), /Scheduled post was not found/);
  assert.equal(await lib.recomputeScheduledPostStatus(db, A, { p_scheduled_post_id: gen(2) }), "failed");
});

// ---- through the D1 client (lib/db/d1/rest.ts), the way the app's lib/db functions write ----

const client = () => lib.createD1Client(db, { userId: null });

test("client: complete and fail racing through updates end one way, with matching credits", async () => {
  await freshUser();
  await activePlan(A);
  await lib.createGenerationWithCredits(db, { p_user_id: A, p_generation_id: gen(1), p_amount: 300, p_lines: null, p_generation: GEN });
  const update = (status) => client().from("video_generations").update({ status }).eq("id", gen(1));
  const results = await Promise.all([update("completed"), update("failed"), update("completed"), update("failed")]);
  const video = await one("SELECT status FROM video_generations WHERE id = ?", gen(1));
  const debit = await one("SELECT charge_state FROM credit_transactions WHERE type = 'debit'");
  const refunds = await count("SELECT count(*) n FROM credit_transactions WHERE type = 'refund'");
  assert.equal(debit.charge_state, video.status === "completed" ? "settled" : "refunded");
  assert.equal(refunds, video.status === "completed" ? 0 : 1);
  // The losers get the trigger's error (P0001), the same-status repeats succeed without effect.
  for (const r of results) if (r.error) assert.equal(r.error.code, "P0001");
});

test("client: ten parallel claims of one pending target, exactly one wins", async () => {
  await freshUser();
  await insert("video_generations", { id: gen(1), user_id: A, ...GEN, status: "completed", video_url: "https://x/v.mp4" });
  await insert("scheduled_posts", { id: gen(2), user_id: A, video_generation_id: gen(1), title: "t", scheduled_at: iso(HOUR) });
  await insert("scheduled_post_targets", { id: gen(3), scheduled_post_id: gen(2), user_id: A, platform: "youtube" });
  const claims = await Promise.all(Array.from({ length: 10 }, () => client().from("scheduled_post_targets")
    .update({ status: "queued", error_message: null }).eq("id", gen(3)).eq("status", "pending").select("id").maybeSingle()));
  assert.ok(claims.every((c) => c.error === null));
  assert.equal(claims.filter((c) => c.data?.id === gen(3)).length, 1);
});

// Phase 5: the Workers on D1. The real Worker code (bundled like wrangler does) runs against a local,
// in-memory D1 (workerd via getPlatformProxy, offline) with DB_BACKEND=d1, and the d1-dev wrangler
// environments resolve to a D1 binding. Nothing remote is touched.
import assert from "node:assert/strict";
import { getPlatformProxy } from "wrangler";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import { createLocalD1 } from "./d1-local.mjs";

const lib = await loadScriptModule("tests/cf-migration/auth-entry.ts");
const local = await createLocalD1({ withAuth: true });
const db = local.db;
const svc = lib.d1ServiceClient(db);

const MIN = 60_000;
const HOUR = 60 * MIN;
const iso = (offset = 0) => new Date(Date.now() + offset).toISOString();
const addMonths = (value, n) => {
  const d = new Date(value);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString();
};
const VIDEO = { prompt: "A short video", duration_seconds: 30, aspect: "9:16", generator_family: "faceless", video_type: "moving" };

const cases = [];
const test = (name, run) => cases.push({ name, run });
const one = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results[0] ?? null;
const ok = ({ data, error }) => {
  assert.equal(error, null, error?.message);
  return data;
};

async function freshUser(email) {
  await local.reset();
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)')
    .bind(id, "", email, iso(), iso()).run();
  return id;
}

async function activePlan(user) {
  ok(await svc.from("billing_customers").insert({ provider: "dodo", user_id: user, customer_id: `cus_${user}` }));
  ok(await svc.from("billing_subscriptions").insert({
    provider: "dodo", subscription_id: `sub_${user}`, user_id: user, customer_id: `cus_${user}`, product_id: "prod", status: "active",
    cancel_at_period_end: false, period_start: iso(-HOUR), period_end: addMonths(iso(-HOUR), 1), observed_at: iso(-HOUR),
  }));
  ok(await svc.rpc("apply_provider_paid_term", {
    p_user_id: user, p_provider: "dodo", p_payment_reference: "pay_plan", p_plan_id: "creator", p_interval: "monthly",
    p_starts_at: iso(-HOUR), p_ends_at: addMonths(iso(-HOUR), 1),
  }));
}

const balance = async (user) => (await one("SELECT balance FROM credit_accounts WHERE user_id = ?", user)).balance;

// ---- the switch ----

test("workerServiceDb: Supabase unless DB_BACKEND=d1; d1 needs the binding; bad values refused", async () => {
  const supabase = { kind: "supabase" };
  assert.equal(lib.workerServiceDb({}, () => supabase), supabase);
  assert.equal(lib.workerServiceDb({ DB_BACKEND: "supabase", DB: db }, () => supabase), supabase);
  assert.equal(lib.workerServiceDb({ DB_BACKEND: " D1 ", DB: db }, () => supabase), svc, "cached per binding");
  assert.throws(() => lib.workerServiceDb({ DB_BACKEND: "d1" }, () => supabase), /no D1 binding/);
  assert.throws(() => lib.workerServiceDb({ DB_BACKEND: "postgres" }, () => supabase), /must be "supabase" or "d1"/);
});

// ---- credit-scheduler ----

test("credit-scheduler on D1: a stalled video is failed and its credits refunded", async () => {
  const user = await freshUser("stall@example.com");
  await activePlan(user);
  const start = await balance(user);
  const gen = crypto.randomUUID();
  ok(await svc.rpc("create_generation_with_credits", {
    p_user_id: user, p_generation_id: gen, p_amount: 100, p_lines: [{ item: "base", credits: 100 }],
    p_generation: { ...VIDEO }, p_rate_version: "v2",
  }));
  assert.equal(await balance(user), start - 100);
  ok(await svc.from("video_generations").update({ status: "running", current_step: "scripting" }).eq("id", gen));
  // updated_at is always "now" on update (as in Postgres), so the Worker runs 6 hours later instead.
  const worker = (await loadScriptModule("workers/credit-scheduler.ts")).default;
  const logs = [];
  const log = console.log;
  const realNow = Date.now;
  console.log = (line) => logs.push(String(line));
  Date.now = () => realNow() + 6 * HOUR;
  try {
    await worker.scheduled({ scheduledTime: Date.now() }, { DB_BACKEND: "d1", DB: db });
  } finally {
    Date.now = realNow;
    console.log = log;
  }
  const video = await one("SELECT status, error_message FROM video_generations WHERE id = ?", gen);
  assert.equal(video.status, "failed");
  assert.match(video.error_message, /refunded/);
  assert.equal(await balance(user), start, "refunded");
  assert.ok(logs.some((l) => l.includes('"stalled_generation_sweep_completed"') && l.includes('"failed":1')), logs.join("\n"));
});

test("credit-scheduler: with Supabase (no DB_BACKEND) the old secret check still applies", async () => {
  const worker = (await loadScriptModule("workers/credit-scheduler.ts")).default;
  await assert.rejects(worker.scheduled({ scheduledTime: Date.now() }, {}), /Supabase secrets are missing/);
});

// ---- social-scheduler ----

test("social-scheduler on D1: a due post's pending target is claimed and queued", async () => {
  const user = await freshUser("social@example.com");
  const video = crypto.randomUUID();
  ok(await svc.from("video_generations").insert({
    ...VIDEO, id: video, user_id: user, title: "t", status: "completed", video_url: "https://x/v.mp4", completed_at: iso(-HOUR),
  }));
  const account = crypto.randomUUID();
  ok(await svc.from("social_accounts").insert({
    id: account, user_id: user, platform: "tiktok", access_token_encrypted: "enc", platform_account_id: "tt1",
  }));
  const postId = ok(await lib.d1UserClient(user, db).rpc("create_scheduled_post_with_targets", {
    p_video_generation_id: video, p_title: "Post", p_description: "d", p_scheduled_at: iso(HOUR), p_timezone: "UTC",
    p_youtube_privacy_status: "unlisted", p_targets: [{ platform: "tiktok", socialAccountId: account, settings: {} }],
  }));
  // Make it due now.
  await db.prepare("UPDATE scheduled_posts SET scheduled_at = ? WHERE id = ?").bind(iso(-MIN), postId).run();

  const worker = (await loadScriptModule("workers/social-scheduler.ts")).default;
  const sent = [];
  const waits = [];
  const scheduledTime = new Date(Date.now());
  if (scheduledTime.getUTCMinutes() === 0) scheduledTime.setUTCMinutes(1); // skip the hourly YouTube recheck
  await worker.scheduled(
    { scheduledTime: scheduledTime.getTime() },
    { DB_BACKEND: "d1", DB: db, SOCIAL_POST_QUEUE: { send: async (m) => sent.push(m) }, SOCIAL_SCHEDULER_BATCH_SIZE: "25" },
    { waitUntil: (p) => waits.push(p) },
  );
  await Promise.all(waits);
  const target = await one("SELECT id, status FROM scheduled_post_targets WHERE scheduled_post_id = ?", postId);
  assert.equal(target.status, "queued");
  assert.equal(sent.length, 1);
  assert.deepEqual({ ...sent[0], enqueuedAt: typeof sent[0].enqueuedAt },
    { scheduledPostId: postId, targetId: target.id, platform: "tiktok", enqueuedAt: "string" });
});

// ---- video-executor / app service client ----

test("createAdminClient (executor, Inngest, server actions) answers from D1 when DB_BACKEND=d1", async () => {
  const user = await freshUser("admin@example.com");
  ok(await svc.from("profiles").insert({ id: user, email: "admin@example.com" }));
  const before = process.env.DB_BACKEND;
  try {
    process.env.DB_BACKEND = "d1";
    lib.setCloudflareEnv({ DB: db });
    const admin = lib.createAdminClient();
    const row = ok(await admin.from("profiles").select("email").eq("id", user).single());
    assert.deepEqual(row, { email: "admin@example.com" });
  } finally {
    if (before === undefined) delete process.env.DB_BACKEND;
    else process.env.DB_BACKEND = before;
  }
});

// ---- wrangler d1-dev environments ----

test("the app's and each Worker's d1-dev environment has the D1 binding and DB_BACKEND=d1; production has neither", async () => {
  for (const configPath of ["wrangler.jsonc", "wrangler.video-executor.jsonc", "wrangler.social-scheduler.jsonc", "wrangler.credit-scheduler.jsonc"]) {
    // envFiles: [] so the proxy never reads the project's .env files.
    const dev = await getPlatformProxy({ configPath, environment: "d1-dev", persist: false, envFiles: [] });
    try {
      assert.equal(dev.env.DB_BACKEND, "d1", configPath);
      const { results } = await dev.env.DB.prepare("SELECT 1 AS ok").all();
      assert.deepEqual(results, [{ ok: 1 }], configPath);
    } finally {
      await dev.dispose();
    }
    const prod = await getPlatformProxy({ configPath, persist: false, envFiles: [], ...(configPath.includes("credit") ? { environment: "production" } : {}) });
    try {
      assert.equal(prod.env.DB, undefined, `${configPath}: no D1 in production`);
      assert.equal(prod.env.DB_BACKEND, undefined, configPath);
    } finally {
      await prod.dispose();
    }
  }
});

// ---- run ----

let failed = 0;
for (const { name, run } of cases) {
  try {
    await run();
    console.log(`ok - ${name}`);
  } catch (error) {
    failed++;
    console.error(`not ok - ${name}\n`, error);
  }
}
await local.dispose();
console.log(`d1-workers: ${cases.length - failed}/${cases.length} passed`);
if (failed) process.exit(1);

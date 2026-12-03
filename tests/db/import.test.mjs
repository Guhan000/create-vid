// M3d: Supabase export → D1 import → 1:1 check, round trip on an in-memory D1.
// Real activity is created with the D1 code, dumped in the shape Supabase's REST
// API returns (µs "+00:00" timestamps, true/false, parsed JSON, video_generations),
// then imported (with reset) and verified. Then the checker must catch tampering.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import { buildDataImport, loadD1Schema } from "../../scripts/studio/import-data.mjs";
import { loadVerifyModules, totals, verifyImport } from "../../scripts/studio/verify-import.mjs";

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
    for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await d1.prepare(stmt).run();
  }
  const L = await loadScriptModule("lib/credits/ledger.ts");
  const F = await loadScriptModule("lib/billing/d1/functions.ts");
  const mods = await loadVerifyModules();
  const schema = await loadD1Schema();
  const run = (sql, ...a) => d1.prepare(sql).bind(...a).run();
  const all = async (sql, ...a) => (await d1.prepare(sql).bind(...a).all()).results;
  const at = (s) => ({ now: new Date(s) });
  const P = "dodo:test_mode";
  const SNAP = "2026-12-03T12:00:00.000Z";

  // ------------------------------------------------------------ activity (D1 code)
  const [A, B, C, D] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
  for (const [i, id] of [A, B, C, D].entries()) {
    await run(`insert into "user" (id, name, email, email_verified, created_at, updated_at) values (?, ?, ?, 1, ?, ?)`, id, `User ${i}`, `u${i}@example.test`, Date.parse("2026-06-01T00:00:00Z") + i, Date.parse("2026-06-01T00:00:00Z") + i);
  }
  // A: Creator monthly, paid, one settled job, a fresh top-up, a partly published post.
  await run("insert into billing_customers (provider, user_id, customer_id) values (?, ?, 'cus_a')", P, A);
  await L.applyProviderPaidTerm(d1, { userId: A, provider: P, paymentReference: "pay_a", planId: "creator", interval: "monthly", startsAt: "2026-11-20T00:00:00Z", endsAt: "2026-12-20T00:00:00Z" }, at("2026-11-20T00:05:00Z"));
  await F.syncBillingSubscription(d1, { provider: P, subscription_id: "sub_a", customer_id: "cus_a", product_id: "prod_creator", status: "active", cancel_at_period_end: false, period_start: "2026-11-20T00:00:00Z", period_end: "2026-12-20T00:00:00Z", observed_at: "2026-11-20T00:06:00Z", plan_id: "creator", billing_interval: "monthly" }, at("2026-11-20T00:06:00Z"));
  await F.recordSubscriptionPaymentState(d1, { provider: P, subscriptionId: "sub_a", paymentId: "pay_a", createdAt: "2026-11-20T00:05:00Z", success: true }, at("2026-11-20T00:06:00Z"));
  await L.reserveCredits(d1, { userId: A, reference: "gen_a", amount: 300, lines: [{ key: "render", label: "Render", credits: 300 }] }, at("2026-11-21T00:00:00Z"));
  await L.settleCredits(d1, { userId: A, reference: "gen_a" }, at("2026-11-21T00:10:00Z"));
  const topupId = crypto.randomUUID();
  await run("insert into billing_topups (id, provider, user_id, quantity, credits, amount_cents, session_id, expires_at, created_at) values (?, ?, ?, 1, 4000, 5000, 'cks_a', '2026-12-03T13:00:00.000Z', '2026-12-03T11:00:00.000Z')", topupId, P, A);
  await L.grantTopupCredits(d1, { provider: P, paymentId: "pay_topup_a", topupId, userId: A, quantity: 1, amountCents: 5000 }, at("2026-12-03T11:50:00Z"));
  await run("insert into referral_attributions (user_id, referral_id, source) values (?, 'ref_123', 'signup')", A);
  const video = crypto.randomUUID(), acct = crypto.randomUUID(), post = crypto.randomUUID();
  await run("insert into legacy_videos (id, user_id, generator_family, video_type, title, prompt, aspect, duration_seconds, video_key, created_at) values (?, ?, 'faceless', 'moving', 'Cats', 'cats in space;' || char(10) || char(10) || 'scene 2: it''s -- dark', '9:16', 30, 'videos/a/cats.mp4', '2026-11-22T00:00:00.000Z')", video, A);
  await run("insert into social_accounts (id, user_id, platform, platform_account_id, access_token_encrypted, scopes, metadata) values (?, ?, 'youtube', 'yt_1', 'v1:cipher', '[\"upload\"]', '{\"channel\":\"Cats\"}')", acct, A);
  await run("insert into scheduled_posts (id, user_id, legacy_video_id, title, scheduled_at, status, error_message, published_at) values (?, ?, ?, 'Cats', '2026-11-23T15:00:00.000Z', 'partially_published', 'TikTok rejected', '2026-11-23T15:01:00.000Z')", post, A, video);
  await run("insert into scheduled_post_targets (id, scheduled_post_id, user_id, platform, social_account_id, status, published_at, settings) values (?, ?, ?, 'youtube', ?, 'published', '2026-11-23T15:01:00.000Z', '{\"privacy\":\"public\"}')", crypto.randomUUID(), post, A, acct);
  await run("insert into scheduled_post_targets (id, scheduled_post_id, user_id, platform, status, error_message) values (?, ?, ?, 'tiktok', 'failed', 'TikTok rejected')", crypto.randomUUID(), post, A);
  // B: yearly plan, refreshed through the current month.
  await L.applyProviderPaidTerm(d1, { userId: B, provider: P, paymentReference: "pay_b", planId: "pro", interval: "yearly", startsAt: "2026-06-10T00:00:00Z", endsAt: "2027-06-10T00:00:00Z" }, at("2026-06-10T00:01:00Z"));
  await L.refreshAccount(d1, B, at("2026-12-01T00:00:00Z"));
  // C: monthly plan that ended before the export and was never refreshed (due).
  await L.applyProviderPaidTerm(d1, { userId: C, provider: P, paymentReference: "pay_c", planId: "starter", interval: "monthly", startsAt: "2026-10-25T00:00:00Z", endsAt: "2026-11-25T00:00:00Z" }, at("2026-10-25T00:01:00Z"));

  // ------------------------------------------------------------ dump as Supabase would return it
  const TIME = /(_at|^period_start|^period_end|_period_start|_period_end)$/;
  const pg = (v) => (typeof v === "string" ? v.replace(/\.(\d{3})Z$/, ".$1000+00:00") : v);
  async function dump(table) {
    const cols = Object.fromEntries(schema[table].map((c) => [c.name, c]));
    return (await all(`select * from ${table}`)).map((r) => {
      const o = {};
      for (const [k, v] of Object.entries(r)) {
        const c = cols[k];
        o[k] = v === null ? null : c.type === "SQLiteBoolean" ? v === 1 : c.type === "SQLiteTextJson" ? JSON.parse(v) : TIME.test(k) ? pg(v) : v;
      }
      return o;
    });
  }
  const pgDeep = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" && /^\d{4}-\d\d-\d\dT.*Z$/.test(v) ? pg(v) : v]));
  const tables = {};
  for (const t of ["billing_customers", "billing_paid_terms", "credit_periods", "credit_accounts", "credit_transactions", "billing_subscriptions", "billing_checkout_attempts", "billing_plan_changes", "billing_webhook_events", "billing_payment_reversals", "billing_topups", "referral_attributions", "social_accounts", "scheduled_post_targets"]) tables[t] = await dump(t);
  for (const a of tables.credit_accounts) delete a.op_token; // D1-only column
  tables.scheduled_posts = (await dump("scheduled_posts")).map(({ legacy_video_id, episode_id, ...p }) => (void episode_id, { ...p, video_generation_id: legacy_video_id }));
  tables.video_generations = (await dump("legacy_videos")).map((v) => ({
    id: v.id, user_id: v.user_id, status: "completed", generator_family: v.generator_family, video_type: v.video_type, title: v.title, prompt: v.prompt,
    aspect: v.aspect, duration_seconds: String(v.duration_seconds), video_url: `https://media.example/${v.video_key}`, video_object_key: v.video_key,
    video_size_bytes: 1234, video_duration_secs: v.duration_seconds, created_at: v.created_at,
  }));
  tables.video_generations.push({ id: crypto.randomUUID(), user_id: A, status: "failed", generator_family: "faceless", aspect: "9:16", prompt: "x", created_at: "2026-11-24T00:00:00+00:00" });
  const users = (await all(`select * from "user"`)).map((u) => ({
    id: u.id, email: u.email, email_verified: u.email_verified === 1, name: u.name, image: u.image, current_plan_id: u.current_plan_id,
    current_billing_interval: u.current_billing_interval, created_at: new Date(u.created_at).toISOString(), updated_at: new Date(u.updated_at).toISOString(),
  }));
  const snap = new Date(SNAP), access = {}, topup = {};
  for (const a of tables.credit_accounts) {
    access[a.user_id] = pgDeep(await L.getBillingAccess(d1, a.user_id, { now: snap }));
    topup[a.user_id] = pgDeep(await F.getTopupState(d1, a.user_id, { now: snap }));
  }
  const before = { accounts: await all("select user_id, balance, subscription_balance from credit_accounts order by user_id") };
  const exp = { meta: { ref: "test", startedAt: SNAP, snapshotAt: SNAP }, users, tables, access, topup };
  const clone = () => structuredClone(exp);

  async function load(e) {
    const built = buildDataImport(e, schema);
    for (const s of built.statements) await d1.prepare(s).run();
    return built;
  }

  // ------------------------------------------------------------ round trip
  await test("import rebuilds D1 from the export (reset included) and the check passes 1:1", async () => {
    await run("insert into tool_rate_limits (bucket, window_start, hits) values ('junk', 1, 1)");
    const built = await load(clone());
    assert.deepEqual(built.report.problems, []);
    assert.equal(built.report.tables.legacy_videos.imported, 1, "failed generation not copied");
    assert.equal(built.report.tables.credit_accounts.imported, 3);
    assert.equal((await all("select count(*) as n from tool_rate_limits"))[0].n, 0);
    const r = await verifyImport(d1, exp, built, mods);
    assert.deepEqual(r.problems, []);
    assert.equal(r.summary.accounts, 3);
    assert.equal(r.summary.due, 1, "C's period had ended");
    assert.ok(r.notes.some((n) => n.startsWith(C) && /due/.test(n)));
    assert.equal(r.summary.postsChecked, 1);
  });

  await test("imported rows keep their values (timestamps normalized, JSON and booleans restored)", async () => {
    await load(clone());
    assert.deepEqual(await all("select user_id, balance, subscription_balance from credit_accounts order by user_id"), before.accounts);
    const s = (await all("select * from billing_subscriptions"))[0];
    assert.equal(s.period_start, "2026-11-20T00:00:00.000Z");
    assert.equal(s.cancel_at_period_end, 0);
    const acc = (await all("select scopes, metadata from social_accounts"))[0];
    assert.equal(acc.scopes, '["upload"]');
    assert.equal(acc.metadata, '{"channel":"Cats"}');
    const p = (await all("select legacy_video_id, status from scheduled_posts"))[0];
    assert.equal(p.legacy_video_id, video);
    assert.equal(p.status, "partially_published");
    const v = (await all("select video_key, metadata, duration_seconds from legacy_videos"))[0];
    assert.equal(v.video_key, "videos/a/cats.mp4");
    assert.equal((await all("select prompt from legacy_videos"))[0].prompt, "cats in space;\n\nscene 2: it's -- dark");
    assert.equal(JSON.parse(v.metadata).videoUrl, "https://media.example/videos/a/cats.mp4");
    const u = (await all(`select email_verified, created_at from "user" where id = ?`, A))[0];
    assert.equal(u.email_verified, 1);
    assert.equal(typeof u.created_at, "number");
    const t = await totals(d1);
    assert.equal(t.users, 4);
    assert.equal(t.posts, 1);
  });

  await test("report: unknown owner skipped, extra Supabase columns listed, missing required column refused", async () => {
    const e = clone();
    e.tables.credit_transactions.push({ ...e.tables.credit_transactions[0], id: crypto.randomUUID(), user_id: crypto.randomUUID() });
    for (const a of e.tables.credit_accounts) a.legacy_note = "x";
    const built = buildDataImport(e, schema);
    assert.equal(built.report.tables.credit_transactions.skipped, 1);
    assert.deepEqual(built.report.tables.credit_accounts.droppedColumns, ["legacy_note"]);
    const bad = clone();
    for (const r of bad.tables.billing_topups) delete r.amount_cents;
    assert.ok(buildDataImport(bad, schema).report.problems.some((p) => /billing_topups: export lacks required D1 column\(s\) amount_cents/.test(p)));
  });

  await test("check catches: wrong billing access, top-up state, and a period the ledger would change", async () => {
    const e = clone();
    e.access[A] = { ...e.access[A], blocked: true };
    e.topup[A] = { ...e.topup[A], usedCents: 0 };
    // B's paid term revoked while its period still funds the account: D1 would expire it.
    e.tables.billing_paid_terms.find((t) => t.user_id === B).revoked_at = "2026-12-02T00:00:00.000000+00:00";
    const built = await load(e);
    const r = await verifyImport(d1, e, built, mods);
    assert.ok(r.problems.some((p) => p.startsWith(A) && /billing access differs \(blocked/.test(p)), r.problems.join("\n"));
    assert.ok(r.problems.some((p) => p.startsWith(A) && /top-up state differs \(usedCents/.test(p)));
    assert.ok(r.problems.some((p) => p.startsWith(B) && /replay refresh changed .*credit_period_id/.test(p)));
  });
  await test("CLI: import-data writes import.sql and verify-import passes on the same folder", async () => {
    const { mkdtempSync, writeFileSync, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { execFileSync } = await import("node:child_process");
    const dir = mkdtempSync(`${tmpdir()}/studio-export-`);
    try {
      writeFileSync(`${dir}/meta.json`, JSON.stringify(exp.meta));
      writeFileSync(`${dir}/users.json`, JSON.stringify(exp.users));
      for (const [name, rows] of Object.entries(exp.tables)) writeFileSync(`${dir}/${name}.json`, JSON.stringify(rows));
      writeFileSync(`${dir}/rpc_billing_access.json`, JSON.stringify(exp.access));
      writeFileSync(`${dir}/rpc_topup_state.json`, JSON.stringify(exp.topup));
      const env = { ...process.env, CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: "false", WRANGLER_SEND_METRICS: "false" };
      const built = execFileSync("node", ["scripts/studio/import-data.mjs", dir], { encoding: "utf8", env });
      assert.match(built, /Wrote .*import\.sql/);
      const sql = readFileSync(`${dir}/import.sql`, "utf8");
      assert.match(sql, /^PRAGMA defer_foreign_keys = on;\n/);
      // D1's file import: one statement per line, no ";" or line break inside values.
      for (const line of sql.trimEnd().split("\n")) assert.equal(line.indexOf(";"), line.length - 1, line.slice(0, 80));
      const verified = execFileSync("node", ["scripts/studio/verify-import.mjs", dir], { encoding: "utf8", env });
      assert.match(verified, /All checks passed: D1 matches the Supabase export 1:1/);
      assert.match(verified, /"users":4/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
} finally {
  await proxy.dispose();
}
console.log(failed ? `\n${failed} failed` : "\nall import tests passed");
process.exitCode = failed ? 1 : 0;

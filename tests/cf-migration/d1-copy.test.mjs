// Phase 6: the copy tools end to end, offline. A local "Supabase" (PGlite with the real migrations,
// reached through supabase-js + the PostgREST stand-in, and a stand-in for the Auth admin user list)
// holds awkward data in every table; export → import SQL → load into a local D1 → verify says 1:1.
// Then single changes in D1 must each make verify fail, and the app must read the copy correctly.
import assert from "node:assert/strict";
import { createLocalSupabase } from "../../scripts/cf-migration/local-postgres.mjs";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import { buildImport, compareExport, INSERT_ORDER, readD1, resetStatements, splitSqlStatements, sqlLiteral } from "../../scripts/cf-migration/copy-common.mjs";
import { openDump } from "../../scripts/cf-migration/verify-d1.mjs";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { exportSupabase, checkOutPath } from "../../scripts/cf-migration/export-supabase.mjs";
import { createPgRestFetch } from "./pg-rest.mjs";
import { createLocalD1 } from "./d1-local.mjs";

const lib = await loadScriptModule("tests/cf-migration/lib-db-entry.ts");
const copyLib = await loadScriptModule("scripts/cf-migration/copy-entry.ts");
const pg = await createLocalSupabase(process.cwd(), { supabaseGrants: true });

const U = {
  email: "11111111-1111-4111-8111-111111111111",
  google: "22222222-2222-4222-8222-222222222222",
  both: "33333333-3333-4333-8333-333333333333",
  unconfirmed: "44444444-4444-4444-8444-444444444444",
  nocredits: "55555555-5555-4555-8555-555555555555",
};
const V1 = "aaaaaaaa-0000-4000-8000-000000000001", V2 = "aaaaaaaa-0000-4000-8000-000000000002";
const TERM = "bbbbbbbb-0000-4000-8000-000000000001", PERIOD = "bbbbbbbb-0000-4000-8000-000000000002", TX = "bbbbbbbb-0000-4000-8000-000000000003";
const SOCIAL = "cccccccc-0000-4000-8000-000000000001", POST = "cccccccc-0000-4000-8000-000000000002";
const AWKWARD = "it's \"quoted\"; -- not a comment\nends with a semicolon;\nline -- three\t😀 ünïcödé \\ back";

await pg.exec(`
  insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
    ('${U.email}', 'mail@example.com', '2025-01-02 03:04:05.123456+00', '{"provider":"email"}', '{}', '2025-01-01 00:00:00.987654+00', '2025-01-02 00:00:00+00'),
    ('${U.google}', 'goog@example.com', '2025-02-01 00:00:00+00', '{"provider":"google"}', '{"full_name":"G O''Brien","avatar_url":"https://lh3.example/a.png"}', '2025-02-01 00:00:00+00', '2025-02-01 00:00:00+00'),
    ('${U.both}', 'Both@Example.COM', '2025-03-01 00:00:00+00', '{"provider":"email"}', '{"name":"Both Ways","picture":"https://lh3.example/b.png"}', '2025-03-01 00:00:00+00', '2025-03-05 00:00:00+00'),
    ('${U.unconfirmed}', 'never@example.com', null, '{"provider":"email"}', '{}', '2025-04-01 00:00:00+00', '2025-04-01 00:00:00+00'),
    ('${U.nocredits}', 'nocredit@example.com', '2025-05-01 00:00:00+00', '{"provider":"email"}', '{}', '2025-05-01 00:00:00+00', '2025-05-01 00:00:00+00');
  insert into auth.identities (user_id, provider, provider_id, identity_data) values
    ('${U.email}', 'email', '${U.email}', '{}'),
    ('${U.google}', 'google', '109876543210987654321', '{"sub":"109876543210987654321"}'),
    ('${U.both}', 'email', '${U.both}', '{}'),
    ('${U.both}', 'google', '100000000000000000001', '{"sub":"100000000000000000001"}'),
    ('${U.unconfirmed}', 'email', '${U.unconfirmed}', '{}'),
    ('${U.nocredits}', 'email', '${U.nocredits}', '{}');
  insert into public.profiles (id, email, full_name, avatar_url, current_plan_id, current_billing_interval) values
    ('${U.email}', 'mail@example.com', $$${AWKWARD}$$, null, 'creator', 'monthly'),
    ('${U.google}', 'goog@example.com', 'G O''Brien', 'https://lh3.example/a.png', null, null),
    ('${U.both}', 'both@example.com', 'Both Ways', null, null, null),
    ('${U.unconfirmed}', 'never@example.com', null, null, null, null),
    ('${U.nocredits}', 'nocredit@example.com', null, null, null, null)
    on conflict (id) do update set email = excluded.email, full_name = excluded.full_name, avatar_url = excluded.avatar_url,
      current_plan_id = excluded.current_plan_id, current_billing_interval = excluded.current_billing_interval;
  insert into public.referral_attributions (user_id, provider, referral_id, source) values ('${U.google}', 'affonso', 'ref_ABC-1', 'signup');
  insert into public.tool_rate_limits (bucket, window_start, hits) values ('tool:ip:1.2.3.4', '2026-12-01 10:00:00.5+00', 7);
  insert into public.billing_webhook_events (provider, event_id, event_type) values ('dodo', 'evt_1', 'payment.succeeded');
  insert into public.billing_payment_reversals (provider, payment_id, reason) values ('dodo', 'pay_r', 'refund');
  insert into public.billing_checkout_attempts (provider, user_id, request_id, product_id, session_id, checkout_url, expires_at)
    values ('dodo', '${U.email}', gen_random_uuid(), 'prod_1', 'cs_1', 'https://checkout.example/x?a=1&b=2', now() + interval '1 hour');
  insert into public.billing_customers (provider, user_id, customer_id) values ('dodo', '${U.email}', 'cus_1'), ('dodo', '${U.both}', 'cus_2');
  insert into public.billing_subscriptions (provider, subscription_id, user_id, customer_id, product_id, status, cancel_at_period_end, period_start, period_end, plan_id, billing_interval) values
    ('dodo', 'sub_1', '${U.email}', 'cus_1', 'prod_1', 'active', false, '2026-12-01 00:00:00+00', '2027-01-01 00:00:00+00', 'creator', 'monthly'),
    ('dodo', 'sub_2', '${U.both}', 'cus_2', 'prod_2', 'on_hold', true, '2026-11-01 00:00:00+00', '2026-12-01 00:00:00+00', 'pro', 'yearly');
  insert into public.billing_paid_terms (id, user_id, provider, payment_reference, plan_id, billing_interval, starts_at, ends_at, monthly_credits, credit_schedule) values
    ('${TERM}', '${U.email}', 'dodo', 'pay_1', 'creator', 'monthly', '2026-12-01 00:00:00+00', '2027-01-01 00:00:00+00', 2000, 'monthly');
  insert into public.billing_plan_changes (provider, subscription_id, user_id, term_id, from_plan_id, to_plan_id, product_id, billing_interval, amount, status) values
    ('dodo', 'sub_1', '${U.email}', '${TERM}', 'creator', 'pro', 'prod_3', 'monthly', 4900, 'pending');
  insert into public.billing_topups (provider, user_id, quantity, credits, amount_cents, status) values ('dodo', '${U.both}', 2, 8000, 10000, 'granted');
  insert into public.credit_periods (id, user_id, term_id, starts_at, ends_at, allowance)
    values ('${PERIOD}', '${U.email}', '${TERM}', '2026-12-01 00:00:00+00', '2027-01-01 00:00:00+00', 2000);
  insert into public.credit_accounts (user_id, balance, subscription_balance, plan_id, billing_interval, credit_period_id) values
    ('${U.email}', 1990, 1990, 'creator', 'monthly', '${PERIOD}'), ('${U.both}', 8000, 0, null, null, null), ('${U.google}', 0, 0, null, null, null);
  insert into public.credit_transactions (id, user_id, amount, balance_after, type, source, reference_id, metadata, charge_state) values
    ('${TX}', '${U.email}', -10, 1990, 'debit', 'video_generation', '${V1}', '{"nested":{"a":[1,2.5,null,"x"]},"big":9007199254740991}', 'settled'),
    (gen_random_uuid(), '${U.email}', 2000, 2000, 'grant', 'subscription', 'pay_1', '{}', null);
  insert into public.product_references (user_id, object_key, angle_object_keys, name, interaction, analysis, status) values
    ('${U.both}', 'references/${U.both}/${V1}.png', array['references/${U.both}/${V2}.jpg'], 'Mug "Pro"; it''s', 'hold', '{"label":"mug"}', 'ready');
  insert into public.social_accounts (id, user_id, platform, platform_account_id, display_name, access_token_encrypted, refresh_token_encrypted, expires_at, scopes, status, metadata) values
    ('${SOCIAL}', '${U.both}', 'youtube', 'UC123', 'My Channel', 'enc:v1:abc', null, '2027-01-01 00:00:00+00', array['youtube.upload','youtube.readonly'], 'connected', '{"handle":"@me"}');
  insert into public.video_generations (id, user_id, status, prompt, duration_seconds, aspect, scenes, video_duration_secs, provider_cost_usd, credit_cost, credit_transaction_id, transition_sound, completed_at, created_at) values
    ('${V1}', '${U.email}', 'completed', $$${AWKWARD}$$, 60, '9:16', '[{"text":"a","n":1.25}]', 59.875, 0.4321, 10, '${TX}', true, '2026-12-01 10:00:00.123456+00', '2026-12-01 09:59:00.000001+00'),
    ('${V2}', '${U.both}', 'failed', 'second', 30, '16:9', '[]', null, null, 0, null, false, null, '2026-12-02 00:00:00+00');
  insert into public.video_generation_jobs (generation_id, job_key, provider, external_id, model_id, data) values ('${V1}', 'scene-1', 'replicate', 'r_1', 'm', '{"k":"v"}');
  insert into public.video_asset_reviews (generation_id, user_id, asset_id, scene_index, asset_url, review)
    values ('${V1}', '${U.email}', 'img-1', 1, 'https://x/y.png', '{"version":1,"status":"approved"}');
  insert into public.scheduled_posts (id, user_id, video_generation_id, title, description, scheduled_at, timezone, status)
    values ('${POST}', '${U.both}', '${V2}', $$${AWKWARD}$$, '', '2026-12-25 15:00:00+00', 'America/New_York', 'scheduled');
  insert into public.scheduled_post_targets (scheduled_post_id, user_id, platform, social_account_id, status, settings)
    values ('${POST}', '${U.both}', 'youtube', '${SOCIAL}', 'pending', '{"privacy":"public"}');
`);

// supabase-js against the local copy: PostgREST stand-in for tables, a stand-in for the Auth admin list.
const restFetch = createPgRestFetch(pg, lib.d1, { userId: null });
// Like the real Auth admin API: the user list has no identities; the single-user call has them.
async function adminUsers(where, params) {
  const { rows } = await pg.query(`
    select u.id, u.email, u.email_confirmed_at, u.created_at, u.updated_at,
      u.raw_app_meta_data as app_metadata, u.raw_user_meta_data as user_metadata,
      coalesce((select json_agg(json_build_object('identity_id', i.id, 'id', i.provider_id, 'user_id', i.user_id,
        'provider', i.provider, 'identity_data', i.identity_data, 'created_at', u.created_at, 'updated_at', u.created_at) order by i.provider)
        from auth.identities i where i.user_id = u.id), '[]') as identities
    from auth.users u ${where}`, params);
  const iso = (v) => (v ? new Date(v).toISOString() : null);
  return rows.map((r) => ({ ...r, created_at: iso(r.created_at), updated_at: iso(r.updated_at), email_confirmed_at: iso(r.email_confirmed_at) }));
}
const adminCalls = { list: 0, one: 0 };
async function supabaseFetch(input, init) {
  const url = new URL(typeof input === "string" ? input : input.url);
  const json = (body) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  if (url.pathname === "/auth/v1/admin/users") {
    adminCalls.list++;
    const page = Number(url.searchParams.get("page") ?? 1);
    const perPage = Number(url.searchParams.get("per_page") ?? 50);
    const users = await adminUsers("order by u.created_at limit $1 offset $2", [perPage, (page - 1) * perPage]);
    return json({ users: users.map((user) => ({ ...user, identities: undefined })), aud: "authenticated" });
  }
  const one = url.pathname.match(/^\/auth\/v1\/admin\/users\/([0-9a-f-]{36})$/);
  if (one) {
    adminCalls.one++;
    const [user] = await adminUsers("where u.id = $1", [one[1]]);
    return user ? json(user) : new Response(JSON.stringify({ msg: "User not found" }), { status: 404 });
  }
  return restFetch(input, init);
}
const noAuth = { auth: { persistSession: false, autoRefreshToken: false } };
const supabase = lib.createClient("https://pg.invalid", "service", { global: { fetch: supabaseFetch }, ...noAuth });

const local = await createLocalD1({ withAuth: true });
const db = local.db;
const reload = (exported) => db.batch([...resetStatements(), ...buildImport(copyLib, exported).statements].map((s) => db.prepare(s)));
const cases = [];
const test = (name, run) => cases.push({ name, run });
let exported;

test("export reads every table and user and keeps only what the import needs", async () => {
  exported = await exportSupabase(supabase, copyLib);
  assert.equal(exported.auth.users.length, 5);
  for (const table of INSERT_ORDER) assert.ok(Array.isArray(exported.tables[table]), table);
  assert.equal(exported.tables.video_generations.length, 2);
  const both = exported.auth.users.find((u) => u.id === U.both);
  assert.deepEqual(both.identities.map((i) => [i.provider, i.provider_id]), [["email", U.both], ["google", "100000000000000000001"]]);
  assert.deepEqual(Object.keys(both.user_metadata).sort(), ["avatar_url", "full_name", "name", "picture"], "no other metadata copied");
  assert.equal(adminCalls.one, 5, "each user read by id: the list has no sign-in methods");
});

test("import SQL loads into D1 (foreign keys in order, one transaction) and verify says 1:1", async () => {
  const { statements, counts } = buildImport(copyLib, exported);
  assert.equal(counts.user, 5);
  assert.equal(counts.account, 2, "two Google links; email identities need no account row");
  // As `wrangler d1 execute --file` gets it: the written text, split back into statements.
  const text = `${statements.join("\n")}\n`;
  await db.batch(splitSqlStatements(text).map((s) => db.prepare(s)));
  const report = compareExport(copyLib, exported, await readD1(db));
  assert.deepEqual(report.problems, []);
  assert.ok(report.ok);
  assert.deepEqual(report.summary.source, report.summary.d1);
  assert.equal(report.summary.d1.credits, 9990);
  assert.equal(report.summary.d1.googleLinks, 2);
});

test("paging: one row per page gives the same export", async () => {
  const paged = await exportSupabase(supabase, copyLib, { pageSize: 1 });
  assert.deepEqual({ ...paged, exportedAt: 0, seconds: 0 }, { ...exported, exportedAt: 0, seconds: 0 });
});

test("verify reads a `wrangler d1 export`-style dump (schema, Cloudflare's own tables, tricky text)", async () => {
  // Like the real `wrangler d1 export`: tables in creation order, each followed by its own rows, so
  // app tables (migration 0001) and their rows come before "user" (0003), which they point at.
  // Indexes and triggers last.
  const objects = (await db.prepare("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY rowid").all()).results;
  const inserts = buildImport(copyLib, exported).statements.slice(1);
  const rowsOf = (table) => inserts.filter((stmt) => new RegExp(`^INSERT INTO "?${table}"?[ (]`).test(stmt));
  const tables = objects.filter((o) => o.type === "table");
  assert.ok(tables.findIndex((t) => t.name === "profiles") < tables.findIndex((t) => t.name === "user"), "dump has rows before the table they point at");
  assert.ok(rowsOf("user").length > 0 && rowsOf("profiles").length > 0);
  const dump = [
    "PRAGMA defer_foreign_keys=TRUE;", 'CREATE TABLE _cf_KV (key TEXT PRIMARY KEY, value BLOB) WITHOUT ROWID;',
    ...tables.flatMap((t) => [`${t.sql.replace(/^CREATE TABLE d1_migrations/i, "CREATE TABLE IF NOT EXISTS d1_migrations")};`, ...rowsOf(t.name)]),
    "INSERT INTO sqlite_sequence VALUES('d1_migrations',3);",
    ...objects.filter((o) => o.type !== "table").map((o) => `${o.sql};`),
  ].join("\n");
  assert.equal(tables.reduce((n, t) => n + rowsOf(t.name).length, 0), inserts.length, "every row placed after its table");
  const dir = mkdtempSync(join(tmpdir(), "d1-dump-"));
  try {
    writeFileSync(join(dir, "dump.sql"), dump);
    const source = await openDump(join(dir, "dump.sql"));
    try {
      const report = compareExport(copyLib, exported, await readD1(source.db));
      assert.deepEqual(report.problems, []);
    } finally {
      await source.dispose();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.deepEqual(splitSqlStatements("SELECT 'a;\nb'; -- c;\nSELECT \"x;\"; CREATE TRIGGER t AFTER INSERT ON a BEGIN SELECT 1; END;"),
    ["SELECT 'a;\nb';", 'SELECT "x;";', "CREATE TRIGGER t AFTER INSERT ON a BEGIN SELECT 1; END;"]);
});

test("stored formats are the app's: ISO-8601 UTC with milliseconds, lower-case uuids, JSON text, 0/1", async () => {
  const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  let checked = 0;
  for (const table of INSERT_ORDER) {
    const rows = (await db.prepare(`SELECT * FROM ${table}`).all()).results;
    for (const row of rows) {
      for (const [column, kind] of Object.entries(copyLib.COLUMN_KINDS[table])) {
        const value = row[column];
        if (value === null) continue;
        checked++;
        if (kind === "time") assert.match(value, ISO, `${table}.${column}`);
        else if (kind === "uuid") assert.match(value, UUID, `${table}.${column}`);
        else if (kind === "bool") assert.ok(value === 0 || value === 1, `${table}.${column}`);
        else if (kind === "json" || kind === "array") assert.doesNotThrow(() => JSON.parse(value), `${table}.${column}`);
        else if (kind === "int") assert.ok(Number.isInteger(value), `${table}.${column}`);
      }
    }
  }
  for (const u of (await db.prepare('SELECT createdAt, updatedAt FROM "user" UNION ALL SELECT createdAt, updatedAt FROM "account"').all()).results) {
    assert.match(u.createdAt, ISO);
    assert.match(u.updatedAt, ISO);
  }
  assert.ok(checked > 150, `checked ${checked} values`);
});

test("users: same ids, lower-case emails, verified only when Supabase confirmed, provider, name, avatar", async () => {
  const emails = (await db.prepare('SELECT email FROM "user" ORDER BY createdAt').all()).results.map((r) => r.email);
  assert.deepEqual(emails, ["mail@example.com", "goog@example.com", "both@example.com", "never@example.com", "nocredit@example.com"]);
  const users = (await db.prepare('SELECT id, email, emailVerified, signupProvider, name, image, createdAt FROM "user" ORDER BY createdAt').all()).results;
  assert.deepEqual(users.map((u) => [u.id, u.emailVerified, u.signupProvider]), [
    [U.email, 1, "email"], [U.google, 1, "google"], [U.both, 1, "email"], [U.unconfirmed, 0, "email"], [U.nocredits, 1, "email"],
  ]);
  assert.equal(users[0].createdAt, "2025-01-01T00:00:00.987Z");
  assert.deepEqual([users[1].name, users[1].image], ["G O'Brien", "https://lh3.example/a.png"]);
  assert.deepEqual([users[2].name, users[2].image], ["Both Ways", "https://lh3.example/b.png"]);
  const accounts = (await db.prepare('SELECT userId, providerId, accountId FROM "account" ORDER BY userId').all()).results;
  assert.deepEqual(accounts, [
    { userId: U.google, providerId: "google", accountId: "109876543210987654321" },
    { userId: U.both, providerId: "google", accountId: "100000000000000000001" },
  ]);
});

test("the app reads the copy the same as Supabase", async () => {
  const fromPg = lib.createClient("https://pg.invalid", "service", { global: { fetch: restFetch }, ...noAuth });
  const fromD1 = lib.d1.createD1Client(db, { userId: null });
  const iso = /^\d{4}-\d\d-\d\d[T ][\d:.]+(Z|[+-]\d\d(:\d\d)?)$/;
  const norm = (rows) => JSON.parse(JSON.stringify(rows, (k, v) => (typeof v === "string" && iso.test(v) ? new Date(v).toISOString() : v)));
  for (const [table, key] of [["profiles", "id"], ["credit_accounts", "user_id"], ["video_generations", "id"], ["scheduled_posts", "id"],
    ["social_accounts", "id"], ["credit_transactions", "id"], ["product_references", "id"], ["billing_subscriptions", "subscription_id"]]) {
    const a = await fromPg.from(table).select("*").order(key);
    const b = await fromD1.from(table).select("*").order(key);
    assert.equal(a.error, null, table);
    assert.equal(b.error, null, table);
    assert.deepEqual(norm(b.data), norm(a.data), table);
  }
  // Paging (.range = limit/offset) gives the same pages on both, including past the end.
  for (const [from, to] of [[0, 1], [2, 3], [4, 9], [1, 1], [10, 20]]) {
    const a = await fromPg.from("profiles").select("id").order("id").range(from, to);
    const b = await fromD1.from("profiles").select("id").order("id").range(from, to);
    assert.deepEqual(b.data, a.data, `range ${from}-${to}`);
  }
});

test("verify catches every kind of difference", async () => {
  const mutations = [
    ["UPDATE credit_accounts SET balance = balance + 1 WHERE user_id = ?", [U.email], `credit_accounts ${U.email}: balance differs`],
    ["UPDATE video_generations SET scenes = '[]' WHERE id = ?", [V1], `video_generations ${V1}: scenes differs`],
    ["UPDATE profiles SET full_name = 'x' WHERE id = ?", [U.email], `profiles ${U.email}: full_name differs`],
    ["UPDATE video_generations SET completed_at = '2026-12-01T10:00:00.124Z' WHERE id = ?", [V1], `video_generations ${V1}: completed_at differs`],
    ["UPDATE social_accounts SET scopes = '[\"youtube.upload\"]' WHERE id = ?", [SOCIAL], `social_accounts ${SOCIAL}: scopes differs`],
    ["DELETE FROM scheduled_post_targets", [], "scheduled_post_targets"],
    ["INSERT INTO tool_rate_limits (bucket, window_start, hits) VALUES ('extra', '2026-01-01T00:00:00.000Z', 1)", [], "tool_rate_limits extra|2026-01-01T00:00:00.000Z: not in the export"],
    ['UPDATE "user" SET emailVerified = 1 WHERE id = ?', [U.unconfirmed], `user ${U.unconfirmed}: emailVerified differs`],
    ['DELETE FROM "account" WHERE userId = ?', [U.both], "Google link missing"],
  ];
  for (const [sql, params, expected] of mutations) {
    await db.prepare(sql).bind(...params).run();
    const report = compareExport(copyLib, exported, await readD1(db));
    assert.equal(report.ok, false, sql);
    assert.ok(report.problems.some((p) => p.includes(expected)), `${sql}: ${report.problems.join("; ")}`);
    await reload(exported);
    assert.ok(compareExport(copyLib, exported, await readD1(db)).ok, "reset + re-import gives the clean copy");
  }
});

test("reports never contain values, only tables, keys and columns", async () => {
  await db.prepare("UPDATE profiles SET full_name = 'PRIVATE-VALUE' WHERE id = ?").bind(U.both).run();
  const report = compareExport(copyLib, exported, await readD1(db));
  assert.equal(JSON.stringify(report.problems).includes("PRIVATE-VALUE"), false);
  assert.equal(JSON.stringify(report.problems).includes("Both Ways"), false);
  await reload(exported);
});

test("SQL literals survive quotes, newlines, emoji and backslashes; NUL is refused; output only under tmp/", async () => {
  const row = await db.prepare("SELECT full_name FROM profiles WHERE id = ?").bind(U.email).first();
  assert.equal(row.full_name, AWKWARD);
  assert.equal(sqlLiteral("a'b"), "'a''b'");
  assert.throws(() => sqlLiteral("a\u0000b"), /NUL/);
  assert.throws(() => checkOutPath("export.json"), /tmp\//);
  assert.throws(() => checkOutPath("tmp/../export.json"), /tmp\//);
  assert.ok(checkOutPath("tmp/cf-migration/x.json").endsWith("tmp/cf-migration/x.json"));
});

test("a user without an email, or a column D1 doesn't have, stops the import", async () => {
  const noEmail = structuredClone(exported);
  noEmail.auth.users[0].email = null;
  assert.throws(() => buildImport(copyLib, noEmail), /no email/);
  const drift = structuredClone(exported);
  drift.tables.profiles[0].new_column = 1;
  assert.throws(() => buildImport(copyLib, drift), /profiles.new_column/);
  const missing = structuredClone(exported);
  delete missing.tables.video_generations[0].script_mode;
  assert.throws(() => buildImport(copyLib, missing), /video_generations.script_mode is missing/);
});

// These two change the local Supabase, so they run last.
test("a user with no sign-in method stops the export", async () => {
  await pg.query("delete from auth.identities where user_id = $1", [U.nocredits]);
  try {
    await assert.rejects(exportSupabase(supabase, copyLib), /1 users have no sign-in method/);
  } finally {
    await pg.query("insert into auth.identities (user_id, provider, provider_id) values ($1::uuid, 'email', $1::text)", [U.nocredits]);
  }
});

test("work in flight: --check-idle and --require-idle see running/queued videos and posts being published", async () => {
  const { checkIdle, inFlight } = await import("../../scripts/cf-migration/export-supabase.mjs");
  const none = { runningVideos: 0, queuedVideos: 0, publishingPosts: 0 };
  assert.deepEqual(await checkIdle(supabase), none);
  assert.deepEqual(inFlight(exported.tables), none);
  await pg.query("update public.video_generations set status = 'running' where id = $1", [V2]);
  await pg.query("update public.scheduled_post_targets set status = 'uploading'");
  try {
    assert.deepEqual(await checkIdle(supabase), { runningVideos: 1, queuedVideos: 0, publishingPosts: 1 });
    assert.deepEqual(inFlight((await exportSupabase(supabase, copyLib)).tables), { runningVideos: 1, queuedVideos: 0, publishingPosts: 1 });
  } finally {
    await pg.query("update public.video_generations set status = 'failed' where id = $1", [V2]);
    await pg.query("update public.scheduled_post_targets set status = 'pending'");
  }
});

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
await pg.close();
console.log(`d1-copy: ${cases.length - failed}/${cases.length} passed`);
if (failed) process.exit(1);

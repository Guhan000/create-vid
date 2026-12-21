// scripts/cf-migration/prod-health.mjs: its queries run on the real D1 schema (local, in memory),
// count the right things, and the report warns on stuck videos and overdue posts. Offline.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { checkSite, evaluate, HEALTH_QUERIES, parseWranglerJson } from "../../scripts/cf-migration/prod-health.mjs";
import { createLocalD1 } from "./d1-local.mjs";

const iso = (msAgo) => new Date(Date.now() - msAgo).toISOString();
const HOUR = 3_600_000;

test("queries run on the D1 schema and the report flags stuck videos and overdue posts", async () => {
  const local = await createLocalD1({ withAuth: true });
  const { db } = local;
  try {
    const run = (sql, ...args) => db.prepare(sql).bind(...args).run();
    const user = "11111111-1111-4111-8111-111111111111";
    await run(`INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES (?, 'A', 'a@example.com', 1, ?, ?)`, user, iso(HOUR), iso(HOUR));
    await run(`INSERT INTO "session" (id, "expiresAt", token, "createdAt", "updatedAt", "userId") VALUES ('s1', ?, 't1', ?, ?, ?)`, iso(-HOUR * 24), iso(HOUR), iso(HOUR), user);
    const video = (id, status, createdAgo, updatedAgo) =>
      run(`INSERT INTO video_generations (id, user_id, status, prompt, duration_seconds, aspect, created_at, updated_at) VALUES (?, ?, ?, 'p', 30, '9:16', ?, ?)`, id, user, status, iso(createdAgo), iso(updatedAgo));
    await video("22222222-2222-4222-8222-000000000001", "completed", HOUR, HOUR);
    await video("22222222-2222-4222-8222-000000000002", "failed", HOUR, HOUR);
    await video("22222222-2222-4222-8222-000000000003", "running", 5 * HOUR, 4 * HOUR);
    await video("22222222-2222-4222-8222-000000000004", "running", HOUR, 0);
    await run(`INSERT INTO billing_webhook_events (provider, event_id, event_type, processed_at) VALUES ('dodo:live_mode', 'e1', 'payment.succeeded', ?)`, iso(HOUR));
    const post = (id, status, scheduledAgo) =>
      run(`INSERT INTO scheduled_posts (id, user_id, video_generation_id, title, description, scheduled_at, timezone, status) VALUES (?, ?, '22222222-2222-4222-8222-000000000001', 't', '', ?, 'UTC', ?)`, id, user, iso(scheduledAgo), status);
    await post("33333333-3333-4333-8333-000000000001", "scheduled", HOUR);
    await post("33333333-3333-4333-8333-000000000002", "scheduled", -HOUR);

    const rows = {};
    for (const [name, sql] of Object.entries(HEALTH_QUERIES)) rows[name] = (await db.prepare(sql).all()).results[0];

    assert.equal(rows.users.users, 1);
    assert.equal(rows.users.new_users_24h, 1);
    assert.equal(rows.users.sign_ins_24h, 1);
    assert.equal(rows.videos.started_24h, 4);
    assert.equal(rows.videos.completed_24h, 1);
    assert.equal(rows.videos.failed_24h, 1);
    assert.equal(rows.videos.running_now, 2);
    assert.equal(rows.videos.stuck_running, 1);
    assert.equal(rows.payments.webhooks_24h, 1);
    assert.equal(rows.posts.overdue_posts, 1);
    assert.equal(rows.posts.upcoming_posts, 1);

    const report = evaluate(rows);
    const warns = report.filter(([level]) => level === "WARN").map(([, text]) => text).join("\n");
    assert.match(warns, /1 video\(s\) running for over 3 hours/);
    assert.match(warns, /1 scheduled post\(s\) more than 30 minutes overdue/);
    assert.doesNotMatch(report.map(([, text]) => text).join("\n"), /a@example\.com/, "no user data in the report");
  } finally {
    await local.dispose();
  }
});

test("wrangler JSON output is read per statement", () => {
  const out = `[{"results":[{"users":3}],"success":true},{"results":[{"started_24h":1}]},{"results":[{}]},{"results":[{"overdue_posts":0}]}]`;
  assert.deepEqual(parseWranglerJson(out, ["users", "videos", "payments", "posts"]), {
    users: { users: 3 }, videos: { started_24h: 1 }, payments: {}, posts: { overdue_posts: 0 },
  });
  assert.throws(() => parseWranglerJson("[]", ["users"]), /expected 1 results/);
});

test("site checks: D1 build, missing build setting, maintenance", async () => {
  let mode = "ok";
  const server = createServer((req, res) => {
    if (mode === "maintenance" && req.url !== "/") return res.writeHead(503).end();
    if (req.url === "/") return res.writeHead(200).end("home");
    if (req.url === "/api/auth/get-session") return res.writeHead(mode === "supabase-build" ? 404 : 200).end("null");
    if (req.url === "/dashboard") return res.writeHead(307, { location: "/" }).end();
    res.writeHead(404).end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const levels = async () => (await checkSite(base)).map(([level, text]) => `${level} ${text}`).join("\n");
    assert.doesNotMatch(await levels(), /FAIL|WARN/);
    mode = "supabase-build";
    assert.match(await levels(), /FAIL sign-in service missing \(404\)/);
    mode = "maintenance";
    const text = await levels();
    assert.match(text, /FAIL sign-in service says maintenance/);
    assert.match(text, /WARN dashboard shows the maintenance page/);
  } finally {
    server.close();
  }
  assert.match((await checkSite("http://127.0.0.1:9")).map(([l, t]) => `${l} ${t}`).join("\n"), /FAIL home page answered nothing/);
});

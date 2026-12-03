// Studio auth (M2): Better Auth email code + D1, user import. Fully local:
// in-memory D1 (wrangler getPlatformProxy), codes captured in memory.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import { buildUserImport, readRows } from "../../scripts/studio/import-users.mjs";

// The test needs no secrets: never load dotenv / dev-vars files into it.
process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = "false";
process.env.WRANGLER_SEND_METRICS = "false";
const proxy = await getPlatformProxy({ configPath: "wrangler.studio-test.jsonc", persist: false, envFiles: [] });

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

try {
  const d1 = proxy.env.DB;
  for (const file of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) {
      if (stmt.trim()) await d1.prepare(stmt).run();
    }
  }

  const { createAuth } = await loadScriptModule("lib/auth/config.ts");
  const { otpEmail, createOtpSender } = await loadScriptModule("lib/auth/email.ts");
  const outbox = [];
  const auth = createAuth({
    d1,
    secret: "test-secret-0123456789abcdef0123456789abcdef",
    baseURL: "http://localhost:3000",
    sendOtp: async (m) => { outbox.push(m); },
  });
  const lastCode = (email) => outbox.filter((m) => m.email.toLowerCase() === email.toLowerCase()).at(-1)?.otp;
  const one = (sql, ...args) => d1.prepare(sql).bind(...args).first();
  const runAll = async (statements) => { for (const s of statements) await d1.prepare(s).run(); };

  async function signIn(email, otp) {
    const res = await auth.api.signInEmailOTP({ body: { email, otp }, returnHeaders: true });
    const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    return { user: res.response.user, cookie };
  }
  async function sendCode(email) {
    await auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
    return lastCode(email);
  }

  await test("new user: code → sign in → session; UUID id; empty credit account", async () => {
    const otp = await sendCode("new@example.test");
    assert.match(otp, /^\d{6}$/);
    const { user, cookie } = await signIn("new@example.test", otp);
    assert.match(user.id, UUID);
    assert.equal(user.emailVerified, true);
    const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
    assert.equal(session?.user.id, user.id);
    assert.equal((await one("select balance from credit_accounts where user_id = ?", user.id))?.balance, 0);
  });

  await test("codes are stored hashed, never in plain text", async () => {
    const otp = await sendCode("hash@example.test");
    const { results } = await d1.prepare("select value from verification").all();
    assert.ok(results.length > 0);
    assert.ok(results.every((r) => !String(r.value).includes(otp)));
  });

  await test("wrong code is rejected; the code dies after 5 tries", async () => {
    const otp = await sendCode("wrong@example.test");
    const bad = otp === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) await assert.rejects(signIn("wrong@example.test", bad));
    await assert.rejects(signIn("wrong@example.test", otp), "the right code must fail after too many attempts");
  });

  await test("a used code can't be reused", async () => {
    const otp = await sendCode("once@example.test");
    await signIn("once@example.test", otp);
    await assert.rejects(signIn("once@example.test", otp));
  });

  await test("sign out ends the session", async () => {
    const { cookie } = await signIn("out@example.test", await sendCode("out@example.test"));
    await auth.api.signOut({ headers: new Headers({ cookie }) });
    const row = await one("select count(*) as n from session s join user u on u.id = s.user_id where u.email = ?", "out@example.test");
    assert.equal(row.n, 0);
  });

  const imported = {
    id: "5b0c8f6e-1d2a-4c3b-9e8f-7a6b5c4d3e2f",
    email: "Imported@Example.test",
    email_verified: true,
    name: "Mara O'Neil",
    image: null,
    current_plan_id: "creator",
    current_billing_interval: "monthly",
    created_at: "2026-06-01T10:00:00+00:00",
    updated_at: "2026-11-01T10:00:00+00:00",
  };

  await test("import: keeps the UUID, lowercases email, escapes quotes, skips bad rows", async () => {
    const rows = readRows([{ json_agg: [imported, { ...imported, id: "6b0c8f6e-1d2a-4c3b-9e8f-7a6b5c4d3e2f" }, { id: "nope", email: "x" }] }]);
    const { statements, imported: n, skipped } = buildUserImport(rows);
    assert.equal(n, 1);
    assert.equal(skipped.length, 2);
    await runAll(statements);
    const row = await one("select * from user where id = ?", imported.id);
    assert.equal(row.email, "imported@example.test");
    assert.equal(row.name, "Mara O'Neil");
    assert.equal(row.current_plan_id, "creator");
    assert.equal(row.email_verified, 1);
  });

  await test("import is idempotent (re-run updates, no duplicates)", async () => {
    await runAll(buildUserImport([{ ...imported, current_plan_id: "pro" }]).statements);
    const row = await one("select count(*) as n, max(current_plan_id) as plan from user where email = ?", "imported@example.test");
    assert.equal(row.n, 1);
    assert.equal(row.plan, "pro");
  });

  await test("imported user signs in with a code (any email case) and keeps their id", async () => {
    const before = (await one("select count(*) as n from user")).n;
    const otp = await sendCode("IMPORTED@example.test");
    const { user } = await signIn("imported@example.test", otp);
    assert.equal(user.id, imported.id);
    assert.equal((await one("select count(*) as n from user")).n, before);
  });

  await test("email: code in subject, text and html; html-escaped; no links or images", () => {
    const m = otpEmail("123456");
    assert.match(m.subject, /123456/);
    assert.match(m.text, /123456/);
    assert.match(m.html, /123456/);
    assert.doesNotMatch(m.html, /<img|https?:\/\//);
    assert.match(otpEmail("<b>").html, /&lt;b&gt;/);
  });

  await test("email sender: uses the binding; fails closed outside development", async () => {
    const sent = [];
    await createOtpSender({ send: async (m) => { sent.push(m); return {}; } }, "login@creatvid.test")({ email: "a@b.test", otp: "654321", type: "sign-in" });
    assert.equal(sent[0].to, "a@b.test");
    assert.deepEqual(sent[0].from, { email: "login@creatvid.test", name: "CreatVid" });
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      await assert.rejects(createOtpSender(undefined, undefined)({ email: "a@b.test", otp: "1", type: "sign-in" }), /not configured/);
    } finally {
      process.env.NODE_ENV = prev;
    }
  });
} finally {
  await proxy.dispose();
}

if (failed) { console.error(`\n${failed} failed`); process.exit(1); }
console.log("\nstudio auth: all passed");

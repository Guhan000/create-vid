// Phase 4: Better Auth on a local D1 (workerd via getPlatformProxy, in memory, offline), with the
// real migrations 0001–0003 and the app's own settings (lib/auth/better-auth-config.ts).
// Magic-link sign-up and sign-in, imported Supabase users, sessions, sign-out, cookies, profiles,
// the user's database access, and the sign-in email.
import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import { createLocalD1 } from "./d1-local.mjs";

const lib = await loadScriptModule("tests/cf-migration/auth-entry.ts");
const local = await createLocalD1({ withAuth: true });
const db = local.db;

const BASE = "http://localhost:3000";
const SECRET = "test-secret-not-real-0123456789abcdefghij";
const CALLBACK = "/auth/callback?next=%2Fdashboard";
const sent = [];
const auth = lib.createAuth({
  database: db,
  baseURL: BASE,
  secret: SECRET,
  sendMagicLink: async (message) => {
    sent.push(message);
  },
  onUserCreated: (user) => lib.createProfileForNewUser(db, user),
});

// ---- helpers ----

const cases = [];
const test = (name, run) => cases.push({ name, run });

const all = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;
const one = async (sql, ...args) => (await all(sql, ...args))[0] ?? null;

/** Cookies set by a response, as name -> { value, attributes }. */
function cookiesOf(response) {
  const out = new Map();
  for (const line of response.headers.getSetCookie()) {
    const [pair, ...attrs] = line.split(";").map((p) => p.trim());
    const i = pair.indexOf("=");
    out.set(pair.slice(0, i), { value: pair.slice(i + 1), attrs: attrs.map((a) => a.toLowerCase()) });
  }
  return out;
}

class Browser {
  jar = new Map();
  keep(response) {
    for (const [name, { value, attrs }] of cookiesOf(response)) {
      if (!value || attrs.includes("max-age=0")) this.jar.delete(name);
      else this.jar.set(name, value);
    }
    return response;
  }
  cookie() {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  async request(path, init = {}) {
    const headers = new Headers(init.headers);
    headers.set("origin", BASE);
    if (this.jar.size) headers.set("cookie", this.cookie());
    if (init.json) headers.set("content-type", "application/json");
    const body = init.json ? JSON.stringify(init.json) : undefined;
    return this.keep(await auth.handler(new Request(new URL(path, BASE), { method: init.method ?? "GET", headers, body })));
  }
  /** Asks for a link, then opens it, as someone clicking it in their inbox. */
  async signInWithLink(email) {
    const before = sent.length;
    const asked = await this.request("/api/auth/sign-in/magic-link", {
      method: "POST",
      json: { email, callbackURL: CALLBACK, errorCallbackURL: "/" },
    });
    assert.equal(asked.status, 200, await asked.clone().text());
    assert.equal(sent.length, before + 1, "one email per request");
    const { url } = sent.at(-1);
    return { url, response: await this.request(url) };
  }
  async session() {
    const res = await this.request("/api/auth/get-session");
    return (await res.json())?.user ?? null;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// ---- tests ----

test("magic link sign-up: UUID user, verified, profile row, 60-day session, hint cookie", async () => {
  const browser = new Browser();
  const { url, response } = await browser.signInWithLink("New.Person@Example.com");
  assert.match(url, /^http:\/\/localhost:3000\/api\/auth\/magic-link\/verify\?token=/);
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), `${BASE}${CALLBACK}`);

  const cookies = cookiesOf(response);
  const token = cookies.get("better-auth.session_token");
  assert.ok(token.attrs.includes("httponly"), "session cookie is httpOnly");
  assert.ok(token.attrs.includes("max-age=5184000"), "60 days");
  const hint = cookies.get("cv_signed_in");
  assert.equal(hint.value, "1");
  assert.ok(!hint.attrs.includes("httponly"), "the hint is readable by the page");

  const user = await one('SELECT * FROM "user" WHERE email = ?', "new.person@example.com");
  assert.match(user.id, UUID);
  assert.equal(user.emailVerified, 1);
  assert.equal(user.signupProvider, "email");
  const profile = await one("SELECT * FROM profiles WHERE id = ?", user.id);
  assert.equal(profile.email, "new.person@example.com");

  const sessionUser = await browser.session();
  assert.equal(sessionUser.id, user.id);
  const mapped = lib.fromBetterAuthUser(sessionUser);
  assert.deepEqual(
    { ...mapped, createdAt: typeof mapped.createdAt },
    { id: user.id, email: "new.person@example.com", emailVerified: true, provider: "email", createdAt: "string", name: null, avatarUrl: null },
  );
});

test("links expire after 1 hour and work once; a bad token goes to /?error=", async () => {
  const browser = new Browser();
  const asked = await browser.request("/api/auth/sign-in/magic-link", {
    method: "POST",
    json: { email: "once@example.com", callbackURL: CALLBACK, errorCallbackURL: "/" },
  });
  assert.equal(asked.status, 200);
  const { url } = sent.at(-1);
  const rows = await all("SELECT expiresAt, createdAt FROM verification");
  assert.ok(rows.length >= 1);
  for (const row of rows) {
    const minutes = (Date.parse(row.expiresAt) - Date.parse(row.createdAt)) / 60_000;
    assert.ok(Math.abs(minutes - 60) < 1, `expires in ${minutes} minutes`);
  }
  assert.equal((await browser.request(url)).status, 302);
  const again = await new Browser().request(url);
  assert.equal(again.status, 302);
  assert.match(again.headers.get("location"), /^http:\/\/localhost:3000\/\?error=/);
  assert.equal(cookiesOf(again).has("better-auth.session_token"), false);

  const forged = await new Browser().request("/api/auth/magic-link/verify?token=nope&callbackURL=%2Fdashboard&errorCallbackURL=%2F");
  assert.match(forged.headers.get("location"), /\?error=INVALID_TOKEN/);
});

test("a link can't send people to another site", async () => {
  const browser = new Browser();
  const res = await browser.request("/api/auth/sign-in/magic-link", {
    method: "POST",
    json: { email: "phish@example.com", callbackURL: "https://evil.example/steal" },
  });
  assert.equal(res.status, 403);
});

test("an imported Supabase user keeps their id, gets verified, and no second user appears", async () => {
  const id = "0b9f2a4e-1c3d-4e5f-8a7b-6c5d4e3f2a1b";
  const created = "2025-03-01T10:00:00.000Z";
  await db.prepare('INSERT INTO "user" (id, name, email, emailVerified, image, createdAt, updatedAt, signupProvider) VALUES (?, ?, ?, 0, NULL, ?, ?, ?)')
    .bind(id, "Old User", "old@example.com", created, created, "google").run();
  await db.prepare("INSERT INTO profiles (id, email, full_name) VALUES (?, ?, ?)").bind(id, "old@example.com", "Old User").run();

  const browser = new Browser();
  const { response } = await browser.signInWithLink("OLD@example.com");
  assert.equal(response.status, 302);
  const users = await all('SELECT id, emailVerified, signupProvider, createdAt FROM "user" WHERE email = ?', "old@example.com");
  assert.deepEqual(users, [{ id, emailVerified: 1, signupProvider: "google", createdAt: created }]);
  assert.equal((await browser.session()).id, id);
  assert.equal((await one("SELECT full_name FROM profiles WHERE id = ?", id)).full_name, "Old User");
});

test("signed-in user's database access: own rows only; signed-out client refused", async () => {
  const browser = new Browser();
  await browser.signInWithLink("rls@example.com");
  const me = await browser.session();
  const other = (await one("SELECT id FROM profiles WHERE email = ?", "old@example.com")).id;

  const mine = lib.d1UserClient(me.id, db);
  const own = await mine.from("profiles").select("id, email").eq("id", me.id).maybeSingle();
  assert.deepEqual(own.data, { id: me.id, email: "rls@example.com" });
  const theirs = await mine.from("profiles").select("id").eq("id", other);
  assert.deepEqual(theirs.data, []);

  const anonymous = lib.d1UserClient(null, db);
  const refused = await anonymous.from("profiles").select("id");
  assert.equal(refused.error?.code, "42501");
  assert.equal(refused.status, 401);
  const rpc = await anonymous.rpc("recompute_scheduled_post_status", { p_scheduled_post_id: me.id });
  assert.equal(rpc.error?.code, "42501");

  const service = await lib.d1ServiceClient(db).from("profiles").select("id").eq("id", other).single();
  assert.equal(service.data.id, other);
});

test("get-session keeps the hint in step; sign-out ends the session and clears it", async () => {
  const browser = new Browser();
  await browser.signInWithLink("out@example.com");
  browser.jar.delete("cv_signed_in");
  const check = await browser.request("/api/auth/get-session");
  assert.equal(cookiesOf(check).get("cv_signed_in")?.value, "1");

  const userId = (await browser.session()).id;
  assert.equal((await all('SELECT id FROM "session" WHERE userId = ?', userId)).length, 1);
  const out = await browser.request("/api/auth/sign-out", { method: "POST", json: {} });
  assert.equal(out.status, 200);
  assert.ok(cookiesOf(out).get("cv_signed_in").attrs.includes("max-age=0"));
  assert.equal((await all('SELECT id FROM "session" WHERE userId = ?', userId)).length, 0);
  assert.equal(await browser.session(), null);

  // A stale hint on a signed-out browser is cleared by the next session check.
  const stale = new Browser();
  stale.jar.set("cv_signed_in", "1");
  const res = await stale.request("/api/auth/get-session");
  assert.ok(cookiesOf(res).get("cv_signed_in").attrs.includes("max-age=0"));
});

test("deleting a user removes their sessions and profile (foreign keys)", async () => {
  const browser = new Browser();
  await browser.signInWithLink("gone@example.com");
  const id = (await browser.session()).id;
  await db.prepare('DELETE FROM "user" WHERE id = ?').bind(id).run();
  assert.equal(await one("SELECT id FROM profiles WHERE id = ?", id), null);
  assert.equal(await one('SELECT id FROM "session" WHERE userId = ?', id), null);
  // The signed 5-minute session cookie still answers until it expires (Supabase's tokens were
  // checked locally for up to an hour); a lookup that skips it finds nothing.
  const fresh = await browser.request("/api/auth/get-session?disableCookieCache=true");
  assert.equal(await fresh.json(), null);
});

test("Google sign-up is recorded as provider google; Google links to the same email account", async () => {
  const options = lib.authOptions({ database: db, baseURL: BASE, secret: SECRET, sendMagicLink: async () => {} });
  const before = options.databaseHooks.user.create.before;
  const google = await before({ email: "g@example.com" }, { path: "/callback/google" });
  assert.equal(google.data.signupProvider, "google");
  const link = await before({ email: "m@example.com" }, { path: "/magic-link/verify" });
  assert.equal(link.data.signupProvider, "email");
  assert.deepEqual(options.account.accountLinking, { enabled: true, trustedProviders: ["google"] });
  assert.equal(options.advanced.database.generateId, "uuid");
});

test("on https, cookies are Secure (and the session cookie __Secure- prefixed)", async () => {
  const secure = lib.createAuth({ database: db, baseURL: "https://creatvid.com", secret: SECRET, sendMagicLink: async (m) => sent.push(m) });
  const ask = await secure.handler(new Request("https://creatvid.com/api/auth/sign-in/magic-link", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://creatvid.com" },
    body: JSON.stringify({ email: "secure@example.com", callbackURL: CALLBACK }),
  }));
  assert.equal(ask.status, 200);
  const res = await secure.handler(new Request(sent.at(-1).url));
  const cookies = cookiesOf(res);
  assert.ok(cookies.get("__Secure-better-auth.session_token").attrs.includes("secure"));
  assert.ok(cookies.get("cv_signed_in").attrs.includes("secure"));
});

test("the same person maps to the same AuthUser from Supabase and from Better Auth", async () => {
  const id = "0b9f2a4e-1c3d-4e5f-8a7b-6c5d4e3f2a1b";
  const fromSupabase = lib.fromSupabaseUser({
    id, email: "a@example.com", email_confirmed_at: "2025-03-01T10:00:00Z", created_at: "2025-03-01T10:00:00.000Z",
    app_metadata: { provider: "google" }, user_metadata: { full_name: " Ana ", picture: "https://img/a.png" },
  });
  const fromBetterAuth = lib.fromBetterAuthUser({
    id, email: "a@example.com", emailVerified: true, createdAt: new Date("2025-03-01T10:00:00Z"),
    signupProvider: "google", name: "Ana", image: "https://img/a.png",
  });
  assert.deepEqual(fromBetterAuth, fromSupabase);
  assert.equal(lib.fromSupabaseUser({ id, app_metadata: {}, user_metadata: {} }).emailVerified, false);
});

test("sign-in email: sender, both bodies, escaped link; no binding = console in dev, error in prod", async () => {
  const messages = [];
  const url = 'https://creatvid.com/api/auth/magic-link/verify?token=a&b="<x>';
  await lib.sendMagicLinkEmail({ send: async (m) => messages.push(m) }, { email: "to@example.com", url });
  const [m] = messages;
  assert.deepEqual(m.from, { email: "no-reply@creatvid.com", name: "CreatVid" });
  assert.equal(m.to, "to@example.com");
  assert.match(m.subject, /sign-in link/);
  assert.ok(m.text.includes(url));
  assert.ok(m.html.includes("token=a&amp;b=&quot;&lt;x&gt;"));
  assert.ok(!m.html.includes('"<x>'));

  await lib.sendMagicLinkEmail({ send: async (x) => messages.push(x) }, { email: "to@example.com", url, from: "hi@creatvid.com" });
  assert.equal(messages[1].from.email, "hi@creatvid.com");

  const env = process.env.NODE_ENV;
  const logs = [];
  const info = console.info;
  console.info = (line) => logs.push(line);
  try {
    process.env.NODE_ENV = "development";
    await lib.sendMagicLinkEmail(undefined, { email: "dev@example.com", url: "http://localhost:3000/x" });
    assert.match(logs[0], /dev@example.com: http:\/\/localhost:3000\/x/);
    process.env.NODE_ENV = "production";
    await assert.rejects(lib.sendMagicLinkEmail(undefined, { email: "p@example.com", url }), /EMAIL binding is missing/);
  } finally {
    console.info = info;
    process.env.NODE_ENV = env;
  }
});

test("db/migrations/0003_auth.sql: app tables point at the real user table", async () => {
  const fk = await all("PRAGMA foreign_key_list(profiles)");
  assert.ok(fk.some((k) => k.table === "user" && k.to === "id"));
  await assert.rejects(db.prepare("INSERT INTO profiles (id, email) VALUES (?, ?)").bind(crypto.randomUUID(), "x@example.com").run(), /FOREIGN KEY/);
  const columns = (await all('PRAGMA table_info("user")')).map((c) => c.name);
  assert.deepEqual(columns, ["id", "name", "email", "emailVerified", "image", "createdAt", "updatedAt", "signupProvider"]);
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
console.log(`d1-auth: ${cases.length - failed}/${cases.length} passed`);
if (failed) process.exit(1);

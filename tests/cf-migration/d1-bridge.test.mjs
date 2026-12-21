// Phase 5b: the session bridge. Better Auth on a local D1 (migrations 0001–0003), and a small fake
// Supabase Auth server on localhost, so the real @supabase/ssr code reads the cookies, refreshes
// expired tokens and asks "who is this?" exactly as it would against Supabase. Offline.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import { createLocalD1 } from "./d1-local.mjs";

const lib = await loadScriptModule("tests/cf-migration/auth-entry.ts");
const local = await createLocalD1({ withAuth: true });
const db = local.db;
const BASE = "http://localhost:3000";
const SECRET = "test-secret-not-real-0123456789abcdefghij";
const HOUR = 3_600_000;

// ---- fake Supabase Auth ----

const accessTokens = new Map(); // token -> user
const refreshTokens = new Map(); // token -> user
const calls = [];
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const jwt = (user, exp) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, email: user.email, exp, role: "authenticated" })}.sig`;
const supabaseUser = (id, email, extra = {}) => ({ id, aud: "authenticated", role: "authenticated", email, email_confirmed_at: "2025-01-01T00:00:00Z", app_metadata: { provider: "email" }, user_metadata: {}, created_at: "2025-01-01T00:00:00Z", ...extra });

const server = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const url = new URL(req.url, "http://x");
    calls.push(`${req.method} ${url.pathname}${url.search}`);
    const send = (status, json) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(json));
    };
    if (req.method === "GET" && url.pathname === "/auth/v1/user") {
      const token = (req.headers.authorization ?? "").replace(/^Bearer /, "");
      const user = accessTokens.get(token);
      return user ? send(200, user) : send(403, { code: 403, error_code: "bad_jwt", msg: "invalid JWT" });
    }
    if (req.method === "POST" && url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "refresh_token") {
      const user = refreshTokens.get(JSON.parse(body || "{}").refresh_token);
      if (!user) return send(400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token: Refresh Token Not Found" });
      return send(200, issue(user));
    }
    send(404, { msg: "not found" });
  });
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const SUPABASE_URL = `http://127.0.0.1:${server.address().port}`;
const COOKIE = "sb-127-auth-token"; // sb-<first label of the Supabase host>-auth-token

/** A Supabase session, as Supabase Auth would issue it. */
function issue(user, { expired = false } = {}) {
  const expiresAt = Math.floor(Date.now() / 1000) + (expired ? -600 : 3600);
  const session = { access_token: jwt(user, expiresAt), refresh_token: `r-${crypto.randomUUID()}`, token_type: "bearer", expires_in: 3600, expires_at: expiresAt, user };
  if (!expired) accessTokens.set(session.access_token, user);
  refreshTokens.set(session.refresh_token, user);
  return session;
}

/** The browser cookie(s) @supabase/ssr writes for a session: base64-<json>, split past 3180 chars. */
function supabaseCookies(session) {
  const value = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
  if (value.length <= 3180) return [[COOKIE, value]];
  const chunks = [];
  for (let i = 0; i * 3180 < value.length; i++) chunks.push([`${COOKIE}.${i}`, value.slice(i * 3180, (i + 1) * 3180)]);
  return chunks;
}

// ---- Better Auth with the bridge ----

let until = new Date(Date.now() + 30 * 24 * HOUR);
const makeAuth = () => lib.createAuth({ database: db, baseURL: BASE, secret: SECRET, sendMagicLink: async () => {}, supabaseBridge: null });
// `until` is read per request, so tests can close the window.
const auth = lib.createAuth({
  database: db, baseURL: BASE, secret: SECRET, sendMagicLink: async () => {},
  supabaseBridge: { get until() { return until; }, verify: lib.supabaseSessionVerifier(SUPABASE_URL, "anon-key") },
});

function cookiesOf(response) {
  const out = new Map();
  for (const line of response.headers.getSetCookie()) {
    const [pair, ...attrs] = line.split(";").map((p) => p.trim());
    const i = pair.indexOf("=");
    out.set(pair.slice(0, i), { value: pair.slice(i + 1), attrs: attrs.map((a) => a.toLowerCase()) });
  }
  return out;
}
const cleared = (cookies, name) => cookies.get(name)?.attrs.includes("max-age=0");

async function bridge(cookiePairs, { method = "POST", next, using = auth } = {}) {
  const url = new URL("/api/auth/supabase-bridge", BASE);
  if (next) url.searchParams.set("next", next);
  const headers = { origin: BASE, cookie: cookiePairs.map(([k, v]) => `${k}=${v}`).join("; ") };
  return using.handler(new Request(url, { method, headers }));
}
async function sessionUser(response) {
  const token = cookiesOf(response).get("better-auth.session_token")?.value;
  if (!token) return null;
  const res = await auth.handler(new Request(`${BASE}/api/auth/get-session?disableCookieCache=true`, { headers: { cookie: `better-auth.session_token=${token}` } }));
  return (await res.json())?.user ?? null;
}

async function importedUser(email) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db.prepare('INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt, signupProvider) VALUES (?, ?, ?, 1, ?, ?, ?)').bind(id, "", email, now, now, "email").run();
  return { id, email };
}

const cases = [];
const test = (name, run) => cases.push({ name, run });

test("a valid Supabase session becomes a Better Auth session for the same user; old cookies removed", async () => {
  const user = await importedUser("bridge@example.com");
  calls.length = 0;
  const res = await bridge(supabaseCookies(issue(supabaseUser(user.id, user.email))));
  assert.deepEqual(await res.json(), { result: "bridged" });
  const cookies = cookiesOf(res);
  assert.ok(cookies.get("better-auth.session_token").attrs.includes("httponly"));
  assert.equal(cookies.get("cv_signed_in")?.value, "1");
  assert.ok(cleared(cookies, COOKIE));
  assert.ok(cookies.get("cv_bridge_tried").attrs.includes("max-age=600"));
  assert.equal((await sessionUser(res)).id, user.id);
  assert.deepEqual(calls, ["GET /auth/v1/user"], "checked with Supabase Auth, once");
});

test("an expired access token is refreshed with the refresh token, then bridged", async () => {
  const user = await importedUser("expired@example.com");
  calls.length = 0;
  const res = await bridge(supabaseCookies(issue(supabaseUser(user.id, user.email), { expired: true })));
  assert.deepEqual(await res.json(), { result: "bridged" });
  assert.deepEqual(calls, ["GET /auth/v1/user", "POST /auth/v1/token?grant_type=refresh_token"]);
  assert.equal((await sessionUser(res)).id, user.id);
});

test("a big session split into .0/.1 cookies is read whole, and every chunk is removed", async () => {
  const user = await importedUser("chunky@example.com");
  const cookiePairs = supabaseCookies(issue(supabaseUser(user.id, user.email, { user_metadata: { bio: "x".repeat(5000) } })));
  assert.ok(cookiePairs.length >= 2);
  const res = await bridge(cookiePairs);
  assert.deepEqual(await res.json(), { result: "bridged" });
  for (const [name] of cookiePairs) assert.ok(cleared(cookiesOf(res), name), name);
});

test("forged, revoked or expired-and-unrefreshable sessions are refused, and the old cookies dropped", async () => {
  const user = await importedUser("forged@example.com");
  const fake = { access_token: jwt({ id: user.id, email: user.email }, Math.floor(Date.now() / 1000) + 3600), refresh_token: "r-nope", expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: "bearer", user: supabaseUser(user.id, user.email) };
  for (const session of [fake, { ...fake, expires_at: Math.floor(Date.now() / 1000) - 600 }]) {
    const res = await bridge(supabaseCookies(session));
    assert.deepEqual(await res.json(), { result: "invalid" });
    assert.equal(cookiesOf(res).has("better-auth.session_token"), false);
    assert.ok(cleared(cookiesOf(res), COOKIE));
  }
  for (const value of ["base64-not-json", "base64-%%%", "base64-" + Buffer.from([0xff, 0xfe]).toString("base64url"), "%7B%7D", "null"]) {
    calls.length = 0;
    const garbage = await bridge([[COOKIE, value]]);
    assert.deepEqual(await garbage.json(), { result: "invalid" }, value);
    assert.deepEqual(calls, [], "malformed cookies never reach Supabase");
  }
  // Supabase also wrote plain (URL-encoded JSON) cookies in older versions.
  const plain = await importedUser("plain@example.com");
  const old = await bridge([[COOKIE, encodeURIComponent(JSON.stringify(issue(supabaseUser(plain.id, plain.email))))]]);
  assert.deepEqual(await old.json(), { result: "bridged" });
});

test("a Supabase user missing from D1, or with a different email there, is not signed in", async () => {
  const missing = await bridge(supabaseCookies(issue(supabaseUser(crypto.randomUUID(), "ghost@example.com"))));
  assert.deepEqual(await missing.json(), { result: "unknown_user" });
  const user = await importedUser("mine@example.com");
  const other = await bridge(supabaseCookies(issue(supabaseUser(user.id, "someone-else@example.com"))));
  assert.deepEqual(await other.json(), { result: "email_mismatch" });
  assert.equal(cookiesOf(other).has("better-auth.session_token"), false);
  const sameButCase = await bridge(supabaseCookies(issue(supabaseUser(user.id, "Mine@Example.com"))));
  assert.deepEqual(await sameButCase.json(), { result: "bridged" });
});

test("after the window: no Supabase call, no session, old cookies dropped", async () => {
  const user = await importedUser("late@example.com");
  const saved = until;
  until = new Date(Date.now() - 1000);
  try {
    calls.length = 0;
    const res = await bridge(supabaseCookies(issue(supabaseUser(user.id, user.email))));
    assert.deepEqual(await res.json(), { result: "window_closed" });
    assert.deepEqual(calls, []);
    assert.ok(cleared(cookiesOf(res), COOKIE));
  } finally {
    until = saved;
  }
});

test("already signed in to Better Auth: nothing to do, old cookies dropped", async () => {
  const user = await importedUser("both@example.com");
  const first = await bridge(supabaseCookies(issue(supabaseUser(user.id, user.email))));
  const token = cookiesOf(first).get("better-auth.session_token").value;
  calls.length = 0;
  const again = await bridge([...supabaseCookies(issue(supabaseUser(user.id, user.email))), ["better-auth.session_token", token]]);
  assert.deepEqual(await again.json(), { result: "already_signed_in" });
  assert.deepEqual(calls, []);
});

test("GET (from the middleware) returns to the page asked for; only same-site pages", async () => {
  const user = await importedUser("pages@example.com");
  const res = await bridge(supabaseCookies(issue(supabaseUser(user.id, user.email))), { method: "GET", next: "/dashboard/billing?tab=1" });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), "/dashboard/billing?tab=1");
  assert.equal((await sessionUser(res)).id, user.id);
  const evil = await bridge([], { method: "GET", next: "https://evil.example/x" });
  assert.equal(evil.headers.get("location"), "/dashboard");
  const none = await bridge([], { method: "POST" });
  assert.deepEqual(await none.json(), { result: "no_supabase_session" });
});

test("without bridge settings the endpoint doesn't exist", async () => {
  const res = await bridge([[COOKIE, "x"]], { using: makeAuth() });
  assert.equal(res.status, 404);
});

test("cookie names: auth token, chunks and PKCE verifier; nothing else", () => {
  const header = "sb-abc-auth-token=1; sb-abc-auth-token.0=a; sb-abc-auth-token.1=b; sb-abc-auth-token-code-verifier=v; sb-abc-other=1; cv_signed_in=1; x=sb-abc-auth-token";
  assert.deepEqual(lib.supabaseCookieNames(header), ["sb-abc-auth-token", "sb-abc-auth-token.0", "sb-abc-auth-token.1", "sb-abc-auth-token-code-verifier"]);
  assert.equal(lib.hasSupabaseCookies("cv_signed_in=1"), false);
  assert.equal(lib.shouldTryBridge("sb-abc-auth-token=1"), true);
  assert.equal(lib.shouldTryBridge("sb-abc-auth-token=1; cv_bridge_tried=1"), false, "no second redirect");
  assert.equal(lib.shouldTryBridge("cv_signed_in=1"), false);
  assert.equal(lib.bridgeOpen(null), false);
  assert.equal(lib.bridgeOpen(new Date("invalid")), false);
  assert.equal(lib.bridgeOpen(new Date(Date.now() + 1000)), true);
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
server.close();
await local.dispose();
console.log(`d1-bridge: ${cases.length - failed}/${cases.length} passed`);
if (failed) process.exit(1);

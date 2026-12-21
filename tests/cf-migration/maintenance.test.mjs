// Cutover maintenance switch (lib/maintenance.ts, middleware.ts, the two scheduler crons). Offline.
import assert from "node:assert/strict";
import test from "node:test";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const lib = await loadScriptModule("lib/maintenance.ts");
const TOKEN = "a-very-long-bypass-token-0123456789";
const on = { mode: "1", bypassToken: TOKEN };
const decide = (method, path, extra = {}, settings = on) => lib.maintenanceDecision({ method, path, ...extra }, settings).kind;

test("off (unset, empty, 0, false): everything passes", () => {
  for (const mode of [undefined, null, "", "0", "false", "off"]) {
    assert.equal(decide("POST", "/api/billing/webhook", {}, { mode, bypassToken: TOKEN }), "pass", String(mode));
    assert.equal(decide("GET", "/dashboard", {}, { mode, bypassToken: TOKEN }), "pass");
  }
});

test("on: writes and signed-in pages are paused; public pages and in-flight video work are not", () => {
  assert.equal(decide("POST", "/api/billing/webhook"), "api", "Dodo webhooks get 503 and retry later");
  assert.equal(decide("POST", "/api/billing/subscribe"), "api");
  assert.equal(decide("GET", "/api/billing/credits"), "api");
  assert.equal(decide("GET", "/api/social/youtube/callback"), "api");
  assert.equal(decide("POST", "/api/auth/sign-in/magic-link"), "api");
  assert.equal(decide("POST", "/pricing"), "api", "server actions on any page");
  assert.equal(decide("GET", "/dashboard"), "page");
  assert.equal(decide("GET", "/dashboard/create/faceless"), "page");
  assert.equal(decide("GET", "/auth/callback"), "page");
  assert.equal(decide("GET", "/"), "pass");
  assert.equal(decide("GET", "/videos/horror"), "pass");
  assert.equal(decide("GET", "/dashboardx"), "pass");
  assert.equal(decide("POST", "/api/inngest"), "pass", "running videos can finish");
  assert.equal(decide("PUT", "/api/inngest"), "pass");
});

test("bypass: only the exact token (24+ characters) works", () => {
  assert.equal(decide("GET", "/dashboard", { bypassParam: TOKEN }), "set-bypass");
  assert.equal(decide("POST", "/api/billing/subscribe", { bypassCookie: TOKEN }), "pass");
  assert.equal(decide("GET", "/dashboard", { bypassCookie: `${TOKEN}x` }), "page");
  assert.equal(decide("GET", "/dashboard", { bypassCookie: "" }), "page");
  const short = { mode: "1", bypassToken: "short" };
  assert.equal(decide("GET", "/dashboard", { bypassCookie: "short" }, short), "page", "a short token never bypasses");
  assert.equal(decide("GET", "/dashboard", { bypassCookie: undefined }, { mode: "1", bypassToken: undefined }), "page");
});

test("the maintenance page is self-contained and not indexed", () => {
  const html = lib.maintenanceHtml();
  assert.match(html, /noindex/);
  assert.match(html, /Back in/);
  assert.doesNotMatch(html, /<script|src=|href=/);
});

test("middleware: 503 page, 503 JSON with Retry-After, bypass cookie, normal requests untouched", async () => {
  const { NextRequest } = await import("next/server.js");
  const { middleware } = await loadScriptModule("middleware.ts");
  const run = (url, init) => middleware(new NextRequest(new URL(url, "https://creatvid.com"), init));
  process.env.MAINTENANCE_MODE = "1";
  process.env.MAINTENANCE_BYPASS_TOKEN = TOKEN;
  try {
    const page = await run("/dashboard");
    assert.equal(page.status, 503);
    assert.match(await page.text(), /Back in/);
    assert.equal(page.headers.get("retry-after"), "600");

    const webhook = await run("/api/billing/webhook", { method: "POST", body: "{}" });
    assert.equal(webhook.status, 503);
    assert.equal((await webhook.json()).maintenance, true);

    const bypass = await run(`/dashboard?maintenance_bypass=${TOKEN}`);
    assert.equal(bypass.status, 307);
    assert.equal(new URL(bypass.headers.get("location")).search, "");
    const cookie = bypass.headers.get("set-cookie");
    assert.match(cookie, new RegExp(`cv_maintenance_bypass=${TOKEN}`));
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /Secure/i);

    const home = await run("/");
    assert.notEqual(home.status, 503, "public pages stay up");
  } finally {
    delete process.env.MAINTENANCE_MODE;
    delete process.env.MAINTENANCE_BYPASS_TOKEN;
  }
  const normal = await run("/");
  assert.notEqual(normal.status, 503);
});

test("credit scheduler: paused (no database touched) while MAINTENANCE_MODE is set", async () => {
  const worker = (await loadScriptModule("workers/credit-scheduler.ts")).default;
  // No secrets and no D1: it would throw if it touched the database.
  await worker.scheduled({ scheduledTime: Date.now() }, { MAINTENANCE_MODE: "1" });
  await assert.rejects(worker.scheduled({ scheduledTime: Date.now() }, {}), /Supabase secrets are missing/);
});

test("social scheduler: cron hands out nothing while MAINTENANCE_MODE is set", async () => {
  const worker = (await loadScriptModule("workers/social-scheduler.ts")).default;
  const waits = [];
  await worker.scheduled({ scheduledTime: Date.UTC(2026, 0, 1, 10, 0) }, { MAINTENANCE_MODE: "true" }, { waitUntil: (p) => waits.push(p) });
  assert.equal(waits.length, 0, "no dispatch, no YouTube recheck");
});

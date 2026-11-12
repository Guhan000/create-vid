// Checks workers/page-cache.ts: which requests are cached, what is stored,
// and that a new deploy version never serves the previous build's HTML.
// Run: node tests/tooling/page-cache.test.mjs
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const out = join(mkdtempSync(join(tmpdir(), "page-cache-")), "page-cache.mjs");
const result = await build({ entryPoints: ["workers/page-cache.ts"], bundle: true, format: "esm", platform: "neutral", write: false });
writeFileSync(out, result.outputFiles[0].text);
const { isCacheablePageRequest, withPageCache } = await import(pathToFileURL(out).href);

// In-memory stand-in for caches.default.
const store = new Map();
globalThis.caches = {
  default: {
    match: async (req) => store.get(req.url)?.clone(),
    put: async (req, res) => void store.set(req.url, res),
  },
};

const pending = [];
const ctx = { waitUntil: (p) => pending.push(p) };
const env = (id) => ({ CF_VERSION_METADATA: { id } });
const page = (headers = {}, status = 200) =>
  new Response("<html>page</html>", {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "x-nextjs-prerender": "1", "cache-control": "s-maxage=31536000", ...headers },
  });

async function run(url, envValue, origin, init) {
  let calls = 0;
  const res = await withPageCache(new Request(url, init), envValue, ctx, async () => {
    calls += 1;
    return origin();
  });
  await Promise.all(pending.splice(0));
  return { res, calls };
}

// Which requests qualify.
assert.equal(isCacheablePageRequest(new Request("https://creatvid.com/tools/hook-generator")), true);
assert.equal(isCacheablePageRequest(new Request("https://creatvid.com/dashboard")), false);
assert.equal(isCacheablePageRequest(new Request("https://creatvid.com/dashboard/create/faceless")), false);
assert.equal(isCacheablePageRequest(new Request("https://creatvid.com/api/tools/hooks")), false);
assert.equal(isCacheablePageRequest(new Request("https://creatvid.com/ingest/e")), false);
assert.equal(isCacheablePageRequest(new Request("https://creatvid.com/blog", { headers: { RSC: "1" } })), false);
assert.equal(isCacheablePageRequest(new Request("https://creatvid.com/blog?_rsc=abc")), false);
assert.equal(isCacheablePageRequest(new Request("https://creatvid.com/blog", { method: "POST" })), false);

// Miss, then hit; the query string shares the entry; visitor keeps Next's headers.
let r = await run("https://creatvid.com/tools/hook-generator", env("v1"), () => page());
assert.equal(r.calls, 1);
assert.equal(r.res.headers.get("x-edge-cache"), "MISS");
assert.equal(r.res.headers.get("cache-control"), "s-maxage=31536000");
// Server-Timing for the page_load_timing event: first request in the isolate is cold.
assert.equal(r.res.headers.get("server-timing"), 'edge;desc="MISS", isolate;desc="cold"');
assert.equal(store.get([...store.keys()][0]).headers.get("server-timing"), null, "stored copy has no per-request timing");
r = await run("https://creatvid.com/tools/hook-generator?utm_source=reddit", env("v1"), () => page());
assert.equal(r.calls, 0);
assert.equal(r.res.headers.get("x-edge-cache"), "HIT");
assert.equal(r.res.headers.get("server-timing"), 'edge;desc="HIT", isolate;desc="warm"');
assert.equal(await r.res.text(), "<html>page</html>");

// A new deploy version misses instead of serving the old build's page.
r = await run("https://creatvid.com/tools/hook-generator", env("v2"), () => page());
assert.equal(r.calls, 1);

// Not stored: dynamic pages, errors, cookies, non-HTML, missing version.
for (const origin of [
  () => page({ "x-nextjs-prerender": "" }),
  () => page({}, 404),
  () => page({ "set-cookie": "a=b" }),
  () => page({ "content-type": "application/json" }),
]) {
  store.clear();
  await run("https://creatvid.com/blog", env("v1"), origin);
  assert.equal(store.size, 0);
}
store.clear();
r = await run("https://creatvid.com/blog", {}, () => page());
assert.equal(store.size, 0);
assert.equal(r.res.headers.get("x-edge-cache"), null);

console.log("page-cache: all checks passed");

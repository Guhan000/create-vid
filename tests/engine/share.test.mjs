// Studio R4 · W1–W3, the public watch pages and sharing on an in-memory D1:
// only shared rows are read, by slug; the page data holds no private fields;
// the middleware lets only the watch paths through; sharing on and off,
// slugs, and the "Make one like this" prefill.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = "false";
process.env.WRANGLER_SEND_METRICS = "false";
process.env.R2_PUBLIC_BASE_URL = "https://media.example.test";
const proxy = await getPlatformProxy({ configPath: "wrangler.studio-test.jsonc", persist: false, envFiles: [] });

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

const SH = await loadScriptModule("lib/studio/share.ts");
const WP = await loadScriptModule("lib/studio/watch-path.ts");

const SECRET = "A secret idea about a lighthouse keeper";
const EMAIL_DOMAIN = "@private.example.test";

await test("slugs are 10 characters of base62, random", () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const s = SH.newShareSlug();
    assert.match(s, /^[0-9A-Za-z]{10}$/);
    seen.add(s);
  }
  assert.equal(seen.size, 200);
  // Bytes 248..255 are skipped so each character is equally likely.
  let calls = 0;
  const s = SH.newShareSlug((n) => { calls++; return new Uint8Array(n).fill(calls === 1 ? 255 : 63); });
  assert.equal(s, "1111111111");
});

await test("the middleware lets the watch paths through and nothing else", () => {
  for (const p of ["/v/AbCdEf1234", "/s/AbCdEf1234", "/v/AbCdEf1234/remix", "/s/0123456789/remix", "/v/AbCdEf1234/"]) assert.equal(WP.isWatchPath(p), true, p);
  for (const p of ["/v", "/v/", "/s", "/v/short", "/v/AbCdEf12345", "/v/AbCdEf1234/edit", "/v/AbCdEf-234", "/vx/AbCdEf1234", "/studio/AbCdEf1234", "/api/v/AbCdEf1234", "/home", "/settings", "/series/AbCdEf1234", "/library", "/s/AbCdEf1234/remix/x"]) assert.equal(WP.isWatchPath(p), false, p);
  const mw = readFileSync("middleware.ts", "utf8");
  assert.match(mw, /if \(isWatchPath\(request\.nextUrl\.pathname\)\) return NextResponse\.next/);
});

try {
  const d1 = proxy.env.DB;
  for (const file of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await d1.prepare(stmt).run();
  }
  const run = (sql, ...a) => d1.prepare(sql).bind(...a).run();
  let n = 0;
  async function newUser() {
    const id = crypto.randomUUID();
    await run("insert into user (id, email) values (?, ?)", id, `owner${++n}${EMAIL_DOMAIN}`);
    await run("insert into credit_accounts (user_id, balance) values (?, ?)", id, 4321);
    return id;
  }
  async function project(U, { format = "clip", title = "", styleLock = {} } = {}) {
    const id = crypto.randomUUID();
    await run("insert into studio_projects (id, user_id, format, title, style_lock) values (?, ?, ?, ?, ?)", id, U, format, title, JSON.stringify(styleLock));
    return id;
  }
  async function episode(U, P, { number = 1, title = "Night Shift", output = true, input = SECRET, over = {} } = {}) {
    const id = crypto.randomUUID();
    const o = { tier: "better", look: "cinematic", aspect: "9:16", caption_style: "word-pop", target_seconds: 30, input_mode: "idea", ...over };
    await run(
      "insert into studio_episodes (id, user_id, project_id, number, title, input, input_mode, target_seconds, tier, look, aspect, caption_style, status, estimate_credits) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready', 777)",
      id, U, P, number, title, input, o.input_mode, o.target_seconds, o.tier, o.look, o.aspect, o.caption_style,
    );
    if (output) await run("insert into renders (id, user_id, episode_id, kind, status, r2_key, credits_charged, finished_at) values (?, ?, ?, 'episode', 'succeeded', ?, 99, ?)", crypto.randomUUID(), U, id, `studio/${U}/episodes/${id}/out.mp4`, new Date().toISOString());
    return id;
  }
  const share = (table, id, slug, shared = 1) => run(`update ${table} set share_slug = ?, shared = ? where id = ?`, slug, shared, id);

  await test("an unknown, malformed or unshared slug reads as nothing (404)", async () => {
    const U = await newUser();
    const ep = await episode(U, await project(U));
    assert.equal(await SH.sharedVideo(d1, "Zz00000000"), null);
    assert.equal(await SH.sharedVideo(d1, "short"), null);
    assert.equal(await SH.sharedVideo(d1, "x' OR 1=1 --"), null);
    await share("studio_episodes", ep, "Unshared01", 0);
    assert.equal(await SH.sharedVideo(d1, "Unshared01"), null);
    assert.equal(await SH.remixSeed(d1, "Unshared01"), null);
  });

  await test("a shared video with no finished video yet reads as nothing", async () => {
    const U = await newUser();
    const ep = await episode(U, await project(U), { output: false });
    await share("studio_episodes", ep, "NoOutput01");
    assert.equal(await SH.sharedVideo(d1, "NoOutput01"), null);
  });

  await test("a shared video: the public fields only, and turning sharing off hides it", async () => {
    const U = await newUser();
    const ep = await episode(U, await project(U));
    await share("studio_episodes", ep, "Shared0001");
    const v = await SH.sharedVideo(d1, "Shared0001");
    assert.deepEqual(Object.keys(v).sort(), ["aspect", "poster", "series", "slug", "title", "videoUrl"]);
    assert.equal(v.title, "Night Shift");
    assert.equal(v.videoUrl, `https://media.example.test/studio/${U}/episodes/${ep}/out.mp4`);
    assert.match(v.poster, /\/cdn-cgi\/media\/mode=frame,time=1\.0s,width=720,fit=cover/);
    assert.match(SH.previewFor(v.videoUrl), /width=1200,height=630,fit=cover/);
    assert.equal(v.series, null);
    const json = JSON.stringify(v);
    for (const secret of [SECRET, EMAIL_DOMAIN, "4321", "777", "credits"]) assert.ok(!json.includes(secret), `leaks ${secret}`);
    await share("studio_episodes", ep, "Shared0001", 0);
    assert.equal(await SH.sharedVideo(d1, "Shared0001"), null);
  });

  await test("a series: shared episodes link to it only when the series is shared; its page lists finished episodes in order", async () => {
    const U = await newUser();
    const P = await project(U, { format: "series", title: "Dragon Bakery" });
    await episode(U, P, { number: 2, title: "The oven" });
    const e1 = await episode(U, P, { number: 1, title: "Flour" });
    await episode(U, P, { number: 3, title: "Not done", output: false });
    await share("studio_episodes", e1, "SeriesEp01");
    assert.equal((await SH.sharedVideo(d1, "SeriesEp01")).series, null);
    assert.equal(await SH.sharedSeries(d1, "Series0001"), null);
    await share("studio_projects", P, "Series0001");
    assert.deepEqual((await SH.sharedVideo(d1, "SeriesEp01")).series, { slug: "Series0001", title: "Dragon Bakery" });
    const s = await SH.sharedSeries(d1, "Series0001");
    assert.equal(s.title, "Dragon Bakery");
    assert.deepEqual(s.episodes.map((e) => [e.number, e.title]), [[1, "Flour"], [2, "The oven"]]);
    assert.deepEqual(Object.keys(s).sort(), ["aspect", "episodes", "slug", "title"]);
    assert.deepEqual(Object.keys(s.episodes[0]).sort(), ["number", "poster", "title", "videoUrl"]);
    const json = JSON.stringify(s);
    for (const secret of [SECRET, EMAIL_DOMAIN, "4321", "777"]) assert.ok(!json.includes(secret), `leaks ${secret}`);
    await share("studio_projects", P, "Series0001", 0);
    assert.equal(await SH.sharedSeries(d1, "Series0001"), null);
    assert.equal((await SH.sharedVideo(d1, "SeriesEp01")).series, null);
  });

  await test("a project that isn't a series has no series page", async () => {
    const U = await newUser();
    const P = await project(U);
    await episode(U, P);
    await share("studio_projects", P, "ClipProj01");
    assert.equal(await SH.sharedSeries(d1, "ClipProj01"), null);
  });
  await test("share controls: only a finished video, only the owner; the slug is made once and kept off and on", async () => {
    const U = await newUser();
    const P = await project(U);
    const draft = await episode(U, P, { number: 1, output: false });
    assert.deepEqual(await SH.setVideoShare(d1, U, draft, { shared: true }), { ok: false, error: "Finish the video first, then share it." });
    const ep = await episode(U, P, { number: 2 });
    assert.deepEqual(await SH.setVideoShare(d1, await newUser(), ep, { shared: true }), { ok: false, error: "Video not found." });
    const on = await SH.setVideoShare(d1, U, ep, { shared: true });
    assert.equal(on.ok, true);
    assert.match(on.share.slug, /^[0-9A-Za-z]{10}$/);
    assert.deepEqual(on.share, { slug: on.share.slug, shared: true, idea: false });
    assert.equal((await SH.sharedVideo(d1, on.share.slug)).title, "Night Shift");
    const idea = await SH.setVideoShare(d1, U, ep, { idea: true });
    assert.deepEqual(idea.share, { slug: on.share.slug, shared: true, idea: true });
    const off = await SH.setVideoShare(d1, U, ep, { shared: false });
    assert.deepEqual(off.share, { slug: on.share.slug, shared: false, idea: true });
    assert.equal(await SH.sharedVideo(d1, on.share.slug), null);
    const again = await SH.setVideoShare(d1, U, ep, { shared: true });
    assert.equal(again.share.slug, on.share.slug);
    // Turning sharing off on a never-shared video makes no slug.
    const other = await episode(U, P, { number: 3 });
    assert.deepEqual((await SH.setVideoShare(d1, U, other, { shared: false })).share, { slug: null, shared: false, idea: false });
    assert.deepEqual(await SH.videoShares(d1, U, [ep, other]), { [ep]: again.share, [other]: { slug: null, shared: false, idea: false } });
    assert.deepEqual(await SH.videoShares(d1, await newUser(), [ep]), {});
  });

  await test("a new slug skips one already used by a video or a series", async () => {
    const U = await newUser();
    const P = await project(U, { format: "series" });
    const a = await episode(U, P, { number: 1 });
    const b = await episode(U, P, { number: 2 });
    await share("studio_projects", P, "0000000000", 0);
    let call = 0;
    // First draw: all zeros (taken by the series), then all ones.
    const rnd = (n) => new Uint8Array(n).fill(call++ === 0 ? 0 : 1);
    assert.equal((await SH.setVideoShare(d1, U, a, { shared: true }, rnd)).share.slug, "1111111111");
    call = 0;
    assert.equal((await SH.setVideoShare(d1, U, b, { shared: true }, (n) => new Uint8Array(n).fill(call++ < 2 ? 1 : 2))).share.slug, "2222222222");
  });

  await test("series sharing: a series only, with a finished episode; the page goes away when turned off", async () => {
    const U = await newUser();
    const clip = await project(U);
    await episode(U, clip);
    assert.deepEqual(await SH.setSeriesShare(d1, U, clip, true), { ok: false, error: "Series not found." });
    const P = await project(U, { format: "series", title: "Grandma Heist" });
    const e1 = await episode(U, P, { number: 1, output: false });
    assert.deepEqual(await SH.setSeriesShare(d1, U, P, true), { ok: false, error: "Finish an episode first, then share the series." });
    await run("insert into renders (id, user_id, episode_id, kind, status, r2_key, finished_at) values (?, ?, ?, 'episode', 'succeeded', 'k/out.mp4', ?)", crypto.randomUUID(), U, e1, new Date().toISOString());
    assert.deepEqual(await SH.setSeriesShare(d1, await newUser(), P, true), { ok: false, error: "Series not found." });
    const on = await SH.setSeriesShare(d1, U, P, true);
    assert.equal(on.ok, true);
    assert.equal((await SH.sharedSeries(d1, on.share.slug)).title, "Grandma Heist");
    const off = await SH.setSeriesShare(d1, U, P, false);
    assert.equal(off.share.slug, on.share.slug);
    assert.equal(await SH.sharedSeries(d1, on.share.slug), null);
  });
} finally {
  await proxy.dispose();
}

if (failed) { console.error(`${failed} share test(s) failed`); process.exit(1); }
console.log("share tests passed");

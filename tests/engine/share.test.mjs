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

await test("remix links: /v and /s go to Home with the slug and a short cookie; a bad slug fills nothing", async () => {
  const { NextRequest } = await import("next/server.js");
  const RX = await loadScriptModule("app/v/_components/remix.ts");
  const res = RX.remixRedirect(new NextRequest("https://app.example.test/v/AbCdEf1234/remix?x=1"), "AbCdEf1234");
  assert.equal(res.status, 307);
  assert.equal(res.headers.get("location"), "https://app.example.test/home?from=AbCdEf1234");
  const cookie = res.headers.get("set-cookie");
  assert.match(cookie, /^cv_from=AbCdEf1234;/);
  assert.match(cookie, /Max-Age=3600/);
  assert.match(cookie, /Path=\//);
  assert.match(cookie, /SameSite=lax/i);
  assert.match(cookie, /Secure/);
  assert.doesNotMatch(cookie, /HttpOnly/i);
  const bad = RX.remixRedirect(new NextRequest("https://app.example.test/v/x/remix"), "x' OR 1=1");
  assert.equal(bad.headers.get("location"), "https://app.example.test/home");
  assert.equal(bad.headers.get("set-cookie"), null);
  for (const k of ["v", "s"]) {
    const route = readFileSync(`app/${k}/[slug]/remix/route.ts`, "utf8");
    assert.match(route, /export async function GET/);
    assert.match(route, /remixRedirect\(request, slug\)/);
  }
  // The pages link to them, and the middleware lets them through without sign-in.
  assert.match(readFileSync("app/v/[slug]/page.tsx", "utf8"), /href=\{`\/v\/\$\{slug\}\/remix`\}/);
  assert.match(readFileSync("app/s/[slug]/page.tsx", "utf8"), /href=\{`\/s\/\$\{slug\}\/remix`\}/);
  assert.equal(WP.isWatchPath("/v/AbCdEf1234/remix"), true);
  assert.equal(WP.isWatchPath("/home"), false);
});

await test("remixFrom: ?from= first, then the cookie; anything not a slug is ignored", () => {
  assert.equal(SH.remixFrom("AbCdEf1234", "Zz00000000"), "AbCdEf1234");
  assert.equal(SH.remixFrom(undefined, "Zz00000000"), "Zz00000000");
  assert.equal(SH.remixFrom(["AbCdEf1234", "x"], undefined), "AbCdEf1234");
  assert.equal(SH.remixFrom("../etc", "nope"), null);
  assert.equal(SH.remixFrom(undefined, undefined), null);
  assert.equal(SH.remixHome("AbCdEf1234"), "/home?from=AbCdEf1234");
  assert.equal(SH.REMIX_COOKIE, WP.REMIX_COOKIE);
});

await test("seedFrom: settings and preset come over, unknown values fall back, the idea only when shared", () => {
  const row = { input_mode: "script", input: "  NARRATOR: hello  ", share_idea: 0, target_seconds: 58, tier: "best", look: "anime", aspect: "16:9", caption_style: "phrase", format: "clip", style_lock: JSON.stringify({ format: "drama", music: false, visuals: "stills" }) };
  const seed = SH.seedFrom(row);
  assert.deepEqual(seed, { format: "drama", look: "anime", length: "60", aspect: "16:9", tier: "best", music: false, captionStyle: "phrase", visuals: "stills", preset: null, idea: null });
  assert.deepEqual(SH.seedFrom({ ...row, share_idea: 1 }).idea, { mode: "script", text: "NARRATOR: hello" });
  assert.equal(SH.seedFrom({ ...row, share_idea: 1, input: "   " }).idea, null);
  const junk = SH.seedFrom({ ...row, tier: "ultra", look: "x", aspect: "3:2", caption_style: "y", target_seconds: 400, style_lock: "not json" });
  assert.deepEqual([junk.tier, junk.look, junk.aspect, junk.captionStyle, junk.length, junk.format, junk.music, junk.visuals], ["better", "auto", "9:16", "auto", "long", "auto", true, "auto"]);
  assert.equal(SH.seedFrom({ ...row, target_seconds: 14 }).length, "15");
  assert.equal(SH.seedFrom({ ...row, target_seconds: 0 }).length, "30");
  // A series episode is remixed as an episode, never with its idea.
  const ep = SH.seedFrom({ ...row, share_idea: 1, format: "series" }, { series: true });
  assert.equal(ep.format, "episode");
  assert.equal(ep.idea, null);
});

await test("seedFrom keeps only a known preset's own chip picks", async () => {
  const PR = await loadScriptModule("lib/studio/presets.ts");
  const preset = PR.STUDIO_PRESETS.find((p) => p.inputs.some((i) => i.kind === "chips"));
  assert.ok(preset, "a preset with chips");
  const chip = preset.inputs.find((i) => i.kind === "chips");
  const pick = chip.options[chip.options.length - 1].id;
  const row = { input_mode: "idea", input: "x", share_idea: 0, target_seconds: 30, tier: "better", look: "auto", aspect: "9:16", caption_style: "auto", format: "clip", style_lock: JSON.stringify({ preset: { id: preset.id, choices: { [chip.id]: pick, photo: "studio/u1/uploads/face.jpg", consent: "true", bogus: "x" } } }) };
  const seed = SH.seedFrom(row);
  assert.equal(seed.preset.id, preset.id);
  assert.equal(seed.preset.choices[chip.id], pick);
  for (const k of Object.keys(seed.preset.choices)) assert.ok(preset.inputs.some((i) => i.kind === "chips" && i.id === k), `only chips: ${k}`);
  assert.ok(!JSON.stringify(seed).includes("face.jpg"));
  assert.equal(SH.seedFrom({ ...row, style_lock: JSON.stringify({ preset: { id: "no-such-preset", choices: {} } }) }).preset, null);
});

await test("seedForUser: a locked tier falls back to Better, a preset not on the shelf is dropped", () => {
  const seed = { format: "auto", look: "anime", length: "30", aspect: "9:16", tier: "best", music: true, captionStyle: "auto", visuals: "auto", preset: { id: "p1", choices: {} }, idea: null };
  assert.deepEqual(SH.seedForUser(seed, { tierOk: () => true, presets: ["p1"] }), seed);
  const out = SH.seedForUser(seed, { tierOk: (t) => t !== "best", presets: ["p2"] });
  assert.equal(out.tier, "better");
  assert.equal(out.preset, null);
  assert.equal(out.look, "anime");
});

try {
  const d1 = proxy.env.DB;
  for (const file of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await d1.prepare(stmt).run();
  }
  const run = (sql, ...a) => d1.prepare(sql).bind(...a).run();
  // Ids show up in video URLs; one with "777" or "4321" in it would read as a leak of the private numbers below.
  const uuid = () => {
    for (;;) {
      const id = crypto.randomUUID();
      if (!id.includes("777") && !id.includes("4321")) return id;
    }
  };
  let n = 0;
  async function newUser() {
    const id = uuid();
    await run("insert into user (id, email) values (?, ?)", id, `owner${++n}${EMAIL_DOMAIN}`);
    await run("insert into credit_accounts (user_id, balance) values (?, ?)", id, 4321);
    return id;
  }
  async function project(U, { format = "clip", title = "", styleLock = {} } = {}) {
    const id = uuid();
    await run("insert into studio_projects (id, user_id, format, title, style_lock) values (?, ?, ?, ?, ?)", id, U, format, title, JSON.stringify(styleLock));
    return id;
  }
  async function episode(U, P, { number = 1, title = "Night Shift", output = true, input = SECRET, over = {} } = {}) {
    const id = uuid();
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

  await test("remix prefill from the database: shared video, Share my idea, a shared series, and nothing once unshared", async () => {
    const U = await newUser();
    const P = await project(U, { styleLock: { format: "narrated", look: "noir" } });
    const ep = await episode(U, P, { over: { look: "noir", aspect: "1:1", target_seconds: 60, caption_style: "subtitles" } });
    assert.equal(await SH.remixSeed(d1, "Remix00001"), null);
    const on = await SH.setVideoShare(d1, U, ep, { shared: true });
    const seed = await SH.remixSeed(d1, on.share.slug);
    assert.deepEqual(seed, { format: "narrated", look: "noir", length: "60", aspect: "1:1", tier: "better", music: true, captionStyle: "subtitles", visuals: "auto", preset: null, idea: null });
    for (const secret of [SECRET, EMAIL_DOMAIN, U, "4321", "777"]) assert.ok(!JSON.stringify(seed).includes(secret), `leaks ${secret}`);
    await SH.setVideoShare(d1, U, ep, { idea: true });
    assert.deepEqual((await SH.remixSeed(d1, on.share.slug)).idea, { mode: "idea", text: SECRET });
    await SH.setVideoShare(d1, U, ep, { shared: false });
    assert.equal(await SH.remixSeed(d1, on.share.slug), null);
    // A series: the first episode's settings, as an episode, never the idea (even if an episode shares it).
    const S = await project(U, { format: "series", title: "Moon Diner", styleLock: { format: "episode", look: "anime" } });
    const s2 = await episode(U, S, { number: 2, over: { look: "anime", aspect: "16:9" } });
    const s1 = await episode(U, S, { number: 1, over: { look: "anime", aspect: "4:5" } });
    await SH.setVideoShare(d1, U, s1, { idea: true });
    const ss = await SH.setSeriesShare(d1, U, S, true);
    const sseed = await SH.remixSeed(d1, ss.share.slug);
    assert.equal(sseed.format, "episode");
    assert.equal(sseed.aspect, "4:5");
    assert.equal(sseed.idea, null);
    await SH.setSeriesShare(d1, U, S, false);
    assert.equal(await SH.remixSeed(d1, ss.share.slug), null);
    assert.ok(s2);
  });

  await test("the watch pages and Home: no private fields reach the page or the Create box", () => {
    const home = readFileSync("app/(app)/home/page.tsx", "utf8");
    assert.match(home, /remixFrom\(\(await searchParams\)\.from, \(await cookies\(\)\)\.get\(share\.REMIX_COOKIE\)/);
    // R7: the seed also learns whether 3–10 min is unlocked for this plan.
    assert.match(home, /seedForUser\(raw, \{ tierOk: \(t\) => tierUnlocked\(t, account\?\.planId \?\? null\), presets, longOk: planAtLeast\(account\?\.planId \?\? null, LONG_MIN_PLAN\) \}\)/);
    for (const f of ["app/v/[slug]/page.tsx", "app/s/[slug]/page.tsx"]) {
      const page = readFileSync(f, "utf8");
      assert.match(page, /notFound\(\)/);
      assert.doesNotMatch(page, /email|credits|user_id|userId|input/);
    }
  });
} finally {
  await proxy.dispose();
}

if (failed) { console.error(`${failed} share test(s) failed`); process.exit(1); }
console.log("share tests passed");

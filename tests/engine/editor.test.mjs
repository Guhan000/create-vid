// Studio R4 · E2/E9, the editor's server side on an in-memory D1 ($0, mock
// providers): saving checks the version and the media, Export holds only
// the assembly credits and settles (or refunds and keeps the last video),
// Re-voice holds its own credits and changes only its line, a full render
// on an edited timeline swaps the remade clip into its slot (or starts over),
// versions, and stock copies only from stock hosts.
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

const E = await loadScriptModule("lib/engine/episode.ts");
const TJ = await loadScriptModule("lib/engine/timeline-jobs.ts");
const ED = await loadScriptModule("lib/studio/editor.ts");
const T = await loadScriptModule("lib/studio/timeline-edit.ts");
const C = await loadScriptModule("lib/engine/credits.ts");
const P = await loadScriptModule("lib/providers/index.ts");
const M = await loadScriptModule("lib/providers/adapters/mock.ts");
const EL = await loadScriptModule("lib/audio/elevenlabs.ts");
const ASM = await loadScriptModule("lib/engine/assemble.ts");
const S = await loadScriptModule("lib/engine/stock.ts");

const MEDIA = "https://media.example.test";
const FX = "https://media.example.test/fx";
const VOICES = [{ voiceId: "v-narrator", name: "June", description: "warm storyteller", labels: { gender: "female", age: "middle_aged", use_case: "narration" } }];

try {
  const d1 = proxy.env.DB;
  for (const file of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await d1.prepare(stmt).run();
  }
  const one = (sql, ...a) => d1.prepare(sql).bind(...a).first();
  const run = (sql, ...a) => d1.prepare(sql).bind(...a).run();
  let n = 0;
  async function newUser(balance = 0) {
    const id = crypto.randomUUID();
    await run("insert into user (id, email) values (?, ?)", id, `ed${++n}@example.test`);
    if (balance) await run("insert into credit_accounts (user_id, balance) values (?, ?)", id, balance);
    return id;
  }
  const balance = async (u) => (await one("select balance from credit_accounts where user_id = ?", u)).balance;
  let clock = Date.parse("2026-12-07T10:00:00Z");
  const fakeStep = () => ({ async do(name, fn) { return JSON.parse(JSON.stringify(await fn())); }, async sleep(name, s) { clock += s * 1000; } });
  const copied = [];
  const deps = (over = {}) => ({
    d1,
    adapters: { mock: M.mockAdapter({ fixtureBaseUrl: FX, now: () => clock }) },
    mock: true,
    gate: P.memoryGate(),
    copy: async ({ key, url }) => { copied.push({ key, url }); return { bytes: 1 }; },
    save: async () => ({ bytes: 1 }),
    audio: EL.mockAudio({ fixtureBaseUrl: FX }),
    assembler: ASM.mockAssembler(),
    voices: async () => VOICES,
    mediaBaseUrl: MEDIA,
    maxUsdPerDay: 10,
    now: () => new Date(clock),
    wait: async (ms) => { clock += ms; },
    ...over,
  });
  const plan = (beats) => ({
    version: 1, title: "Night Shift", format: "clip", look: "cinematic", aspect: "9:16", language: "en", targetSeconds: 20, tier: "better", captionStyle: "word-pop",
    narration: { voice: "narrator" }, cast: [], places: [], endCard: { text: "The end" }, beats,
  });
  const aiBeat = (id, over = {}) => ({ id, seconds: 6, source: "ai_video", mode: "text", prompt: "A wide shot of a hallway.", castIds: [], dialogue: [], overlays: [], narration: `Line for ${id}.`, ...over });
  async function renderedEpisode(U) {
    const project = crypto.randomUUID(), ep = crypto.randomUUID();
    await run("insert into studio_projects (id, user_id, format) values (?, ?, 'clip')", project, U);
    await run("insert into studio_episodes (id, user_id, project_id, number, target_seconds, plan, status) values (?, ?, ?, 1, 20, ?, 'planned')", ep, U, project, JSON.stringify(plan([aiBeat("b1"), aiBeat("b2"), aiBeat("b3")])));
    const out = await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: "r1" });
    assert.equal(out.status, "ready", out.message);
    return ep;
  }
  const rules = (U) => ({ userId: U, mediaBaseUrl: MEDIA, fixtureBases: [FX] });

  await test("save: only over the current version (a stale one is a conflict), only the user's own media; marks the timeline edited", async () => {
    const U = await newUser(20_000);
    const ep = await renderedEpisode(U);
    const row = await ED.timelineRow(d1, U, ep);
    assert.equal(row.edited, false);
    const edl = T.reorderClip(T.normalizeEdl(row.edl), "b3", 0);
    const saved = await ED.saveTimeline(d1, U, ep, edl, row.version, rules(U));
    assert.deepEqual(saved, { ok: true, version: row.version + 1 });
    assert.equal((await ED.timelineRow(d1, U, ep)).edited, true);
    const stale = await ED.saveTimeline(d1, U, ep, edl, row.version, rules(U));
    assert.deepEqual(stale, { ok: false, conflict: true, version: row.version + 1 });
    const foreign = JSON.parse(JSON.stringify(edl));
    foreign.clips[0].src = `${MEDIA}/studio/someone-else/x.mp4`;
    const refused = await ED.saveTimeline(d1, U, ep, foreign, row.version + 1, rules(U));
    assert.equal(refused.ok, false);
    assert.match(refused.error, /own files/);
    const other = await newUser();
    assert.equal((await ED.saveTimeline(d1, other, ep, edl, row.version + 1, rules(other))).ok, false, "another user can't write it");
    assert.equal((await ED.saveTimeline(d1, other, ep, { ...edl, clips: edl.clips.map((c) => ({ ...c, src: null })), audio: [] }, row.version + 1, rules(other))).error, "This video has no timeline yet.");
  });

  await test("export: holds only the assembly credits for the main track, settles when the video exists, episode ready", async () => {
    const U = await newUser(20_000);
    const ep = await renderedEpisode(U);
    const row = await ED.timelineRow(d1, U, ep);
    const edl = T.deleteClip(T.normalizeEdl(row.edl), "b2");
    await ED.saveTimeline(d1, U, ep, edl, row.version, rules(U));
    const price = TJ.exportCredits(edl);
    assert.equal(price, C.assemblyCredits([12]), "two 6 s clips; the end card is free");
    assert.equal(ED.exportPrice(edl), price);
    const before = await balance(U);
    await run("update studio_episodes set status = 'rendering' where id = ?", ep);
    const out = await TJ.runExport(fakeStep(), deps(), { kind: "export", episodeId: ep, userId: U, runId: "x1" });
    assert.equal(out.status, "ready", out.message);
    assert.equal(before - (await balance(U)), price);
    const r = await one("select status, credits_charged, r2_key from renders where id = ?", `${ep}:x1:assembly`);
    assert.deepEqual([r.status, r.credits_charged, r.r2_key], ["succeeded", price, `studio/${U}/episodes/${ep}/final-x1.mp4`]);
    assert.equal((await one("select status from studio_episodes where id = ?", ep)).status, "ready");
    const again = await TJ.runExport(fakeStep(), deps(), { kind: "export", episodeId: ep, userId: U, runId: "x1" });
    assert.equal(again.status, "ready");
    assert.equal(before - (await balance(U)), price, "a replay charges nothing more");
    const cost = await one("select coalesce(sum(cost_usd), 0) as usd from render_jobs where render_id like ?", `${ep}:x1:%`);
    assert.equal(cost.usd, 0, "mock costs $0");
  });

  await test("export: a failed assembly refunds the hold and leaves the last video (status ready); too few credits holds nothing", async () => {
    const U = await newUser(20_000);
    const ep = await renderedEpisode(U);
    const before = await balance(U);
    const broken = { id: "mock", async start() { return { kind: "mock", url: null }; }, async progress() { return { state: "failed", message: "Lambda fell over" }; } };
    await run("update studio_episodes set status = 'rendering' where id = ?", ep);
    const out = await TJ.runExport(fakeStep(), deps({ assembler: broken }), { kind: "export", episodeId: ep, userId: U, runId: "x2" });
    assert.equal(out.status, "failed");
    assert.match(out.message, /Lambda fell over/);
    assert.equal(await balance(U), before, "credits back");
    assert.equal((await one("select status from studio_episodes where id = ?", ep)).status, "ready", "the earlier video is still there");
    const poor = await newUser(20_000);
    const ep2 = await renderedEpisode(poor);
    await run("update credit_accounts set balance = 1 where user_id = ?", poor);
    const short = await TJ.runExport(fakeStep(), deps(), { kind: "export", episodeId: ep2, userId: poor, runId: "x3" });
    assert.equal(short.status, "failed");
    assert.equal(await balance(poor), 1);
    assert.equal((await one("select status from renders where id = ?", `${ep2}:x3:assembly`)).status, "cancelled");
  });

  await test("export: a new music mood is made inside the same hold and saved on the timeline", async () => {
    const U = await newUser(20_000);
    const ep = await renderedEpisode(U);
    const row = await ED.timelineRow(d1, U, ep);
    await ED.saveTimeline(d1, U, ep, T.setMusic(T.normalizeEdl(row.edl), { remake: "Cozy" }), row.version, rules(U));
    const out = await TJ.runExport(fakeStep(), deps(), { kind: "export", episodeId: ep, userId: U, runId: "x4" });
    assert.equal(out.status, "ready");
    const after = (await ED.timelineRow(d1, U, ep)).edl;
    assert.equal(after.music.remake, undefined);
    assert.equal(after.audio.find((a) => a.kind === "music").src, `${MEDIA}/studio/${U}/episodes/${ep}/music-x4.mp3`);
  });

  await test("re-voice: holds the line's credits and settles; returns the new audio and words; nothing else; refused without credits", async () => {
    const U = await newUser(20_000);
    const ep = await renderedEpisode(U);
    const before = await balance(U);
    const text = "A brand new line, spoken again.";
    const out = await TJ.revoiceLines(deps(), { episodeId: ep, userId: U, runId: "v1", voiceId: "v-narrator", lines: [{ id: "b2-narration", text }] });
    assert.equal(out.ok, true, out.message);
    assert.equal(out.credits, C.revoiceCredits(text));
    assert.equal(before - (await balance(U)), out.credits);
    assert.equal(out.lines[0].src, `${MEDIA}/studio/${U}/episodes/${ep}/lines/b2-narration-v1.mp3`);
    assert.deepEqual(out.lines[0].words.map((w) => w.text), text.split(" "));
    const row = await ED.timelineRow(d1, U, ep);
    const edl = T.normalizeEdl(row.edl);
    const changed = T.replaceNarration(edl, "b2-narration", out.lines[0]);
    assert.deepEqual(changed.audio.filter((a) => a.id !== "b2-narration"), edl.audio.filter((a) => a.id !== "b2-narration"));
    assert.deepEqual(changed.captions.words.filter((w) => w.line !== "b2-narration"), edl.captions.words.filter((w) => w.line !== "b2-narration"));
    assert.equal((await one("select status, credits_charged from renders where id = ?", `${ep}:v1:revoice`)).status, "succeeded");
    assert.equal((await TJ.revoiceLines(deps(), { episodeId: ep, userId: U, runId: "v1", voiceId: "v-narrator", lines: [{ id: "b2-narration", text }] })).ok, false, "a run id once");
    await run("update credit_accounts set balance = 0 where user_id = ?", U);
    const poor = await TJ.revoiceLines(deps(), { episodeId: ep, userId: U, runId: "v2", voiceId: "v-narrator", lines: [{ id: "b2-narration", text }] });
    assert.deepEqual([poor.ok, poor.status], [false, 402]);
    const stranger = await newUser(1000);
    assert.equal((await TJ.revoiceLines(deps(), { episodeId: ep, userId: stranger, runId: "v3", voiceId: "v", lines: [{ id: "b2-narration", text }] })).status, 404);
  });

  await test("a remade clip on an edited timeline takes its old slot (E-D3); Start over rebuilds from the plan and clears edited", async () => {
    const U = await newUser(50_000);
    const ep = await renderedEpisode(U);
    const row = await ED.timelineRow(d1, U, ep);
    // Edits: b3 first, b1 trimmed to 4 s.
    const edl = T.trimClip(T.reorderClip(T.normalizeEdl(row.edl), "b3", 0), "b1", "end", -2);
    await ED.saveTimeline(d1, U, ep, edl, row.version, rules(U));
    const oldSrc = edl.clips.find((c) => c.id === "b1").src;
    await run("update studio_shots set status = 'planned' where episode_id = ? and beat_id = 'b1'", ep);
    const out = await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: "r2" });
    assert.equal(out.status, "ready", out.message);
    const after = await ED.timelineRow(d1, U, ep);
    assert.equal(after.edited, true);
    assert.deepEqual(T.mainTrack(after.edl).map((i) => i.id), ["b3", "b1", "b2"], "the edit order is kept");
    const b1 = after.edl.clips.find((c) => c.id === "b1");
    assert.notEqual(b1.src, oldSrc, "the new take is in");
    assert.equal(b1.seconds, 4, "in the old slot's length");
    assert.deepEqual(T.edlProblems(after.edl), []);
    const fresh = await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: "r3", keepEdits: false });
    assert.equal(fresh.status, "ready");
    const reset = await ED.timelineRow(d1, U, ep);
    assert.equal(reset.edited, false);
    assert.deepEqual(T.mainTrack(reset.edl).map((i) => i.id), ["b1", "b2", "b3"]);
  });

  await test("versions: picking an older take selects it (free); another user's version is refused", async () => {
    const U = await newUser(50_000);
    const ep = await renderedEpisode(U);
    await run("update studio_shots set status = 'planned' where episode_id = ? and beat_id = 'b2'", ep);
    await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: "r2" });
    const versions = await ED.shotVersions(d1, U, ep);
    assert.equal(versions.b2?.length, 2, JSON.stringify(Object.keys(versions)));
    const older = versions.b2.find((v) => !v.selected);
    const before = await balance(U);
    assert.ok(await ED.selectVersion(d1, U, ep, "b2", older.id));
    assert.equal((await ED.shotVersions(d1, U, ep)).b2.find((v) => v.id === older.id).selected, true);
    assert.equal(await balance(U), before);
    assert.equal(await ED.selectVersion(d1, await newUser(), ep, "b2", older.id), null);
    assert.equal(await ED.selectVersion(d1, U, ep, "b1", older.id), null, "a version of another clip");
  });

  await test("stock: the mock lists the fixture; a pick is copied into the user's prefix only from stock hosts", async () => {
    const mock = S.mockStock({ fixtureBaseUrl: FX });
    const list = await mock.list({ query: "rain", aspect: "9:16", orientation: "portrait", seconds: 5 });
    assert.equal(list.length, 1);
    const U = await newUser();
    const ok = await TJ.copyStock(deps(), { userId: U, match: list[0] }, FX);
    assert.deepEqual(ok, { ok: true, src: `${MEDIA}/studio/${U}/stock/mock-fixture.mp4`, seconds: 10 });
    assert.equal(copied.at(-1).key, `studio/${U}/stock/mock-fixture.mp4`);
    for (const url of ["https://evil.test/x.mp4", "http://videos.pexels.com/x.mp4", "https://videos.pexels.com.evil.test/x.mp4"]) {
      assert.equal((await TJ.copyStock(deps(), { userId: U, match: { ...list[0], downloadUrl: url } }, FX)).ok, false, url);
    }
    assert.equal(TJ.stockHostAllowed("https://videos.pexels.com/video-files/1/1.mp4", FX), true);
    const ranked = S.rankStock([
      { provider: "pexels", sourceId: "1", seconds: 8, width: 1920, height: 1080 },
      { provider: "pexels", sourceId: "2", seconds: 8, width: 1080, height: 1920 },
    ], { query: "x", aspect: "9:16", orientation: "portrait", seconds: 5 });
    assert.deepEqual(ranked.map((c) => c.sourceId), ["2"], "wrong shapes are left out");
  });

  await test("editor view and the list: older timelines are normalized; remake prices; videos with a timeline", async () => {
    const U = await newUser(50_000);
    const ep = await renderedEpisode(U);
    const view = await ED.editorView(d1, U, ep);
    assert.equal(view.timeline.edl.clips[0].beatId, "b1");
    assert.deepEqual(view.beats.map((b) => b.id), ["b1", "b2", "b3"]);
    assert.ok(view.beats[0].remakeCredits > 0);
    assert.equal(view.share.shared, false);
    const list = await ED.editableVideos(d1, U);
    assert.deepEqual(list.map((v) => v.id), [ep]);
    assert.equal(await ED.editorView(d1, await newUser(), ep), null);
  });
} finally {
  await proxy.dispose();
}

if (failed) { console.error(`${failed} editor test(s) failed`); process.exit(1); }
console.log("editor tests passed");

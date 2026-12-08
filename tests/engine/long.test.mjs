// Studio R7 (docs/studio/r7-plan.md), long videos on an in-memory D1 ($0,
// mock providers and the mock planner): chapters and cuts in every list,
// the join, long renders on Lambda, the season cut, the outline and the
// chapters' plans, the Pro lock, Make all, and the watch page for a cut.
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
const MS = await loadScriptModule("lib/studio/make-store.ts");
const SR = await loadScriptModule("lib/studio/series.ts");
const SH = await loadScriptModule("lib/studio/share.ts");
const ED = await loadScriptModule("lib/studio/editor.ts");
const P = await loadScriptModule("lib/providers/index.ts");
const M = await loadScriptModule("lib/providers/adapters/mock.ts");
const EL = await loadScriptModule("lib/audio/elevenlabs.ts");
const ASM = await loadScriptModule("lib/engine/assemble.ts");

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
    await run("insert into user (id, email) values (?, ?)", id, `long${++n}@example.test`);
    if (balance) await run("insert into credit_accounts (user_id, balance) values (?, ?)", id, balance);
    return id;
  }
  const balance = async (u) => (await one("select balance from credit_accounts where user_id = ?", u)).balance;
  let clock = Date.parse("2026-12-08T10:00:00Z");
  const fakeStep = () => ({ async do(name, fn) { return JSON.parse(JSON.stringify(await fn())); }, async sleep(name, s) { clock += s * 1000; } });
  const deps = (over = {}) => ({
    d1,
    adapters: { mock: M.mockAdapter({ fixtureBaseUrl: FX, now: () => clock }) },
    mock: true,
    gate: P.memoryGate(),
    copy: async () => ({ bytes: 1 }),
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
  const plan = (title, beats, over = {}) => ({
    version: 1, title, format: "narrated", look: "cinematic", aspect: "9:16", language: "en", targetSeconds: 12, tier: "good", captionStyle: "word-pop",
    narration: { voice: "narrator" }, cast: [], places: [], endCard: { text: "Follow for more" }, musicMood: "Cinematic", beats, ...over,
  });
  const aiBeat = (id, over = {}) => ({ id, seconds: 6, source: "ai_video", mode: "text", prompt: "A wide shot of a harbor at dawn.", castIds: [], dialogue: [], overlays: [], narration: `Line for ${id}.`, ...over });
  /** A project with episodes made in mock mode. kinds: e.g. ["chapter", "chapter"]. */
  async function madeProject(U, format, kinds, opts = {}) {
    const project = crypto.randomUUID();
    await run("insert into studio_projects (id, user_id, format, title) values (?, ?, ?, ?)", project, U, format, opts.title ?? "Harbor Lights");
    const ids = [];
    for (const [i, kind] of kinds.entries()) {
      const ep = crypto.randomUUID();
      await run(
        "insert into studio_episodes (id, user_id, project_id, number, title, target_seconds, plan, status, kind, tier) values (?, ?, ?, ?, ?, 12, ?, 'planned', ?, 'good')",
        ep, U, project, i + 1, `Part ${i + 1}`, JSON.stringify(plan(`Part ${i + 1}`, [aiBeat("b1"), aiBeat("b2")], opts.plan?.(i) ?? {})), kind,
      );
      if (opts.make !== false && !(opts.skip ?? []).includes(i + 1)) {
        const out = await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: `r${i + 1}` });
        assert.equal(out.status, "ready", out.message);
      }
      ids.push(ep);
    }
    return { project, ids };
  }
  async function addCut(U, project, seconds = 24) {
    const id = crypto.randomUUID();
    await run("insert into studio_episodes (id, user_id, project_id, number, title, target_seconds, status, kind, tier) values (?, ?, ?, 0, 'Harbor Lights', ?, 'planned', 'cut', 'good')", id, U, project, seconds);
    return id;
  }
  /** A finished video row for an episode (the cut's output in listing tests). */
  async function output(U, ep, key) {
    await run("insert into renders (id, user_id, episode_id, kind, status, r2_key, finished_at) values (?, ?, ?, 'episode', 'succeeded', ?, ?)", `${ep}:o:assembly`, U, ep, key, new Date(clock).toISOString());
    await run("update studio_episodes set status = 'ready' where id = ?", ep);
  }

  // ------------------------------------------------------------------ L1
  await test("L1: Library, Schedule and /studio hide chapters; the cut shows as the project's video", async () => {
    const U = await newUser(50_000);
    const { project, ids } = await madeProject(U, "longform", ["chapter", "chapter"]);
    const cut = await addCut(U, project);
    await output(U, cut, `studio/${U}/episodes/${cut}/final-c1.mp4`);
    const listed = (await MS.listEpisodes(d1, U)).map((e) => e.id);
    assert.ok(listed.includes(cut), "the cut is listed");
    for (const id of ids) assert.ok(!listed.includes(id), "a chapter isn't");
    const finished = (await MS.finishedEpisodes(d1, U)).map((e) => e.id);
    assert.deepEqual(finished, [cut]);
    assert.equal(await MS.finishedEpisode(d1, U, ids[0]), null, "a chapter can't be scheduled on its own");
    assert.equal((await MS.loadEpisode(d1, U, cut)).kind, "cut");
    assert.equal((await MS.loadEpisode(d1, U, ids[0])).kind, "chapter");
    const editable = (await ED.editableVideos(d1, U)).map((v) => v.id);
    assert.deepEqual(editable, [], "chapters open from the long video's page; the cut isn't edited (L-D14)");
    assert.equal(await ED.editorView(d1, U, cut), null);
    assert.ok(await ED.editorView(d1, U, ids[0]), "a chapter opens in the editor like any video");
  });

  await test("L1: a series lists its episodes, not its season cut; the next episode follows the last real one", async () => {
    const U = await newUser(50_000);
    const { project, ids } = await madeProject(U, "series", ["episode", "episode"]);
    await run("update studio_projects set style_lock = '{\"episodeSeconds\":15}' where id = ?", project);
    const cut = await addCut(U, project);
    await output(U, cut, `studio/${U}/episodes/${cut}/final-c1.mp4`);
    const view = await SR.loadSeries(d1, U, project);
    assert.deepEqual(view.episodes.map((e) => e.id), ids);
    const card = (await SR.listSeries(d1, U)).find((s) => s.id === project);
    assert.equal(card.episodes, 2);
    assert.equal(card.ready, 2);
    const next = await SR.writeEpisode(d1, U, project, "");
    assert.equal(next.ok, true);
    assert.equal(next.number, 3);
    assert.equal((await one("select tier from studio_episodes where id = ?", next.id)).tier, "good", "settings come from episode 1, not the cut");
  });

  await test("L1: a chapter can't be shared or watched on its own; the cut can", async () => {
    const U = await newUser(50_000);
    const { project, ids } = await madeProject(U, "longform", ["chapter"]);
    const cut = await addCut(U, project);
    await output(U, cut, `studio/${U}/episodes/${cut}/final-c1.mp4`);
    const refused = await SH.setVideoShare(d1, U, ids[0], { shared: true });
    assert.equal(refused.ok, false);
    assert.match(refused.error, /whole video/);
    // Even a chapter row marked shared by hand stays private.
    await run("update studio_episodes set share_slug = 'Chapter001', shared = 1 where id = ?", ids[0]);
    assert.equal(await SH.sharedVideo(d1, "Chapter001"), null);
    const shared = await SH.setVideoShare(d1, U, cut, { shared: true });
    assert.equal(shared.ok, true);
    const page = await SH.sharedVideo(d1, shared.share.slug);
    assert.equal(page.title, "Harbor Lights");
    assert.match(page.videoUrl, /final-c1\.mp4$/);
  });
} finally {
  await proxy.dispose();
}

if (failed) { console.error(`${failed} long-video test(s) failed`); process.exit(1); }
console.log("long-video tests passed");

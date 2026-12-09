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
const J = await loadScriptModule("lib/engine/join.ts");
const CUT = await loadScriptModule("lib/engine/cut.ts");
const T = await loadScriptModule("lib/studio/timeline-edit.ts");
const TJ = await loadScriptModule("lib/engine/timeline-jobs.ts");
const C = await loadScriptModule("lib/engine/credits.ts");
const L = await loadScriptModule("lib/studio/long.ts");
const MK = await loadScriptModule("lib/studio/make.ts");
const O = await loadScriptModule("lib/engine/outline.ts");
const F = await loadScriptModule("lib/engine/film.ts");
const PE = await loadScriptModule("lib/engine/plan-episode.ts");
const CT = await loadScriptModule("lib/engine/clip-types.ts");
const G = await loadScriptModule("lib/llm/gemini.ts");
const FR = await loadScriptModule("lib/engine/film-run.ts");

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

  // ------------------------------------------------------------------ L2
  const edlOf = async (U, ep) => (await TJ.loadTimeline(d1, ep, U)).edl;

  await test("L2 join: offsets, each chapter's end card dropped, a chapter card at each start, one end card, music crossfades", async () => {
    const U = await newUser(50_000);
    const { ids } = await madeProject(U, "longform", ["chapter", "chapter", "chapter"]);
    const parts = await Promise.all(ids.map(async (id, i) => ({ number: i + 1, title: ["The Harbor", "The Storm", ""][i], edl: await edlOf(U, id), ready: true })));
    const one = parts[0].edl;
    assert.ok(one.cards.some((c) => c.kind === "end"), "each chapter was made with its end card");
    const out = J.joinChapters(parts, { label: "Chapter", title: "Harbor Lights" });
    assert.equal(out.ok, true, out.message);
    const edl = out.edl;
    assert.deepEqual(T.edlProblems(edl), []);
    const main = (e) => T.mainSeconds(e);
    const len = main(one);
    assert.equal(edl.seconds, Math.round((3 * (len + 2) + 2.5) * 1000) / 1000, "three chapters with a 2 s card each, one end card");
    assert.deepEqual(edl.cards.filter((c) => c.kind === "end").map((c) => [c.text, c.from]), [["Follow for more", Math.round(3 * (len + 2) * 1000) / 1000]]);
    const titles = edl.cards.filter((c) => c.kind === "title").map((c) => [c.text, c.from, c.seconds]);
    assert.deepEqual(titles, [["Chapter 1 · The Harbor", 0, 2], ["Chapter 2 · The Storm", len + 2, 2], ["Chapter 3", Math.round(2 * (len + 2) * 1000) / 1000, 2]]);
    // Chapter 2's clips, words and narration moved by its start (after its card).
    const at2 = len + 4;
    const c2 = edl.clips.filter((c) => c.id.startsWith("c2-"));
    assert.deepEqual(c2.map((c) => c.from), one.clips.map((c) => Math.round((c.from + at2) * 1000) / 1000));
    const n2 = edl.audio.find((a) => a.id === "c2-b1-narration");
    assert.equal(n2.from, Math.round((one.audio.find((a) => a.id === "b1-narration").from + at2) * 1000) / 1000);
    assert.equal(n2.clipId, "c2-b1");
    const w2 = edl.captions.words.filter((w) => w.clipId?.startsWith("c2-"));
    assert.equal(w2.length, one.captions.words.length);
    assert.ok(w2.every((w) => w.line?.startsWith("c2-")));
    // Music: one track per chapter, 1 s crossfade where two meet, the last one under the end card.
    const music = edl.audio.filter((a) => a.kind === "music");
    assert.equal(music.length, 3);
    assert.deepEqual(music.map((m) => [m.from, m.fadeIn ?? 0, m.fadeOut ?? 0]), [[0, 0, 1], [len + 2 - 0.5, 1, 1], [Math.round((2 * (len + 2) - 0.5) * 1000) / 1000, 1, 0]]);
    assert.equal(Math.round((music[0].from + music[0].seconds) * 1000) / 1000, len + 2 + 0.5, "the first runs half a second into chapter 2");
    assert.equal(Math.round((music[2].from + music[2].seconds) * 1000) / 1000, edl.seconds);
    const E2 = await loadScriptModule("lib/engine/edl-types.ts");
    assert.equal(E2.trackFade(music[1], 0), 0);
    assert.equal(E2.trackFade(music[1], 0.5), 0.5);
    assert.equal(E2.trackFade(music[1], 5), 1);
    assert.equal(E2.trackFade(music[1], music[1].seconds - 0.25), 0.25);
    // The chapters list starts at each chapter card.
    assert.deepEqual(edl.chapters, [{ at: 0, label: "Chapter 1", title: "The Harbor" }, { at: len + 2, label: "Chapter 2", title: "The Storm" }, { at: Math.round(2 * (len + 2) * 1000) / 1000, label: "Chapter 3", title: "" }]);
    const ids2 = [...edl.clips, ...edl.cards, ...edl.overlays, ...edl.audio].map((x) => x.id);
    assert.equal(new Set(ids2).size, ids2.length);
  });

  await test("L2 join: cards off, \"Previously on\" dropped, Wide for YouTube; one chapter's music runs the whole video", async () => {
    const U = await newUser(50_000);
    const prevCard = { id: "previously", seconds: 3, source: "template", prompt: "", summary: "Previously on…", template: { id: "title", props: { text: "Last time", kicker: "Previously on Harbor" } }, castIds: [], dialogue: [], overlays: [] };
    const { ids } = await madeProject(U, "series", ["episode", "episode"], { plan: (i) => (i === 1 ? { beats: [prevCard, aiBeat("b1"), aiBeat("b2")] } : {}) });
    const e2 = await edlOf(U, ids[1]);
    assert.ok(e2.cards.some((c) => c.beatId === "previously"), "episode 2 was made with its card");
    const parts = [{ number: 1, title: "Pilot", edl: await edlOf(U, ids[0]), ready: true }, { number: 2, title: "Return", edl: e2, ready: true }];
    const out = J.joinChapters(parts, { label: "Episode", title: "Harbor Lights", cards: false, wide: true });
    assert.equal(out.ok, true, out.message);
    assert.ok(!out.edl.cards.some((c) => c.beatId === "previously" || c.kind === "title"));
    assert.equal(out.edl.aspect, "16:9");
    assert.equal(out.edl.fit, "blur");
    assert.equal(out.edl.source.aspect, "9:16");
    assert.deepEqual(out.edl.chapters.map((c) => c.label), ["Episode 1", "Episode 2"]);
    assert.deepEqual(T.edlProblems(out.edl), []);
    // Only one chapter with music: that one track runs the whole video, as in any timeline.
    const noMusic = { ...parts[1].edl, audio: parts[1].edl.audio.filter((a) => a.kind !== "music") };
    const single = J.joinChapters([parts[0], { ...parts[1], edl: noMusic }], { label: "Episode", title: "X" });
    const music = single.edl.audio.filter((a) => a.kind === "music");
    assert.deepEqual(music.map((m) => [m.id, m.from, m.seconds]), [["music", 0, single.edl.seconds]]);
  });

  await test("L2 join: a chapter with no finished video stops it", async () => {
    const U = await newUser(50_000);
    const { ids } = await madeProject(U, "longform", ["chapter"]);
    const ready = { number: 1, title: "A", edl: await edlOf(U, ids[0]), ready: true };
    assert.deepEqual(J.joinChapters([ready, { number: 2, title: "B", edl: null, ready: false }, { number: 3, title: "C", edl: ready.edl, ready: false }], { label: "Chapter", title: "X" }), { ok: false, message: "Chapter 2 isn't made yet." });
    assert.deepEqual(J.joinChapters([ready, { number: 3, title: "C", edl: ready.edl, ready: false }], { label: "Chapter", title: "X" }), { ok: false, message: "Chapter 3 isn't made yet." });
    assert.equal(J.joinChapters([], { label: "Episode", title: "X" }).ok, false);
  });

  await test("L2 YouTube chapters: first at 0:00, at least 3, each 10 s or longer; otherwise none", () => {
    const list = (ats) => ats.map((at, i) => ({ at, label: `Chapter ${i + 1}`, title: i === 1 ? "The Storm" : "" }));
    assert.equal(J.youtubeChapters({ chapters: list([0, 60, 125]), seconds: 3700 }), "0:00 Chapter 1\n1:00 Chapter 2 · The Storm\n2:05 Chapter 3");
    assert.equal(J.clock(3725), "1:02:05");
    assert.equal(J.youtubeChapters({ chapters: list([0, 60]), seconds: 200 }), null, "only 2");
    assert.equal(J.youtubeChapters({ chapters: list([2, 60, 120]), seconds: 200 }), null, "not at 0:00");
    assert.equal(J.youtubeChapters({ chapters: list([0, 9, 120]), seconds: 200 }), null, "one under 10 s");
    assert.equal(J.youtubeChapters({ chapters: list([0, 60, 195]), seconds: 200 }), null, "the last under 10 s");
    assert.equal(J.youtubeChapters({ seconds: 200 }), null);
  });

  await test("L2 long renders: over 180 s uses the long function; framesPerLambda grows to keep about 150 Lambdas; refused without it", () => {
    const cfg = { functionName: "fn-240sec", longFunctionName: "fn-900sec" };
    assert.deepEqual(ASM.lambdaRoute(cfg, { seconds: 180, fps: 30 }), { functionName: "fn-240sec", framesPerLambda: 240, timeoutInMilliseconds: 120_000, long: false });
    const ten = ASM.lambdaRoute(cfg, { seconds: 600, fps: 30 });
    assert.equal(ten.functionName, "fn-900sec");
    assert.equal(ten.long, true);
    assert.equal(ten.framesPerLambda, 240, "18,000 frames at 240 each = 75 Lambdas");
    const thirty = ASM.lambdaRoute(cfg, { seconds: 1800, fps: 30 });
    assert.equal(thirty.framesPerLambda, 360, "54,000 frames: 360 each keeps it at 150");
    assert.ok(Math.ceil(54_000 / thirty.framesPerLambda) <= 150);
    assert.equal(ASM.lambdaRoute({ ...cfg, framesPerLambda: 400 }, { seconds: 60, fps: 30 }).framesPerLambda, 400, "a configured value is the floor");
    assert.throws(() => ASM.lambdaRoute({ functionName: "fn-240sec" }, { seconds: 181, fps: 30 }), /REMOTION_LONG_FUNCTION_NAME/);
    const asm = ASM.lambdaAssembler({ region: "us-east-1", functionName: "fn-240sec", serveUrl: "https://x.test" });
    assert.equal(asm.refuse({ seconds: 120, fps: 30 }), null);
    assert.match(asm.refuse({ seconds: 300, fps: 30 }), /over 3 minutes.*REMOTION_LONG_FUNCTION_NAME/);
  });

  await test("L2 cut (mock): joins the chapters, one assembly hold for the cut's seconds, settled; the cut is ready", async () => {
    const U = await newUser(50_000);
    const { project } = await madeProject(U, "longform", ["chapter", "chapter"]);
    const cut = await addCut(U, project);
    const preview = await CUT.joinPreview(d1, cut, U);
    assert.equal(preview.ok, true, preview.message);
    assert.equal(preview.credits, C.assemblyCredits([T.mainSeconds(preview.edl)]));
    await run("update studio_episodes set status = 'rendering' where id = ?", cut);
    const before = await balance(U);
    const out = await CUT.runCut(fakeStep(), deps(), { kind: "cut", episodeId: cut, userId: U, runId: "j1" });
    assert.equal(out.status, "ready", out.message);
    assert.equal(before - (await balance(U)), preview.credits);
    const row = await one("select status, target_seconds from studio_episodes where id = ?", cut);
    assert.equal(row.status, "ready");
    assert.equal(row.target_seconds, Math.round(preview.edl.seconds));
    const stored = await edlOf(U, cut);
    assert.equal(stored.chapters.length, 2);
    assert.equal((await one("select status, credits_charged from renders where id = ?", `${cut}:j1:assembly`)).status, "succeeded");
  });

  await test("L2 cut: a chapter not made stops it before any hold; a long one without the long function is refused before the hold", async () => {
    const U = await newUser(50_000);
    const { project } = await madeProject(U, "longform", ["chapter", "chapter", "chapter"], { skip: [3] });
    const cut = await addCut(U, project);
    await run("update studio_episodes set status = 'rendering' where id = ?", cut);
    const before = await balance(U);
    const out = await CUT.runCut(fakeStep(), deps(), { kind: "cut", episodeId: cut, userId: U, runId: "j1" });
    assert.deepEqual([out.status, out.message], ["failed", "Chapter 3 isn't made yet."]);
    assert.equal(await balance(U), before);
    assert.equal((await one("select status from studio_episodes where id = ?", cut)).status, "planned");
    // All made, but the engine has no long function and the cut is over 3 minutes.
    const U2 = await newUser(50_000);
    const long = await madeProject(U2, "longform", ["chapter"], { plan: () => ({ beats: Array.from({ length: 13 }, (_, i) => aiBeat(`b${i + 1}`, { seconds: 15 })) }) });
    const cut2 = await addCut(U2, long.project);
    const lambda = ASM.lambdaAssembler({ region: "us-east-1", functionName: "fn-240sec", serveUrl: "https://x.test" });
    const before2 = await balance(U2);
    const refused = await CUT.runCut(fakeStep(), deps({ assembler: { ...ASM.mockAssembler(), refuse: lambda.refuse } }), { kind: "cut", episodeId: cut2, userId: U2, runId: "j1" });
    assert.equal(refused.status, "failed");
    assert.match(refused.message, /REMOTION_LONG_FUNCTION_NAME/);
    assert.equal(await balance(U2), before2, "nothing held");
  });

  // ------------------------------------------------------------------ L3
  await test("L3 season cut (mock): the sheet lists finished episodes, the cut row is made, joined at the assembly rate, chapters say Episode", async () => {
    const U = await newUser(50_000);
    const { project, ids } = await madeProject(U, "series", ["episode", "episode", "episode"], { skip: [3] });
    const sheet = await L.seasonCutSheet(d1, U, project);
    assert.equal(sheet.ok, true);
    assert.deepEqual(sheet.episodes.map((e) => e.id), ids.slice(0, 2), "episode 3 isn't finished");
    assert.deepEqual(sheet.settings, { cards: true, wide: false, episodes: ids.slice(0, 2) });
    assert.equal(sheet.maxSeconds, 1800);
    const refused = await L.prepareSeasonCut(d1, U, project, { episodes: ids, cards: true, wide: false });
    assert.deepEqual(refused, { ok: false, error: "Only finished episodes of this series can go in the season cut." });
    const prep = await L.prepareSeasonCut(d1, U, project, { episodes: [ids[1], ids[0]], cards: true, wide: true });
    assert.equal(prep.ok, true, prep.error);
    assert.equal(prep.credits, L.cutCredits(sheet.episodes.map((e) => e.seconds), true));
    const row = await one("select kind, number, status, aspect, script from studio_episodes where id = ?", prep.cutId);
    assert.deepEqual([row.kind, row.number, row.status, row.aspect], ["cut", 0, "planned", "16:9"]);
    assert.deepEqual(JSON.parse(row.script).cut, { episodes: [ids[0], ids[1]], cards: true, wide: true }, "episodes in series order");
    const price = await L.cutPrice(d1, U, prep.cutId);
    assert.equal(price.credits, prep.credits);
    assert.ok(await MS.claimRender(d1, U, prep.cutId));
    const before = await balance(U);
    const out = await CUT.runCut(fakeStep(), deps(), { kind: "cut", episodeId: prep.cutId, userId: U, runId: "j1" });
    assert.equal(out.status, "ready", out.message);
    assert.equal(before - (await balance(U)), prep.credits, "the assembly rate only (L-D16)");
    const state = await L.cutState(d1, U, prep.cutId);
    assert.equal(state.status, "ready");
    assert.ok(state.output.url.endsWith(`final-j1.mp4`));
    assert.equal(state.youtube, null, "two episodes: YouTube needs 3");
    const edl = (await TJ.loadTimeline(d1, prep.cutId, U)).edl;
    assert.equal(edl.aspect, "16:9");
    assert.deepEqual(edl.cards.filter((c) => c.kind === "title").map((c) => c.text), ["Episode 1 · Part 1", "Episode 2 · Part 2"]);
    // Library lists the season cut, the series lists its episodes only.
    assert.ok((await MS.listEpisodes(d1, U)).some((e) => e.id === prep.cutId));
    assert.deepEqual((await SR.loadSeries(d1, U, project)).episodes.map((e) => e.id), ids);
  });

  await test("L3 Make it again: new episodes are picked, the cut row is kept and points to the newest video; old file stays", async () => {
    const U = await newUser(50_000);
    const { project, ids } = await madeProject(U, "series", ["episode", "episode", "episode"]);
    const first = await L.prepareSeasonCut(d1, U, project, { episodes: ids.slice(0, 2), cards: false, wide: false });
    await MS.claimRender(d1, U, first.cutId);
    await CUT.runCut(fakeStep(), deps(), { kind: "cut", episodeId: first.cutId, userId: U, runId: "j1" });
    const again = await L.seasonCutSheet(d1, U, project);
    assert.deepEqual(again.settings.episodes, ids, "making it again starts from every finished episode");
    assert.equal(again.settings.cards, false, "keeps the last choices");
    const second = await L.prepareSeasonCut(d1, U, project, { episodes: ids, cards: true, wide: false });
    assert.equal(second.cutId, first.cutId, "one cut row per series");
    await MS.claimRender(d1, U, second.cutId);
    clock += 60_000;
    const out = await CUT.runCut(fakeStep(), deps(), { kind: "cut", episodeId: second.cutId, userId: U, runId: "j2" });
    assert.equal(out.status, "ready", out.message);
    const state = await L.cutState(d1, U, second.cutId);
    assert.ok(state.output.url.endsWith("final-j2.mp4"), "the newest video");
    assert.equal((await one("select count(*) as n from renders where episode_id = ? and status = 'succeeded' and kind = 'episode'", second.cutId)).n, 2, "the old one is still on record (its file stays in R2)");
    assert.match(state.youtube, /^0:00 Episode 1 · Part 1\n0:\d\d Episode 2 · Part 2\n0:\d\d Episode 3 · Part 3$/);
    assert.equal((await one("select count(*) as n from studio_episodes where project_id = ? and kind = 'cut'", project)).n, 1);
  });

  await test("L3 limits: up to 30 minutes, not while it is being made, only the user's own series; Pro or higher", async () => {
    const U = await newUser(50_000);
    const { project, ids } = await madeProject(U, "series", ["episode"]);
    const long = await madeProject(U, "series", ["episode"], { make: false });
    assert.deepEqual(await L.prepareSeasonCut(d1, U, long.project, { episodes: long.ids }), { ok: false, error: "Only finished episodes of this series can go in the season cut." });
    assert.deepEqual(await L.prepareSeasonCut(d1, U, project, { episodes: [] }), { ok: false, error: "Pick at least one episode." });
    const other = await newUser();
    assert.deepEqual(await L.prepareSeasonCut(d1, other, project, { episodes: ids }), { ok: false, error: "Series not found." });
    const prep = await L.prepareSeasonCut(d1, U, project, { episodes: ids });
    await MS.claimRender(d1, U, prep.cutId);
    assert.deepEqual(await L.prepareSeasonCut(d1, U, project, { episodes: ids }), { ok: false, error: "The season cut is being made. Wait for it to finish." });
    // 30 minutes: an episode stretched past it by its timeline.
    const tl = await TJ.loadTimeline(d1, ids[0], U);
    const big = { ...tl.edl, seconds: 1801, cards: tl.edl.cards.filter((c) => c.kind !== "end") };
    await run("update studio_timeline set edl = ? where episode_id = ?", JSON.stringify(big), ids[0]);
    await run("update studio_episodes set status = 'planned' where id = ?", prep.cutId);
    assert.deepEqual(await L.prepareSeasonCut(d1, U, project, { episodes: ids }), { ok: false, error: "A season cut can be up to 30 minutes. Leave an episode out." });
    // The Pro lock (L-D1), with the lab exemption.
    assert.equal(MK.longBlocked("creator"), "Long videos need the Pro plan or higher.");
    assert.equal(MK.longBlocked(null), "Long videos need the Pro plan or higher.");
    assert.equal(MK.longBlocked("pro"), null);
    assert.equal(MK.longBlocked("ultra_pro"), null);
    assert.equal(MK.longBlocked("starter", true), null);
  });

  // ------------------------------------------------------------------ L4
  await test("L4 outline: chapters and lengths from the length (3 at 3 min, 5 at 5, 8 at 10; 45-150 s each)", () => {
    assert.deepEqual([3, 5, 10].map(O.chapterCount), [3, 5, 8]);
    for (const [minutes, n] of [[3, 3], [5, 5], [10, 8]]) {
      const lengths = O.chapterLengths(minutes * 60, n);
      assert.equal(lengths.length, n);
      assert.equal(lengths.reduce((a, b) => a + b, 0), minutes * 60);
      assert.ok(lengths.every((s) => s >= 45 && s <= 150), String(lengths));
    }
    // The model's proportions are kept within the limits.
    const weighted = O.chapterLengths(300, 5, [200, 10, 60, 60, 60]);
    assert.equal(weighted.reduce((a, b) => a + b, 0), 300);
    assert.deepEqual(weighted, [120, 45, 45, 45, 45]);
    assert.deepEqual(O.chapterLengths(600, 4, [3, 1, 1, 1]), [150, 150, 150, 150], "every chapter at its most");
    assert.deepEqual(O.chapterLengths(300, 3, [5, 1, 1]), [150, 75, 75]);
    // Fewer than 3 chapters isn't an outline; more than 8 are cut to 8.
    const ch = (k) => Array.from({ length: k }, (_, i) => ({ title: `T${i}`, summary: `S${i}`, seconds: 60, places: [], cast: [], ending: "" }));
    assert.equal(O.parseOutline({ chapters: ch(2) }, { kind: "film", minutes: 3 }), null);
    const ten = O.parseOutline({ title: "X", chapters: ch(10) }, { kind: "film", minutes: 10 });
    assert.equal(ten.chapters.length, 8);
    assert.equal(ten.chapters.reduce((a, c) => a + c.seconds, 0), 600);
    // The code outline (mock, $0) for both kinds.
    const film = O.mockOutline({ mode: "idea", text: "A lighthouse keeper finds a message in a bottle, in 4 scenes", kind: "film", minutes: 5, format: "film" });
    assert.equal(film.chapters.length, 5);
    assert.equal(film.chapters.at(-1).title, "The Ending");
    assert.ok(!/4 scenes/.test(film.chapters[0].summary), "directions are not story");
    const ex = O.mockOutline({ mode: "idea", text: "How tides work", kind: "explainer", minutes: 3, format: "explainer" });
    assert.deepEqual(ex.chapters.map((c) => c.title), ["The hook", "Idea 1", "Wrapping up"]);
    // A pasted script is split at scene breaks, in order, word for word.
    const parts = O.scriptParts("A: one.\n\nB: two.\n\nA: three.\n\nB: four.\n\nA: five.\n\nB: six.", 3);
    assert.equal(parts.length, 3);
    assert.equal(parts.join("\n\n"), "A: one.\n\nB: two.\n\nA: three.\n\nB: four.\n\nA: five.\n\nB: six.");
  });

  await test("L4 outline pass: the model's outline is checked and fitted; a bad reply falls back to the code one; the schema rides in the system message", async () => {
    const reply = {
      title: "The Bottle", logline: "A keeper answers a message from the past.", musicMood: "calm cinematic score",
      world: { setting: "a lighthouse on a cold coast", tone: "wistful" },
      cast: [{ name: "Ada", look: "60, grey braid, navy wool coat", role: "the keeper" }],
      chapters: [1, 2, 3].map((i) => ({ title: `Act ${i}`, summary: `Act ${i} happens.`, seconds: 50, places: ["the lighthouse"], cast: ["Ada"], ending: `End of act ${i}.` })),
    };
    const llm = G.scriptedLlm({ outline: [reply] });
    const r = await O.draftOutline({ mode: "idea", text: "A lighthouse keeper finds a message in a bottle", kind: "film", minutes: 3, format: "film" }, llm);
    assert.equal(r.fallback, false);
    assert.equal(r.outline.musicMood, "Cinematic");
    assert.equal(r.outline.chapters.reduce((a, c) => a + c.seconds, 0), 180);
    assert.match(llm.calls[0].system, /exactly 3 chapters/);
    assert.match(llm.calls[0].system, /STORY FILM/);
    assert.deepEqual(llm.calls[0].schema.required, ["title", "logline", "musicMood", "world", "cast", "chapters"]);
    // The bible comes from the outline.
    const bible = O.outlineBible(r.outline, "cinematic film still");
    assert.deepEqual(bible.characters, [{ name: "Ada", look: "60, grey braid, navy wool coat", role: "the keeper" }]);
    assert.equal(bible.world.setting, "a lighthouse on a cold coast");
    // Two bad replies: the code outline.
    const bad = G.scriptedLlm({ outline: ["{}", { chapters: [] }] });
    const f = await O.draftOutline({ mode: "idea", text: "How tides work", kind: "explainer", minutes: 5, format: "explainer" }, bad);
    assert.equal(f.fallback, true);
    assert.equal(f.outline.chapters.length, 5);
    assert.match(f.warnings[0], /unusable twice/);
    assert.match(bad.calls[1].user, /too few chapters/);
  });

  await test("L4 Create box rules: Pro and above, Auto/Explainer/Narrated/Drama/Long film, Good or Better (Good first), 3/5/10 min; presets stay short", () => {
    const U = crypto.randomUUID();
    const ok = MK.checkBrief(U, { text: "A heist in Lisbon", length: "long", format: "drama", longMinutes: 10 }, { longOk: true });
    assert.equal(ok.ok, true);
    assert.deepEqual([ok.brief.longMinutes, ok.brief.tier], [10, "good"]);
    assert.equal(MK.checkBrief(U, { text: "x", length: "long", longMinutes: 7 }, { longOk: true }).brief.longMinutes, 3);
    assert.equal(MK.checkBrief(U, { text: "x", length: "long", tier: "better" }, { longOk: true }).brief.tier, "better");
    assert.deepEqual(MK.checkBrief(U, { text: "x", length: "long" }, { longOk: false }), { ok: false, error: "Long videos need the Pro plan or higher." });
    assert.deepEqual(MK.checkBrief(U, { text: "x", length: "long", tier: "best" }, { longOk: true }), { ok: false, error: "Best isn't offered for long videos. Pick Good or Better." });
    for (const format of ["clip", "motion", "episode"]) assert.equal(MK.checkBrief(U, { text: "x", length: "long", format }, { longOk: true }).ok, false, format);
    assert.deepEqual(MK.checkBrief(U, { presetId: "glow-up-revenge", length: "long", presetInputs: { text: "my dog" } }, { longOk: true }).ok, false);
    // Short videos are unchanged: no minutes.
    assert.equal("longMinutes" in MK.checkBrief(U, { text: "x", length: "90" }).brief, false);
    // The rows: a longform project and its cut (number 0, the video's length); a story film on Auto mixes stills and AI video.
    const rows = MK.rowsForBrief(ok.brief);
    assert.equal(rows.project.format, "longform");
    assert.deepEqual(rows.project.styleLock, { format: "drama", look: "auto", visuals: "mixed", long: { kind: "film", minutes: 10 } });
    assert.deepEqual([rows.episode.number, rows.episode.kind, rows.episode.targetSeconds, rows.episode.tier], [0, "cut", 600, "good"]);
    const ex = MK.rowsForBrief(MK.checkBrief(U, { text: "x", length: "long", format: "explainer", visuals: "graphics", longMinutes: 5 }, { longOk: true }).brief);
    assert.deepEqual(ex.project.styleLock.long, { kind: "explainer", minutes: 5 });
    assert.equal(ex.project.styleLock.visuals, "graphics");
    // L-D5: the long film mix.
    assert.deepEqual(CT.allowedTypes("film", "mixed"), ["still", "ai_video"]);
    assert.equal(CT.settleClipType("stock", { format: "film", visuals: "mixed", index: 1, hasDialogue: false, hasCast: false }), "still");
    assert.equal(CT.settleClipType("still", { format: "film", visuals: "mixed", index: 1, hasDialogue: true, hasCast: true }), "ai_video");
    assert.match(CT.clipTypeRules("film", "mixed", ""), /LONG FILM MIX/);
  });

  /** A long video made from the Create box rows, then its outline written (mock). */
  async function longVideo(U, brief = {}) {
    const checked = MK.checkBrief(U, { text: "A lighthouse keeper finds a message in a bottle", length: "long", format: "narrated", ...brief }, { longOk: true });
    assert.equal(checked.ok, true, checked.error);
    const cutId = await MS.createEpisode(d1, U, checked.brief);
    return cutId;
  }

  await test("L4 outline → chapters: rows 1…n with their brief and length, the bible, the cut planned; an edit replans only what changed", async () => {
    const U = await newUser(0);
    const cutId = await longVideo(U);
    const saved = await F.writeOutline({ d1, llm: null }, { cutId, userId: U });
    assert.equal(saved.fallback, true);
    const cut = await one("select project_id, status, target_seconds, title from studio_episodes where id = ?", cutId);
    assert.equal(cut.status, "planned");
    assert.equal(cut.target_seconds, 180);
    const chapters = (await d1.prepare("select id, number, kind, status, target_seconds, input, tier, look, caption_style from studio_episodes where project_id = ? and kind = 'chapter' order by number").bind(cut.project_id).all()).results;
    assert.deepEqual(chapters.map((c) => [c.number, c.status, c.target_seconds]), [[1, "draft", 60], [2, "draft", 60], [3, "draft", 60]]);
    assert.ok(chapters.every((c) => c.tier === "good" && c.look === "auto" && c.caption_style === "auto"));
    assert.match(chapters[0].input, /lighthouse keeper/);
    const project = await one("select outline, title from studio_projects where id = ?", cut.project_id);
    assert.equal(JSON.parse(project.outline).chapters.length, 3);
    assert.ok(await one("select 1 as x from studio_series_bible where project_id = ? and user_id = ?", cut.project_id, U), "the bible is written");
    // Not listed on their own (L1).
    const listed = (await MS.listEpisodes(d1, U)).map((e) => e.id);
    assert.deepEqual(listed, [cutId]);
    // Planning the cut itself is refused; it's planned chapter by chapter.
    await assert.rejects(PE.planAndSaveEpisode({ d1, llm: null, mediaBaseUrl: MEDIA }, { episodeId: cutId, userId: U }), /chapter by chapter/);
    for (const c of chapters) await PE.planAndSaveEpisode({ d1, llm: null, mediaBaseUrl: MEDIA }, { episodeId: c.id, userId: U });
    // An edit: chapter 1 renamed, chapter 2's summary changed. Only chapter 2 is planned again.
    const o = JSON.parse(project.outline);
    const edit = { ...o, chapters: [{ ...o.chapters[0], title: "Renamed" }, { ...o.chapters[1], summary: "Ada rows out to the wreck." }, o.chapters[2]] };
    const again = await F.writeOutline({ d1, llm: null }, { cutId, userId: U, edited: edit });
    assert.deepEqual(again.chapters.map((c) => c.replan), [false, true, false]);
    const after = (await d1.prepare("select id, number, status, title, plan from studio_episodes where project_id = ? and kind = 'chapter' order by number").bind(cut.project_id).all()).results;
    assert.deepEqual(after.map((c) => c.id), chapters.map((c) => c.id), "the same chapter rows");
    assert.deepEqual(after.map((c) => [c.title, c.status]), [["Renamed", "planned"], [o.chapters[1].title, "draft"], [o.chapters[2].title, "planned"]]);
    assert.equal(after[1].plan, "{}");
    // A fourth chapter: lengths are fitted to the video's 3 minutes again (45 s each), so each is planned again.
    const four = await F.writeOutline({ d1, llm: null }, { cutId, userId: U, edited: { ...o, chapters: [...o.chapters, { ...o.chapters[2], title: "Four", summary: "New four." }] } });
    assert.deepEqual(four.outline.chapters.map((c) => c.seconds), [45, 45, 45, 45]);
    assert.equal((await one("select count(*) as n from studio_episodes where project_id = ? and kind = 'chapter'", cut.project_id)).n, 4);
    // Fewer chapters: the extra ones go.
    await F.writeOutline({ d1, llm: null }, { cutId, userId: U, edited: { ...o } });
    assert.equal((await one("select count(*) as n from studio_episodes where project_id = ? and kind = 'chapter'", cut.project_id)).n, 3);
    await assert.rejects(F.writeOutline({ d1, llm: null }, { cutId, userId: U, edited: { chapters: o.chapters.slice(0, 2) } }), /3 to 8 chapters/);
    // Not while a chapter is being made.
    await run("update studio_episodes set status = 'rendering' where project_id = ? and kind = 'chapter' and number = 1", cut.project_id);
    await assert.rejects(F.writeOutline({ d1, llm: null }, { cutId, userId: U }), /being made/);
  });

  await test("L4 chapters are planned like series episodes: the bible, the outline, the chapter before's ending; look, cast and narrator locked", async () => {
    const U = await newUser(0);
    const cutId = await longVideo(U, { look: "auto" });
    const outlineReply = {
      title: "The Bottle", logline: "A keeper answers a message from the past.", musicMood: "Cozy",
      world: { setting: "a lighthouse on a cold coast", tone: "wistful" },
      cast: [{ name: "Ada", look: "60, grey braid, navy wool coat", role: "the keeper" }],
      chapters: [1, 2, 3].map((i) => ({ title: `Act ${i}`, summary: `Act ${i}: Ada and the bottle.`, seconds: 60, places: ["the lighthouse"], cast: ["Ada"], ending: `Ada at the window, act ${i}.` })),
    };
    await F.writeOutline({ d1, llm: G.scriptedLlm({ outline: [outlineReply] }) }, { cutId, userId: U });
    const cut = await one("select project_id from studio_episodes where id = ?", cutId);
    const lock = JSON.parse((await one("select style_lock from studio_projects where id = ?", cut.project_id)).style_lock);
    assert.equal(lock.musicMood, "Cozy", "one music mood for every chapter (L-D8)");
    const ids = (await d1.prepare("select id from studio_episodes where project_id = ? and kind = 'chapter' order by number").bind(cut.project_id).all()).results.map((r) => r.id);
    // Chapter 1 with the mock planner; chapter 2 with a scripted model, to read what it was told.
    await PE.planAndSaveEpisode({ d1, llm: null, mediaBaseUrl: MEDIA }, { episodeId: ids[0], userId: U });
    const first = JSON.parse((await one("select plan from studio_episodes where id = ?", ids[0])).plan);
    assert.equal(first.musicMood, "Cozy");
    first.cast = [{ id: "ada", name: "Ada", look: "60, grey braid, navy wool coat", voice: "low warm voice", refs: { headshot: "studio/x/ada-h.png", fullBody: "studio/x/ada-f.png" }, voiceId: "v-ada" }];
    first.narration = { ...first.narration, voice: "narrator", voiceStyle: "calm older woman", voiceId: "v-narrator" };
    await run("update studio_episodes set plan = ? where id = ?", JSON.stringify(first), ids[0]);
    const story = {
      analysis: { userRules: [], audience: "", coreIdea: "", hook: "", structure: "", payoff: "", risks: "" },
      title: "Act 2", logline: "Ada rows out.", look: "pastel watercolor", musicMood: "Action",
      narration: { voice: "narrator", person: "third", pronoun: "she", voiceStyle: "young man", castId: "" },
      cast: [{ id: "ada", name: "Ada", look: "a different look", voice: "" }], places: [{ id: "sea", look: "grey sea" }],
      lines: [{ id: "L1", kind: "narration", speaker: "", text: "She rowed out at dawn.", delivery: "" }],
      beats: [1, 2, 3, 4].map((i) => ({ summary: `Beat ${i}`, seconds: 15, placeId: "sea", castIds: ["ada"], lineIds: i === 1 ? ["L1"] : [], onScreenText: "", clipType: "still" })),
      endCardText: "",
    };
    const llm = G.scriptedLlm({ story: [story], shots: (req) => ({ beats: JSON.parse(/BEAT LENGTHS \(seconds, by index\): (\[[^\]]*\])/.exec(req.user)[1]).map((sec, i) => ({ index: i, shots: [{ seconds: sec, framing: "wide", camera: "static", action: "Ada rows", lineIds: [] }], sound: "", overlays: [], sensitive: false })) }) });
    await PE.planAndSaveEpisode({ d1, llm, mediaBaseUrl: MEDIA }, { episodeId: ids[1], userId: U });
    const system = llm.calls[0].system;
    assert.match(system, /LONG VIDEO: this is chapter 2 of 3 of one story film/);
    assert.match(system, /60, grey braid, navy wool coat/, "the bible's cast");
    assert.match(system, /chapterBefore/);
    assert.match(system, /Act 3: Ada and the bottle/, "the whole outline");
    assert.ok(!/SERIES:/.test(system));
    const second = JSON.parse((await one("select plan from studio_episodes where id = ?", ids[1])).plan);
    assert.equal(second.look, first.look, "the look stays the first chapter's (Auto)");
    assert.equal(second.musicMood, "Cozy");
    assert.equal(second.cast[0].look, "60, grey braid, navy wool coat");
    assert.deepEqual(second.cast[0].refs, first.cast[0].refs, "the cast's pictures carry over");
    assert.equal(second.narration.voiceId, "v-narrator");
    assert.equal(second.narration.voiceStyle, "calm older woman");
    assert.ok(second.beats.every((b) => b.source === "still" || b.source === "ai_video"), "a story film on Auto mixes stills and AI video");
    // A saved character keeps its own library pictures.
    const locked = O.lockToChapters({ ...second, cast: [{ ...second.cast[0], refs: undefined, savedId: "s1" }] }, [first]);
    assert.equal(locked.cast[0].refs, undefined);
  });

  // ------------------------------------------------------------------ L5
  /** A long video with its outline written and every chapter planned (mock planner, $0). */
  async function plannedFilm(U, brief = {}) {
    const cutId = await longVideo(U, brief);
    await F.writeOutline({ d1, llm: null }, { cutId, userId: U });
    const { project_id: projectId } = await one("select project_id from studio_episodes where id = ?", cutId);
    const ids = (await d1.prepare("select id from studio_episodes where project_id = ? and kind = 'chapter' order by number").bind(projectId).all()).results.map((r) => r.id);
    for (const id of ids) await PE.planAndSaveEpisode({ d1, llm: null, mediaBaseUrl: MEDIA }, { episodeId: id, userId: U });
    return { cutId, projectId, ids };
  }
  /**
   * Engine deps for Make all: a started chapter runs when the Workflow next
   * sleeps (like a real one running beside it). `batches` lists the chapters
   * that ran together; `fail` makes a chapter's run end without its video.
   */
  function filmDeps(over = {}, fail = new Set()) {
    const queue = [];
    const batches = [];
    const base = deps(over);
    const step = {
      async do(name, fn) { return JSON.parse(JSON.stringify(await fn())); },
      async sleep(name, s) {
        clock += s * 1000;
        const now = queue.splice(0);
        if (now.length) batches.push(now.map((q) => q.episodeId));
        for (const q of now) {
          if (fail.has(q.episodeId)) {
            await run("update studio_episodes set status = 'failed' where id = ?", q.episodeId);
            continue;
          }
          const out = await E.runEpisode(fakeStep(), base, q);
          assert.equal(out.status, "ready", out.message);
        }
      },
    };
    base.startChapter = async (episodeId, userId, runId) => { queue.push({ episodeId, userId, runId }); };
    return { deps: base, step, batches };
  }

  await test("L5 Make all (mock): the first chapter alone, then 2 at a time, each with its own holds; then the join", async () => {
    const U = await newUser(400_000);
    const { cutId, ids } = await plannedFilm(U, { longMinutes: 5 });
    assert.equal(ids.length, 5);
    const film = await L.filmView(d1, U, cutId);
    assert.ok(film.total > film.cutCredits, "the total covers every chapter and the join");
    assert.ok(await MS.claimRender(d1, U, cutId));
    const before = await balance(U);
    const { deps: fd, step, batches } = filmDeps();
    const out = await FR.runFilm(step, fd, { kind: "film", episodeId: cutId, userId: U, runId: "f1" });
    assert.equal(out.status, "ready", out.message);
    assert.deepEqual(batches, [[ids[0]], [ids[1], ids[2]], [ids[3], ids[4]]]);
    for (const id of ids) {
      assert.equal((await one("select status from studio_episodes where id = ?", id)).status, "ready");
      assert.ok(await one("select 1 as x from renders where id = ? and kind = 'episode'", `${id}:f1:assembly`), "each chapter has its own run and holds");
    }
    const cut = await one("select status, target_seconds from studio_episodes where id = ?", cutId);
    assert.equal(cut.status, "ready");
    const state = await L.cutState(d1, U, cutId);
    assert.ok(state.output, "the joined video");
    assert.ok(state.youtube, "5 chapters: the YouTube list");
    assert.ok(before - (await balance(U)) > 0);
    // Make all again with everything made: only the join runs.
    assert.ok(await MS.claimRender(d1, U, cutId));
    const again = filmDeps();
    const out2 = await FR.runFilm(again.step, again.deps, { kind: "film", episodeId: cutId, userId: U, runId: "f2" });
    assert.equal(out2.status, "ready", out2.message);
    assert.deepEqual(again.batches, []);
  });

  await test("L5 Make all: a chapter that fails stops new starts, the others are kept; Make all again makes only what's missing", async () => {
    const U = await newUser(400_000);
    const { cutId, ids } = await plannedFilm(U, { longMinutes: 5 });
    assert.ok(await MS.claimRender(d1, U, cutId));
    const first = filmDeps({}, new Set([ids[1]]));
    const out = await FR.runFilm(first.step, first.deps, { kind: "film", episodeId: cutId, userId: U, runId: "f1" });
    assert.equal(out.status, "failed");
    assert.match(out.message, /Chapter 2 wasn't made/);
    assert.deepEqual(first.batches, [[ids[0]], [ids[1], ids[2]]], "chapter 3 was already running and is kept; 4 and 5 never start");
    const statuses = async () => (await d1.prepare("select status from studio_episodes where id in (?, ?, ?, ?, ?)").bind(...ids).all()).results.length;
    assert.equal(await statuses(), 5);
    assert.equal((await one("select status from studio_episodes where id = ?", ids[2])).status, "ready");
    assert.equal((await one("select status from studio_episodes where id = ?", ids[3])).status, "planned");
    assert.equal((await one("select status from studio_episodes where id = ?", cutId)).status, "planned", "the cut goes back");
    // Again: chapters 2, 4 and 5 only (two made, so 2 at a time from the start).
    await run("update studio_episodes set status = 'planned' where id = ?", ids[1]);
    assert.ok(await MS.claimRender(d1, U, cutId));
    const second = filmDeps();
    const out2 = await FR.runFilm(second.step, second.deps, { kind: "film", episodeId: cutId, userId: U, runId: "f2" });
    assert.equal(out2.status, "ready", out2.message);
    assert.deepEqual(second.batches, [[ids[1], ids[3]], [ids[4]]]);
  });

  await test("L5 Make all: refused before anything starts when a chapter isn't planned; the balance must cover the whole estimate", async () => {
    const U = await newUser(10);
    const cutId = await longVideo(U);
    await F.writeOutline({ d1, llm: null }, { cutId, userId: U });
    assert.ok(await MS.claimRender(d1, U, cutId));
    const fd = filmDeps();
    const out = await FR.runFilm(fd.step, fd.deps, { kind: "film", episodeId: cutId, userId: U, runId: "f1" });
    assert.deepEqual([out.status, out.message], ["failed", "Plan chapter 1 first."]);
    assert.equal((await one("select status from studio_episodes where id = ?", cutId)).status, "planned");
    // The app's check (L-D9).
    const { ids } = await plannedFilm(U);
    const film = await L.filmView(d1, U, (await one("select id from studio_episodes where project_id = (select project_id from studio_episodes where id = ?) and kind = 'cut'", ids[0])).id);
    assert.deepEqual(L.makeAllCheck(film, 10), { ok: false, error: `This needs ${film.total.toLocaleString("en-US")} credits; you have 10.`, needCredits: film.total });
    assert.deepEqual(L.makeAllCheck(film, film.total), { ok: true, credits: film.total });
    assert.deepEqual(L.makeAllCheck({ ...film, total: null }, 1e9), { ok: false, error: "Plan every chapter first." });
    assert.deepEqual(L.makeAllCheck({ ...film, chapters: film.chapters.map((c, i) => (i ? c : { ...c, status: "rendering" })) }, 1e9), { ok: false, error: "A chapter is being made. Wait for it to finish." });
    assert.deepEqual(L.makeAllCheck({ ...film, tier: "best" }, 1e9), { ok: false, error: "Best isn't offered for long videos. Pick Good or Better." });
  });
  // ------------------------------------------------------------------ L7
  await test("L7 Put together again: a chapter remade after the cut is joined in; the old video stays until the new one is ready", async () => {
    const U = await newUser(50_000);
    const { project, ids } = await madeProject(U, "longform", ["chapter", "chapter"]);
    const cut = await addCut(U, project);
    await run("update studio_episodes set status = 'rendering' where id = ?", cut);
    const first = await CUT.runCut(fakeStep(), deps(), { kind: "cut", episodeId: cut, userId: U, runId: "j1" });
    assert.equal(first.status, "ready", first.message);
    const firstSeconds = (await edlOf(U, cut)).seconds;
    // Chapter 2 is edited (a third beat) and is being made again: the cut can't be put together yet.
    await run(
      "update studio_episodes set plan = ?, status = 'rendering' where id = ?",
      JSON.stringify(plan("Part 2", [aiBeat("b1"), aiBeat("b2"), aiBeat("b3")])), ids[1],
    );
    const early = await CUT.joinPreview(d1, cut, U);
    assert.deepEqual([early.ok, early.message], [false, "Chapter 2 isn't made yet."]);
    assert.equal((await L.cutState(d1, U, cut)).output.runId, "j1", "the old video still plays");
    // Chapter 2 is made again; Put together again joins the new version.
    const remade = await E.runEpisode(fakeStep(), deps(), { episodeId: ids[1], userId: U, runId: "r9" });
    assert.equal(remade.status, "ready", remade.message);
    const preview = await CUT.joinPreview(d1, cut, U);
    assert.equal(preview.ok, true, preview.message);
    assert.ok(preview.edl.seconds > firstSeconds, "the longer chapter is in the join");
    await run("update studio_episodes set status = 'rendering' where id = ?", cut);
    const before = await balance(U);
    const second = await CUT.runCut(fakeStep(), deps(), { kind: "cut", episodeId: cut, userId: U, runId: "j2" });
    assert.equal(second.status, "ready", second.message);
    assert.equal(before - (await balance(U)), preview.credits, "one assembly hold, settled");
    assert.ok((await edlOf(U, cut)).seconds > firstSeconds);
    assert.equal((await one("select status from renders where id = ?", `${cut}:j1:assembly`)).status, "succeeded", "the old render row is kept");
    assert.equal((await L.cutState(d1, U, cut)).output.runId, "j2", "the page plays the new video");
  });

  // ------------------------------------------------------------------ fixes after L7
  await test("Make one like this: a long video comes over at its minutes (Good or Better, a long format); below Pro it opens at 90 s; a season cut as its series", async () => {
    const U = await newUser(50_000);
    const { project } = await madeProject(U, "longform", ["chapter"]);
    await run("update studio_projects set style_lock = ? where id = ?", JSON.stringify({ format: "film", look: "auto", visuals: "mixed", long: { kind: "film", minutes: 5 } }), project);
    const cut = await addCut(U, project, 300);
    await output(U, cut, `studio/${U}/episodes/${cut}/final-r1.mp4`);
    const shared = await SH.setVideoShare(d1, U, cut, { shared: true });
    assert.equal(shared.ok, true);
    const seed = await SH.remixSeed(d1, shared.share.slug);
    assert.deepEqual([seed.length, seed.longMinutes, seed.format, seed.tier, seed.visuals, seed.preset], ["long", 5, "film", "good", "auto", null]);
    const pro = SH.seedForUser(seed, { tierOk: () => true, presets: [], longOk: true });
    assert.deepEqual([pro.length, pro.longMinutes], ["long", 5]);
    const creator = SH.seedForUser(seed, { tierOk: () => true, presets: [], longOk: false });
    assert.equal(creator.length, "90");
    assert.equal("longMinutes" in creator, false);
    // No minutes stored: the nearest of 3, 5 and 10; a short format or Best isn't carried to a long one.
    const row = { input_mode: "idea", input: "x", share_idea: 0, target_seconds: 590, tier: "best", look: "auto", aspect: "16:9", caption_style: "auto", format: "longform", style_lock: JSON.stringify({ format: "clip" }) };
    assert.deepEqual(((s) => [s.length, s.longMinutes, s.format, s.tier])(SH.seedFrom(row)), ["long", 10, "auto", "better"]);
    assert.equal("longMinutes" in SH.seedFrom({ ...row, target_seconds: 60 }), false);
    // A season cut is remixed as an episode of its series, from the first episode, never the idea.
    const U2 = await newUser(50_000);
    const series = await madeProject(U2, "series", ["episode", "episode"]);
    const season = await addCut(U2, series.project, 24);
    await output(U2, season, `studio/${U2}/episodes/${season}/final-s1.mp4`);
    await run("update studio_episodes set input = 'secret idea', share_idea = 1 where id = ?", season);
    const sharedSeason = await SH.setVideoShare(d1, U2, season, { shared: true });
    assert.equal(sharedSeason.ok, true);
    const fromSeason = await SH.remixSeed(d1, sharedSeason.share.slug);
    assert.deepEqual([fromSeason.format, fromSeason.length, fromSeason.idea], ["episode", "15", null]);
  });

  await test("The long video's page: out of date when a chapter isn't made, or was made again after the video was put together", async () => {
    assert.equal(L.cutOutOfDate([{ status: "ready", madeAt: "2026-12-08T10:00:00.000Z" }], "2026-12-08T11:00:00.000Z"), false);
    assert.equal(L.cutOutOfDate([{ status: "planned", madeAt: null }], "2026-12-08T11:00:00.000Z"), true);
    assert.equal(L.cutOutOfDate([{ status: "ready", madeAt: "2026-12-08T12:00:00.000Z" }], "2026-12-08T11:00:00.000Z"), true);
    // filmView carries each chapter's newest video time.
    const U = await newUser(400_000);
    const { cutId, ids } = await plannedFilm(U, { longMinutes: 3 });
    const before = await L.filmView(d1, U, cutId);
    assert.deepEqual(before.chapters.map((c) => c.madeAt), [null, null, null]);
    await output(U, ids[0], `studio/${U}/episodes/${ids[0]}/final-x.mp4`);
    const after = await L.filmView(d1, U, cutId);
    assert.equal(after.chapters[0].madeAt, new Date(clock).toISOString());
    assert.equal(after.chapters[0].status, "ready");
  });

  await test("Make all: a chapter that brings in a new character waits while another chapter with that character is made", async () => {
    assert.deepEqual(FR.castNames(JSON.stringify({ cast: [{ name: " Rosa " }, { name: "Ada", savedId: "c1" }, { name: "" }, {}] })), ["rosa"]);
    assert.deepEqual(FR.castNames("not json"), []);
    const U = await newUser(400_000);
    const { cutId, ids } = await plannedFilm(U, { longMinutes: 5 });
    // Chapters 2 and 3 both bring in Rosa, who isn't in chapter 1.
    for (const id of [ids[1], ids[2]]) {
      const p = JSON.parse((await one("select plan from studio_episodes where id = ?", id)).plan);
      const base = p.cast[0] ?? { id: "c-x", name: "X", look: "A woman in a red coat.", voice: "warm" };
      p.cast = [...p.cast, { ...base, id: "rosa", name: "Rosa", refs: undefined, voiceId: undefined, voiceSample: undefined }];
      await run("update studio_episodes set plan = ? where id = ?", JSON.stringify(p), id);
    }
    assert.ok(await MS.claimRender(d1, U, cutId));
    const { deps: fd, step, batches } = filmDeps();
    const out = await FR.runFilm(step, fd, { kind: "film", episodeId: cutId, userId: U, runId: "f1" });
    assert.equal(out.status, "ready", out.message);
    assert.deepEqual(batches, [[ids[0]], [ids[1], ids[3]], [ids[2], ids[4]]]);
  });
} finally {
  await proxy.dispose();
}

if (failed) { console.error(`${failed} long-video test(s) failed`); process.exit(1); }
console.log("long-video tests passed");

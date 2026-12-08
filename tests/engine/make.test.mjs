// Studio A6, the Make page's rules ($0): Create box checks, rows, cast photos,
// plan edits (what is made again), run progress, and the D1 store (create,
// save, remake, claim, lab groups) on an in-memory D1.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

const M = await loadScriptModule("lib/studio/make.ts");
const Plan = await loadScriptModule("lib/engine/plan.ts");
const PE = await loadScriptModule("lib/engine/plan-episode.ts");
const U = "user-1";

const plan = () => Plan.parseEpisodePlan({
  version: 1, title: "Night Shift", format: "drama", look: "cinematic", aspect: "9:16", language: "en", targetSeconds: 16, tier: "best", captionStyle: "auto",
  musicMood: "Suspense", endCard: { text: "To be continued" },
  narration: { voice: "narrator" },
  cast: [{ id: "mia", name: "Mia", look: "nurse in teal scrubs", refs: { headshot: "studio/u/episodes/e/cast/mia-headshot.png", fullBody: "studio/u/episodes/e/cast/mia-fullbody.png" }, voiceId: "v1" }, { id: "leo", name: "Leo", look: "old man" }],
  places: [],
  beats: [
    { id: "b1", seconds: 8, source: "ai_video", prompt: "", castIds: ["mia"], overlays: [{ kind: "lower_third", text: "Mia", at: 0, until: 2 }], dialogue: [{ speaker: "mia", text: "Who's there?" }], shots: [{ at: 0, until: 8, framing: "medium", camera: "locked-off", action: "Mia turns" }], narration: "She heard it again." },
    { id: "b2", seconds: 5, source: "ai_video", prompt: "", castIds: ["leo"], overlays: [], dialogue: [], shots: [{ at: 0, until: 5, framing: "wide", camera: "pan", action: "An empty bed" }] },
    { id: "b3", seconds: 3, source: "template", prompt: "", castIds: [], dialogue: [], overlays: [{ kind: "title", text: "Day 47", at: 0, until: 3 }] },
  ],
});

await test("Create box: checks the input, keeps only the user's own uploads, picks safe defaults", () => {
  assert.deepEqual(M.checkBrief(U, { text: "  " }), { ok: false, error: "Describe your video first." });
  assert.match(M.checkBrief(U, { mode: "script", text: "" }).error, /script/);
  assert.match(M.checkBrief(U, { text: "x".repeat(2001) }).error, /2,000/);
  const r = M.checkBrief(U, { text: " A cat ", tier: "ultra", aspect: "2:1", length: "45", refs: [`studio/${U}/uploads/a.png`, "studio/other/uploads/b.png", `studio/${U}/uploads/../x.png`, 5] });
  assert.equal(r.ok, true);
  assert.deepEqual([r.brief.text, r.brief.tier, r.brief.aspect, r.brief.length, r.brief.refs], ["A cat", "better", "9:16", "30", [`studio/${U}/uploads/a.png`]]);
  assert.equal(M.checkBrief(U, { mode: "script", text: "x".repeat(15000) }).ok, true, "scripts may be long");
  assert.equal(r.brief.captionStyle, "auto");
  assert.equal(M.checkBrief(U, { text: "x", captionStyle: "subtitles" }).brief.captionStyle, "subtitles");
  assert.equal(M.checkBrief(U, { text: "x", captionStyle: "rainbow" }).brief.captionStyle, "auto");
  assert.equal(M.rowsForBrief(M.checkBrief(U, { text: "x", captionStyle: "none" }).brief).episode.captionStyle, "none");
});

await test("rows: picker format rides in style_lock; 4:5 sits in a 9:16 project; refs wait on the episode", () => {
  // R7: "long" is now a long video (tests/engine/long.test.mjs); the longest short length is checked here.
  const { brief } = M.checkBrief(U, { text: "x", format: "drama", aspect: "4:5", length: "90", refs: [`studio/${U}/uploads/a.png`] });
  const rows = M.rowsForBrief(brief, { lab: "g1" });
  assert.deepEqual([rows.project.format, rows.project.aspect, rows.project.styleLock], ["clip", "9:16", { format: "drama", look: "auto", lab: "g1" }]);
  assert.deepEqual([rows.episode.aspect, rows.episode.targetSeconds, rows.episode.script], ["4:5", 90, { refs: [`studio/${U}/uploads/a.png`] }]);
  assert.equal(M.rowsForBrief({ ...brief, format: "episode" }).project.format, "series");
});

await test("music: on by default; off is kept in style_lock; the plan gets a mood when on, none when off", async () => {
  const P = await loadScriptModule("lib/engine/planner.ts");
  assert.equal(M.checkBrief(U, { text: "x" }).brief.music, true);
  const off = M.checkBrief(U, { text: "x", music: false }).brief;
  assert.equal(off.music, false);
  assert.deepEqual(M.rowsForBrief(off).project.styleLock, { format: "auto", look: "auto", music: false });
  assert.deepEqual(M.rowsForBrief(M.checkBrief(U, { text: "x" }).brief).project.styleLock, { format: "auto", look: "auto" });
  assert.deepEqual([P.matchMood("Suspense"), P.matchMood("dark suspense score"), P.matchMood("lofi chill"), P.matchMood("polka"), P.matchMood("")], ["Suspense", "Suspense", "Lofi", undefined, undefined]);
  assert.equal(P.settleMusic({ format: "drama" }, true).musicMood, "Dramatic");
  assert.equal(P.settleMusic({ format: "clip" }, true).musicMood, "Cinematic");
  assert.equal(P.settleMusic({ format: "clip", musicMood: "Cozy" }, true).musicMood, "Cozy");
  assert.equal("musicMood" in P.settleMusic({ format: "clip", musicMood: "Cozy" }, false), false);
});

await test("tier lock on the server: Best needs Pro or higher; lab users test every tier", () => {
  assert.equal(M.tierBlocked("good", null), null);
  assert.equal(M.tierBlocked("better", "creator"), null);
  assert.match(M.tierBlocked("best", "creator"), /^Best \(Seedance 2\.5 Flash\) needs the Pro plan or higher/);
  assert.match(M.tierBlocked("best", null), /Pro plan/);
  assert.equal(M.tierBlocked("best", "pro"), null);
  assert.equal(M.tierBlocked("best", "creator", true), null);
});

await test("cast photos: the user's images go to the cast in order, never over a photo already set", () => {
  const p = plan();
  p.cast[0].refs = { photo: "studio/u/uploads/mine.png" };
  const out = M.castPhotos(p, ["k1", "k2"]);
  assert.deepEqual(out.cast.map((c) => c.refs), [{ photo: "studio/u/uploads/mine.png" }, { photo: "k1" }]);
  assert.equal(M.castPhotos(p, []), p);
});

await test("edits: a changed action or line remakes that clip; narration, text, captions only re-assemble", () => {
  const p = plan();
  const a = M.applyPlanEdits(p, { title: "  Night   Shift 2 ", captionStyle: "subtitles", musicMood: "", endCard: "", beats: [{ id: "b1", narration: "New line.", overlays: ["Mia Torres"] }] }, U);
  assert.deepEqual(a.remake, []);
  assert.equal(a.changed, true);
  assert.deepEqual([a.plan.title, a.plan.captionStyle, a.plan.musicMood, a.plan.endCard, a.plan.beats[0].narration, a.plan.beats[0].overlays[0].text], ["Night Shift 2", "subtitles", undefined, undefined, "New line.", "Mia Torres"]);
  const b = M.applyPlanEdits(p, { beats: [{ id: "b1", dialogue: ["Who is it?"] }, { id: "b2", shots: ["A bed, still warm"] }, { id: "b3", overlays: ["Day 48"] }] }, U);
  assert.deepEqual(b.remake.sort(), ["b1", "b2"]);
  assert.equal(b.plan.beats[1].shots[0].action, "A bed, still warm");
  const none = M.applyPlanEdits(p, { beats: [{ id: "b1", summary: "", dialogue: ["Who's there?"] }] }, U);
  assert.deepEqual([none.changed, none.remake], [false, []]);
  assert.equal(M.applyPlanEdits(p, { captionStyle: "rainbow" }, U).plan.captionStyle, "auto");
});

await test("edits: a new look or photo drops that character's made images (photo kept) and remakes their clips", () => {
  const p = plan();
  const look = M.applyPlanEdits(p, { cast: [{ id: "mia", look: "nurse in red scrubs" }] }, U);
  assert.deepEqual([look.remake, look.plan.cast[0].refs, look.plan.cast[0].voiceId], [["b1"], undefined, "v1"]);
  const photo = M.applyPlanEdits(p, { cast: [{ id: "leo", photo: `studio/${U}/uploads/leo.png` }] }, U);
  assert.deepEqual([photo.remake, photo.plan.cast[1].refs], [["b2"], { photo: `studio/${U}/uploads/leo.png` }]);
  const foreign = M.applyPlanEdits(p, { cast: [{ id: "leo", photo: "studio/someone-else/uploads/x.png" }] }, U);
  assert.deepEqual([foreign.remake, foreign.plan.cast[1].refs], [[], undefined]);
  const keepPhoto = M.applyPlanEdits(photo.plan, { cast: [{ id: "leo", look: "old man with a cane" }] }, U);
  assert.deepEqual(keepPhoto.plan.cast[1].refs, { photo: `studio/${U}/uploads/leo.png` });
  const removed = M.applyPlanEdits(photo.plan, { cast: [{ id: "leo", photo: null }] }, U);
  assert.deepEqual([removed.remake, removed.plan.cast[1].refs], [["b2"], undefined]);
});

await test("progress: render rows → stages; a voice sample is a reference, a changed voice is voice work", () => {
  const row = (name, kind, status) => ({ id: `ep:r1:${name}`, kind, status, error: null, r2_key: null, created_at: "", finished_at: null });
  const rows = [
    row("cast-mia-headshot", "image", "succeeded"), row("voice-mia", "audio", "succeeded"),
    row("b1", "beat", "succeeded"), row("b2", "beat", "running"),
    row("narration-b1", "audio", "succeeded"), row("voice-b1", "audio", "failed"), row("assembly", "episode", "queued"),
  ];
  const s = M.runStages(rows, { beatIds: ["b1", "b2", "b3"], clipsToMake: 2, narrated: true, music: true, finished: false });
  const by = Object.fromEntries(s.map((x) => [x.id, `${x.state}:${x.done}/${x.total}`]));
  assert.deepEqual(by, { references: "done:2/2", clips: "working:1/2", voice: "failed:1/2", music: "waiting:0/0", assembly: "waiting:0/1" });
  const end = M.runStages(rows, { beatIds: ["b1", "b2", "b3"], clipsToMake: 2, narrated: true, music: true, finished: true });
  assert.deepEqual(end.map((x) => x.state), ["done", "failed", "failed", "skipped", "failed"]);
  const none = M.runStages([], { beatIds: [], clipsToMake: 0, narrated: false, music: false, finished: true });
  assert.deepEqual(none.map((x) => x.id), ["clips", "assembly"]);
  assert.match(M.newRunId(), /^[a-z0-9]{2,16}$/);
  assert.equal(M.runOf("ep:r9:b1"), "r9");
});

await test("next-run credits: made clips are kept; assembly is paid on every run", () => {
  const p = plan();
  const all = PE.pendingCredits(p, [], "https://m");
  const keepB1 = PE.pendingCredits(p, ["b1"], "https://m");
  const none = PE.pendingCredits(p, ["b1", "b2"], "https://m");
  assert.equal(none, 4 * 16);
  assert.ok(all > keepB1 && keepB1 > none);
  assert.equal(all, PE.planCredits(p, "https://m"));
});

// ---------------------------------------------------------------- R2a · A6
await test("Visuals: checked, auto by default, kept in style_lock only when chosen", () => {
  assert.equal(M.checkBrief(U, { text: "x" }).brief.visuals, "auto");
  assert.equal(M.checkBrief(U, { text: "x", visuals: "everything" }).brief.visuals, "auto");
  const { brief } = M.checkBrief(U, { text: "x", visuals: "graphics", format: "explainer", look: "storybook" });
  assert.deepEqual([brief.format, brief.look], ["explainer", "storybook"]);
  assert.deepEqual(M.rowsForBrief(brief).project.styleLock, { format: "explainer", look: "storybook", visuals: "graphics" });
  assert.equal(M.rowsForBrief({ ...brief, visuals: "auto" }).project.styleLock.visuals, undefined);
});

await test("Change to…: a clip switches type, is made again, and the credits follow; a speaking clip stays AI video", () => {
  const p = plan();
  const before = PE.pendingCredits(p, ["b1", "b2"], "https://m");
  const still = M.applyPlanEdits(p, { beats: [{ id: "b2", type: "still" }] }, U);
  const b2 = still.plan.beats[1];
  assert.deepEqual([b2.source, b2.motion, b2.shots, b2.mode, b2.summary === p.beats[1].summary], ["still", "push-in", undefined, undefined, true]);
  assert.deepEqual(still.remake, ["b2"]);
  const stillCost = PE.pendingCredits(still.plan, ["b1"], "https://m");
  assert.ok(stillCost > before && stillCost < PE.pendingCredits(p, ["b1"], "https://m"), "a still costs a little; less than the AI clip it replaced");
  const stock = M.applyPlanEdits(p, { beats: [{ id: "b2", type: "stock" }] }, U).plan.beats[1];
  assert.deepEqual([stock.source, stock.castIds, stock.stock.query.length > 0], ["stock", [], true]);
  assert.equal(PE.pendingCredits(M.applyPlanEdits(p, { beats: [{ id: "b2", type: "graphic" }] }, U).plan, ["b1"], "https://m"), before, "graphics and stock cost only assembly");
  const graphic = M.applyPlanEdits(p, { beats: [{ id: "b2", type: "graphic" }] }, U).plan.beats[1];
  assert.deepEqual([graphic.source, graphic.template.id], ["template", "kinetic"]);
  assert.throws(() => M.applyPlanEdits(p, { beats: [{ id: "b1", type: "still" }] }, U), /Someone speaks in this clip/);
  // Back to AI video: within the model's lengths, with one shot to start from.
  const short = M.applyPlanEdits(p, { beats: [{ id: "b3", type: "ai_video" }] }, U).plan.beats[2];
  assert.deepEqual([short.source, short.seconds, short.shots.length, short.mode], ["ai_video", 4, 1, "text"]);
});

await test("edits: still motion, stock search and graphic words; a graphic that doesn't fit is refused", () => {
  const p = M.applyPlanEdits(plan(), { beats: [{ id: "b2", type: "still" }] }, U).plan;
  assert.equal(M.applyPlanEdits(p, { beats: [{ id: "b2", motion: "parallax" }] }, U).plan.beats[1].motion, "parallax");
  assert.equal(M.applyPlanEdits(p, { beats: [{ id: "b2", motion: "spin" }] }, U).plan.beats[1].motion, "push-in");
  const withStock = structuredClone(p);
  withStock.beats[1] = { ...withStock.beats[1], source: "stock", stock: { query: "rain", key: "studio/k.mp4", seconds: 9 } };
  delete withStock.beats[1].motion;
  const searched = M.applyPlanEdits(Plan.parseEpisodePlan(withStock), { beats: [{ id: "b2", stockQuery: "snowy street" }] }, U);
  assert.deepEqual(searched.plan.beats[1].stock, { query: "snowy street" }, "a new search drops the old clip");
  assert.deepEqual(searched.remake, []);
  const listPlan = structuredClone(plan());
  listPlan.beats[2] = { ...listPlan.beats[2], template: { id: "list", props: { title: "Top tips", items: ["Sleep", "Walk"] } } };
  const lp = Plan.parseEpisodePlan(listPlan);
  const edited = M.applyPlanEdits(lp, { beats: [{ id: "b3", graphic: { title: "Best tips", items: ["Sleep more", "Walk daily"] } }] }, U);
  assert.deepEqual(edited.plan.beats[2].template, { id: "list", props: { title: "Best tips", items: ["Sleep more", "Walk daily"] } });
  assert.throws(() => M.applyPlanEdits(lp, { beats: [{ id: "b3", graphic: { items: ["x".repeat(61), "y"] } }] }, U), /List/);
});

// ---------------------------------------------------------------- D1 store
const proxy = await getPlatformProxy({ configPath: "wrangler.studio-test.jsonc", persist: false, envFiles: [] });
try {
  const d1 = proxy.env.DB;
  for (const file of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await d1.prepare(stmt).run();
  }
  const S = await loadScriptModule("lib/studio/make-store.ts");
  const one = (sql, ...a) => d1.prepare(sql).bind(...a).first();
  const run = (sql, ...a) => d1.prepare(sql).bind(...a).run();
  const user = crypto.randomUUID();
  await run("insert into user (id, email) values (?, 'm@example.test')", user);

  await test("store: create → load; save edits marks clips to remake; claim blocks a second render; lab groups", async () => {
    const { brief } = M.checkBrief(user, { text: "A ghost in room 4", format: "narrated", aspect: "4:5", tier: "best", refs: [`studio/${user}/uploads/a.png`] });
    const id = await S.createEpisode(d1, user, brief, { lab: "g1" });
    const ep = await S.loadEpisode(d1, user, id);
    assert.deepEqual([ep.status, ep.aspect, ep.tier, ep.refs, ep.plan], ["draft", "4:5", "best", [`studio/${user}/uploads/a.png`], null]);
    assert.equal((await one("select json_extract(p.style_lock, '$.format') f from studio_projects p join studio_episodes e on e.project_id = p.id where e.id = ?", id)).f, "narrated");
    assert.equal(await S.loadEpisode(d1, "someone-else", id), null);

    const p = plan();
    await run("update studio_episodes set plan = ?, status = 'ready' where id = ?", JSON.stringify(p), id);
    for (const [i, b] of p.beats.entries()) {
      await run("insert into studio_shots (id, user_id, episode_id, position, beat_id, source, duration_s, status) values (?, ?, ?, ?, ?, ?, ?, ?)", crypto.randomUUID(), user, id, i, b.id, b.source, b.seconds, b.source === "ai_video" ? "ready" : "planned");
    }
    const shots = await S.loadShots(d1, user, id);
    assert.deepEqual(S.readyBeats(p, shots), ["b1", "b2"]);
    assert.equal(S.nextRunCredits(p, shots, "https://m"), 64);

    const edit = M.applyPlanEdits(p, { beats: [{ id: "b2", shots: ["A bed, still warm"] }] }, user);
    assert.equal(await S.savePlan(d1, user, id, edit.plan, 1, edit.remake), true);
    assert.deepEqual(S.readyBeats(edit.plan, await S.loadShots(d1, user, id)), ["b1"]);

    assert.equal(await S.claimRender(d1, user, id), true);
    assert.equal(await S.claimRender(d1, user, id), false, "already rendering");
    assert.equal(await S.savePlan(d1, user, id, edit.plan, 1, []), false, "no edits while rendering");
    await S.settleStuck(d1, user, id, "failed");
    assert.equal((await S.loadEpisode(d1, user, id)).status, "failed");

    await run("insert into renders (id, user_id, episode_id, kind, status, r2_key, credits_charged, created_at, finished_at) values (?, ?, ?, 'episode', 'succeeded', 'studio/x/final.mp4', 64, '2026-12-06T10:00:00Z', '2026-12-06T10:02:00Z')", `${id}:r1:assembly`, user, id);
    assert.equal((await S.latestOutput(d1, user, id)).r2_key, "studio/x/final.mp4");
    assert.deepEqual((await S.finishedEpisodes(d1, user)).map((e) => e.id), [id]);
    const lab = await S.labEpisodes(d1, user);
    assert.deepEqual([lab.length, lab[0].lab, lab[0].totals.credits, lab[0].runSeconds, lab[0].output], [1, "g1", 64, 120, "studio/x/final.mp4"]);
  });
} finally {
  await proxy.dispose();
}

if (failed) {
  console.error(`\n${failed} make test(s) failed`);
  process.exit(1);
}
console.log("\nmake tests passed");

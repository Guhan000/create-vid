// Studio R3 (saved characters and series), $0: the character library and
// its consent, the character job's credits, saved cast in plans, series
// bible and release plan, and Make it a series, on an in-memory D1.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = "false";
process.env.WRANGLER_SEND_METRICS = "false";

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

const C = await loadScriptModule("lib/studio/characters.ts");
const CA = await loadScriptModule("lib/engine/character-assets.ts");
const CJ = await loadScriptModule("lib/engine/character-job.ts");
const Prov = await loadScriptModule("lib/providers/index.ts");
const Mock = await loadScriptModule("lib/providers/adapters/mock.ts");
const EL = await loadScriptModule("lib/audio/elevenlabs.ts");
const ASM = await loadScriptModule("lib/engine/assemble.ts");
const Make = await loadScriptModule("lib/studio/make.ts");
const P = await loadScriptModule("lib/engine/planner.ts");
const PE = await loadScriptModule("lib/engine/plan-episode.ts");
const A = await loadScriptModule("lib/engine/assets.ts");
const G = await loadScriptModule("lib/llm/gemini.ts");
const SR = await loadScriptModule("lib/engine/series.ts");
const SM = await loadScriptModule("lib/engine/series-memory.ts");
const Plan = await loadScriptModule("lib/engine/plan.ts");
const SL = await loadScriptModule("lib/studio/schedule-link.ts");
const U = "user-1";
const up = (name, u = U) => `studio/${u}/uploads/${name}`;

// ---------------------------------------------------------------- C1/C2 checks
await test("character form: a name, then photos with consent (D12) or a described look; a catalog voice", () => {
  assert.equal(C.checkCharacter(U, {}).error, "Give your character a name.");
  assert.match(C.checkCharacter(U, { name: "x".repeat(41), look: "y" }).error, /under 40/);
  assert.equal(C.checkCharacter(U, { name: "Mia" }).error, "Add photos or describe how your character looks.");
  assert.equal(C.checkCharacter(U, { name: "Mia", photos: [up("a.png")] }).error, "Tick \"This is me, or I have this person's permission.\" to use the photos.");
  assert.equal(C.checkCharacter(U, { name: "Mia", photos: [up("a.png", "other")], consent: true }).error, "A photo isn't one of your uploads. Upload it again.");
  assert.match(C.checkCharacter(U, { name: "Mia", photos: [1, 2, 3, 4, 5].map((i) => up(`${i}.png`)), consent: true }).error, /up to 4/);
  assert.equal(C.checkCharacter(U, { name: "Mia", look: "red hair", voiceId: "bad id!" }).error, "Pick a voice from the list.");
  assert.deepEqual(C.checkCharacter(U, { name: "  Mia  Rose ", look: " 28, red   hair ", voiceId: "EXAVITQu4vr4xnSDxMaL" }).input, { name: "Mia Rose", look: "28, red hair", voiceId: "EXAVITQu4vr4xnSDxMaL", photos: [], consent: false });
  assert.deepEqual(C.checkCharacter(U, { name: "Mia", photos: [up("a.png"), up("b.png")], consent: true }).input, { name: "Mia", look: "", voiceId: null, photos: [up("a.png"), up("b.png")], consent: true });
});

await test("character job plan: photos → headshot and full body from them; a look → text then full body from the headshot; price", () => {
  const ctx = { userId: U, runId: "r1", mediaBaseUrl: "https://m" };
  const fromPhotos = CA.characterAssets({ id: "c1", name: "Mia", look: "", voiceId: "v123", photoKeys: [up("a.png"), up("b.png")] }, ctx);
  assert.deepEqual(fromPhotos.map((a) => [a.name, a.key]), [["headshot", `studio/${U}/characters/c1/headshot-r1.png`], ["fullbody", `studio/${U}/characters/c1/fullbody-r1.png`], ["voice", `studio/${U}/characters/c1/voice-v123-r1.mp3`]]);
  assert.deepEqual(fromPhotos[0].request.images, [`https://m/${up("a.png")}`, `https://m/${up("b.png")}`]);
  assert.deepEqual(fromPhotos[1].after, [], "the full body comes from the photo");
  assert.match(fromPhotos[0].request.prompt, /Using the character in image 1/);
  assert.match(fromPhotos[2].text, /^Hi, I'm Mia\./);
  const fromLook = CA.characterAssets({ id: "c2", name: "Leo", look: "40, grey beard", voiceId: null, photoKeys: [] }, ctx);
  assert.deepEqual(fromLook.map((a) => a.name), ["headshot", "fullbody"], "no voice, no sample");
  assert.equal(fromLook[0].request.images, undefined);
  assert.deepEqual(fromLook[1].after, ["headshot"]);
  assert.deepEqual(CA.characterAssets({ id: "c2", name: "Leo", look: "x", voiceId: "v123", photoKeys: [] }, ctx, { images: false, voice: true }).map((a) => a.name), ["voice"], "a new voice only remakes the sample");
  const price = CA.characterPrice({ photos: false, voice: true });
  assert.ok(price > CA.characterPrice({ photos: false, voice: false }) && CA.characterPrice({ photos: false, voice: false }) > 0);
  assert.equal(price, CA.characterCredits(CA.characterAssets({ id: "x", name: "Character", look: "x", voiceId: "v", photoKeys: [] }, ctx)), "the form's price is what the job holds");
});


// ---------------------------------------------------------------- C3 saved cast in plans
const SID = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
await test("Cast pill: castIds are checked (ids, no repeats, up to 4) and stored in style_lock", () => {
  const base = { mode: "idea", text: "A heist", format: "drama" };
  assert.deepEqual(Make.checkBrief(U, { ...base, castIds: [SID[0], SID[0], SID[1]] }).brief.castIds, SID, "repeats dropped");
  assert.equal(Make.checkBrief(U, base).brief.castIds, undefined);
  assert.equal(Make.checkBrief(U, { ...base, castIds: ["nope"] }).error, "Pick your characters from the Cast list.");
  const five = [1, 2, 3, 4, 5].map((i) => `0000000${i}-0000-4000-8000-000000000000`);
  assert.equal(Make.checkBrief(U, { ...base, castIds: five }).error, "Pick up to 4 characters.");
  const preset = Make.checkBrief(U, { presetId: "anime-moment", presetInputs: { text: "First snow" }, castIds: [SID[1]] });
  assert.deepEqual(preset.brief.castIds, [SID[1]], "a preset video can cast saved characters too");
  const rows = Make.rowsForBrief(Make.checkBrief(U, { ...base, castIds: [SID[0]] }).brief);
  assert.deepEqual(rows.project.styleLock.cast, [SID[0]]);
  assert.equal(Make.rowsForBrief(Make.checkBrief(U, base).brief).project.styleLock.cast, undefined);
  assert.deepEqual(PE.savedCastIds(JSON.stringify([SID[0], "x", SID[0], SID[1]])), SID);
  assert.deepEqual(PE.savedCastIds("not json"), []);
});

const storyReply = (over = {}) => ({
  analysis: {}, title: "The Vault", logline: "x", look: "x", musicMood: "Suspense",
  narration: { voice: "none", person: "third", pronoun: "they", voiceStyle: "", castId: "" },
  cast: [{ id: "mia", name: "Mia", look: "a girl with a red scarf", voice: "bright" }, { id: "guard", name: "Guard", look: "old guard", voice: "gruff" }],
  places: [{ id: "vault", look: "bank vault" }],
  lines: [{ id: "L1", kind: "dialogue", speaker: "mia", text: "Open it.", delivery: "" }],
  beats: [
    { summary: "Mia faces the guard.", seconds: 10, placeId: "vault", castIds: ["mia", "guard"], lineIds: ["L1"], onScreenText: "", clipType: "ai_video" },
    { summary: "The door swings open.", seconds: 10, placeId: "vault", castIds: [], lineIds: [], onScreenText: "", clipType: "ai_video" },
  ],
  endCardText: "",
  ...over,
});
const shotsReply = (req) => {
  const seconds = JSON.parse(/BEAT LENGTHS \(seconds, by index\): (\[[^\]]*\])/.exec(req.user)[1]);
  const st = JSON.parse(req.user.split("STORY:\n")[1]);
  return { beats: seconds.map((sec, i) => ({ index: i, shots: [{ seconds: sec, framing: "medium shot", camera: "static", action: "They wait", lineIds: st.beats[i].lineIds }], frame: { scene: "a vault" }, overlays: [], sensitive: false })) };
};
const planBase = { mode: "idea", text: "Mia robs a bank vault", targetSeconds: 20, format: "drama", look: "cinematic", aspect: "9:16", language: "en", tier: "better", captionStyle: "auto" };
const savedMia = { savedId: SID[0], name: "Mia Stone", look: "28, short black bob, yellow raincoat" };
const savedRex = { savedId: SID[1], name: "Rex", look: "a scruffy brown terrier" };

await test("planner: saved characters keep their exact names and looks, carry savedId, and are told to the model", async () => {
  const llm = G.scriptedLlm({ story: [storyReply()], shots: shotsReply });
  const { plan } = await P.planEpisode({ ...planBase, savedCast: [savedMia, savedRex] }, llm);
  assert.match(llm.calls[0].system, /THE USER'S OWN CHARACTERS/);
  assert.match(llm.calls[0].system, /- Mia Stone: 28, short black bob, yellow raincoat/);
  const mia = plan.cast.find((c) => c.savedId === SID[0]);
  assert.deepEqual([mia.id, mia.name, mia.look], ["mia", "Mia Stone", savedMia.look], "the story's Mia is the saved Mia (first name)");
  const rex = plan.cast.find((c) => c.savedId === SID[1]);
  assert.deepEqual([rex.name, rex.look], ["Rex", savedRex.look], "a character the story left out is added");
  assert.ok(plan.beats.some((b) => b.castIds.includes(rex.id)), "and is on screen (the scene with nobody in it)");
  assert.equal(plan.cast.find((c) => c.id === "guard").savedId, undefined, "the planner may add others");
  // Mock mode (no model): the picked characters are the cast of every clip.
  const mock = await P.planEpisode({ ...planBase, savedCast: [savedRex] }, null);
  assert.deepEqual(mock.plan.cast.map((c) => [c.name, c.savedId]), [["Rex", SID[1]]]);
  assert.ok(mock.plan.beats.filter((b) => b.source === "ai_video").every((b) => b.castIds.includes(mock.plan.cast[0].id)));
});

await test("saved cast reach the plan with their pictures and voice, so no new sheet or sample is made", async () => {
  const { plan } = await P.planEpisode({ ...planBase, savedCast: [savedMia] }, G.scriptedLlm({ story: [storyReply()], shots: shotsReply }));
  const char = { id: SID[0], name: "Mia Stone", look: savedMia.look, voiceId: "EXAVITQu4vr4xnSDxMaL", voiceSampleKey: `studio/${U}/characters/${SID[0]}/voice-EXAVITQu4vr4xnSDxMaL-r1.mp3`, headshotKey: "studio/h.png", fullBodyKey: "studio/f.png", photoKeys: [up("a.png")] };
  const withRefs = PE.savedCastRefs(plan, [char]);
  const mia = withRefs.cast.find((c) => c.savedId === SID[0]);
  assert.deepEqual(mia.refs, { photo: up("a.png"), headshot: "studio/h.png", fullBody: "studio/f.png" });
  assert.equal(mia.voiceId, char.voiceId);
  assert.equal(mia.voiceSample, char.voiceSampleKey);
  assert.ok(mia.voiceSampleSeconds > 0);
  const { assets, plan: after } = A.planAssets(withRefs, { userId: U, episodeId: "e1", runId: "r1", mediaBaseUrl: "https://m" });
  assert.ok(!assets.some((a) => a.castId === mia.id), "no headshot, full body or voice sample for a saved character");
  assert.ok(assets.some((a) => a.kind === "image" && a.castId === "guard"), "other cast still get theirs");
  const kept = after.cast.find((c) => c.id === mia.id);
  assert.equal(kept.voiceSample, char.voiceSampleKey, "the library sample is reused (Better uses voice references)");
  assert.equal(PE.savedCastRefs(plan, []), plan);
});

// ---------------------------------------------------------------- C4–C6 series (pure)
const ep1Plan = (over = {}) => ({
  version: 1, title: "The Vault", format: "drama", look: "cinematic", aspect: "9:16", language: "en", targetSeconds: 20, tier: "better", captionStyle: "auto", musicMood: "Suspense",
  story: { logline: "Mia robs the vault her father guards", ending: "Who tipped off the police?" },
  cast: [{ id: "mia", name: "Mia", look: "red scarf", refs: { headshot: "mh.png", fullBody: "mf.png" }, voiceId: "EXAVITQu4vr4xnSDxMaL" }, { id: "dad", name: "Dad", look: "old guard" }],
  places: [{ id: "vault", look: "a bank vault" }],
  beats: [
    { id: "b1", source: "ai_video", seconds: 10, prompt: "x", summary: "Mia slips into the bank", castIds: ["mia"], dialogue: [], overlays: [], mode: "text", shots: [{ at: 0, until: 10, framing: "wide", camera: "static", action: "x" }] },
    { id: "b2", source: "ai_video", seconds: 10, prompt: "x", summary: "Dad catches her at the vault door", castIds: ["mia", "dad"], dialogue: [], overlays: [], mode: "text", shots: [{ at: 0, until: 10, framing: "wide", camera: "static", action: "x" }], continuity: { endsOn: "Mia and Dad face each other as sirens wail outside" } },
  ],
  ...over,
});

await test("bible: drafted by the model (D14), or built from episode 1 in code; checked and trimmed", async () => {
  const plan = Plan.parseEpisodePlan(ep1Plan());
  const code = await SR.draftBible(plan, null);
  assert.equal(code.fallback, true);
  assert.equal(code.costUsd, 0);
  assert.deepEqual(code.bible.characters.map((c) => [c.name, c.look]), [["Mia", "red scarf"], ["Dad", "old guard"]]);
  assert.deepEqual(code.bible.world, { setting: "a bank vault", tone: "Suspense", look: "cinematic" });
  assert.equal(code.summary, "Mia robs the vault her father guards. Mia slips into the bank. Dad catches her at the vault door.");
  assert.equal(code.bible.plotSoFar, `Episode 1: ${code.summary}`);
  assert.deepEqual(code.bible.openThreads, ["Who tipped off the police?"]);
  const reply = { summary: "Mia tries the vault.", characters: [{ name: "Mia", look: "red scarf", role: "thief" }], world: { setting: "Chicago", tone: "tense", look: "noir" }, plotSoFar: "Mia was caught.", openThreads: ["Who called the police?", "x".repeat(300)] };
  const llm = G.scriptedLlm({ bible: [reply] });
  const model = await SR.draftBible(plan, llm);
  assert.equal(model.fallback, false);
  assert.match(llm.calls[0].user, /Dad catches her at the vault door/);
  assert.equal(model.summary, "Mia tries the vault.");
  assert.equal(model.bible.openThreads[1].length, 200, "trimmed to the limit");
  const bad = await SR.draftBible(plan, G.scriptedLlm({ bible: [new Error("down")] }));
  assert.equal(bad.fallback, true, "a failed call falls back to code");
  assert.deepEqual(SR.parseBible({ characters: [{ name: "" }, "x", { name: "A", look: 3 }], openThreads: "no" }), { characters: [{ name: "A", look: "", role: "" }], world: { setting: "", tone: "", look: "" }, plotSoFar: "", openThreads: [] });
});

await test("bible update after an episode: plot extended, threads updated, existing characters never changed", async () => {
  const bible = { characters: [{ name: "Mia", look: "red scarf", role: "thief" }], world: { setting: "Chicago", tone: "tense", look: "noir" }, plotSoFar: "Episode 1: Mia was caught.", openThreads: ["Who called the police?"] };
  const ep2 = Plan.parseEpisodePlan(ep1Plan({ title: "The Escape", story: { logline: "Mia escapes custody" }, cast: [{ id: "mia", name: "Mia", look: "red scarf" }, { id: "dad", name: "Dad", look: "old guard" }, { id: "det", name: "Detective Ross", look: "grey suit" }] }));
  const reply = { summary: "Mia escapes.", characters: [{ name: "Mia", look: "BLONDE NOW", role: "x" }, { name: "Detective Ross", look: "grey suit", role: "hunter" }], world: { setting: "", tone: "", look: "" }, plotSoFar: "Episode 1: caught. Episode 2: escaped.", openThreads: ["Ross is on her trail"] };
  const llm = G.scriptedLlm({ "bible-update": [reply] });
  const up = await SR.updateBible(bible, ep2, 2, llm);
  assert.match(llm.calls[0].system, /Episode 2 just finished/);
  assert.deepEqual(up.bible.characters.map((c) => [c.name, c.look]), [["Mia", "red scarf"], ["Detective Ross", "grey suit"]], "Mia's look kept; Ross added");
  assert.deepEqual(up.bible.world, bible.world, "an empty world from the model keeps the old one");
  assert.deepEqual([up.bible.plotSoFar, up.bible.openThreads, up.summary], ["Episode 1: caught. Episode 2: escaped.", ["Ross is on her trail"], "Mia escapes."]);
  const code = await SR.updateBible(bible, ep2, 2, null);
  assert.equal(code.bible.plotSoFar, `Episode 1: Mia was caught.\nEpisode 2: ${code.summary}`);
  assert.deepEqual(code.bible.openThreads, ["What happens after: Mia and Dad face each other as sirens wail outside"]);
  assert.ok(code.bible.characters.some((c) => c.name === "Detective Ross"));
});

await test("episode N gets the bible, the last summary, its final moment and the open threads", () => {
  const bible = SR.parseBible({ characters: [{ name: "Mia", look: "red scarf" }], world: { setting: "Chicago" }, plotSoFar: "Mia was caught.", openThreads: ["Who called the police?"] });
  const ctx = JSON.parse(SR.seriesContext({ title: "Heist Girl", number: 2, bible, last: { title: "The Vault", summary: "Mia is caught by her own father.", plan: Plan.parseEpisodePlan(ep1Plan()) } }));
  assert.deepEqual(ctx.lastEpisode, { title: "The Vault", summary: "Mia is caught by her own father.", endsOn: "Mia and Dad face each other as sirens wail outside" });
  assert.deepEqual(ctx.openThreads, ["Who called the police?"]);
  assert.equal(ctx.bible.plotSoFar, "Mia was caught.");
  assert.equal(ctx.episode, 2);
});

await test("Previously on… (C6): a 3 s title card first, from the summary; a valid plan", () => {
  const plan = Plan.parseEpisodePlan(ep1Plan());
  const out = Plan.parseEpisodePlan(SR.withPreviously(plan, "Heist Girl", "Mia broke into the vault her father guards, and he caught her red-handed as the alarms went off. Then more."));
  assert.equal(out.beats.length, 3);
  const card = out.beats[0];
  assert.deepEqual([card.id, card.seconds, card.source, card.template.id], ["previously", 3, "template", "title"]);
  assert.equal(card.template.props.kicker, "Previously on Heist Girl");
  assert.ok(card.template.props.text.length <= 80 && card.template.props.text.endsWith("…"));
  assert.equal(SR.withPreviously(out, "Heist Girl", "Short one.").beats.filter((b) => b.id === "previously").length, 1, "never twice");
  assert.equal(SR.withPreviously(plan, "X", "").beats.length, 2, "no summary, no card");
});

await test("release plan next slots (D15): US time zones, DST, weekdays, weekly, taken slots, manual", () => {
  const from = new Date("2026-10-30T12:00:00Z"); // Friday; US DST ends Sunday Nov 1
  const iso = (ds) => ds.map((d) => d.toISOString());
  const ny = (o) => SR.parseReleasePlan({ timezone: "America/New_York", timeLocal: "19:00", ...o });
  assert.deepEqual(iso(SR.nextSlots(ny({ cadence: "daily" }), from, 3)), ["2026-10-30T23:00:00.000Z", "2026-10-31T23:00:00.000Z", "2026-11-02T00:00:00.000Z"], "7 PM stays 7 PM across DST");
  assert.deepEqual(iso(SR.nextSlots(ny({ cadence: "weekdays" }), from, 3)), ["2026-10-30T23:00:00.000Z", "2026-11-03T00:00:00.000Z", "2026-11-04T00:00:00.000Z"]);
  assert.deepEqual(iso(SR.nextSlots(ny({ cadence: "weekly", weekday: 3 }), from, 2)), ["2026-11-05T00:00:00.000Z", "2026-11-12T00:00:00.000Z"]);
  assert.deepEqual(iso(SR.nextSlots(ny({ cadence: "weekly" }), from, 2)), ["2026-10-31T23:00:00.000Z", "2026-11-08T00:00:00.000Z"], "no day set: tomorrow's weekday");
  assert.deepEqual(iso(SR.nextSlots(ny({ cadence: "daily" }), from, 1, [new Date("2026-10-30T23:30:00Z")])), ["2026-10-31T23:00:00.000Z"], "a taken slot is skipped");
  assert.deepEqual(iso(SR.nextSlots(ny({ cadence: "daily" }), new Date("2026-10-30T22:50:00Z"), 1)), ["2026-10-31T23:00:00.000Z"], "at least 15 minutes out");
  assert.deepEqual(iso(SR.nextSlots(SR.parseReleasePlan({ cadence: "daily", timezone: "America/Los_Angeles", timeLocal: "09:00" }), from, 1)), ["2026-10-30T16:00:00.000Z"]);
  assert.deepEqual(SR.nextSlots(ny({ cadence: "manual" }), from, 3), []);
  assert.deepEqual(SR.parseReleasePlan({ cadence: "hourly", timeLocal: "25:00", timezone: "Europe/Paris", platforms: ["youtube", "x", "youtube"] }), { cadence: "weekly", timeLocal: "19:00", timezone: "America/New_York", platforms: ["youtube"] });
  assert.equal(SL.scheduleHref("e1", { at: new Date("2026-11-02T00:00:00Z"), timezone: "America/New_York", platforms: ["youtube", "tiktok"] }), "/schedule?video=ep%3Ae1&at=2026-11-01T19%3A00&zone=America%2FNew_York&platforms=youtube%2Ctiktok");
  assert.equal(SL.scheduleHref("e1", null), "/schedule?video=ep%3Ae1");
});

const proxy = await getPlatformProxy({ configPath: "wrangler.studio-test.jsonc", persist: false, envFiles: [] });
try {
  const d1 = proxy.env.DB;
  for (const file of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await d1.prepare(stmt).run();
  }
  const run = (sql, ...a) => d1.prepare(sql).bind(...a).run();
  const user = crypto.randomUUID(), other = crypto.randomUUID();
  for (const [u, e] of [[user, "c@example.test"], [other, "o@example.test"]]) {
    await run("insert into user (id, email) values (?, ?)", u, e);
    await run("insert into credit_accounts (user_id, balance) values (?, 5000)", u);
  }

  await test("library: create (making) → finish → list; edit, archive, restore; only the owner sees it", async () => {
    const input = C.checkCharacter(user, { name: "Mia", photos: [up("a.png", user)], consent: true, voiceId: "EXAVITQu4vr4xnSDxMaL" }).input;
    const id = await C.createCharacter(d1, user, input);
    let c = await C.getCharacter(d1, user, id);
    assert.deepEqual([c.status, c.source, c.saved, c.consent, c.photoKeys], ["making", "upload", true, true, [up("a.png", user)]]);
    assert.equal(await C.getCharacter(d1, other, id), null, "scoped by user");
    await C.finishCharacter(d1, user, id, { ok: true, headshotKey: "h.png", fullBodyKey: "f.png", voiceSampleKey: "v.mp3" });
    c = await C.getCharacter(d1, user, id);
    assert.deepEqual([c.status, c.headshotKey, c.fullBodyKey, c.voiceSampleKey], ["ready", "h.png", "f.png", "v.mp3"]);
    assert.deepEqual((await C.listCharacters(d1, user)).map((x) => x.id), [id]);
    assert.deepEqual(await C.listCharacters(d1, other), []);

    const same = await C.updateCharacter(d1, user, id, { name: "Mia Rose" });
    assert.deepEqual(same.remake, { images: false, voice: false }, "a new name makes nothing again");
    const changed = await C.updateCharacter(d1, user, id, { look: "now with a scar", voiceId: "pNInz6obpgDQGcFmaJgB" });
    assert.deepEqual(changed.remake, { images: true, voice: true });
    assert.equal((await C.updateCharacter(d1, other, id, { name: "x" })).error, "Character not found.");
    assert.ok(await C.startRemake(d1, user, id));
    assert.ok(!(await C.startRemake(d1, user, id)), "already making");
    assert.match((await C.updateCharacter(d1, user, id, { name: "y" })).error, /still being made/);
    await C.finishCharacter(d1, user, id, { ok: false, error: "The image model refused this look." });
    c = await C.getCharacter(d1, user, id);
    assert.deepEqual([c.status, c.error, c.headshotKey], ["failed", "The image model refused this look.", "h.png"], "a failed remake keeps the old pictures");

    assert.ok(!(await C.archiveCharacter(d1, other, id)));
    assert.ok(await C.archiveCharacter(d1, user, id));
    assert.deepEqual(await C.listCharacters(d1, user), []);
    assert.deepEqual((await C.listCharacters(d1, user, { archived: true })).map((x) => x.id), [id]);
    await C.archiveCharacter(d1, user, id, false);
    assert.equal((await C.listCharacters(d1, user)).length, 1);
    assert.deepEqual(await C.charactersById(d1, user, [id]), [], "a failed character can't be cast");
    await C.finishCharacter(d1, user, id, { ok: true });
    assert.deepEqual((await C.charactersById(d1, user, [id, "nope"])).map((x) => x.id), [id]);
    assert.deepEqual(await C.charactersById(d1, other, [id]), []);
    // Old rows (before 0005) stay out of the library.
    await run("insert into studio_cast (id, user_id, name) values (?, ?, 'Old')", crypto.randomUUID(), user);
    assert.equal((await C.listCharacters(d1, user)).length, 1);
  });

  await test("Save character on a finished video (D13): stored once, with its pictures and voice", async () => {
    const project = crypto.randomUUID(), ep = crypto.randomUUID();
    await run("insert into studio_projects (id, user_id, format) values (?, ?, 'clip')", project, user);
    const plan = {
      version: 1, title: "T", format: "drama", look: "cinematic", aspect: "9:16", language: "en", targetSeconds: 10, tier: "good", captionStyle: "auto",
      cast: [
        { id: "leo", name: "Leo", look: "40, grey beard", voice: "deep", voiceId: "pNInz6obpgDQGcFmaJgB", voiceSample: "s.mp3", refs: { headshot: "lh.png", fullBody: "lf.png" } },
        { id: "kid", name: "Kid", look: "8, freckles" },
      ],
      places: [],
      beats: [{ id: "b1", source: "ai_video", seconds: 10, prompt: "x", castIds: ["leo"], dialogue: [], mode: "text", shots: [{ at: 0, until: 10, framing: "wide", camera: "static", action: "Leo waits" }] }],
    };
    await run("insert into studio_episodes (id, user_id, project_id, number, target_seconds, plan, status) values (?, ?, ?, 1, 10, ?, 'ready')", ep, user, project, JSON.stringify(plan));
    assert.equal(await C.listCharacters(d1, user).then((l) => l.some((c) => c.name === "Leo")), false, "hidden until saved");
    const saved = await C.saveFromVideo(d1, user, ep, "leo");
    assert.ok(saved.ok, saved.error);
    const c = await C.getCharacter(d1, user, saved.id);
    assert.deepEqual([c.name, c.look, c.source, c.headshotKey, c.fullBodyKey, c.voiceId, c.voiceSampleKey, c.originEpisodeId, c.status], ["Leo", "40, grey beard", "from_video", "lh.png", "lf.png", "pNInz6obpgDQGcFmaJgB", "s.mp3", ep, "ready"]);
    assert.equal((await C.saveFromVideo(d1, user, ep, "leo")).id, saved.id, "saving twice keeps one");
    assert.equal((await C.saveFromVideo(d1, user, ep, "kid")).error, "Make the video first, so the character has its pictures.");
    assert.equal((await C.saveFromVideo(d1, user, ep, "nobody")).error, "That character isn't in this video.");
    assert.equal((await C.saveFromVideo(d1, other, ep, "leo")).error, "Video not found.");
  });

  await test("planning with the Cast pill: the user's own ready characters, with their library pictures; used in N videos", async () => {
    const mk = async (u, name, look) => {
      const id = await C.createCharacter(d1, u, C.checkCharacter(u, { name, look, voiceId: "EXAVITQu4vr4xnSDxMaL" }).input);
      await C.finishCharacter(d1, u, id, { ok: true, headshotKey: `studio/${u}/characters/${id}/headshot-r1.png`, fullBodyKey: `studio/${u}/characters/${id}/fullbody-r1.png`, voiceSampleKey: `studio/${u}/characters/${id}/voice-EXAVITQu4vr4xnSDxMaL-r1.mp3` });
      return id;
    };
    const nova = await mk(user, "Nova", "30, silver hair, leather jacket");
    const theirs = await mk(other, "Spy", "trench coat");
    const brief = Make.checkBrief(user, { mode: "idea", text: "Nova cracks a safe", format: "drama", look: "cinematic", length: "15", castIds: [nova, theirs] }).brief;
    const S = await loadScriptModule("lib/studio/make-store.ts");
    const epId = await S.createEpisode(d1, user, brief);
    const saved = await PE.planAndSaveEpisode({ d1, llm: null, mediaBaseUrl: "https://m" }, { episodeId: epId, userId: user });
    assert.deepEqual(saved.plan.cast.map((c) => [c.name, c.savedId, c.refs?.headshot]), [["Nova", nova, `studio/${user}/characters/${nova}/headshot-r1.png`]], "someone else's character is ignored");
    assert.equal(saved.plan.cast[0].look, "30, silver hair, leather jacket");
    assert.equal((await C.usedIn(d1, user, [nova]))[nova], 1);
  });

  await test("Make it a series (C4): the project converts, the video stays episode 1, the cast is saved, bible and release plan stored", async () => {
    const S = await loadScriptModule("lib/studio/series.ts");
    const project = crypto.randomUUID(), ep = crypto.randomUUID();
    await run("insert into studio_projects (id, user_id, format, style_lock) values (?, ?, 'clip', ?)", project, user, JSON.stringify({ format: "drama", look: "cinematic" }));
    await run("insert into studio_episodes (id, user_id, project_id, number, title, target_seconds, plan, status, tier, look, caption_style) values (?, ?, ?, 1, 'The Vault', 20, ?, 'planned', 'good', 'cinematic', 'word-pop')", ep, user, project, JSON.stringify(ep1Plan()));
    const setup = await S.seriesSetup(d1, user, ep);
    assert.deepEqual([setup.setup.title, setup.setup.episodeSeconds, setup.setup.cast.map((c) => c.name), setup.setup.seriesId], ["The Vault", 15, ["Mia", "Dad"], null]);
    const input = { ...S.checkSeriesInput({ title: " Heist  Girl ", episodeSeconds: 30, release: { cadence: "daily", platforms: ["youtube"] }, previouslyOn: true }), bible: (await SR.draftBible(Plan.parseEpisodePlan(ep1Plan()), null)).bible, summary: "Mia is caught." };
    assert.equal(input.title, "Heist Girl");
    assert.equal(S.checkSeriesInput({ title: "x", episodeSeconds: 45 }).error, "Pick an episode length.");
    assert.equal((await S.makeSeries(d1, user, ep, input)).error, "Finish the video first, then make it a series.");
    await run("update studio_episodes set status = 'ready' where id = ?", ep);
    assert.equal((await S.makeSeries(d1, other, ep, input)).error, "Video not found.");
    const made = await S.makeSeries(d1, user, ep, input, new Date("2026-10-30T12:00:00Z"));
    assert.ok(made.ok, made.error);
    assert.equal(made.seriesId, project);
    assert.equal(made.savedCast.length, 1, "Mia has pictures; Dad has none yet, so only Mia is saved");
    const p = await d1.prepare("select format, title, style_lock from studio_projects where id = ?").bind(project).first();
    const lock = JSON.parse(p.style_lock);
    assert.deepEqual([p.format, p.title, lock.format, lock.episodeSeconds, lock.cast, lock.previouslyOn, lock.look], ["series", "Heist Girl", "episode", 30, made.savedCast, true, "cinematic"]);
    const e1 = await d1.prepare("select number, summary, plan from studio_episodes where id = ?").bind(ep).first();
    assert.equal(e1.number, 1);
    assert.equal(e1.summary, "Mia is caught.");
    assert.equal(JSON.parse(e1.plan).cast[0].savedId, made.savedCast[0], "episode 1 knows its saved cast");
    assert.equal((await C.usedIn(d1, user, made.savedCast))[made.savedCast[0]], 1);
    const view = await S.loadSeries(d1, user, project);
    assert.deepEqual([view.bible.version, view.bible.characters.length, view.release.cadence, view.release.platforms, view.release.nextAt], [1, 2, "daily", ["youtube"], "2026-10-30T23:00:00.000Z"]);
    assert.equal(await S.loadSeries(d1, other, project), null);
    assert.equal((await S.makeSeries(d1, user, ep, input)).seriesId, project, "again: the same series");
    assert.deepEqual((await S.listSeries(d1, user)).map((x) => [x.title, x.episodes]), [["Heist Girl", 1]]);
    assert.equal((await S.seriesSetup(d1, user, ep)).setup.seriesId, project);

    // C5: write episode 2 → planned with the bible and the last ending, "Previously on…" first.
    assert.equal((await S.writeEpisode(d1, other, project, "")).error, "Series not found.");
    const w = await S.writeEpisode(d1, user, project, "");
    assert.ok(w.ok, w.error);
    assert.equal(w.number, 2);
    const e2 = await d1.prepare("select number, input, target_seconds, tier, look, caption_style, status from studio_episodes where id = ?").bind(w.id).first();
    assert.deepEqual({ ...e2 }, { number: 2, input: 'Episode 2 of "Heist Girl": continue the story from where the last episode ended.', target_seconds: 30, tier: "good", look: "cinematic", caption_style: "word-pop", status: "draft" });
    assert.equal((await S.writeEpisode(d1, user, project, "")).error, "Finish episode 2 first.");
    const llm = G.scriptedLlm({ story: [storyReply({ title: "The Escape" })], shots: shotsReply });
    const planned = await PE.planAndSaveEpisode({ d1, llm, mediaBaseUrl: "https://m" }, { episodeId: w.id, userId: user });
    const sys = llm.calls[0].system;
    assert.match(sys, /SERIES: this continues/);
    assert.match(sys, /Mia and Dad face each other as sirens wail outside/, "the last ending");
    assert.match(sys, /Mia is caught\./, "the last summary");
    assert.match(sys, /Who tipped off the police\?/, "the open threads");
    assert.equal(planned.plan.beats[0].id, "previously");
    assert.equal(planned.plan.beats[0].template.props.text, "Mia is caught.");
    const mia = planned.plan.cast.find((c) => c.name === "Mia");
    assert.deepEqual([mia.savedId, mia.refs?.headshot, mia.voiceId], [made.savedCast[0], "mh.png", "EXAVITQu4vr4xnSDxMaL"], "the saved cast keeps its pictures and voice");
    await S.setPreviouslyOn(d1, user, project, false);
    const again = await PE.planAndSaveEpisode({ d1, llm: G.scriptedLlm({ story: [storyReply()], shots: shotsReply }), mediaBaseUrl: "https://m" }, { episodeId: w.id, userId: user });
    assert.notEqual(again.plan.beats[0].id, "previously", "off: no card");

    // After episode 2 is ready: its summary, the bible updated (version + 1); once only.
    assert.deepEqual(await SM.recordEpisodeMemory(d1, null, { episodeId: w.id, userId: user }), { updated: false, costUsd: 0 }, "not ready yet");
    await run("update studio_episodes set status = 'ready' where id = ?", w.id);
    const mem = await SM.recordEpisodeMemory(d1, null, { episodeId: w.id, userId: user });
    assert.equal(mem.updated, true);
    const v2 = await S.loadSeries(d1, user, project);
    assert.equal(v2.bible.version, 2);
    assert.match(v2.bible.plotSoFar, /\nEpisode 2: /);
    assert.ok(v2.episodes[1].summary.length > 0);
    assert.equal((await SM.recordEpisodeMemory(d1, null, { episodeId: w.id, userId: user })).updated, false, "once per episode");
    assert.equal((await SM.recordEpisodeMemory(d1, null, { episodeId: ep, userId: other })).updated, false);

    // Bible edits, the release plan and the next free slot for an episode's Schedule button.
    assert.ok(await S.saveBible(d1, user, project, { ...v2.bible, plotSoFar: "Edited." }));
    assert.ok(!(await S.saveBible(d1, other, project, {})));
    assert.equal((await S.loadSeries(d1, user, project)).bible.version, 3);
    const rp = await S.saveReleasePlan(d1, user, project, { cadence: "weekly", weekday: 3, timeLocal: "18:30", timezone: "America/Chicago", platforms: ["tiktok"] }, new Date("2026-10-30T12:00:00Z"));
    assert.equal(rp.nextAt, "2026-11-05T00:30:00.000Z", "Wednesday 6:30 PM CST");
    const loaded = await S.loadSeries(d1, user, project);
    assert.equal(loaded.release.weekday, 3, "weekly day read back from the next slot");
    await run("insert into scheduled_posts (id, user_id, episode_id, title, scheduled_at) values (?, ?, ?, 'E1', '2026-11-05T00:30:00.000Z')", crypto.randomUUID(), user, ep);
    const slot = await S.nextReleaseSlot(d1, user, project, new Date("2026-10-30T12:00:00Z"));
    assert.deepEqual([slot.at.toISOString(), slot.timezone, slot.platforms], ["2026-11-12T00:30:00.000Z", "America/Chicago", ["tiktok"]], "the next free slot");
    assert.deepEqual((await S.episodeSeries(d1, user, w.id)), { id: project, title: "Heist Girl", number: 2 });
    assert.equal(await S.episodeSeries(d1, other, w.id), null);
  });
  // ---------------------------------------------------------------- C2 the character job
  let clock = Date.parse("2026-12-06T10:00:00Z");
  const now = () => new Date(clock);
  const fakeStep = () => ({ names: [], async do(name, fn) { this.names.push(name); const v = await fn(); return v === undefined ? v : JSON.parse(JSON.stringify(v)); }, async sleep(name, s) { this.names.push(name); clock += s * 1000; } });
  const deps = (over = {}) => ({
    d1,
    adapters: { mock: Mock.mockAdapter({ fixtureBaseUrl: "https://media.example.test/fx", now: () => clock }) },
    mock: true,
    gate: Prov.memoryGate(),
    copy: async () => ({ bytes: 1 }),
    save: async () => ({ bytes: 1 }),
    audio: EL.mockAudio({ fixtureBaseUrl: "https://media.example.test/fx" }),
    assembler: ASM.mockAssembler(),
    voices: async () => [],
    mediaBaseUrl: "https://media.example.test",
    maxUsdPerDay: 10,
    now,
    wait: async (ms) => { clock += ms; },
    ...over,
  });
  const balance = async (u) => (await d1.prepare("select balance from credit_accounts where user_id = ?").bind(u).first()).balance;
  const debit = (u, ref) => d1.prepare("select amount, charge_state from credit_transactions where user_id = ? and reference_id = ? and type = 'debit'").bind(u, ref).first();

  await test("character job: holds the shown price, makes the pictures and the sample, settles; a replay changes nothing", async () => {
    const id = await C.createCharacter(d1, user, C.checkCharacter(user, { name: "Mia", look: "28, short black bob", voiceId: "mock-voice-female" }).input);
    const before = await balance(user);
    const input = { kind: "character", castId: id, userId: user, runId: "r1", images: true, voice: true };
    const out = await CJ.runCharacterJob(fakeStep(), deps(), input);
    const price = CA.characterPrice({ photos: false, voice: true, name: "Mia" });
    assert.deepEqual(out, { ok: true, credits: price });
    assert.equal(await balance(user), before - price);
    assert.deepEqual({ ...(await debit(user, `char:${id}:r1`)) }, { amount: -price, charge_state: "settled" });
    const c = await C.getCharacter(d1, user, id);
    assert.deepEqual([c.status, c.headshotKey, c.fullBodyKey, c.voiceSampleKey], ["ready", `studio/${user}/characters/${id}/headshot-r1.png`, `studio/${user}/characters/${id}/fullbody-r1.png`, `studio/${user}/characters/${id}/voice-mock-voice-female-r1.mp3`]);
    const renders = (await d1.prepare("select kind, status, episode_id from renders where id like ?").bind(`char:${id}:r1:%`).all()).results;
    assert.deepEqual(renders.map((r) => [r.kind, r.status, r.episode_id]).sort(), [["audio", "succeeded", null], ["image", "succeeded", null], ["image", "succeeded", null]]);
    assert.deepEqual(await CJ.runCharacterJob(fakeStep(), deps(), input), out, "same run again");
    assert.equal(await balance(user), before - price, "charged once");
  });

  await test("character job: a refused picture gives the hold back and marks the character failed; too few credits holds nothing", async () => {
    const id = await C.createCharacter(d1, user, C.checkCharacter(user, { name: "Rex", look: "a knight [mock:refuse]" }).input);
    const before = await balance(user);
    const out = await CJ.runCharacterJob(fakeStep(), deps(), { kind: "character", castId: id, userId: user, runId: "r1", images: true, voice: false });
    assert.equal(out.ok, false);
    assert.match(out.message, /refused/i);
    assert.equal(await balance(user), before, "refunded");
    assert.equal((await debit(user, `char:${id}:r1`)).charge_state, "refunded");
    const c = await C.getCharacter(d1, user, id);
    assert.equal(c.status, "failed");
    assert.match(c.error, /refused/i);

    const poor = crypto.randomUUID();
    await run("insert into user (id, email) values (?, 'poor@example.test')", poor);
    await run("insert into credit_accounts (user_id, balance) values (?, 1)", poor);
    const pid = await C.createCharacter(d1, poor, C.checkCharacter(poor, { name: "Ann", look: "x" }).input);
    const r = await CJ.runCharacterJob(fakeStep(), deps(), { kind: "character", castId: pid, userId: poor, runId: "r1", images: true, voice: false });
    assert.equal(r.ok, false);
    assert.match(r.message, /Not enough credits/);
    assert.equal(await balance(poor), 1);
    assert.equal((await C.getCharacter(d1, poor, pid)).status, "failed");
    assert.equal(await d1.prepare("select count(*) n from renders where user_id = ?").bind(poor).first().then((x) => x.n), 0, "nothing made");
  });

  await test("C7: a series episode renders in mock with its Previously on card, then its summary and the bible update are written ($0)", async () => {
    const S = await loadScriptModule("lib/studio/series.ts");
    const E = await loadScriptModule("lib/engine/episode.ts");
    const [project] = (await S.listSeries(d1, user)).map((x) => x.id);
    await S.setPreviouslyOn(d1, user, project, true);
    const w = await S.writeEpisode(d1, user, project, "Mia hides in the subway");
    assert.ok(w.ok, w.error);
    const planned = await PE.planAndSaveEpisode({ d1, llm: null, mediaBaseUrl: "https://media.example.test" }, { episodeId: w.id, userId: user });
    assert.equal(planned.plan.beats[0].id, "previously");
    const before = (await S.loadSeries(d1, user, project)).bible.version;
    const step = fakeStep();
    const out = await E.runEpisode(step, deps({ voices: async () => [{ voiceId: "v1", name: "A", description: "", labels: { gender: "female" } }, { voiceId: "v2", name: "B", description: "", labels: { gender: "male" } }] }), { episodeId: w.id, userId: user, runId: "r1" });
    assert.equal(out.status, "ready", out.message);
    assert.ok(step.names.includes("series memory"));
    const view = await S.loadSeries(d1, user, project);
    const ep = view.episodes.find((e) => e.id === w.id);
    assert.deepEqual([ep.status, ep.summary.length > 0, view.bible.version], ["ready", true, before + 1]);
    assert.match(view.bible.plotSoFar, new RegExp(`Episode ${w.number}: `));
    const edl = JSON.parse((await d1.prepare("select edl from studio_timeline where episode_id = ?").bind(w.id).first()).edl);
    assert.ok(JSON.stringify(edl).includes("Previously on Heist Girl"), "the card is in the cut");
  });
} finally {
  await proxy.dispose();
}

if (failed) { console.error(`${failed} series test(s) failed`); process.exit(1); }
console.log("series tests passed");

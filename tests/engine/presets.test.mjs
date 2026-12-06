// Studio R2b (presets), $0: the preset catalog, the brief a preset makes,
// its recipe reaching the planner, plans from the mock planner, tier
// fallback, hidden presets and the "from N credits" numbers.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

const Pre = await loadScriptModule("lib/studio/presets.ts");
const Cat = await loadScriptModule("lib/studio/catalog.ts");
const M = await loadScriptModule("lib/studio/make.ts");
const P = await loadScriptModule("lib/engine/planner.ts");
const PE = await loadScriptModule("lib/engine/plan-episode.ts");
const G = await loadScriptModule("lib/llm/gemini.ts");
const PC = await loadScriptModule("lib/studio/preset-credits.ts");

process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = "false";
process.env.WRANGLER_SEND_METRICS = "false";
const U = "user-1";
const photo = `studio/${U}/uploads/pet.png`;

// ---------------------------------------------------------------- B1 catalog
await test("catalog: the 9 presets (D6) with valid defaults, inputs and recipes", () => {
  assert.deepEqual(Pre.PRESET_IDS, ["glow-up-revenge", "food-object-comedy", "romance-drama", "narrated-story", "anime-moment", "split-screen-motivation", "hero-action", "explainer", "pet-starring"]);
  const ids = (list) => list.map((x) => x.id);
  for (const p of Pre.STUDIO_PRESETS) {
    const d = p.defaults;
    assert.ok(ids(Cat.STUDIO_FORMATS).includes(d.format), `${p.id} format`);
    assert.ok(ids(Cat.STUDIO_LOOKS).includes(d.look), `${p.id} look`);
    assert.ok(ids(Cat.STUDIO_LENGTHS).includes(d.length), `${p.id} length`);
    assert.ok(ids(Cat.STUDIO_ASPECTS).includes(d.aspect), `${p.id} aspect`);
    assert.ok(ids(Cat.STUDIO_TIERS).includes(d.tier), `${p.id} tier`);
    assert.ok(ids(Cat.STUDIO_CAPTIONS).includes(d.captionStyle), `${p.id} captions`);
    assert.ok(ids(Cat.STUDIO_VISUALS).includes(d.visuals), `${p.id} visuals`);
    assert.ok(Cat.STUDIO_MUSIC_MOODS.includes(d.musicMood), `${p.id} mood`);
    assert.ok(p.name && p.line && p.icon && p.cover.from && p.cover.to && p.seriesHook, `${p.id} card`);
    assert.ok(!/—/.test(p.name + p.line + JSON.stringify(p.inputs)), `${p.id}: no em dashes in UI text`);
    const text = p.inputs.find((i) => i.kind === "text");
    assert.ok(text && text.example, `${p.id} has a text field with an example`);
    assert.ok(text.required || p.fallbackText, `${p.id}: an optional text field has a fallback`);
    for (const i of p.inputs) if (i.kind === "photo") assert.ok(i.consent, `${p.id}: a photo needs the consent line (D12)`);
    for (const i of p.inputs) if (i.kind === "chips") assert.ok(i.options.some((o) => o.id === i.default));
    const recipe = Pre.presetRecipe(p, Pre.presetChoices(p, {}));
    assert.match(recipe, new RegExp(`PRESET "${p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
  }
  // The table from the plan.
  const by = Object.fromEntries(Pre.STUDIO_PRESETS.map((p) => [p.id, p.defaults]));
  assert.deepEqual(by["glow-up-revenge"], { format: "drama", look: "3d-animated", length: "30", aspect: "9:16", tier: "better", captionStyle: "word-pop", musicMood: "Dramatic", visuals: "auto" });
  assert.equal(by["split-screen-motivation"].voice, "none");
  assert.equal(by["split-screen-motivation"].format, "motion");
  assert.equal(by["hero-action"].tier, "best");
  assert.equal(by.explainer.visuals, "graphics");
  assert.deepEqual([by["pet-starring"].length, by["pet-starring"].tier], ["15", "good"]);
  assert.equal(Pre.PHOTO_CONSENT, "This is me, or I have this person's permission.");
});

await test("catalog: chips, the genre's mood, and no fan characters or celebrities (D10)", () => {
  const pet = Pre.presetById("pet-starring");
  assert.deepEqual(Pre.presetChoices(pet, { genre: "heist" }), { genre: "heist" });
  assert.deepEqual(Pre.presetChoices(pet, { genre: "western" }), { genre: "action" }, "an unknown chip falls back to its default");
  assert.equal(Pre.presetMood(pet, { genre: "heist" }), "Suspense");
  assert.equal(Pre.presetMood(pet, { genre: "romance" }), "Cozy");
  assert.equal(Pre.presetMood(Pre.presetById("anime-moment"), {}), "Lofi");
  assert.match(Pre.presetRecipe(pet, { genre: "space" }), /SPACE MOVIE/);
  assert.equal(pet.fallbackText({ genre: "space" }), "My pet starring in a space movie moment");
  assert.match(Pre.presetRecipe(Pre.presetById("romance-drama"), { era: "90s" }), /1990s/);
  assert.equal(Pre.presetById("nope"), null);
  for (const id of ["glow-up-revenge", "food-object-comedy", "romance-drama", "anime-moment", "hero-action"]) {
    assert.match(Pre.presetRecipe(Pre.presetById(id), {}), /never a known (franchise character|superhero)/i, id);
  }
});

await test("catalog: studio_presets rows hide or reorder; no row means shown in code order (D7)", () => {
  assert.deepEqual(Pre.visiblePresets().map((p) => p.id), Pre.PRESET_IDS);
  assert.deepEqual(Pre.visiblePresets([]).map((p) => p.id), Pre.PRESET_IDS);
  const hidden = Pre.visiblePresets([{ slug: "hero-action", active: 0, sort: 0 }]).map((p) => p.id);
  assert.ok(!hidden.includes("hero-action") && hidden.length === 8);
  const first = Pre.visiblePresets([{ slug: "pet-starring", active: 1, sort: -1 }]).map((p) => p.id);
  assert.equal(first[0], "pet-starring");
  assert.equal(first.length, 9);
});

// ---------------------------------------------------------------- B2 server side
await test("brief: a preset's defaults fill what the user didn't touch; the user's picks win", () => {
  const r = M.checkBrief(U, { presetId: "glow-up-revenge", presetInputs: { text: "  Ana, dumped by text before prom  " } });
  assert.ok(r.ok, r.error);
  assert.deepEqual(
    { ...r.brief },
    { mode: "idea", text: "Ana, dumped by text before prom", format: "drama", look: "3d-animated", length: "30", aspect: "9:16", tier: "better", music: true, captionStyle: "word-pop", visuals: "auto", refs: [], presetId: "glow-up-revenge", presetInputs: {} },
  );
  const touched = M.checkBrief(U, { presetId: "glow-up-revenge", presetInputs: { text: "x" }, length: "60", aspect: "16:9", look: "anime", music: false, captionStyle: "subtitles" });
  assert.deepEqual([touched.brief.length, touched.brief.aspect, touched.brief.look, touched.brief.music, touched.brief.captionStyle, touched.brief.format], ["60", "16:9", "anime", false, "subtitles", "drama"]);
  const bad = M.checkBrief(U, { presetId: "glow-up-revenge", presetInputs: { text: "x" }, length: "7", look: "pixar" });
  assert.deepEqual([bad.brief.length, bad.brief.look], ["30", "3d-animated"], "an unknown pick falls back to the preset's default");
  // The old Create box path is unchanged.
  assert.deepEqual(M.checkBrief(U, { text: "hi" }).brief, { mode: "idea", text: "hi", format: "auto", look: "auto", length: "30", aspect: "9:16", tier: "better", music: true, captionStyle: "auto", visuals: "auto", refs: [] });
});

await test("brief: inputs are checked against the preset; a photo must be the user's own, with consent (D12)", () => {
  assert.equal(M.checkBrief(U, { presetId: "nope", presetInputs: { text: "x" } }).error, "That preset isn't available right now. Pick another one.");
  assert.equal(M.checkBrief(U, { presetId: "explainer", presetInputs: {} }).error, 'Write a few words for "The topic" first.');
  assert.match(M.checkBrief(U, { presetId: "split-screen-motivation", presetInputs: { text: "x".repeat(201) } }).error, /under 200 characters/);
  assert.equal(M.checkBrief(U, { presetId: "pet-starring", presetInputs: { genre: "heist" } }).error, "Add your pet's photo first.");
  assert.equal(M.checkBrief(U, { presetId: "pet-starring", presetInputs: { photo: "studio/someone-else/uploads/pet.png", consent: true } }).error, "That photo isn't one of your uploads. Upload it again.");
  assert.equal(M.checkBrief(U, { presetId: "pet-starring", presetInputs: { photo: "https://evil.test/x.png", consent: true } }).error, "That photo isn't one of your uploads. Upload it again.");
  assert.match(M.checkBrief(U, { presetId: "pet-starring", presetInputs: { photo } }).error, /^Tick "This is my pet/);
  assert.match(M.checkBrief(U, { presetId: "glow-up-revenge", presetInputs: { text: "x", photo: `studio/${U}/uploads/me.png`, consent: "yes" } }).error, /^Tick "This is me, or I have this person's permission\."/);
  const pet = M.checkBrief(U, { presetId: "pet-starring", presetInputs: { photo, consent: true, genre: "space", sneaky: "drop table" }, refs: [`studio/${U}/uploads/other.png`] });
  assert.ok(pet.ok, pet.error);
  assert.deepEqual([pet.brief.text, pet.brief.refs, pet.brief.presetInputs], ["My pet starring in a space movie moment", [photo], { genre: "space", photo, consent: true }], "only the preset's photo is used; unknown fields are dropped");
  assert.equal(pet.brief.tier, "good");
  assert.equal(M.checkBrief(U, { presetId: "explainer", presetInputs: { text: "Tides" } }, { hiddenPresets: new Set(["explainer"]) }).error, "That preset isn't available right now. Pick another one.");
});

await test("brief: a preset on Best drops to Better below Pro; a tier the user picked stays (and is refused by tierBlocked)", () => {
  const notPro = (t) => !M.tierBlocked(t, "creator", false);
  const pro = (t) => !M.tierBlocked(t, "pro", false);
  assert.equal(M.checkBrief(U, { presetId: "hero-action", presetInputs: { text: "x" } }, { tierOk: notPro }).brief.tier, "better");
  assert.equal(M.checkBrief(U, { presetId: "hero-action", presetInputs: { text: "x" } }, { tierOk: pro }).brief.tier, "best");
  assert.equal(M.checkBrief(U, { presetId: "hero-action", presetInputs: { text: "x" } }, { tierOk: (t) => !M.tierBlocked(t, "creator", true) }).brief.tier, "best", "lab users keep Best");
  const picked = M.checkBrief(U, { presetId: "hero-action", presetInputs: { text: "x" }, tier: "best" }, { tierOk: notPro });
  assert.equal(picked.brief.tier, "best");
  assert.match(M.tierBlocked(picked.brief.tier, "creator", false), /needs the Pro plan/);
});

await test("rows: the project keeps the preset (source_preset) and its chips, mood and voice (style_lock)", () => {
  const r = M.checkBrief(U, { presetId: "pet-starring", presetInputs: { photo, consent: true, genre: "heist" } });
  const rows = M.rowsForBrief(r.brief);
  assert.equal(rows.project.sourcePreset, "pet-starring");
  assert.deepEqual(rows.project.styleLock, { format: "clip", look: "cinematic", preset: { id: "pet-starring", choices: { genre: "heist" } }, musicMood: "Suspense" });
  assert.deepEqual(rows.episode.script, { refs: [photo] });
  const split = M.rowsForBrief(M.checkBrief(U, { presetId: "split-screen-motivation", presetInputs: { text: "Read, lift, sleep" } }).brief);
  assert.deepEqual(split.project.styleLock, { format: "motion", look: "auto", preset: { id: "split-screen-motivation", choices: {} }, musicMood: "Action", voice: "none" });
  assert.equal(M.rowsForBrief(M.checkBrief(U, { text: "hi" }).brief).project.sourcePreset, undefined);
});

/** A story reply for the scripted planner, with narration and a line of dialogue. */
const storyReply = (over = {}) => ({
  analysis: {}, title: "Glow Up", logline: "x", look: "x", musicMood: "Cozy",
  narration: { voice: "narrator", person: "third", pronoun: "she", voiceStyle: "warm", castId: "" },
  cast: [{ id: "ana", name: "Ana", look: "17, curly hair, green hoodie", voice: "teen girl, bright" }],
  places: [{ id: "cafe", look: "small cafe at night" }],
  lines: [
    { id: "L1", kind: "narration", speaker: "", text: "She read the message twice.", delivery: "" },
    { id: "L2", kind: "dialogue", speaker: "ana", text: "Not this time.", delivery: "calm" },
  ],
  beats: [
    { summary: "Ana reads the text.", seconds: 15, placeId: "cafe", castIds: ["ana"], lineIds: ["L1"], onScreenText: "", clipType: "ai_video" },
    { summary: "Ana walks in, changed.", seconds: 15, placeId: "cafe", castIds: ["ana"], lineIds: ["L2"], onScreenText: "", clipType: "ai_video" },
  ],
  endCardText: "",
  ...over,
});
const shotsReply = (req) => {
  const seconds = JSON.parse(/BEAT LENGTHS \(seconds, by index\): (\[[^\]]*\])/.exec(req.user)[1]);
  const st = JSON.parse(req.user.split("STORY:\n")[1]);
  return { beats: seconds.map((sec, i) => ({ index: i, shots: [{ seconds: sec, framing: "medium shot", camera: "slow push-in", action: "Ana looks up", lineIds: st.beats[i].lineIds.filter((id) => id === "L2") }], frame: { scene: "a cafe" }, overlays: [], sensitive: false })) };
};
const base = { mode: "idea", text: "Ana, dumped before prom", targetSeconds: 30, format: "drama", look: "3d-animated", aspect: "9:16", language: "en", tier: "better", captionStyle: "word-pop" };

await test("planner: the recipe reaches the story and shots prompts; the preset's mood wins; voice none is silent", async () => {
  const preset = Pre.presetById("glow-up-revenge");
  const recipe = Pre.presetRecipe(preset, {});
  const llm = G.scriptedLlm({ story: [storyReply()], shots: shotsReply });
  const r = await P.planEpisode({ ...base, recipe, musicMood: "Dramatic" }, llm);
  const [storyCall, shotsCall] = llm.calls;
  assert.ok(storyCall.system.includes(recipe), "story pass gets the recipe");
  assert.ok(shotsCall.system.includes(recipe), "shots pass gets the recipe");
  assert.match(storyCall.system, /GLOW-UP REVENGE: four movements/);
  assert.equal(r.plan.musicMood, "Dramatic", "the preset's mood beats the planner's Cozy");
  const none = await P.planEpisode({ ...base, musicMood: "Action", voice: "none" }, G.scriptedLlm({ story: [storyReply()], shots: shotsReply }));
  assert.deepEqual(none.plan.narration, { voice: "none" });
  assert.ok(none.plan.beats.every((b) => !b.narration && b.dialogue.length === 0), "no narration, no lines");
  const plain = await P.planEpisode(base, G.scriptedLlm({ story: [storyReply()], shots: shotsReply }));
  assert.equal(plain.plan.musicMood, "Cozy", "without a preset the planner's mood stays");
});

// ---------------------------------------------------------------- B5 every preset
const Plan = await loadScriptModule("lib/engine/plan.ts");
const planFor = (preset, llm = null, choices = {}) => {
  const d = preset.defaults;
  const c = Pre.presetChoices(preset, choices);
  const text = preset.inputs.find((i) => i.kind === "text").example;
  return P.planEpisode({ mode: "idea", text, targetSeconds: Number(d.length), format: d.format, look: d.look, aspect: d.aspect, language: "en", tier: d.tier, captionStyle: d.captionStyle, visuals: d.visuals, recipe: Pre.presetRecipe(preset, c), musicMood: Pre.presetMood(preset, c), ...(d.voice ? { voice: d.voice } : {}) }, llm);
};

await test("every preset gives a valid plan with the mock planner, shaped by its defaults", async () => {
  for (const preset of Pre.STUDIO_PRESETS) {
    const { plan } = await planFor(preset);
    assert.deepEqual(Plan.parseEpisodePlan(JSON.parse(JSON.stringify(plan))), plan, `${preset.id}: the plan round-trips the contract`);
    const d = preset.defaults;
    assert.deepEqual([plan.format, plan.aspect, plan.tier, plan.captionStyle], [d.format, d.aspect, d.tier, d.captionStyle], preset.id);
    assert.equal(plan.musicMood, d.musicMood, `${preset.id}: mood`);
    assert.equal(plan.beats.reduce((a, b) => a + b.seconds, 0), Number(d.length), `${preset.id}: length`);
    const types = new Set(plan.beats.map((b) => b.source));
    if (preset.id === "split-screen-motivation") {
      assert.deepEqual([...types], ["template"], "templates only");
      assert.deepEqual(plan.narration, { voice: "none" });
      assert.ok(plan.beats.every((b) => !b.narration && !b.dialogue.length), "no voice");
    }
    if (preset.id === "explainer") assert.ok([...types].every((t) => t === "stock" || t === "template"), `explainer: ${[...types]}`);
    if (preset.id === "narrated-story") assert.ok(types.has("still"), "narrated: stills");
    if (["glow-up-revenge", "food-object-comedy", "romance-drama", "anime-moment", "hero-action"].includes(preset.id)) assert.deepEqual([...types], ["ai_video"], preset.id);
  }
});

await test("every preset's recipe reaches both planner passes (scripted model)", async () => {
  for (const preset of Pre.STUDIO_PRESETS) {
    const llm = G.scriptedLlm({ story: [storyReply()], shots: shotsReply });
    await planFor(preset, llm, { genre: "heist", era: "90s" });
    const recipe = Pre.presetRecipe(preset, Pre.presetChoices(preset, { genre: "heist", era: "90s" }));
    assert.ok(llm.calls[0].system.includes(recipe), `${preset.id}: story pass`);
    if (llm.calls[1]) assert.ok(llm.calls[1].system.includes(recipe), `${preset.id}: shots pass`);
  }
});

const proxy = await getPlatformProxy({ configPath: "wrangler.studio-test.jsonc", persist: false, envFiles: [] });
try {
  const d1 = proxy.env.DB;
  for (const file of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await d1.prepare(stmt).run();
  }
  const S = await loadScriptModule("lib/studio/make-store.ts");
  const run = (sql, ...a) => d1.prepare(sql).bind(...a).run();
  const one = (sql, ...a) => d1.prepare(sql).bind(...a).first();
  const user = crypto.randomUUID();
  await run("insert into user (id, email) values (?, 'pre@example.test')", user);

  await test("D1: a preset video saves source_preset; planning reads its recipe, chips and mood; hidden rows", async () => {
    const pic = `studio/${user}/uploads/dog.png`;
    const { brief } = M.checkBrief(user, { presetId: "pet-starring", presetInputs: { photo: pic, consent: true, genre: "romance", text: "Biscuit the corgi" } });
    const id = await S.createEpisode(d1, user, brief);
    const row = await one("select p.source_preset, p.style_lock from studio_projects p join studio_episodes e on e.project_id = p.id where e.id = ?", id);
    assert.equal(row.source_preset, "pet-starring");
    const ep = await S.loadEpisode(d1, user, id);
    assert.equal(await S.projectPreset(d1, user, ep.projectId), "pet-starring", "Make another finds the preset");
    assert.equal(await S.projectPreset(d1, "someone-else", ep.projectId), null);
    assert.deepEqual(JSON.parse(row.style_lock).preset, { id: "pet-starring", choices: { genre: "romance" } });
    const llm = G.scriptedLlm({ story: [storyReply({ musicMood: "Action" })], shots: shotsReply });
    const saved = await PE.planAndSaveEpisode({ d1, llm, mediaBaseUrl: "https://m" }, { episodeId: id, userId: user });
    assert.match(llm.calls[0].system, /YOUR PET STARRING IN A ROMANCE MOVIE/);
    assert.equal(saved.plan.musicMood, "Cozy", "romance → Cozy, from the chip");
    // studio_presets rows: none → all shown; a row hides one.
    assert.deepEqual(Pre.visiblePresets(await S.presetRows(d1)).length, 9);
    await run("insert into studio_presets (id, slug, name, active, sort) values ('p1', 'hero-action', 'Hero action', 0, 0)");
    assert.deepEqual([...(await S.hiddenPresets(d1))], ["hero-action"]);
    assert.ok(!Pre.visiblePresets(await S.presetRows(d1)).some((p) => p.id === "hero-action"));
  });

  await test("from-credits (B4): each preset's number is what the Plan screen shows for its defaults", async () => {
    for (const preset of Pre.STUDIO_PRESETS) {
      const text = preset.inputs.find((i) => i.kind === "text");
      const pic = `studio/${user}/uploads/${preset.id}.png`;
      const needsPhoto = preset.inputs.some((i) => i.kind === "photo" && i.required);
      const r = M.checkBrief(user, { presetId: preset.id, presetInputs: { text: text.example, ...(needsPhoto ? { photo: pic, consent: true } : {}) } }, { tierOk: () => true });
      assert.ok(r.ok, `${preset.id}: ${r.error}`);
      const id = await S.createEpisode(d1, user, r.brief);
      const saved = await PE.planAndSaveEpisode({ d1, llm: null, mediaBaseUrl: "https://media.example.test" }, { episodeId: id, userId: user });
      // The Plan screen: the saved plan with the user's photo on the cast (planEpisodeAction), its next-run credits.
      const shown = PE.pendingCredits(M.castPhotos(saved.plan, r.brief.refs), [], "https://media.example.test");
      const from = await PC.presetCredits(preset);
      assert.equal(from, shown, `${preset.id}: from ${from}, Plan screen ${shown}`);
      if (!needsPhoto) assert.equal(saved.estimateCredits, from, `${preset.id}: the saved estimate too`);
      assert.ok(from > 0, preset.id);
    }
    // Graphics-only and stills presets cost less than an AI video one of the same length.
    const by = async (id) => PC.presetCredits(Pre.presetById(id));
    assert.ok((await by("split-screen-motivation")) < (await by("anime-moment")));
    assert.equal(await by("split-screen-motivation"), 4 * 30, "templates only: the per-second assembly charge (D18)");
    assert.ok((await by("explainer")) < (await by("food-object-comedy")));
  });

  await test("from-credits: the tier this user gets (Best drops to Better below Pro)", async () => {
    const hero = Pre.presetById("hero-action");
    assert.equal(PC.presetTier(hero, "creator"), "better");
    assert.equal(PC.presetTier(hero, "pro"), "best");
    assert.equal(PC.presetTier(hero, "creator", true), "best", "lab users");
    const below = await PC.presetCreditsFor(["hero-action", "nope"], "creator");
    const pro = await PC.presetCreditsFor(["hero-action"], "pro");
    assert.deepEqual(Object.keys(below), ["hero-action"]);
    assert.equal(below["hero-action"], await PC.presetCredits(hero, "better"));
    assert.ok(pro["hero-action"] > below["hero-action"]);
  });
} finally {
  await proxy.dispose();
}

if (failed) { console.error(`${failed} preset test(s) failed`); process.exit(1); }
console.log("preset tests passed");

// Studio R2b (presets), $0: the preset catalog, the brief a preset makes,
// its recipe reaching the planner, plans from the mock planner, tier
// fallback, hidden presets and the "from N credits" numbers.
import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

const Pre = await loadScriptModule("lib/studio/presets.ts");
const Cat = await loadScriptModule("lib/studio/catalog.ts");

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

if (failed) { console.error(`${failed} preset test(s) failed`); process.exit(1); }
console.log("preset tests passed");

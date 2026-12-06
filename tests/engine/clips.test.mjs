// Studio R2a (cheap clip types), pure parts, $0: the template catalog and
// its props checks, bad templates becoming title cards, and template cards
// in the EDL.
import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

const T = await loadScriptModule("lib/engine/templates.ts");
const Plan = await loadScriptModule("lib/engine/plan.ts");
const EDL = await loadScriptModule("lib/engine/edl.ts");

const plan = (beats, over = {}) => ({
  version: 1, title: "Explainer", format: "explainer", look: "cinematic", aspect: "9:16", language: "en",
  targetSeconds: 30, tier: "better", captionStyle: "auto", cast: [], places: [], beats, ...over,
});
const graphic = (id, template, over = {}) => ({ id, seconds: 5, source: "template", prompt: "", castIds: [], dialogue: [], overlays: [], template, ...over });

// ------------------------------------------------------------------ A1
await test("templates: ten in the catalog, each sample passes its own check", () => {
  assert.equal(T.TEMPLATE_IDS.length, 10);
  for (const id of T.TEMPLATE_IDS) {
    const r = T.checkTemplate({ id, props: T.TEMPLATE_SAMPLES[id] });
    assert.ok(r.ok, `${id}: ${r.reason}`);
    assert.deepEqual(r.template.props, T.TEMPLATE_SAMPLES[id], `${id} props kept as given`);
    const spec = T.TEMPLATES[id];
    assert.ok(spec.minSeconds > 0 && spec.maxSeconds > spec.minSeconds, `${id} seconds`);
    assert.ok(T.templateHeadline(r.template).length > 0, `${id} headline`);
  }
});

await test("templates: every props check refuses bad text lengths, item counts and numbers", () => {
  const bad = (id, props, why) => {
    const r = T.checkTemplate({ id, props });
    assert.equal(r.ok, false, `${id} should refuse ${JSON.stringify(props).slice(0, 60)}`);
    assert.match(r.reason, why);
  };
  const long = (n) => "x".repeat(n);
  bad("title", { text: long(81) }, /longer than 80/);
  bad("title", { text: "  " }, /empty/);
  bad("kinetic", { text: long(241) }, /longer than 240/);
  bad("list", { items: ["one"] }, /2-7 items/);
  bad("list", { items: new Array(8).fill("a") }, /2-7 items/);
  bad("list", { items: ["a", long(61)] }, /items\[1\]/);
  bad("stat", { value: "lots", label: "people" }, /value must be a number/);
  bad("stat", { value: 5, label: "x", decimals: 3 }, /decimals/);
  bad("stat", { value: 5 }, /label is missing/);
  bad("bar_chart", { bars: [{ label: "a", value: 1 }] }, /2-6 items/);
  bad("bar_chart", { bars: [{ label: "a", value: -1 }, { label: "b", value: 2 }] }, /from 0/);
  bad("versus", { left: { label: "A" } }, /right must be an object/);
  bad("versus", { left: { label: "A", points: ["1", "2", "3", "4", "5"] }, right: { label: "B" } }, /0-4 items/);
  bad("quote", { text: long(201) }, /longer than 200/);
  bad("chat", { messages: [] }, /1-8 items/);
  bad("chat", { messages: [{ text: long(141), mine: true }] }, /longer than 140/);
  bad("counter", { panels: [{ label: "a", value: 1 }, { label: "b", value: 2 }, { label: "c", value: 3 }] }, /1-2 items/);
  bad("counter", { panels: [{ label: "Day", value: Infinity }] }, /number/);
  bad("timeline", { steps: [{ label: "a", text: "b" }] }, /2-6 items/);
  bad("timeline", { steps: [{ label: long(21), text: "b" }, { label: "c", text: "d" }] }, /longer than 20/);
  assert.match(T.checkTemplate({ id: "spinning_logo", props: {} }).reason, /no "spinning_logo" graphic/);
  assert.match(T.checkTemplate({ id: "list" }).reason, /no words or numbers/);
  // Numbers written as text are read ("1,200" → 1200); whitespace is tidied.
  const ok = T.checkTemplate({ id: "stat", theme: "bold", props: { value: "1,200", label: "  new   members ", decimals: 0 } });
  assert.deepEqual(ok.template, { id: "stat", theme: "bold", props: { value: 1200, decimals: 0, label: "new members" } });
});

await test("plan: a template beat is checked; a bad one becomes a title card with a note, never a failed video", () => {
  const p = Plan.parseEpisodePlan(plan([
    graphic("b1", { id: "list", theme: "bold", props: { title: "Three reasons", items: ["Cheap", "Fast"] } }),
    graphic("b2", { id: "bar_chart", props: { bars: [{ label: "only one", value: 3 }] } }, { summary: "Sales went up" }),
    graphic("b3", { id: "hologram", props: {} }),
    { id: "b4", seconds: 3, source: "template", prompt: "", castIds: [], dialogue: [], overlays: [{ kind: "title", text: "Day 47", at: 0, until: 3 }] },
  ]));
  assert.deepEqual(p.beats[0].template, { id: "list", props: { title: "Three reasons", items: ["Cheap", "Fast"] } });
  assert.deepEqual(p.graphics, { theme: "bold", color: "blue" }, "the first template's theme becomes the video's");
  assert.deepEqual(p.beats[1].template, { id: "title", props: { text: "Sales went up" } });
  assert.deepEqual(p.beats[2].template, { id: "title", props: { text: "…" } });
  assert.equal(p.beats[3].template, undefined, "older plans keep their title overlay");
  assert.deepEqual(p.notes, ["Clip 2 became a title card: Bar chart: bars needs 2-6 items.", 'Clip 3 became a title card: there is no "hologram" graphic.']);
  // Parsing again changes nothing (the fallback is a valid title card, the notes aren't doubled).
  assert.deepEqual(Plan.parseEpisodePlan(JSON.parse(JSON.stringify(p))), p);
  // The plan's own theme wins over a beat's; an unknown color falls back.
  const q = Plan.parseEpisodePlan(plan([graphic("b1", { id: "quote", theme: "light", props: { text: "Hi" } })], { graphics: { theme: "bold", color: "neon" } }));
  assert.deepEqual(q.graphics, { theme: "bold", color: "blue" });
  assert.equal(Plan.parseEpisodePlan(plan([graphic("b1", { id: "quote", props: { text: "Hi" } })])).graphics, undefined);
});

await test("EDL: template beats become template cards in the video's theme; kinetic text follows the narration, with no captions on top", () => {
  const p = Plan.parseEpisodePlan(plan([
    graphic("b1", { id: "kinetic", props: { text: "Most people quit too early" } }, { seconds: 4, narration: "Most people quit too early." }),
    graphic("b2", { id: "stat", props: { value: 92, suffix: "%", label: "never try again" } }, { seconds: 4, narration: "And most never try again." }),
  ], { graphics: { theme: "light" }, narration: { voice: "narrator" } }));
  const w = (t, s) => t.split(" ").map((x, i) => ({ text: x, start: s + i * 0.3, end: s + i * 0.3 + 0.25 }));
  const edl = EDL.buildEdl(p, {
    clips: {},
    narration: { b1: { src: "https://m/n1.mp3", seconds: 1.6, words: w("Most people quit too early.", 0) }, b2: { src: "https://m/n2.mp3", seconds: 1.5, words: w("And most never try again.", 0) } },
    voices: {}, sfx: {}, dialogue: {},
  });
  assert.deepEqual(edl.clips, []);
  assert.deepEqual(edl.cards.map((c) => [c.kind, c.from, c.template?.id, c.template?.theme]), [["template", 0, "kinetic", "light"], ["template", 4, "stat", "light"]]);
  assert.equal(edl.cards[1].text, "92% never try again");
  assert.deepEqual(edl.cards[0].template.words.map((x) => [x.text, x.start]), [["Most", 0], ["people", 0.3], ["quit", 0.6], ["too", 0.9], ["early.", 1.2]]);
  assert.equal(edl.cards[1].template.words, undefined, "only kinetic text takes the words");
  assert.ok(edl.captions.words.every((x) => x.start >= 4), "no captions over the kinetic text");
  assert.ok(edl.captions.words.length > 0, "captions still run over the other graphics");
});

if (failed) {
  console.error(`\n${failed} clip test(s) failed`);
  process.exit(1);
}
console.log("\nclip tests passed");

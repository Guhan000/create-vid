// Studio R2a (cheap clip types), pure parts, $0: the template catalog and
// its props checks, bad templates becoming title cards, template cards in
// the EDL, animated stills, and stock search, scoring and fallback.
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
const A = await loadScriptModule("lib/engine/assets.ts");
const Cat = await loadScriptModule("lib/providers/catalog.ts");
const Still = await loadScriptModule("remotion/studio/still.tsx");
const Stock = await loadScriptModule("lib/engine/stock.ts");
const ES = await loadScriptModule("lib/engine/episode-stock.ts");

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

// ------------------------------------------------------------------ A2
const ctx = { userId: "u1", episodeId: "ep1", runId: "r1", mediaBaseUrl: "https://media.test" };
const still = (id, over = {}) => ({ id, seconds: 6, source: "still", prompt: "", summary: "A lighthouse at dusk", castIds: [], dialogue: [], overlays: [], ...over });
const stillPlan = (beats, over = {}) => plan(beats, { format: "narrated", aspect: "4:5", cast: [{ id: "mia", name: "Mia", look: "a young woman in a yellow raincoat" }], ...over });

await test("stills: the motion is kept (push-in by default); one image at the video's shape, from the cast's references or from text", () => {
  const p = Plan.parseEpisodePlan(stillPlan([still("b1", { castIds: ["mia"], motion: "pan-left" }), still("b2"), still("b3", { motion: "spin" })]));
  assert.deepEqual(p.beats.map((b) => b.motion), ["pan-left", "push-in", "push-in"]);
  assert.equal(p.beats[0].mode, undefined, "a still has no video mode");
  const { plan: out, assets } = A.planAssets(p, ctx);
  assert.deepEqual(assets.map((a) => a.name), ["cast-mia-headshot", "cast-mia-fullbody", "still-b1", "still-b2", "still-b3"]);
  const s1 = assets.find((a) => a.name === "still-b1");
  assert.equal(s1.request.model, "flux-2-pro-edit");
  assert.equal(s1.request.aspect, "4:5", "drawn at the video's own shape");
  assert.deepEqual(s1.after, ["cast-mia-headshot", "cast-mia-fullbody"]);
  assert.equal(s1.request.images.length, 2);
  assert.match(JSON.parse(s1.request.prompt).composition, /room around the edges for a slow camera move/);
  const s2 = assets.find((a) => a.name === "still-b2");
  assert.deepEqual([s2.request.model, s2.request.images], ["flux-2-pro", undefined]);
  assert.equal(out.beats[0].refs.firstFrame, "studio/u1/episodes/ep1/b1/still-r1.png");
  // A still made in an earlier run is kept, and its cast needs no new pictures.
  const again = A.planAssets(Plan.parseEpisodePlan({ ...out, beats: out.beats.slice(0, 1) }), { ...ctx, runId: "r2" });
  assert.deepEqual(again.assets, []);
  assert.equal(again.plan.beats[0].refs.firstFrame, "studio/u1/episodes/ep1/b1/still-r1.png");
});

await test("parallax: a cut-out only when allowed (mock, or a confirmed model); a failed one falls back to a push-in", () => {
  assert.equal(Cat.cutoutReady(), false, "the cut-out model is a placeholder until the owner confirms it");
  const p = Plan.parseEpisodePlan(stillPlan([still("b1", { motion: "parallax" })]));
  assert.deepEqual(A.planAssets(p, ctx).assets.map((a) => a.name), ["still-b1"], "no cut-out when not allowed");
  const allowed = A.planAssets(p, { ...ctx, cutout: true });
  const cut = allowed.assets.find((a) => a.name === "cutout-b1");
  assert.deepEqual([cut.request.model, cut.after, cut.request.images], ["background-removal", ["still-b1"], ["https://media.test/studio/u1/episodes/ep1/b1/still-r1.png"]]);
  assert.equal(allowed.plan.beats[0].refs.cutout, "studio/u1/episodes/ep1/b1/cutout-r1.png");
  // The cut-out failed: the beat keeps its image and draws a push-in.
  const have = new Set(A.planKeys(allowed.plan).filter((k) => !k.includes("cutout")));
  const after = A.planAssets(allowed.plan, { ...ctx, cutout: true }, have);
  assert.deepEqual(after.plan.beats[0].refs, { firstFrame: "studio/u1/episodes/ep1/b1/still-r1.png" });
  const edl = EDL.buildEdl(after.plan, { clips: {}, stills: { b1: { src: "https://media.test/still.png" } }, narration: {}, voices: {}, sfx: {}, dialogue: {} });
  assert.deepEqual([edl.clips[0].kind, edl.clips[0].motion, edl.clips[0].layer, edl.clips[0].volume], ["image", "push-in", undefined, 0]);
  const withLayer = EDL.buildEdl(allowed.plan, { clips: {}, stills: { b1: { src: "https://m/s.png", layer: "https://m/c.png" } }, narration: {}, voices: {}, sfx: {}, dialogue: {} });
  assert.deepEqual([withLayer.clips[0].motion, withLayer.clips[0].layer], ["parallax", "https://m/c.png"]);
});

await test("still motions: each move stays inside the frame (no black edges) and the subject moves more than the background", () => {
  for (const m of ["push-in", "pull-out", "pan-left", "pan-right", "parallax"]) {
    for (const p of [0, 0.5, 1]) {
      const t = Still.stillTransform(m, p);
      // Scaled by s, the image covers a shift of up to (s - 1) / 2 of the frame each side.
      assert.ok(Math.abs(t.x) / 100 <= (t.scale - 1) / 2 + 1e-9, `${m} at ${p}: x ${t.x} within scale ${t.scale}`);
    }
  }
  assert.ok(Still.stillTransform("push-in", 1).scale > Still.stillTransform("push-in", 0).scale);
  assert.ok(Still.stillTransform("pull-out", 1).scale < Still.stillTransform("pull-out", 0).scale);
  const bg = Still.stillTransform("parallax", 1).scale - Still.stillTransform("parallax", 0).scale;
  const fg = Still.subjectTransform(1).scale - Still.subjectTransform(0).scale;
  assert.ok(fg > bg * 1.5);
  assert.equal(Still.subjectTransform(0).scale, Still.stillTransform("parallax", 0).scale, "the layers line up at the first frame");
});

// ------------------------------------------------------------------ A3
const cand = (over) => ({ provider: "pexels", sourceId: "1", sourceUrl: "https://x/1", downloadUrl: "https://x/1.mp4", seconds: 8, width: 1080, height: 1920, author: null, query: "q", ...over });
const stockIn = (over = {}) => ({ query: "q", aspect: "9:16", orientation: "portrait", seconds: 6, ...over });

await test("stock: shapes, queries from the clip's words, planner query first", () => {
  assert.deepEqual(["9:16", "16:9", "1:1", "4:5", "21:9"].map(Stock.orientationFor), ["portrait", "landscape", "square", "portrait", "landscape"]);
  assert.deepEqual(Stock.stockQueries({ query: "  rainy  city street!! ", summary: "Rain falls over the city", title: "City life" }), ["rainy city street", "falls rain city", "city life"]);
  assert.deepEqual(Stock.stockQueries({ summary: "the of a" }), []);
  assert.deepEqual(Stock.stockQueries({ query: "Ocean", summary: "ocean" }), ["Ocean"]);
});

await test("stock: the right shape wins, then length; used clips and wrong shapes are skipped", () => {
  const wide = cand({ sourceId: "w", width: 1920, height: 1080, seconds: 6 });
  const tall = cand({ sourceId: "t", seconds: 7 });
  const short = cand({ sourceId: "s", seconds: 2 });
  assert.equal(Stock.pickStock([wide, short, tall], stockIn()).sourceId, "t");
  assert.equal(Stock.pickStock([wide, tall], stockIn({ exclude: new Set(["pexels:t"]) })), null, "a 16:9 clip is never cropped into 9:16");
  assert.equal(Stock.pickStock([wide], stockIn({ aspect: "16:9", orientation: "landscape" })).sourceId, "w");
});

await test("stock: live search tries Pexels, then Pixabay when Pexels fails; mock finds the fixture", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push(url.split("?")[0]);
    if (url.includes("pexels")) {
      assert.equal(init.headers.Authorization, "pk");
      return new Response("nope", { status: 500 });
    }
    assert.match(url, /key=xk/);
    return Response.json({ hits: [{ id: 9, pageURL: "https://pixabay.com/v/9", duration: 12, user: "ann", videos: { large: { url: "https://cdn/9-l.mp4", width: 1080, height: 1920, size: 9e6 }, tiny: { url: "https://cdn/9-t.mp4", width: 360, height: 640 } } }] });
  };
  const live = Stock.liveStock({ pexelsKey: "pk", pixabayKey: "xk", fetch: fetchImpl });
  const found = await live.find(stockIn({ query: "sunrise" }));
  assert.deepEqual(calls, ["https://api.pexels.com/v1/videos/search", "https://pixabay.com/api/videos/"]);
  assert.deepEqual([found.provider, found.downloadUrl, found.seconds, found.author], ["pixabay", "https://cdn/9-l.mp4", 12, "ann"]);
  assert.equal(Stock.stockSetup({ STOCK_MODE: "mock", PEXELS_API_KEY: "pk" }).mode, "mock");
  assert.equal(Stock.stockSetup({}).mode, "mock", "mock unless STOCK_MODE=live");
  assert.equal(await Stock.stockSetup({ STOCK_MODE: "live" }).find(stockIn()), null, "live with no key finds nothing");
  const mock = Stock.mockStock({ fixtureBaseUrl: "https://fx/" });
  assert.equal((await mock.find(stockIn())).downloadUrl, "https://fx/clip.mp4");
  assert.equal(await mock.find(stockIn({ query: "x [mock:none]" })), null);
});

await test("stock: the plan keeps the search; results fill it in or turn the clip into a still", () => {
  const stockBeat = (id, stock) => ({ id, seconds: 6, source: "stock", prompt: "", summary: "Waves at dawn", castIds: [], dialogue: [], overlays: [], ...(stock ? { stock } : {}) });
  const p = Plan.parseEpisodePlan(plan([stockBeat("a", { query: " waves ", orientation: "sideways" }), stockBeat("b"), stockBeat("c", { query: "x", key: "studio/k.mp4", seconds: 4 })]));
  assert.deepEqual(p.beats.map((b) => b.stock), [{ query: "waves" }, { query: "" }, { query: "x", key: "studio/k.mp4", seconds: 4 }]);
  assert.ok(A.planKeys(p).includes("studio/k.mp4"));
  const todo = ES.stockTodo(p);
  assert.deepEqual(todo.map((t) => [t.beatId, t.queries[0], t.orientation]), [["a", "waves", "portrait"], ["b", "waves dawn", "portrait"]]);
  const next = ES.applyStock(p, [
    { beatId: "a", ok: true, stock: { query: "waves", key: "studio/a.mp4", seconds: 9 } },
    { beatId: "b", ok: false, query: "waves dawn", reason: 'no stock clip matched "waves dawn".' },
  ]);
  assert.equal(next.beats[0].stock.key, "studio/a.mp4");
  assert.deepEqual([next.beats[1].source, next.beats[1].motion, "stock" in next.beats[1]], ["still", "push-in", false]);
  assert.deepEqual(next.notes, ['Clip 2 is an animated still: no stock clip matched "waves dawn".']);
  assert.doesNotThrow(() => Plan.parseEpisodePlan(next));
});

await test("stock in the EDL: muted, looped only when shorter than the clip", () => {
  const p = Plan.parseEpisodePlan(plan([
    { id: "a", seconds: 8, source: "stock", prompt: "", castIds: [], dialogue: [], overlays: [], stock: { query: "x" } },
    { id: "b", seconds: 5, source: "stock", prompt: "", castIds: [], dialogue: [], overlays: [], stock: { query: "y" } },
    { id: "c", seconds: 5, source: "stock", prompt: "", summary: "Missing", castIds: [], dialogue: [], overlays: [], stock: { query: "z" } },
  ]));
  const edl = EDL.buildEdl(p, { clips: {}, stock: { a: { src: "https://m/a.mp4", seconds: 3.2 }, b: { src: "https://m/b.mp4", seconds: 20 } }, narration: {}, voices: {}, sfx: {}, dialogue: {} });
  assert.deepEqual(edl.clips.map((c) => [c.id, c.src, c.volume, c.loop ?? false, c.sourceSeconds ?? null, c.from]), [
    ["a", "https://m/a.mp4", 0, true, 3.2, 0],
    ["b", "https://m/b.mp4", 0, false, null, 8],
    ["c", null, 0, false, null, 13],
  ]);
  assert.equal(edl.clips[2].label, "Missing");
});

if (failed) {
  console.error(`\n${failed} clip test(s) failed`);
  process.exit(1);
}
console.log("\nclip tests passed");

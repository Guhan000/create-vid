// Studio R4 · E1/E9, timeline edits ($0, pure): every edit function keeps
// the EDL valid (no gaps, length recomputed, linked lines and captions
// follow their clip, end card last), parseEdl refuses foreign media, older
// timelines are normalized, remade clips swap into their slot, re-voice
// changes only its line, and the shape changes crop or fit.
import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

const T = await loadScriptModule("lib/studio/timeline-edit.ts");
const P = await loadScriptModule("lib/studio/edl-parse.ts");
const EDL = await loadScriptModule("lib/engine/edl.ts");
const Plan = await loadScriptModule("lib/engine/plan.ts");
const H = await loadScriptModule("lib/studio/editor-history.ts");
const F = await loadScriptModule("lib/studio/frames.ts");
const Cap = await loadScriptModule("remotion/studio/captions.tsx");
const Ep = await loadScriptModule("remotion/studio/StudioEpisode.tsx");

const U = "user-1";
const BASE = "https://media.test";
const m = (name) => `${BASE}/studio/${U}/episodes/e1/${name}`;
const RULES = { userId: U, mediaBaseUrl: BASE, fixtureBases: ["https://fx.test/studio-fixtures"] };

const plan = Plan.parseEpisodePlan({
  version: 1, title: "Night Shift", format: "drama", look: "cinematic", aspect: "9:16", language: "en", targetSeconds: 30, tier: "better", captionStyle: "word-pop",
  musicMood: "Suspense", endCard: { text: "To be continued" }, narration: { voice: "narrator", voiceId: "v1" },
  cast: [{ id: "mia", name: "Mia", look: "nurse" }], places: [],
  beats: [
    { id: "b1", seconds: 8, source: "ai_video", prompt: "", castIds: ["mia"], overlays: [{ kind: "lower_third", text: "Mia", at: 0, until: 2 }], dialogue: [{ speaker: "mia", text: "Who's there?" }], narration: "She heard it again." },
    { id: "b2", seconds: 5, source: "still", motion: "pan-left", prompt: "", castIds: [], overlays: [], dialogue: [], narration: "Nobody answered." },
    { id: "b3", seconds: 4, source: "template", prompt: "", castIds: [], dialogue: [], overlays: [], template: { id: "title", props: { text: "Day 47" } } },
    { id: "b4", seconds: 6, source: "ai_video", prompt: "", castIds: [], overlays: [], dialogue: [] },
  ],
});
const words = (text, start = 0) => text.split(" ").map((t, i) => ({ text: t, start: start + i * 0.3, end: start + i * 0.3 + 0.25 }));
const built = () => EDL.buildEdl(plan, {
  clips: { b1: m("b1.mp4"), b4: m("b4.mp4") },
  stills: { b2: { src: m("b2.png") } },
  narration: { b1: { src: m("n1.mp3"), seconds: 1.5, words: words("She heard it again.") }, b2: { src: m("n2.mp3"), seconds: 1.2, words: words("Nobody answered.") } },
  voices: { b1: m("v1.mp3") },
  sfx: {},
  dialogue: { b1: words("Who's there?", 4) },
  music: m("music.mp3"),
});
const base = () => T.normalizeEdl(built(), plan);
const valid = (edl, what) => assert.deepEqual(T.edlProblems(edl), [], what);
const ids = (edl) => T.mainTrack(edl).map((i) => i.id);

await test("normalize: an R1–R3 timeline gets beats, types, owners, narration text and speech; the result is valid and stable", () => {
  const raw = built();
  // An older timeline: none of the R4 fields.
  for (const c of raw.clips) { delete c.beatId; delete c.type; }
  for (const x of [...raw.overlays, ...raw.audio, ...raw.captions.words]) { delete x.clipId; delete x.line; }
  for (const a of raw.audio) { delete a.text; delete a.duration; }
  delete raw.speech;
  const edl = T.normalizeEdl(raw, plan);
  valid(edl);
  assert.deepEqual(edl.clips.map((c) => [c.id, c.beatId, c.type]), [["b1", "b1", "ai"], ["b2", "b2", "still"], ["b4", "b4", "ai"]]);
  assert.equal(edl.overlays[0].clipId, "b1");
  assert.equal(edl.audio.find((a) => a.id === "b2-narration").text, "Nobody answered.");
  assert.equal(edl.captions.words.find((w) => w.text === "Nobody").line, "b2-narration");
  assert.equal(edl.captions.words.find((w) => w.text === "there?").clipId, "b1");
  assert.ok(edl.speech.some((s) => s.line === "b1-narration"));
  assert.deepEqual(edl.source, { aspect: "9:16" });
  assert.deepEqual(T.normalizeEdl(edl, plan), edl, "idempotent");
  assert.deepEqual(ids(edl), ["b1", "b2", "b3", "b4"]);
});

await test("reorder: back to back, lines and captions follow (linked); unlinked they stay; the end card stays last", () => {
  const edl = base();
  const n2 = edl.audio.find((a) => a.id === "b2-narration").from;
  const moved = T.reorderClip(edl, "b2", 0);
  valid(moved);
  assert.deepEqual(ids(moved), ["b2", "b1", "b3", "b4"]);
  assert.equal(moved.clips.find((c) => c.id === "b2").from, 0);
  assert.equal(moved.audio.find((a) => a.id === "b2-narration").from, Math.round((n2 - 8) * 1000) / 1000);
  assert.equal(moved.overlays[0].from, 5, "Mia's lower third moved with b1");
  assert.equal(moved.cards.at(-1).kind, "end");
  assert.equal(moved.seconds, edl.seconds);
  const loose = T.reorderClip(edl, "b2", 0, { linked: false });
  valid(loose);
  assert.equal(loose.audio.find((a) => a.id === "b2-narration").from, n2);
});

await test("trim: ends of clips and cards; a video can't come back past its start, a longer one holds its last frame; length recomputed", () => {
  const edl = base();
  const start = T.trimClip(edl, "b1", "start", 2);
  valid(start);
  const b1 = start.clips.find((c) => c.id === "b1");
  assert.deepEqual([b1.trimStart, b1.seconds, start.seconds], [2, 6, edl.seconds - 2]);
  assert.equal(start.audio.find((a) => a.id === "b1-voice").trimStart, 2, "the converted voice follows the picture");
  assert.equal(start.captions.words.find((w) => w.text === "Who's").start, 2, "dialogue words follow the picture");
  const back = T.trimClip(start, "b1", "start", -5);
  assert.equal(back.clips.find((c) => c.id === "b1").trimStart, 0, "only as far as it was cut");
  const longer = T.trimClip(edl, "b4", "end", 3);
  valid(longer);
  const b4 = longer.clips.find((c) => c.id === "b4");
  assert.deepEqual([b4.seconds, b4.hold], [6, 3]);
  const card = T.trimClip(edl, "b3", "end", -2);
  valid(card);
  assert.equal(card.cards.find((c) => c.id === "b3").seconds, 2);
  const tiny = T.trimClip(edl, "b2", "end", -100);
  assert.equal(tiny.clips.find((c) => c.id === "b2").seconds, T.MIN_CLIP_SECONDS);
  valid(tiny);
});

await test("split at the playhead: two clips, the second starts later in the source; its words and voice go with it", () => {
  const edl = base();
  const split = T.splitClip(edl, 3);
  valid(split);
  const [a, b] = split.clips.filter((c) => c.beatId === "b1");
  assert.deepEqual([a.seconds, b.seconds, b.trimStart, b.from, b.transitionIn], [3, 5, 3, 3, "cut"]);
  assert.ok(split.captions.words.filter((w) => w.text === "Who's" || w.text === "there?").every((w) => w.clipId === b.id));
  const voices = split.audio.filter((x) => x.kind === "voice");
  assert.deepEqual(voices.map((v) => [v.clipId, v.from, v.trimStart ?? 0, v.seconds]), [["b1", 0, 0, 3], [b.id, 3, 3, 5]]);
  assert.throws(() => T.splitClip(edl, 0.2), /edge/);
  assert.throws(() => T.splitClip(edl, 999), /playhead/);
  const card = T.splitClip(edl, 15);
  valid(card);
  assert.equal(card.cards.filter((c) => c.kind === "template").length, 2);
});

await test("duplicate and delete: the copy follows the original with its overlays (not the narration); delete closes the gap", () => {
  const edl = base();
  const dup = T.duplicateClip(edl, "b1");
  valid(dup);
  const copy = T.mainTrack(dup)[1];
  assert.deepEqual([copy.from, copy.length, dup.seconds], [8, 8, edl.seconds + 8]);
  assert.equal(dup.overlays.filter((o) => o.kind === "lower_third").length, 2);
  assert.equal(dup.audio.filter((a) => a.kind === "narration").length, 2, "no second narration");
  const del = T.deleteClip(edl, "b1");
  valid(del);
  assert.deepEqual(ids(del), ["b2", "b3", "b4"]);
  assert.equal(del.seconds, edl.seconds - 8);
  assert.ok(!del.audio.some((a) => a.clipId === "b1") && !del.overlays.length && !del.captions.words.some((w) => w.clipId === "b1"));
  const keep = T.deleteClip(edl, "b2", { linked: false });
  valid(keep);
  assert.ok(keep.audio.some((a) => a.id === "b2-narration" && !a.clipId), "unlinked: the line stays, no owner");
  let one = edl;
  for (const id of ["b1", "b2", "b3"]) one = T.deleteClip(one, id);
  assert.throws(() => T.deleteClip(one, "b4"), /at least one/);
});

await test("add: graphic (checked), still, stock (loops when short), upload video and image, AI placeholder; all valid", () => {
  let edl = base();
  edl = T.addClip(edl, 1, { kind: "graphic", template: { id: "stat", props: { value: 92, suffix: "%", label: "of nurses" } } }, "g1");
  valid(edl);
  assert.deepEqual(ids(edl), ["b1", "g1", "b2", "b3", "b4"]);
  assert.throws(() => T.addClip(edl, 0, { kind: "graphic", template: { id: "stat", props: {} } }), /doesn't fit/);
  edl = T.addClip(edl, 0, { kind: "stock", src: m("stock/x.mp4"), sourceSeconds: 3, seconds: 5 });
  assert.equal(T.mainTrack(edl)[0].clip.loop, true);
  edl = T.addClip(edl, 99, { kind: "upload", src: m("uploads/u.mp4"), media: "video", sourceSeconds: 90 });
  assert.equal(T.mainTrack(edl).at(-1).length, T.MAX_CLIP_SECONDS, "an upload is cut to 60 s");
  edl = T.addClip(edl, 2, { kind: "upload", src: m("uploads/u.png"), media: "image" });
  edl = T.addClip(edl, 3, { kind: "ai", beatId: "b9", seconds: 5, label: "A new clip" });
  edl = T.addClip(edl, 3, { kind: "still", src: null, label: "Sunrise" });
  valid(edl);
  assert.equal(edl.cards.at(-1).kind, "end");
  assert.deepEqual(T.mainTrack(edl).map((i) => T.clipTypeOf(i)), ["stock", "ai", "upload", "still", "ai", "graphic", "still", "graphic", "ai", "upload"]);
});

await test("overlays and captions: add, move, stretch, lanes, edit a word (timing kept), retime, hide per clip, style/position/size", () => {
  let edl = base();
  edl = T.addOverlay(edl, { kind: "caption_card", text: "Hello", from: 9, seconds: 2, lane: 1, id: "t1" });
  assert.deepEqual(edl.overlays.find((o) => o.id === "t1"), { id: "t1", kind: "caption_card", text: "Hello", from: 9, until: 11, lane: 1, clipId: "b2" });
  edl = T.moveOverlay(edl, "t1", 1, 0);
  assert.deepEqual([edl.overlays.find((o) => o.id === "t1").from, edl.overlays.find((o) => o.id === "t1").clipId], [1, "b1"]);
  edl = T.stretchOverlay(edl, "t1", 1, 999);
  assert.equal(edl.overlays.find((o) => o.id === "t1").until, edl.seconds);
  valid(edl);
  assert.throws(() => T.addOverlay(edl, { kind: "title", text: " ", from: 0 }), /1 to 300/);
  const i = edl.captions.words.findIndex((w) => w.text === "heard");
  const before = edl.captions.words[i];
  const fixed = T.editWord(edl, i, "herd");
  assert.deepEqual(fixed.captions.words[i], { ...before, text: "herd" });
  const re = T.retimeWord(edl, i, -5, 99);
  assert.ok(re.captions.words[i].start >= re.captions.words[i - 1].end && re.captions.words[i].end <= re.captions.words[i + 1].start);
  const hidden = T.hideCaptions(edl, "b2", true);
  assert.deepEqual(hidden.captions.hidden, ["b2"]);
  assert.deepEqual(T.hideCaptions(hidden, "b2", false).captions.hidden, []);
  const styled = T.setCaptions(edl, { style: "subtitles", position: "top", size: "l" });
  assert.deepEqual([styled.captions.style, styled.captions.position, styled.captions.size], ["subtitles", "top", "l"]);
});

await test("volumes, music and the end card: clip volume (its converted voice when it has one), mute, music level and dip, end card off and back", () => {
  let edl = base();
  edl = T.setClipVolume(edl, "b1", 0.5);
  assert.equal(edl.audio.find((a) => a.id === "b1-voice").volume, 0.5);
  edl = T.setClipVolume(edl, "b4", 0);
  assert.equal(edl.clips.find((c) => c.id === "b4").volume, 0);
  edl = T.setMusic(edl, { level: 0.4, ducked: 0.9, remake: "Cozy" });
  assert.deepEqual(edl.music, { level: 0.4, ducked: 0.4, remake: "Cozy" });
  assert.equal(edl.audio.find((a) => a.kind === "music").volume, 0.4);
  const off = T.setEndCard(edl, false);
  valid(off);
  assert.equal(off.seconds, edl.seconds - 2.5);
  assert.equal(off.endText, "To be continued");
  const on = T.setEndCard(off, true);
  valid(on);
  assert.equal(on.cards.at(-1).text, "To be continued");
  assert.equal(on.audio.find((a) => a.kind === "music").seconds, on.seconds, "music runs to the end");
});

await test("re-voice changes only that line: its audio, text, length, captions and speech window", () => {
  const edl = base();
  const out = T.replaceNarration(edl, "b2-narration", { src: m("n2b.mp3"), duration: 2, text: "Still nobody answered.", words: words("Still nobody answered."), voiceId: "v2" });
  valid(out);
  const line = out.audio.find((a) => a.id === "b2-narration");
  assert.deepEqual([line.src, line.text, line.duration, line.voiceId], [m("n2b.mp3"), "Still nobody answered.", 2, "v2"]);
  assert.deepEqual(out.captions.words.filter((w) => w.line === "b2-narration").map((w) => w.text), ["Still", "nobody", "answered."]);
  assert.deepEqual(out.captions.words.filter((w) => w.line !== "b2-narration"), edl.captions.words.filter((w) => w.line !== "b2-narration"));
  assert.deepEqual(out.audio.filter((a) => a.id !== "b2-narration"), edl.audio.filter((a) => a.id !== "b2-narration"));
  assert.deepEqual(out.speech.find((s) => s.line === "b2-narration").end, Math.round((line.from + 2.2) * 1000) / 1000);
});

await test("a remade clip swaps into its slot (E-D3): same place and length; shorter holds, longer is cut; stock loops; a still takes a picture", () => {
  const edl = T.trimClip(T.reorderClip(base(), "b4", 0), "b4", "end", -2);
  const slot = T.mainTrack(edl).find((i) => i.id === "b4");
  const shorter = T.swapClipSource(edl, "b4", { src: m("b4-v2.mp4"), sourceSeconds: 3 });
  valid(shorter);
  const c = shorter.clips.find((x) => x.id === "b4");
  assert.deepEqual([c.from, c.seconds, c.hold, c.src], [slot.from, 3, 1, m("b4-v2.mp4")]);
  const longer = T.swapClipSource(edl, "b4", { src: m("b4-v3.mp4"), sourceSeconds: 10 });
  assert.deepEqual([longer.clips.find((x) => x.id === "b4").seconds, longer.clips.find((x) => x.id === "b4").hold], [4, undefined]);
  const placeholder = T.addClip(edl, 1, { kind: "still", src: null, label: "x" }, "s1");
  const filled = T.swapClipSource(placeholder, "s1", { src: m("s1.png"), kind: "image" });
  valid(filled);
  assert.deepEqual([filled.clips.find((x) => x.id === "s1").src, filled.clips.find((x) => x.id === "s1").label], [m("s1.png"), undefined]);
});

await test("shape: 9:16 → 16:9 crops by default with a warning, blurred fit has none; 4:5 cuts under a third; bad shapes are refused", () => {
  const edl = base();
  const wide = T.setShape(edl, "16:9");
  assert.deepEqual([wide.width, wide.height, wide.aspect, wide.fit, wide.source.aspect], [1920, 1080, "16:9", "crop", "9:16"]);
  assert.equal(T.cropWarning(wide), true);
  assert.equal(T.cropWarning(T.setShape(edl, "16:9", "blur")), false);
  assert.equal(T.cropWarning(T.setShape(edl, "4:5")), false);
  assert.ok(T.cropLoss("9:16", "4:5") < 1 / 3 && T.cropLoss("9:16", "1:1") > 1 / 3);
  assert.equal(T.setShape(wide, "9:16").source.aspect, "9:16", "the source shape is kept");
  assert.throws(() => T.setShape(edl, "21:9"), /Pick/);
  valid(wide);
});

await test("snap: to clip edges and the playhead within the tolerance", () => {
  const edl = base();
  const targets = T.snapTargets(edl, 10.5);
  assert.equal(T.snapTime(8.1, targets, 0.2), 8);
  assert.equal(T.snapTime(10.4, targets, 0.2), 10.5);
  assert.equal(T.snapTime(11.5, targets, 0.2), 11.5);
});

await test("parseEdl: accepts the user's own media and fixtures, refuses anyone else's, rebuilds without unknown fields", () => {
  const edl = base();
  const parsed = P.parseEdl({ ...edl, extra: "x" }, RULES);
  assert.equal("extra" in parsed, false);
  assert.deepEqual(T.edlProblems(parsed), []);
  assert.equal(P.mediaAllowed("static:clip.mp4", RULES), true);
  assert.equal(P.mediaAllowed("https://fx.test/studio-fixtures/clip.mp4", RULES), true);
  for (const bad of [`${BASE}/studio/user-2/episodes/e/x.mp4`, "https://evil.test/x.mp4", `${BASE}/studio/${U}/../user-2/x.mp4`, `${BASE}/other/x.mp4`, "javascript:alert(1)"]) {
    assert.equal(P.mediaAllowed(bad, RULES), false, bad);
    const broken = JSON.parse(JSON.stringify(edl));
    broken.clips[0].src = bad;
    assert.throws(() => P.parseEdl(broken, RULES), /isn't one of your own files/, bad);
  }
  const music = JSON.parse(JSON.stringify(edl));
  music.audio.find((a) => a.kind === "music").src = "https://evil.test/m.mp3";
  assert.throws(() => P.parseEdl(music, RULES), /own files/);
  const gap = JSON.parse(JSON.stringify(edl));
  gap.clips[1].from += 1;
  assert.throws(() => P.parseEdl(gap, RULES), /doesn't add up/);
  const graphic = JSON.parse(JSON.stringify(edl));
  graphic.cards.find((c) => c.kind === "template").template.props = { text: "x".repeat(500) };
  assert.throws(() => P.parseEdl(graphic, RULES), /graphic doesn't fit/);
});

await test("every edit in a row stays valid (a long session)", () => {
  let edl = base();
  const steps = [
    (e) => T.splitClip(e, 2),
    (e) => T.reorderClip(e, T.mainTrack(e)[0].id, 3),
    (e) => T.duplicateClip(e, T.mainTrack(e)[2].id),
    (e) => T.trimClip(e, T.mainTrack(e)[1].id, "start", 0.7),
    (e) => T.addClip(e, 2, { kind: "graphic", template: { id: "kinetic", props: { text: "Night shift" } } }),
    (e) => T.deleteClip(e, T.mainTrack(e)[4].id),
    (e) => T.trimClip(e, T.mainTrack(e)[0].id, "end", 1.3),
    (e) => T.setEndCard(e, false),
    (e) => T.setShape(e, "1:1", "blur"),
    (e) => T.reorderClip(e, T.mainTrack(e).at(-1).id, 0, { linked: false }),
  ];
  for (const [i, step] of steps.entries()) {
    edl = step(edl);
    valid(edl, `after step ${i + 1}`);
    assert.doesNotThrow(() => P.parseEdl(edl, RULES), `parseEdl after step ${i + 1}`);
  }
});

await test("undo history keeps 100 steps; redo clears on a new edit (E-D12)", () => {
  let h = H.startHistory(0);
  for (let i = 1; i <= 130; i++) h = H.pushHistory(h, i);
  assert.equal(h.present, 130);
  assert.equal(h.past.length, H.HISTORY_LIMIT);
  assert.equal(h.past[0], 30, "the oldest steps drop");
  for (let i = 0; i < 150; i++) h = H.undoHistory(h);
  assert.equal(h.present, 30, "undo stops at the oldest kept step");
  h = H.redoHistory(H.redoHistory(h));
  assert.equal(h.present, 32);
  h = H.pushHistory(h, 99);
  assert.equal(h.future.length, 0);
  assert.equal(H.redoHistory(h), h);
  assert.equal(H.pushHistory(h, 99), h, "the same state is not a step");
});

await test("thumbnails come from Media Transformations; fixtures have none (E-D9)", () => {
  assert.equal(F.frameUrl("https://media.test/studio/u/a.mp4", 1.26), "https://media.test/cdn-cgi/media/mode=frame,time=1.3s,width=160,fit=cover,format=jpg/studio/u/a.mp4");
  assert.equal(F.frameUrl("static:clip.mp4", 1), null);
  assert.equal(F.frameUrl("http://media.test/a.mp4", 1), null);
  const strip = F.filmstrip({ src: "https://media.test/studio/u/a.mp4", kind: "video", trimStart: 2, seconds: 4, sourceSeconds: 5 }, 4);
  assert.equal(strip.length, 4);
  assert.match(strip[0], /time=2\.5s/);
  assert.match(strip[3], /time=4\.9s/, "never past the clip's own end");
  assert.deepEqual(F.filmstrip({ src: "https://media.test/p.png", kind: "image", trimStart: 0, seconds: 3 }, 2), ["https://media.test/p.png", "https://media.test/p.png"]);
  assert.deepEqual(F.filmstrip({ src: "static:x.mp4", kind: "video", trimStart: 0, seconds: 3 }, 2), []);
});

await test("captions: place and size are drawn; hidden clips show no words; R1–R3 placement unchanged (E7)", () => {
  assert.deepEqual(Cap.captionPlacement("word-pop", undefined, true), { top: "60%" }, "no position = where R1–R3 drew them");
  assert.deepEqual(Cap.captionPlacement("subtitles", "bottom", false), { bottom: "7%" });
  assert.deepEqual(Cap.captionPlacement("phrase", "top", true), { top: "11%" });
  assert.deepEqual(Cap.captionPlacement("subtitles", "middle", true), { top: "44%" });
  assert.ok(Cap.CAPTION_SCALE.l > Cap.CAPTION_SCALE.m && Cap.CAPTION_SCALE.m > Cap.CAPTION_SCALE.s);
  const words = [{ text: "a", start: 0, end: 1, clipId: "b1" }, { text: "b", start: 1, end: 2, clipId: "b2" }, { text: "c", start: 2, end: 3 }];
  assert.deepEqual(Cap.visibleWords(words, ["b1"]).map((w) => w.text), ["b", "c"]);
  assert.equal(Cap.visibleWords(words, undefined), words);
});

await test("fade out: picture and sound fade over the last second only when on (E7)", () => {
  assert.equal(Ep.endFade({ seconds: 10 }, 9.9), 1);
  assert.equal(Ep.endFade({ seconds: 10, fadeOut: true }, 5), 1);
  assert.equal(Ep.endFade({ seconds: 10, fadeOut: true }, 9.5), 0.5);
  assert.equal(Ep.endFade({ seconds: 10, fadeOut: true }, 10), 0);
  const on = T.setFadeOut(base(), true);
  assert.equal(on.fadeOut, true);
  assert.equal("fadeOut" in T.setFadeOut(on, false), false);
});

await test("captions turned on for a video made without them: words spread over each narration line (E7)", () => {
  const off = T.setCaptions(base(), { style: "none" });
  off.captions.words = [];
  const on = T.setCaptions(off, { style: "phrase" });
  valid(on, "after turning captions on");
  const narr = on.audio.filter((a) => a.kind === "narration" && a.text);
  assert.ok(narr.length > 0);
  for (const a of narr) {
    const ws = on.captions.words.filter((w) => w.line === a.id);
    assert.equal(ws.map((w) => w.text).join(" "), a.text.trim().split(/\s+/).join(" "));
    assert.ok(Math.abs(ws[0].start - a.from) < 0.002, "starts with the line");
    assert.ok(ws.at(-1).end <= Math.min(a.from + a.duration, on.seconds) + 0.002, "ends with the line");
    for (const w of ws) assert.equal(w.clipId, a.clipId);
  }
  const again = T.setCaptions(on, { style: "word-pop" });
  assert.equal(again.captions.words.length, on.captions.words.length, "a style change with words keeps them");
});

await test("shape change: crop or fit over a blurred copy, drawn by the composition (E-D11)", () => {
  // Fit keeps the whole 9:16 picture centered inside 16:9.
  assert.deepEqual(Ep.fitBox(1920, 1080, "9:16"), { left: 656, top: 0, width: 608, height: 1080 });
  assert.deepEqual(Ep.fitBox(1080, 1920, "16:9"), { left: 0, top: 656, width: 1080, height: 608 });
  assert.deepEqual(Ep.fitBox(1080, 1080, "1:1"), { left: 0, top: 0, width: 1080, height: 1080 });
  const tall = base();
  assert.equal(Ep.blurFit(tall), false, "no shape change, no blur");
  const wideCrop = T.setShape(tall, "16:9");
  assert.equal(Ep.blurFit(wideCrop), false, "crop is the default");
  assert.equal(T.cropWarning(wideCrop), true, "cropping 9:16 to 16:9 cuts more than a third");
  const wideBlur = T.setShape(wideCrop, "16:9", "blur");
  assert.equal(Ep.blurFit(wideBlur), true);
  assert.equal(T.cropWarning(wideBlur), false);
  assert.deepEqual([wideBlur.width, wideBlur.height, wideBlur.source.aspect], [1920, 1080, "9:16"]);
  assert.equal(T.cropWarning(T.setShape(tall, "4:5")), false, "9:16 to 4:5 cuts under a third");
  assert.ok(Math.abs(T.cropLoss("9:16", "4:5") - 0.297) < 0.001);
  assert.equal(T.cropWarning(T.setShape(tall, "1:1")), true, "9:16 to square cuts 44%");
  assert.equal(T.cropWarning(T.setShape(T.setShape(tall, "4:5"), "9:16")), false, "back to its own shape");
  valid(wideBlur, "after a shape change");
});

await test("export price on the client matches what the engine holds (E-D10)", async () => {
  const TJ = await loadScriptModule("lib/engine/timeline-jobs.ts");
  const Cat = await loadScriptModule("lib/studio/catalog.ts");
  for (const edl of [base(), T.setEndCard(base(), false), T.splitClip(base(), 3.3)]) {
    assert.equal(Math.ceil(Cat.OVERHEAD_CREDITS_PER_SECOND * T.mainSeconds(edl)), TJ.exportCredits(edl));
  }
});

if (failed) { console.error(`${failed} timeline test(s) failed`); process.exit(1); }
console.log("timeline tests passed");

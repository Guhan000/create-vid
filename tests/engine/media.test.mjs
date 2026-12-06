// Studio engine A4–A5, pure parts ($0, no D1): voice casting, asset
// planning per tier (references, first frames, voice samples), the EDL
// (narration placement, held frame, end card, captions, music ducking), and
// the ElevenLabs client against a fake fetch.
import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

const V = await loadScriptModule("lib/engine/voices.ts");
const A = await loadScriptModule("lib/engine/assets.ts");
const EDL = await loadScriptModule("lib/engine/edl.ts");
const EL = await loadScriptModule("lib/audio/elevenlabs.ts");
const Plan = await loadScriptModule("lib/engine/plan.ts");
const Cat = await loadScriptModule("lib/providers/catalog.ts");

const VOICES = V.parseVoiceList({
  version: 1,
  voices: [
    { voiceId: "f-young", name: "Ava", labels: { Gender: "female", age: "young", accent: "american", use_case: "conversational" } },
    { voiceId: "f-narr", name: "June", description: "Warm storyteller", labels: { gender: "female", age: "middle aged", use_case: "narration" } },
    { voiceId: "m-young", name: "Leo", labels: { gender: "male", age: "young", accent: "british" } },
    { voiceId: "m-old", name: "Walt", description: "gravelly", labels: { gender: "male", age: "old" } },
    { name: "no id" },
  ],
});

const ctx = { userId: "u1", episodeId: "ep1", runId: "r1", mediaBaseUrl: "https://media.test" };
const base = (over = {}) => ({
  version: 1, title: "Night Shift", format: "drama", look: "cinematic", aspect: "9:16", language: "en", targetSeconds: 20, tier: "best", captionStyle: "auto",
  narration: { voice: "narrator", person: "third", pronoun: "she", voiceStyle: "warm female storyteller" },
  cast: [
    { id: "mia", name: "Mia", look: "a young woman in teal nurse scrubs, short black hair" },
    { id: "walt", name: "Walt", look: "an old man in a hospital gown, white beard", voice: "gravelly elderly man" },
    { id: "ghost", name: "Ghost", look: "" },
  ],
  places: [],
  beats: [
    {
      id: "b1", seconds: 10, source: "ai_video", prompt: "", castIds: ["mia", "walt"], overlays: [],
      shots: [{ at: 0, until: 5, framing: "medium", camera: "locked-off", action: "Mia checks the chart" }, { at: 5, until: 10, framing: "close-up", camera: "push-in", action: "Walt smiles" }],
      dialogue: [{ speaker: "mia", text: "You're up late again, Walt.", shot: 0 }, { speaker: "walt", text: "I don't sleep much anymore, dear.", shot: 1 }],
      narration: "She never asked why he was always awake.",
    },
    { id: "b2", seconds: 6, source: "ai_video", prompt: "", castIds: [], overlays: [], dialogue: [], shots: [{ at: 0, until: 6, framing: "wide", camera: "slow pan", action: "An empty corridor at night" }] },
    { id: "b3", seconds: 3, source: "template", prompt: "", castIds: [], dialogue: [], overlays: [{ kind: "title", text: "Day 47", at: 0, until: 3 }] },
  ],
  ...over,
});

await test("voice list: snapshot parsed; casting by gender and age, narrator separate, kept on re-run", () => {
  assert.equal(VOICES.length, 4);
  const plan = V.castVoices(base(), VOICES);
  const by = Object.fromEntries(plan.cast.map((c) => [c.id, c.voiceId]));
  assert.equal(VOICES.find((v) => v.voiceId === by.mia).labels.gender, "female");
  assert.equal(by.walt, "m-old");
  assert.equal(by.ghost, undefined, "a character who never speaks gets no voice");
  assert.equal(plan.narration.voiceId, "f-narr", "narrator: female storyteller, not Mia's voice");
  assert.notEqual(plan.narration.voiceId, by.mia);
  // The story pronoun says who it's about, not who narrates.
  const neutral = V.castVoices(base({ narration: { voice: "narrator", pronoun: "she", voiceStyle: "deep calm male narrator" } }), VOICES);
  assert.equal(VOICES.find((v) => v.voiceId === neutral.narration.voiceId).labels.gender, "male");
  // Chosen voices stay.
  const again = V.castVoices({ ...plan, title: "Other title" }, VOICES);
  assert.deepEqual(again.cast.map((c) => c.voiceId), plan.cast.map((c) => c.voiceId));
  assert.equal(V.castVoices(base(), []).cast[0].voiceId, undefined);
});

await test("assets, Best (Seedance): headshot from text, full body from the headshot, voice samples, refs mode", () => {
  const voiced = V.castVoices(base(), VOICES);
  const { plan, assets, voiceLock, consistency } = A.planAssets(voiced, ctx);
  assert.deepEqual([voiceLock, consistency], ["reference", "refs"]);
  const names = assets.map((a) => a.name);
  assert.deepEqual(names, ["cast-mia-headshot", "cast-mia-fullbody", "voice-mia", "cast-walt-headshot", "cast-walt-fullbody", "voice-walt"]);
  const head = assets[0], body = assets[1];
  assert.equal(head.request.model, "flux-2-pro");
  assert.equal(head.request.aspect, "3:4");
  assert.equal(body.request.model, "nano-banana-2-edit");
  assert.deepEqual(body.request.images, ["https://media.test/studio/u1/episodes/ep1/cast/mia-headshot.png"]);
  assert.deepEqual(body.after, ["cast-mia-headshot"]);
  assert.match(body.request.prompt, /^Using the character in image 1, keep the face/);
  assert.equal(assets[2].text, "You're up late again, Walt. You're up late again, Walt. You're up late again, Walt.");
  const b1 = plan.beats[0];
  assert.equal(b1.mode, "refs");
  assert.equal(b1.refs.images.length, 4);
  assert.equal(b1.refs.audios.length, 2);
  assert.match(b1.prompt, /Mia: .*exactly as the character in \{\{image:1\}\} and \{\{image:2\}\}, speaking with the voice in \{\{audio:1\}\}/);
  assert.match(b1.prompt, /Walt: .*\{\{image:3\}\} and \{\{image:4\}\}, speaking with the voice in \{\{audio:2\}\}/);
  assert.equal(plan.beats[1].mode, "text", "no cast in the beat: text to video");
  assert.equal(plan.beats[2], voiced.beats[2], "template beats untouched");
  assert.equal(plan.cast.find((c) => c.id === "ghost").refs, undefined, "no look, no references");
});

await test("assets, after failures: a failed full body or sample only drops that reference", () => {
  const voiced = V.castVoices(base(), VOICES);
  const first = A.planAssets(voiced, ctx);
  const have = new Set(A.planKeys(first.plan).filter((k) => !k.includes("walt-fullbody") && !k.includes("mia-voice")));
  const { plan, assets } = A.planAssets(first.plan, ctx, have);
  assert.equal(assets.length, 0, "the second pass plans nothing new");
  const b1 = plan.beats[0];
  assert.deepEqual(b1.refs.images.map((k) => k.split("/").pop()), ["mia-headshot.png", "mia-fullbody.png", "walt-headshot.png"]);
  assert.deepEqual(b1.refs.audios.map((k) => k.split("/").pop()), ["walt-voice-m-old.mp3"]);
  assert.match(b1.prompt, /Walt: .*\{\{image:3\}\}, speaking with the voice in \{\{audio:1\}\}/);
  assert.doesNotMatch(b1.prompt, /Mia: [^\n]*voice/);
  // Kept references are not made again on the next run.
  assert.equal(A.planAssets(plan, { ...ctx, runId: "r2" }).assets.filter((a) => a.kind === "image" && a.castId === "mia").length, 0);
});

await test("assets, Good (Pruna): first frames always; FLUX.2 Pro Edit with the cast, FLUX.2 Pro without", () => {
  const voiced = V.castVoices(base({ tier: "good" }), VOICES);
  const { plan, assets, voiceLock, consistency } = A.planAssets(voiced, ctx);
  assert.deepEqual([voiceLock, consistency], ["off", "frame"]);
  assert.ok(!assets.some((a) => a.kind === "voice_sample"), "Pruna takes no audio references");
  const f1 = assets.find((a) => a.name === "frame-b1");
  const f2 = assets.find((a) => a.name === "frame-b2");
  assert.equal(f1.request.model, "flux-2-pro-edit");
  assert.equal(f1.request.images.length, 4);
  assert.deepEqual(f1.after, ["cast-mia-headshot", "cast-mia-fullbody", "cast-walt-headshot", "cast-walt-fullbody"]);
  assert.match(JSON.parse(f1.request.prompt).subjects[0].description, /the character from images 1 and 2/);
  assert.equal(f2.request.model, "flux-2-pro");
  assert.equal(f2.request.aspect, "9:16");
  assert.equal(plan.beats[0].mode, "frame");
  assert.equal(plan.beats[0].refs.firstFrame, "studio/u1/episodes/ep1/b1/frame-r1.png");
  assert.match(plan.beats[0].prompt, /^Use the provided image as the exact first frame/);
  // A frame that failed: Pruna has nothing to start from.
  const have = new Set(A.planKeys(plan).filter((k) => !k.endsWith("b2/frame-r1.png")));
  const after = A.planAssets(plan, ctx, have);
  assert.deepEqual([after.plan.beats[1].mode, after.plan.beats[1].refs], ["frame", {}]);
  // 4:5 is drawn at the model's nearest shape.
  assert.equal(A.planAssets(V.castVoices(base({ tier: "good", aspect: "4:5" }), VOICES), ctx).assets.find((a) => a.name === "frame-b2").request.aspect, "1:1");
});

await test("assets: a user's photo drives the headshot; consistency=frame on Seedance draws first frames; user images kept", () => {
  const p = base({ consistency: "frame" });
  p.cast[0].refs = { photo: "studio/u1/uploads/me.jpg" };
  p.beats[1].refs = { images: ["studio/u1/uploads/corridor.jpg"] };
  const { plan, assets } = A.planAssets(V.castVoices(p, VOICES), ctx);
  const head = assets.find((a) => a.name === "cast-mia-headshot");
  assert.equal(head.request.model, "nano-banana-2-edit");
  assert.deepEqual(head.request.images, ["https://media.test/studio/u1/uploads/me.jpg"]);
  assert.match(head.request.prompt, /^Using the character in image 1/);
  assert.equal(plan.beats[0].mode, "frame");
  assert.ok(!assets.some((a) => a.kind === "voice_sample"), "voice samples need reference mode");
  const r = A.planAssets(V.castVoices(base(), VOICES), ctx);
  const withUser = A.planAssets({ ...r.plan, beats: r.plan.beats.map((b) => (b.id === "b1" ? { ...b, refs: { ...b.refs, images: [...b.refs.images, "studio/u1/uploads/prop.png"] } } : b)) }, ctx);
  assert.equal(withUser.plan.beats[0].refs.images.at(-1), "studio/u1/uploads/prop.png");
});

await test("Seedance 2.0 Fast: voice samples stay within its 15 s of audio references", () => {
  const voiced = V.castVoices(base({ videoModel: "seedance-2.0-fast" }), VOICES);
  const p = { ...voiced, cast: voiced.cast.map((c) => ({ ...c, voiceSample: c.voiceId ? `studio/u1/episodes/ep1/cast/${c.id}-voice-${c.voiceId}.mp3` : undefined, voiceSampleSeconds: 9 })) };
  const { plan } = A.planAssets(p, ctx);
  assert.equal(plan.beats[0].refs.audios.length, 1);
});

await test("EDL: narration placement, held last frame, title and end cards, captions, ducking, transitions", () => {
  const plan = Plan.parseEpisodePlan({ ...base(), endCard: { text: "To be continued" }, beats: base().beats.map((b, i) => (i === 0 ? { ...b, transitionOut: "crossfade" } : b)) });
  const w = (t, s, step = 0.4) => t.split(" ").map((x, i) => ({ text: x, start: s + i * step, end: s + i * step + 0.3 }));
  const edl = EDL.buildEdl(plan, {
    clips: { b1: "https://m/b1.mp4", b2: "https://m/b2.mp4" },
    narration: {
      b1: { src: "https://m/n1.mp3", seconds: 12, words: w("She never asked why he was always awake.", 0) },
      b2: { src: "https://m/n2.mp3", seconds: 9, words: w("Nobody did.", 0) },
    },
    voices: {},
    sfx: {},
    dialogue: { b1: w("You're up late again, Walt.", 1), b2: w("hello", 12) },
    music: "https://m/music.mp3",
  });
  assert.deepEqual([edl.width, edl.height, edl.fps], [1080, 1920, 30]);
  assert.deepEqual(edl.clips.map((c) => [c.id, c.from, c.transitionIn]), [["b1", 0, "cut"], ["b2", 10, "fade"]]);
  assert.deepEqual(edl.cards.map((c) => [c.kind, c.from]), [["title", 16], ["end", 21.55]]);
  const n = edl.audio.filter((a) => a.kind === "narration").map((a) => a.from);
  assert.deepEqual(n, [0, 12.15], "the second narration waits for the first");
  // Narration ends at 21.15; picture ends at 19 → the last thing on screen (the title card) is held.
  assert.equal(edl.cards[0].seconds, 5.55);
  assert.equal(edl.seconds, 24.05);
  assert.equal(edl.captions.style, "word-pop");
  assert.ok(!edl.captions.words.some((x) => x.text === "You're"), "dialogue under narration is not captioned");
  const music = edl.audio.find((a) => a.kind === "music");
  assert.deepEqual([music.from, music.seconds, music.loop], [0, 24.05, true]);
  assert.ok(edl.duck.length >= 1 && edl.duck[0][0] === 0);
  assert.equal(EDL.captionStyleFor({ captionStyle: "auto", narration: undefined, beats: [] }), "subtitles");
  assert.equal(EDL.captionStyleFor({ captionStyle: "Karaoke", beats: [] }), "phrase");
  assert.deepEqual(EDL.mergeWindows([[1, 2], [2.1, 3], [5, 6]], 0), [[1, 2], [2.1, 3], [5, 6]]);
  assert.deepEqual(EDL.mergeWindows([[1, 2], [2.1, 3]], 0.1), [[0.9, 3.1]]);
});

await test("EDL: a converted voice mutes the clip and adds voice and effects; a clip still missing is a placeholder", () => {
  const plan = Plan.parseEpisodePlan(base({ captionStyle: "none", narration: { voice: "none" } }));
  const edl = EDL.buildEdl(plan, { clips: { b1: "https://m/b1.mp4" }, narration: {}, voices: { b1: "https://m/v1.mp3" }, sfx: { b1: "https://m/fx1.mp3" }, dialogue: { b1: [{ text: "hi", start: 1, end: 1.3 }] } });
  assert.equal(edl.clips[0].volume, 0);
  assert.deepEqual(edl.audio.map((a) => a.kind), ["voice", "sfx"]);
  assert.deepEqual([edl.clips[1].src, edl.clips[1].label], [null, "b2"]);
  assert.deepEqual(edl.captions.words, []);
  assert.equal(edl.seconds, 19);
});

await test("ElevenLabs client: speech with timing, transcription, music stream, errors; key never sent elsewhere", async () => {
  const calls = [];
  const audio = btoa("ID3fakeaudio");
  const fake = async (url, init = {}) => {
    calls.push({ url, init });
    if (url.includes("/with-timestamps")) {
      return new Response(JSON.stringify({ audio_base64: audio, alignment: { characters: ["H", "i", " ", "y", "o", "u"], character_start_times_seconds: [0, 0.1, 0.2, 0.3, 0.4, 0.5], character_end_times_seconds: [0.1, 0.2, 0.3, 0.4, 0.5, 0.62] } }), { headers: { "content-type": "application/json" } });
    }
    if (url.endsWith("/v1/speech-to-text")) return new Response(JSON.stringify({ words: [{ text: "Hi", start: 0.1, end: 0.3, type: "word" }, { text: " ", start: 0.3, end: 0.3, type: "spacing" }, { text: "(laughs)", start: 0.4, end: 0.6, type: "audio_event" }] }));
    if (url.includes("/v1/music")) return new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "audio/mpeg" } });
    if (url.includes("/v1/sound-generation")) return new Response("quota", { status: 401 });
    return new Response("nope", { status: 404 });
  };
  const el = EL.elevenLabs({ apiKey: "sk-test", fetch: fake });
  const s = await el.speech({ voiceId: "v 1", text: "Hi you", speed: 1.3 });
  assert.equal(new TextDecoder().decode(s.audio.bytes), "ID3fakeaudio");
  assert.equal(s.seconds, 0.62);
  assert.deepEqual(EL.wordsFromAlignment(s.alignment, 10), [{ text: "Hi", start: 10, end: 10.2 }, { text: "you", start: 10.3, end: 10.62 }]);
  const body = JSON.parse(calls[0].init.body);
  assert.equal(calls[0].url, "https://api.elevenlabs.io/v1/text-to-speech/v%201/with-timestamps?output_format=mp3_44100_128");
  assert.deepEqual([body.model_id, body.voice_settings.speed, "language_code" in body], ["eleven_multilingual_v2", 1.2, false]);
  assert.equal(calls[0].init.headers["xi-api-key"], "sk-test");
  const t = await el.transcribe({ sourceUrl: "https://media.test/b1.mp4", languageCode: "en-US", seconds: 10 });
  assert.deepEqual(t.words, [{ text: "Hi", start: 0.1, end: 0.3 }]);
  const form = calls[1].init.body;
  assert.deepEqual([form.get("model_id"), form.get("cloud_storage_url"), form.get("language_code")], ["scribe_v2", "https://media.test/b1.mp4", "en"]);
  const m = await el.music({ prompt: "suspense", seconds: 1 });
  assert.ok(m.audio.response instanceof Response);
  assert.equal(JSON.parse(calls[2].init.body).music_length_ms, 3000, "music is at least 3 s");
  await assert.rejects(el.effects({ text: "rain", seconds: 5 }), (e) => e.name === "AudioError" && e.kind === "config");
  assert.ok(calls.every((c) => c.url.startsWith("https://api.elevenlabs.io/")));
  assert.throws(() => EL.elevenLabs({ apiKey: " " }), /ELEVENLABS_API_KEY/);
});

await test("mock audio: free, even timing, and a marker fails it", async () => {
  const m = EL.mockAudio({ fixtureBaseUrl: "https://fx.test/" });
  const s = await m.speech({ voiceId: "x", text: "one two three four five" });
  assert.deepEqual([s.audio.url, s.seconds, s.costUsd], ["https://fx.test/voice.mp3", 2, 0]);
  await assert.rejects(m.speech({ voiceId: "x", text: "boom [mock:audio-fail]" }), /mock: audio failed/);
});

await test("catalog: FLUX.2 Pro text-to-image is an Atlas route at $0.03 and needs no input image", () => {
  const m = Cat.IMAGE_MODELS["flux-2-pro"];
  assert.deepEqual([m.edit, m.routes[0].ids.image, m.routes[0].price.image], [false, "black-forest-labs/flux-2-pro/text-to-image", 0.03]);
  Cat.validateRequest({ kind: "image", model: "flux-2-pro", prompt: "x", aspect: "3:4" });
  assert.throws(() => Cat.validateRequest({ kind: "image", model: "flux-2-pro", prompt: "x", aspect: "3:4", images: ["https://a/b.png"] }), /at most 0/);
});

await test("series: episode 2's cast keeps episode 1's references and voice, matched by name", async () => {
  const PE = await loadScriptModule("lib/engine/plan-episode.ts");
  const prev = Plan.parseEpisodePlan({ ...base(), cast: [{ id: "mia", name: "Mia", look: "x", refs: { headshot: "k/h.png", fullBody: "k/f.png" }, voiceId: "f-young", voiceSample: "k/v.mp3", voiceSampleSeconds: 6 }], narration: { voice: "narrator", voiceId: "f-narr" }, beats: [base().beats[1]] });
  const next = Plan.parseEpisodePlan({ ...base(), cast: [{ id: "mia_2", name: " mia ", look: "y" }, { id: "new", name: "Nova", look: "z" }], narration: { voice: "narrator" }, beats: [base().beats[1]] });
  const out = PE.carryCast(next, prev);
  assert.deepEqual(out.cast[0].refs, { headshot: "k/h.png", fullBody: "k/f.png" });
  assert.deepEqual([out.cast[0].voiceId, out.cast[0].voiceSample, out.cast[0].look], ["f-young", "k/v.mp3", "y"]);
  assert.equal(out.cast[1].refs, undefined);
  assert.equal(out.narration.voiceId, "f-narr");
  assert.equal(PE.carryCast(next, null), next);
});

if (failed) {
  console.error(`\n${failed} media test(s) failed`);
  process.exit(1);
}
console.log("\nmedia tests passed");

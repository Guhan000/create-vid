import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// 3D Character "Story" format: settings, timing, planning fallbacks, MP3
// slicing, the speaking-shot input and lip-sync placement in the render.
// No network.
const settings = await loadScriptModule("lib/character-story/settings.ts");
const { storySceneSpans, storyClipJobs } = await loadScriptModule("lib/character-story/timing.ts");
const { fallbackStoryPlan, reconcileStoryPlan } = await loadScriptModule("lib/character-story/plan-shots.ts");
const helpers = await loadScriptModule("lib/character-story/plan-helpers.ts");
const { sliceMp3, mp3Frames, mp3DurationSeconds } = await loadScriptModule("lib/audio/mp3-slice.ts");
const pruna = await loadScriptModule("lib/replicate/pruna-v2.ts");
const { relaxedInputFor422, PRUNA_REFERENCE_AUDIO_FALLBACK_RULES } = await loadScriptModule("lib/replicate/validation-fallback.ts");
const { buildMainVideoInputProps, fitLipSyncClip } = await loadScriptModule("lib/remotion/build-input-props.ts");
const shotVideo = await loadScriptModule("lib/character-story/shot-video.ts");

const cases = [];
const test = (name, run) => cases.push({ name, run });

test("story settings: one main character, at most two supporting, safe defaults", () => {
  const s = settings.normalizeStorySettings({
    characters: [
      { name: "  Luma ", description: "a firefly", role: "supporting" },
      { name: "", description: "", role: "supporting" },
      { name: "B", role: "supporting" }, { name: "C", role: "supporting" },
    ],
    speakingStyle: "shouting", cameraEnergy: "cinematic", setting: "  a temple  ",
  });
  assert.equal(s.characters[0].role, "main", "a main character is always first");
  assert.deepEqual(s.characters.slice(1).map((c) => c.name), ["Luma", "B"], "empty ones dropped, two kept");
  assert.equal(s.speakingStyle, "narrates");
  assert.equal(s.cameraEnergy, "cinematic");
  assert.equal(s.setting, "a temple");
  assert.equal(settings.normalizeStorySettings(null).characters.length, 1);
  assert.equal(settings.normalizeStorySettings({ characters: [{ name: "x".repeat(99), role: "main" }] }).characters[0].name.length, 40);
});
test("story brief: cast joins a written brief; story detection needs v2 + 3D + story", () => {
  const brief = settings.storyScriptBrief("A fox finds a door", settings.normalizeStorySettings({
    characters: [{ name: "Pip", description: "a fox", role: "main" }], setting: "jungle" }));
  assert.match(brief, /^A fox finds a door/);
  assert.match(brief, /Pip \(main\): a fox/);
  assert.match(brief, /World \/ setting: jungle/);
  assert.equal(settings.isCharacterStoryPayload({ pipelineVersion: 2, generationMode: "talking_character", characterFormat: "story" }), true);
  assert.equal(settings.isCharacterStoryPayload({ pipelineVersion: 1, generationMode: "talking_character", characterFormat: "story" }), false);
  assert.equal(settings.isCharacterStoryPayload({ pipelineVersion: 2, generationMode: "talking_character", characterFormat: "talking" }), false);
  assert.equal(settings.isCharacterStoryPayload({ pipelineVersion: 2, generationMode: "full_ai", characterFormat: "story" }), false);
});

// Five scenes, each ~4s of speech, one word per 0.5s.
const sceneTexts = ["one two three four five six seven", "eight nine ten eleven twelve thirteen fourteen",
  "fifteen sixteen seventeen eighteen nineteen twenty", "alpha beta gamma delta epsilon zeta eta",
  "theta iota kappa lambda mu nu xi"];
let clock = 0.2;
const words = sceneTexts.flatMap((text) => text.split(" ").map((w) => {
  const word = { text: w, start: clock, end: clock + 0.4, type: "word" }; clock += 0.5; return word;
}));
const transcript = { text: sceneTexts.join(" "), languageCode: "eng", modelId: "t", audioDurationSecs: clock + 0.5, words };
const script = { title: "The Door", scenes: sceneTexts.map((voiceover, i) => ({ index: i + 1, voiceover, imagePrompt: `scene ${i + 1}` })) };

test("story spans are contiguous, start at 0 and end at the natural length", () => {
  const spans = [...storySceneSpans({ script, transcript, targetSeconds: 30 }).values()];
  assert.equal(spans[0].startSeconds, 0);
  for (let i = 1; i < spans.length; i++) assert.equal(spans[i].startSeconds, spans[i - 1].endSeconds);
  assert.ok(Math.abs(spans.at(-1).endSeconds - (words.at(-1).end + 0.8)) < 1e-6, "last scene runs to the spoken end + tail");
});
test("story spans match the renderer's scene windows exactly", () => {
  const spans = [...storySceneSpans({ script, transcript, targetSeconds: 30 }).values()];
  const props = buildMainVideoInputProps({ aspect: "9:16", title: null, voiceAudioUrl: "https://e/v.mp3",
    scenes: script.scenes.map((scene) => ({ ...scene, image: { url: `https://e/${scene.index}.png` },
      video: { url: `https://e/${scene.index}.mp4`, durationSeconds: 15, sourceDurationSeconds: 15 } })),
    transcript, targetDurationSeconds: 30, captionStyleId: "off", musicTrackId: null, musicAudioUrl: null,
    transitionPreset: "off", pipelineVersion: 2, fps: 24, preferSceneVideo: true, sceneTimingMode: "transcript", characterStory: true });
  props.scenes.forEach((scene, i) => {
    assert.ok(Math.abs(scene.startFrame - Math.round(spans[i].startSeconds * 24)) <= 1, `scene ${i + 1} start`);
  });
});
test("speaking scenes split into ≤15s parts with exact narration slices; action scenes use 5–15s clips", () => {
  const spans = new Map([[1, { startSeconds: 0, endSeconds: 3.2 }], [2, { startSeconds: 3.2, endSeconds: 25.2 }], [3, { startSeconds: 25.2, endSeconds: 44 }]]);
  const jobs = storyClipJobs({ spans, shotKinds: new Map([[1, "speaking"], [2, "speaking"], [3, "action"]]) });
  const s1 = jobs.filter((j) => j.sceneIndex === 1);
  assert.deepEqual(s1.map((j) => [j.durationSeconds, j.speech.startSeconds, j.speech.endSeconds]), [[5, 0, 3.2]], "short slice, 5s minimum clip");
  const s2 = jobs.filter((j) => j.sceneIndex === 2);
  assert.equal(s2.length, 2, "22s of speech → two parts");
  assert.deepEqual(s2.map((j) => j.speech), [{ startSeconds: 3.2, endSeconds: 14.2 }, { startSeconds: 14.2, endSeconds: 25.2 }]);
  assert.ok(s2.every((j) => j.durationSeconds === 11 && j.windowSeconds === 11));
  const tiny = storyClipJobs({ spans: new Map([[1, { startSeconds: 0, endSeconds: 1.6 }]]), shotKinds: new Map([[1, "speaking"]]) });
  assert.equal(tiny[0].speech, null, "a speaking scene under 2s is shown as action");
  const s3 = jobs.filter((j) => j.sceneIndex === 3);
  assert.ok(s3.every((j) => j.speech === null && j.durationSeconds >= 5 && j.durationSeconds <= 15));
  assert.ok(s3.reduce((sum, j) => sum + j.durationSeconds, 0) >= 18.8, "action clips cover the window");
});

const storySettings = settings.normalizeStorySettings({
  characters: [{ name: "Pip", description: "", role: "main" }, { name: "Luma", description: "a glowing firefly", role: "supporting" }],
  speakingStyle: "narrates", cameraEnergy: "dynamic",
});
test("fallback plan: speaking pattern per style, main character in every speaking shot, supporting cast appears", () => {
  const plan = fallbackStoryPlan({ script, settings: storySettings });
  assert.deepEqual(plan.shots.map((s) => s.kind), ["action", "action", "speaking", "action", "speaking"]);
  assert.ok(plan.shots.filter((s) => s.kind === "speaking").every((s) => s.characterIds[0] === "main"));
  assert.ok(plan.shots.some((s) => s.characterIds.includes("support-1")), "the supporting character is on screen somewhere");
  assert.equal(plan.characters[1].appearance, "a glowing firefly");
  const talks = fallbackStoryPlan({ script, settings: { ...storySettings, speakingStyle: "talks_to_camera" } });
  assert.ok(talks.shots.filter((s) => s.kind === "speaking").length >= 3);
  assert.equal(talks.shots[0].kind, "speaking", "talks-to-camera opens on the character");
});
test("model plan is repaired, never trusted blindly", () => {
  const fallback = fallbackStoryPlan({ script, settings: storySettings });
  const plan = reconcileStoryPlan({
    characters: [{ id: "main", appearance: "a red fox with a teal scarf" }, { id: "support-1", appearance: "OVERRIDE" }],
    shots: [
      { sceneIndex: 1, kind: "speaking", characterIds: ["support-1", "ghost"], camera: "orbit", keyframe: "k", motion: "m" },
      { sceneIndex: 2, kind: "dance", characterIds: [], camera: "", keyframe: "", motion: "" },
    ],
  }, fallback, new Set(["support-1"]));
  assert.equal(plan.characters[0].appearance, "a red fox with a teal scarf", "invented look accepted for an undescribed character");
  assert.equal(plan.characters[1].appearance, "a glowing firefly", "the user's own description is never replaced");
  assert.deepEqual(plan.shots[0].characterIds, ["main"], "a speaking shot shows only the main character (one mouth)");
  assert.equal(plan.shots[1].kind, fallback.shots[1].kind, "invalid kind falls back");
  assert.equal(plan.shots[1].keyframe, fallback.shots[1].keyframe, "empty text falls back");
  assert.equal(plan.shots.length, script.scenes.length, "missing scenes filled");
  const sheets = { ...plan, sheets: { main: { imageUrl: "https://e/main.png" }, "support-1": { imageUrl: "https://e/luma.png" } } };
  assert.deepEqual(helpers.storySheetUrls(sheets, ["support-1", "main"]), ["https://e/main.png", "https://e/luma.png"], "main sheet first");
  assert.match(helpers.storyCastLine(plan, ["support-1"]), /Luma: a glowing firefly/);
  assert.throws(() => helpers.storyShotFor(plan, 99), /no shot for scene 99/);
});

// Synthetic MPEG-1 Layer III, 128 kbps, 44.1 kHz: 417-byte frames of 1152 samples.
const frame = (marker) => { const f = new Uint8Array(417); f.set([0xff, 0xfb, 0x90, 0x64]); f[10] = marker; return f; };
const infoFrame = () => { const f = frame(0); f.set([0x49, 0x6e, 0x66, 0x6f], 36); return f; }; // "Info"
const id3 = new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 10, ...new Array(10).fill(0)]);
const mp3 = new Uint8Array([...id3, ...infoFrame(), ...Array.from({ length: 200 }, (_, i) => [...frame(i % 251)]).flat()]);
test("MP3 slicer: skips the tag and header frame, cuts on frame boundaries", () => {
  const frames = mp3Frames(mp3);
  assert.equal(frames.length, 200, "ID3 tag and Info frame are not audio");
  const frameSeconds = 1152 / 44100;
  assert.ok(Math.abs(mp3DurationSeconds(mp3) - 200 * frameSeconds) < 1e-9);
  const slice = sliceMp3(mp3, 1, 2);
  const first = Math.ceil(1 / frameSeconds - 1e-6);
  assert.ok(Math.abs(slice.startSeconds - first * frameSeconds) < 1e-9, "starts at the first frame at/after 1s");
  assert.equal(slice.bytes.length % 417, 0);
  assert.equal(slice.bytes[10], first % 251, "the right frame's bytes");
  assert.ok(slice.durationSeconds > 0.97 && slice.durationSeconds < 1.03);
  assert.throws(() => sliceMp3(mp3, 50, 60), /No MP3 audio/);
  assert.throws(() => sliceMp3(mp3, 2, 1), /end after its start/);
});

test("speaking-shot input: our narration slice is the soundtrack; schema fallback can send it as a string", () => {
  const input = pruna.buildPVideo2ProReferenceInput({ prompt: "p", firstFrameUrl: "https://e/k.png", referenceImageUrls: ["https://e/main.png"],
    durationSeconds: 7, aspect: "9:16", soundtrackUrl: "https://e/slice.mp3" });
  assert.deepEqual(input.audio, ["https://e/slice.mp3"]);
  assert.equal(input.keep_audio, true);
  assert.equal(input.mode, "cost");
  const action = pruna.buildPVideo2ProReferenceInput({ prompt: "p", firstFrameUrl: "https://e/k.png", referenceImageUrls: ["https://e/main.png"],
    durationSeconds: 7, aspect: "9:16" });
  assert.equal("audio" in action, false);
  assert.throws(() => pruna.buildPVideo2ProReferenceInput({ prompt: "p", firstFrameUrl: "https://e/k.png", referenceImageUrls: ["https://e/m.png"],
    durationSeconds: 7, aspect: "9:16", soundtrackUrl: "http://e/slice.mp3" }), /HTTPS/);
  const relaxed = relaxedInputFor422(422, "input.audio: expected string", input, PRUNA_REFERENCE_AUDIO_FALLBACK_RULES);
  assert.equal(relaxed.audio, "https://e/slice.mp3");
});

test("speaking shots run on Pro Avatar (the slice drives the keyframe); Pro Reference stays as a switch", () => {
  assert.equal(shotVideo.storySpeakingModel({}), "avatar");
  assert.equal(shotVideo.storySpeakingModel({ VIDEO_STORY_SPEAKING_MODEL: "reference" }), "reference");
  const common = { keyframeUrl: "https://e/k.png", referenceImageUrls: ["https://e/main.png"], soundtrackUrl: "https://e/slice.mp3",
    prompt: "speaks", durationSeconds: 5, aspect: "9:16", resolution: "1080p", seed: 7 };
  const avatar = shotVideo.buildStorySpeakingRequest({ ...common, model: "avatar" });
  assert.equal(avatar.modelId, "prunaai/p-video-2-pro-avatar");
  assert.equal(avatar.input.image, "https://e/k.png", "animates the scene keyframe");
  assert.equal(avatar.input.audio, "https://e/slice.mp3", "lip-syncs to the exact narration slice");
  assert.equal(avatar.input.resolution, "1080p", "Ultra is native, no separate upscale");
  assert.equal("voice_script" in avatar.input, false);
  const reference = shotVideo.buildStorySpeakingRequest({ ...common, model: "reference" });
  assert.equal(reference.modelId, "prunaai/p-video-2-pro-reference");
  assert.equal(reference.input.keep_audio, true);
});
test("lip-sync fit: always 1×, frozen through the lead-in, held if the clip runs short", () => {
  assert.deepEqual(fitLipSyncClip(7.3, 175, 0, 24), { rate: 1 });
  assert.deepEqual(fitLipSyncClip(7, 180, 7, 24), { rate: 1, playFrames: 175, holdFrames: 5 });
  assert.deepEqual(fitLipSyncClip(null, 100, 0, 24), { rate: 1 });
});
test("render: Story keeps the narration untrimmed and anchors speaking clips to their windows", () => {
  const late = { ...transcript, words: transcript.words.map((w) => ({ ...w, start: w.start + 1.5, end: w.end + 1.5 })) };
  const scenes = script.scenes.slice(0, 2).map((scene) => ({ ...scene, voiceover: sceneTexts[scene.index - 1],
    image: { url: `https://e/${scene.index}.png` },
    video: { url: `https://e/${scene.index}.mp4`, durationSeconds: 5, sourceDurationSeconds: 5.1, windowSeconds: 4.9, muted: true } }));
  const base = { aspect: "9:16", title: null, voiceAudioUrl: "https://e/v.mp3", scenes,
    transcript: { ...late, words: late.words.slice(0, 14) }, targetDurationSeconds: 30, captionStyleId: "off",
    musicTrackId: null, musicAudioUrl: null, transitionPreset: "whip_slide", pipelineVersion: 2, fps: 24,
    preferSceneVideo: true, sceneTimingMode: "transcript" };
  const story = buildMainVideoInputProps({ ...base, characterStory: true });
  assert.equal(story.voiceTrimBeforeFrames, undefined, "no leading-silence trim for Story");
  const faceless = buildMainVideoInputProps(base);
  assert.ok(faceless.voiceTrimBeforeFrames > 0, "other v2 videos still trim");
  const second = story.scenes[1];
  assert.equal(second.videoPlaybackRate, 1, "speaking clips never change speed");
  assert.ok(second.transitionIn && second.videoLeadFrames === second.transitionIn.frames / 2, "frozen through the transition lead-in");
  assert.equal(story.scenes[0].videoLeadFrames, undefined, "the first clip has no lead-in");
});

let failed = 0;
for (const { name, run } of cases) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}`);
    console.error(error);
  }
}
if (failed) {
  console.error(`${failed} character-story test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} character-story tests passed (no network).`);

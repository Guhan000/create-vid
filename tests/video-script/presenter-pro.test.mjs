import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Pipeline v2 phases 3-4: Pro avatar single take, Pro full AI, upscale. No network.
const pruna = await loadScriptModule("lib/replicate/pruna-v2.ts");
const voices = await loadScriptModule("lib/voice/pruna-voices.ts");
const { presenterTakeSpeech } = await loadScriptModule("lib/scene-videos/presenter-speech.ts");
const { validatePrunaPresenterVoice } = await loadScriptModule("lib/voice/presenter-voice.ts");
const { presenterShots, AMBIENT_SCENE_VOLUME } = await loadScriptModule("lib/remotion/v2-effects.ts");
const { buildMainVideoInputProps } = await loadScriptModule("lib/remotion/build-input-props.ts");
const { naturalClipPlan, planClipParts, PRO_CLIP_LIMITS } = await loadScriptModule("lib/video-workflow/natural-timing.ts");
const { composeImageToVideoPrompt } = await loadScriptModule("lib/scene-videos/persist-scene-video.ts");
const { composePresenterTakePrompt, presenterQualityToResolution } = await loadScriptModule("lib/scene-videos/persist-presenter-take.ts");
const { computeProviderCost } = await loadScriptModule("lib/billing/provider-costs.ts");
const { providerCostInputFromRow } = await loadScriptModule("lib/video-generations/provider-cost.ts");
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error("Network is forbidden in offline tests."); };

const cases = [];
const test = (name, run) => cases.push({ name, run });

// ── Pruna v2 inputs ────────────────────────────────────────────────────
test("p-video-2-pro: 768p cost mode, aspect, upsampling, safety on, 5–15s", () => {
  const input = pruna.buildPVideo2ProInput({ prompt: "p", imageUrl: "https://e/i.png", durationSeconds: 7.4,
    aspect: "9:16", seed: 42, env: {} });
  assert.deepEqual(input, { prompt: "p", image: "https://e/i.png", duration: 7, resolution: "768p", mode: "cost",
    aspect_ratio: "9:16", prompt_upsampler: "turbo", seed: 42, enable_safety_filter: false });
  assert.equal(pruna.buildPVideo2ProInput({ prompt: "p", imageUrl: "https://e/i.png", durationSeconds: 5, aspect: "16:9",
    lastFrameImageUrl: "https://e/n.png", env: { VIDEO_PRO_PROMPT_UPSAMPLER: "max" } }).prompt_upsampler, "max");
  assert.throws(() => pruna.buildPVideo2ProInput({ prompt: "p", imageUrl: "https://e/i.png", durationSeconds: 4, aspect: "9:16" }), /5-15/);
  assert.throws(() => pruna.buildPVideo2ProInput({ prompt: "p", imageUrl: "https://e/i.png", durationSeconds: 16, aspect: "9:16" }), /5-15/);
  assert.throws(() => pruna.buildPVideo2ProInput({ prompt: "p", imageUrl: "http://e/i.png", durationSeconds: 6, aspect: "9:16" }), /HTTPS/);
});
test("pro avatar: one take driven by our audio or spoken by Pruna's voice", () => {
  const audio = pruna.buildPVideo2ProAvatarInput({ imageUrl: "https://e/p.png", speech: { kind: "audio", audioUrl: "https://e/v.mp3" },
    prompt: "talk", resolution: "768p", seed: 1 });
  assert.deepEqual(audio, { image: "https://e/p.png", audio: "https://e/v.mp3", prompt: "talk", prompt_upsampling: true,
    resolution: "768p", seed: 1, enable_safety_filter: false });
  const script = pruna.buildPVideo2ProAvatarInput({ imageUrl: "https://e/p.png", resolution: "1080p", prompt: "talk",
    speech: { kind: "script", text: " Hello there. ", voice: "Puck (Male)", language: "English (US)", deliveryPrompt: "warm" } });
  assert.equal(script.voice_script, "Hello there.");
  assert.equal(script.voice, "Puck (Male)");
  assert.equal(script.voice_language, "English (US)");
  assert.equal(script.voice_prompt, "warm");
  assert.equal(script.audio, undefined);
  assert.throws(() => pruna.buildPVideo2ProAvatarInput({ imageUrl: "https://e/p.png", resolution: "768p", prompt: "t",
    speech: { kind: "script", text: "  ", voice: "Puck (Male)", language: "English (US)", deliveryPrompt: "x" } }), /script/);
});
test("upscale: 1080p per clip, never turbo", () => {
  assert.deepEqual(pruna.buildPVideoUpscaleInput({ videoUrl: "https://e/c.mp4", target: "1080p" }),
    { video: "https://e/c.mp4", target: "1080p", turbo: false, enable_safety_filter: false });
});
test("stable seeds reproduce per key", () => {
  assert.equal(pruna.stableSeed("gen:1:0"), pruna.stableSeed("gen:1:0"));
  assert.notEqual(pruna.stableSeed("gen:1:0"), pruna.stableSeed("gen:1:1"));
  assert.ok(pruna.stableSeed("x") >= 0 && pruna.stableSeed("x") < 2_147_483_647);
});

// ── Voices ─────────────────────────────────────────────────────────────
test("30 unique Pruna voices with gender enum strings and 10 languages", () => {
  const ids = voices.PRUNA_VOICES.map(voices.prunaVoiceId);
  assert.equal(ids.length, 30);
  assert.equal(new Set(ids).size, 30);
  assert.ok(ids.includes(voices.DEFAULT_PRUNA_VOICE));
  assert.ok(ids.every((id) => /^[A-Z][a-z]+ \((Female|Male)\)$/.test(id)));
  assert.equal(pruna.PRUNA_VOICE_LANGUAGES.length, 10);
});
test("locales map to Pruna languages or force ElevenLabs", () => {
  const map = { "en-US": "English (US)", "en-GB": "English (UK)", "es-MX": "Spanish", "fr-FR": "French", "de-DE": "German",
    "it-IT": "Italian", "pt-BR": "Portuguese (Brazil)", "pt-PT": null, "ja-JP": "Japanese", "ko-KR": "Korean", "hi-IN": "Hindi",
    "ta-IN": null, "ar-SA": null };
  for (const [locale, expected] of Object.entries(map)) assert.equal(voices.prunaLanguageForLocale(locale), expected, locale);
  assert.match(voices.prunaDeliveryPrompt("dramatic"), /dramatic/i);
  assert.equal(voices.prunaDeliveryPrompt("unknown"), voices.prunaDeliveryPrompt("auto"));
});
test("presenter speech: Pruna script with defaults, ElevenLabs needs audio", () => {
  assert.deepEqual(presenterTakeSpeech({ voiceEngine: "pruna", script: "Hi.", narrationLocale: "hi-IN", voiceDeliveryStyle: "calm" }),
    { kind: "script", text: "Hi.", voice: "Zephyr (Female)", language: "Hindi", deliveryPrompt: voices.prunaDeliveryPrompt("calm") });
  assert.equal(presenterTakeSpeech({ voiceEngine: "pruna", script: "Hi.", prunaVoice: "Charon (Male)", narrationLocale: "en-US" }).voice, "Charon (Male)");
  assert.equal(presenterTakeSpeech({ voiceEngine: "pruna", script: "Hi.", prunaVoice: "Bogus (Male)", narrationLocale: "en-US" }).voice, "Zephyr (Female)");
  assert.throws(() => presenterTakeSpeech({ voiceEngine: "pruna", script: "Hi.", narrationLocale: "ta-IN" }), /ElevenLabs/);
  assert.deepEqual(presenterTakeSpeech({ voiceEngine: "elevenlabs", script: "Hi.", audioUrl: "https://e/v.mp3" }),
    { kind: "audio", audioUrl: "https://e/v.mp3" });
  assert.throws(() => presenterTakeSpeech({ voiceEngine: "elevenlabs", script: "Hi." }), /audio/);
});
test("Pruna voice validation for actions", () => {
  const ok = validatePrunaPresenterVoice({ family: "avatar", locale: "en-US", prunaVoice: "Kore (Female)" });
  assert.deepEqual(ok, { ok: true, locale: "en-US", prunaVoice: "Kore (Female)", prunaVoiceLanguage: "English (US)" });
  assert.equal(validatePrunaPresenterVoice({ family: "avatar", locale: "en-US" }).prunaVoice, "Zephyr (Female)");
  assert.equal(validatePrunaPresenterVoice({ family: "avatar", locale: "en-US", prunaVoice: "Nope" }).ok, false);
});

// ── Presenter shots ────────────────────────────────────────────────────
const sentenceWords = (count, step = 0.45) => Array.from({ length: count }, (_, i) => ({
  text: (i + 1) % 9 === 0 ? `word${i}.` : `word${i}`, start: 0.2 + i * step, end: 0.2 + i * step + 0.35, type: "word" }));
test("presenter shots: 2.8–6.5s, contiguous, cut between words, cropped in a cycle", () => {
  const words = sentenceWords(80);
  const total = Math.round((words.at(-1).end + 0.8) * 24);
  const shots = presenterShots({ words, totalFrames: total, fps: 24 });
  assert.ok(shots.length >= 5, `got ${shots.length} shots`);
  assert.equal(shots[0].startFrame, 0);
  assert.equal(shots.at(-1).endFrame, total);
  shots.forEach((shot, i) => {
    const seconds = (shot.endFrame - shot.startFrame) / 24;
    if (i < shots.length - 1) assert.ok(seconds >= 2.8 - 1e-9 && seconds <= 6.5 + 1e-9, `shot ${i} is ${seconds}s`);
    if (i) assert.equal(shot.startFrame, shots[i - 1].endFrame);
    const cutTime = shot.startFrame / 24;
    if (i) assert.ok(!words.some((w) => w.start < cutTime - 0.05 && w.end > cutTime + 0.05), `cut ${i} splits a word`);
  });
  assert.deepEqual(shots.slice(0, 5).map((s) => s.reframe.scale), [1, 1.14, 1, 1.26, 1.08]);
  assert.ok(shots.every((s) => s.reframe.focalY < 0.5), "focus on the upper-third face");
});
test("presenter shots without word timings cut at even intervals", () => {
  const shots = presenterShots({ words: [], totalFrames: 30 * 24, fps: 24 });
  assert.ok(shots.length >= 5 && shots.length <= 7);
  assert.equal(shots.at(-1).endFrame, 720);
});
test("short takes are not cut at all", () => {
  assert.equal(presenterShots({ words: sentenceWords(10), totalFrames: 5 * 24, fps: 24 }).length, 1);
});

// ── Render props ───────────────────────────────────────────────────────
const takeWords = sentenceWords(60);
const takeTranscript = { text: "", languageCode: "eng", modelId: "scribe", audioDurationSecs: 28, words: takeWords };
const take = { url: "https://e/take.mp4", objectKey: "k", predictionId: "p", modelId: "prunaai/p-video-2-pro-avatar",
  contentType: "video/mp4", durationSeconds: 28, sourceDurationSeconds: 28, resolution: "768p", muted: false };
test("v2 presenter take: reframed shots of one continuous clip, its speech as the voice track", () => {
  const props = buildMainVideoInputProps({ aspect: "9:16", title: null, voiceAudioUrl: "",
    scenes: [{ index: 1, voiceover: "all", imagePrompt: "p", image: null, video: take }],
    transcript: takeTranscript, targetDurationSeconds: 30, captionStyleId: "tiktok", musicTrackId: null, musicAudioUrl: null,
    transitionPreset: "cross_zoom", preferSceneVideo: true, sceneTimingMode: "scene_duration",
    presenterTake: true, pipelineVersion: 2, fps: 24 });
  assert.equal(props.durationInFrames, 28 * 24, "the take sets the length");
  assert.equal(props.voiceAudioUrl, take.url);
  assert.equal(props.voicePlaybackRate, 1);
  assert.ok(props.scenes.length >= 4);
  assert.ok(props.scenes.every((s) => s.videoUrl === take.url && s.continuousTake && s.videoMuted && s.videoPlaybackRate === 1));
  assert.ok(props.scenes.every((s) => s.reframe && s.reframe.scale >= 1));
  assert.ok(props.scenes.slice(1).every((s) => s.transitionIn?.preset === "cross_zoom"), "camera changes transition");
  assert.equal(props.scenes[0].startFrame, 0);
  assert.equal(props.scenes.at(-1).endFrame, props.durationInFrames);
});
test("v2 full AI: Pro clips' ambient sound plays low and never blocks transitions", () => {
  const clip = (index) => ({ url: `https://e/${index}.mp4`, objectKey: "k", predictionId: "p", modelId: "prunaai/p-video-2-pro",
    contentType: "video/mp4", durationSeconds: 15, sourceDurationSeconds: 15, resolution: "768p", muted: true, ambientAudio: true });
  const base = { aspect: "9:16", title: null, voiceAudioUrl: "https://e/v.mp3",
    scenes: [1, 2].map((index) => ({ index, voiceover: index === 1 ? "word0 word1 word2" : "word3 word4 word5",
      imagePrompt: "p", image: { url: `https://e/${index}.png` }, video: clip(index) })),
    transcript: { ...takeTranscript, words: sentenceWords(6, 2) }, targetDurationSeconds: 30, captionStyleId: null,
    musicTrackId: null, musicAudioUrl: null, transitionPreset: "dreamy_zoom", preferSceneVideo: true, pipelineVersion: 2, fps: 24 };
  const props = buildMainVideoInputProps(base);
  assert.ok(props.scenes.every((s) => s.ambientVolume === AMBIENT_SCENE_VOLUME));
  assert.equal(props.scenes[1].transitionIn?.preset, "dreamy_zoom");
  const silent = buildMainVideoInputProps({ ...base, sceneSound: false });
  assert.ok(silent.scenes.every((s) => s.ambientVolume === undefined));
});
test("v2 full AI clip plan uses Pro's 5–15s range", () => {
  assert.deepEqual(planClipParts(3, PRO_CLIP_LIMITS.maxClipSeconds, PRO_CLIP_LIMITS.minClipSeconds), [5]);
  assert.deepEqual(planClipParts(12, 15, 5), [13]);
  assert.deepEqual(planClipParts(18, 15, 5), [10, 10]);
  const script = { scenes: [{ index: 1, voiceover: "a", imagePrompt: "x" }], editDecisionList: { fps: 30,
    shots: [{ index: 1, startFrame: 0, endFrame: 90 }] } };
  assert.deepEqual([...naturalClipPlan({ script, transcript: takeTranscript, targetSeconds: 30, ...PRO_CLIP_LIMITS }).values()], [[5]]);
});

// ── Prompts, resolution, cost, migration ───────────────────────────────
test("prompts: Pro clips ask for ambient sound only; takes keep the background still", () => {
  const pro = composeImageToVideoPrompt({ imagePrompt: "a lighthouse", videoStyle: null, clipDurationSeconds: 6, ambientSound: true });
  assert.match(pro, /ambient sound effects/);
  assert.match(pro, /No speech/);
  assert.doesNotMatch(pro, /No audio is needed/);
  assert.match(composeImageToVideoPrompt({ imagePrompt: "a", videoStyle: null, clipDurationSeconds: 6 }), /No audio is needed/);
  const takePrompt = composePresenterTakePrompt({ kind: "3d", presetPrompt: null });
  assert.match(takePrompt, /background stays still/);
  assert.match(takePrompt, /No captions/);
  assert.equal(presenterQualityToResolution("ultra_high"), "1080p");
  assert.equal(presenterQualityToResolution("high"), "768p");
});
test("provider cost prices Pro takes and upscaled Pro clips", () => {
  const input = providerCostInputFromRow({
    scenes: [
      { index: 1, voiceover: "", imagePrompt: "", image: null, video: { ...take, resolution: "1080p", modelId: "prunaai/p-video-2-pro-avatar" } },
      { index: 2, voiceover: "", imagePrompt: "", image: null,
        video: { url: "u", objectKey: "k", predictionId: "p", modelId: "prunaai/p-video-2-pro", contentType: "video/mp4",
          durationSeconds: 10, sourceDurationSeconds: 10, resolution: "1080p", upscaled: true },
        videoParts: [{ url: "u", objectKey: "k", predictionId: "p", modelId: "prunaai/p-video-2-pro", contentType: "video/mp4",
          durationSeconds: 5, sourceDurationSeconds: 5, resolution: "768p" }] },
    ],
    voice_character_count: null, voice_tts_model: null, transcript: null, music_audio_url: null,
    music_duration_secs: null, video_duration_secs: null,
  }, []);
  const report = computeProviderCost(input);
  const byModel = Object.fromEntries(report.lines.map((line) => [line.model, line.costUsd]));
  assert.equal(byModel["prunaai/p-video-2-pro-avatar@1080p"], 1.68);
  assert.equal(byModel["prunaai/p-video-2-pro@1080p"], 0.45);
  assert.equal(byModel["prunaai/p-video-2-pro@768p"], 0.125);
  assert.deepEqual(report.unpricedModels, []);
});
test("phase 3-4 migration is additive with checked values", async () => {
  const sql = await readFile("supabase/migrations/20261101140000_presenter_voice_engine_scene_sound.sql", "utf8");
  assert.ok(sql.includes("voice_engine in ('elevenlabs', 'pruna')"));
  assert.ok(sql.includes("scene_sound boolean not null default true"));
  assert.ok(!/drop column|drop table/i.test(sql));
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
globalThis.fetch = originalFetch;
if (failed) {
  console.error(`${failed} presenter/pro test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} presenter/pro phase-3-4 tests passed (no network).`);

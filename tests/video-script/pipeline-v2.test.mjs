import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Pipeline v2, phase 1: transitions, fps, retention layer, rollout, cost
// measurement. Pure functions only; no network, no provider calls.
const { transitionPairAt, transitionOverlapFrames, easeInOutCubic } =
  await loadScriptModule("lib/remotion/presentations.ts");
const { resolveTransitionPreset, AUTO_TRANSITION_BY_MODE, VISUAL_TRANSITION_PRESETS } =
  await loadScriptModule("lib/remotion/transitions.ts");
const {
  renderFpsForMode, findEmphasisWordGroups, emphasisPunchFrames, sceneTransitionAt,
  transitionSoundEffects, hookOverlayText, presetFramesAt,
} = await loadScriptModule("lib/remotion/v2-effects.ts");
const { buildMainVideoInputProps } = await loadScriptModule("lib/remotion/build-input-props.ts");
const { resolvePipelineVersion, pipelineV2Mode } = await loadScriptModule("lib/video-workflow/pipeline-version.ts");
const { resolveCreationRenderOptions, buildRenderProfile } = await loadScriptModule("lib/video-workflow/render-options.ts");
const { computeProviderCost } = await loadScriptModule("lib/billing/provider-costs.ts");
const { validateQualityEnvironment } = await loadScriptModule("lib/video-quality/rollout-config.ts");
const { buildFluxInput } = await loadScriptModule("lib/replicate/flux-schnell.ts");

const cases = [];
const test = (name, run) => cases.push({ name, run });
const PRESETS = VISUAL_TRANSITION_PRESETS.map((preset) => preset.id).filter((id) => id !== "off");
const MODES = ["moving_ai", "full_ai", "stock", "gameplay", "avatar", "talking_character"];

// ── Paired presentations ────────────────────────────────────────────────
test("every preset starts on the outgoing frame and ends on the incoming frame", () => {
  for (const preset of PRESETS) {
    const start = transitionPairAt(preset, 0);
    const end = transitionPairAt(preset, 1);
    // At p=0 the outgoing layer is untouched; at p=1 the incoming layer is.
    for (const style of [start.exit, end.enter]) {
      assert.ok(style.opacity === undefined || style.opacity === 1, `${preset}: opacity ${style.opacity}`);
      assert.equal(style.filter, undefined, `${preset}: residual filter ${style.filter}`);
      assert.equal(style.clipPath, undefined, `${preset}: residual clip`);
      if (style.transform) {
        assert.match(style.transform, /^(translate3d\(0%, 0, 0\) )?(scale\(1(\.02)?\)|translate3d\(0%, 0, 0\) scale\(1(\.02)?\)|translate3d\(0%, 0, 0\) rotate\(0deg\) skewX\(0deg\) scale\(1\))$/,
          `${preset}: transform not at rest: ${style.transform}`);
      }
    }
    // The incoming layer is not fully visible at the very start of a fade-in preset.
    const enterStart = start.enter;
    assert.ok(enterStart.opacity === 0 || enterStart.transform !== undefined || enterStart.clipPath,
      `${preset}: incoming layer must start hidden or offset`);
  }
});
test("both layers move from the same progress value (no independent timing)", () => {
  const mid = transitionPairAt("whip_slide", 0.5);
  assert.match(mid.exit.transform, /translate3d\(-50%/);
  assert.match(mid.enter.transform, /translate3d\(50%/);
  assert.ok(mid.exit.filter && mid.enter.filter, "motion blur peaks mid-swing on both layers");
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(-1), 0);
  assert.equal(easeInOutCubic(2), 1);
});
test("cinematic wipe reveals the incoming frame left to right", () => {
  assert.equal(transitionPairAt("cinematic_wipe", 0).enter.clipPath, "inset(0 100% 0 0)");
  assert.equal(transitionPairAt("cinematic_wipe", 1).enter.clipPath, undefined);
});
test("overlap never takes more than a third of either scene and stays even", () => {
  assert.equal(transitionOverlapFrames({ presetFrames: 14, previousSceneFrames: 300, nextSceneFrames: 300 }), 14);
  assert.equal(transitionOverlapFrames({ presetFrames: 18, previousSceneFrames: 21, nextSceneFrames: 300 }), 14);
  assert.equal(transitionOverlapFrames({ presetFrames: 13, previousSceneFrames: 300, nextSceneFrames: 300 }), 12);
  assert.equal(transitionOverlapFrames({ presetFrames: 12, previousSceneFrames: 3, nextSceneFrames: 300 }), 2);
});
test("scene boundary transitions: hard cuts, audio clips and short scenes cut cleanly", () => {
  const boundary = { startFrame: 100, previousSceneFrames: 100, nextSceneFrames: 100, carriesAudio: false, hardCut: false };
  assert.deepEqual(sceneTransitionAt("flash_zoom", boundary, 30), { preset: "flash_zoom", frames: 12 });
  assert.deepEqual(sceneTransitionAt("flash_zoom", boundary, 24), { preset: "flash_zoom", frames: 10 });
  assert.equal(sceneTransitionAt("off", boundary, 30), null);
  assert.equal(sceneTransitionAt(null, boundary, 30), null);
  assert.equal(sceneTransitionAt("flash_zoom", { ...boundary, carriesAudio: true }, 30), null);
  assert.equal(sceneTransitionAt("flash_zoom", { ...boundary, hardCut: true }, 30), null);
  assert.equal(sceneTransitionAt("flash_zoom", { ...boundary, previousSceneFrames: 6 }, 30), null);
  assert.equal(presetFramesAt("dreamy_zoom", 24), 14);
});

// ── Transition selection + rollout ──────────────────────────────────────
test("v1 transition defaults are exactly the legacy table", () => {
  const legacy = { moving_ai: "whip_slide", full_ai: "dreamy_zoom", avatar: "cross_zoom", talking_character: "ripple_warp", stock: null, gameplay: null };
  for (const mode of MODES) {
    assert.equal(resolveTransitionPreset({ selection: null, mode, pipelineVersion: 1 }), legacy[mode], mode);
    assert.equal(resolveTransitionPreset({ selection: "auto", mode, pipelineVersion: 1 }), legacy[mode], `${mode} auto`);
  }
  assert.equal(resolveTransitionPreset({ selection: "film_burn", mode: "moving_ai", pipelineVersion: 1 }), "film_burn");
  assert.equal(resolveTransitionPreset({ selection: "film_burn", mode: "stock", pipelineVersion: 1 }), null);
});
test("v2 resolves auto per mode, honours explicit choices and off", () => {
  for (const mode of MODES) {
    assert.equal(resolveTransitionPreset({ selection: "auto", mode, pipelineVersion: 2 }), AUTO_TRANSITION_BY_MODE[mode]);
    assert.equal(resolveTransitionPreset({ selection: null, mode, pipelineVersion: 2 }), AUTO_TRANSITION_BY_MODE[mode]);
  }
  assert.equal(resolveTransitionPreset({ selection: "off", mode: "stock", pipelineVersion: 2 }), "off");
  assert.equal(resolveTransitionPreset({ selection: "cross_zoom", mode: "gameplay", pipelineVersion: 2 }), "cross_zoom");
  assert.equal(resolveTransitionPreset({ selection: "auto", mode: "moving_ai", pipelineVersion: 2, genreDefault: "film_burn" }), "film_burn");
});
test("pipeline version rollout: off by default, allowlist by user id, on for all", () => {
  assert.equal(pipelineV2Mode({}), "off");
  assert.equal(pipelineV2Mode({ VIDEO_PIPELINE_V2: "garbage" }), "off");
  assert.equal(resolvePipelineVersion("u1", {}), 1);
  const allow = { VIDEO_PIPELINE_V2: "allowlist", VIDEO_PIPELINE_V2_USER_IDS: "abc, U1 ,x" };
  assert.equal(resolvePipelineVersion("u1", allow), 2);
  assert.equal(resolvePipelineVersion("u2", allow), 1);
  assert.equal(resolvePipelineVersion("anyone", { VIDEO_PIPELINE_V2: "on" }), 2);
});
test("creation options store auto on v2 and the legacy preset on v1", () => {
  const v2 = resolveCreationRenderOptions({ userId: "u", mode: "stock", pipelineVersion: 2 });
  assert.deepEqual(v2, { ok: true, options: { pipelineVersion: 2, durationMode: "fixed", transitionPreset: "auto", transitionSound: true, hookOverlay: false } });
  assert.equal(resolveCreationRenderOptions({ userId: "u", mode: "moving_ai", hookOverlay: true, pipelineVersion: 2 }).options.hookOverlay, false,
    "the opening title card is retired: never stored on");
  const v1 = resolveCreationRenderOptions({ userId: "u", mode: "moving_ai", transitionPreset: "auto", pipelineVersion: 1 });
  assert.equal(v1.options.transitionPreset, "whip_slide");
  assert.equal(resolveCreationRenderOptions({ userId: "u", mode: "stock", transitionPreset: "film_burn", pipelineVersion: 1 }).options.transitionPreset, null);
  assert.equal(resolveCreationRenderOptions({ userId: "u", mode: "avatar", pipelineVersion: 2 }).options.hookOverlay, false);
  assert.equal(resolveCreationRenderOptions({ userId: "u", mode: "full_ai", hookOverlay: false, transitionSound: false, pipelineVersion: 2 }).options.transitionSound, false);
  assert.deepEqual(resolveCreationRenderOptions({ userId: "u", mode: "full_ai", transitionPreset: "spin" }), { ok: false, error: "Invalid transition preset." });
});
test("render profile: v1 adds nothing but the legacy preset; v2 adds fps and emphasis (no title card)", () => {
  const script = { title: "The Lost City", productionPlan: { beats: [{ emphasis: ["red wheel"] }, { emphasis: [" leaves "] }] } };
  assert.deepEqual(buildRenderProfile({ generationMode: "full_ai", transitionPreset: null }, script),
    { pipelineVersion: 1, transitionPreset: "dreamy_zoom" });
  const v2 = buildRenderProfile({ generationMode: "full_ai", pipelineVersion: 2, transitionPreset: "auto" }, script);
  assert.deepEqual(v2, { pipelineVersion: 2, transitionPreset: "dreamy_zoom", fps: 24, hookText: null,
    emphasisPhrases: ["red wheel", "leaves"], transitionSound: true, grade: null });
  assert.equal(buildRenderProfile({ generationMode: "avatar", pipelineVersion: 2 }, script).hookText, null);
  assert.equal(buildRenderProfile({ generationMode: "stock", pipelineVersion: 2, hookOverlay: false }, script).hookText, null);
  assert.deepEqual(MODES.map((mode) => renderFpsForMode(mode, 2)), [30, 24, 30, 30, 24, 24]);
  assert.ok(MODES.every((mode) => renderFpsForMode(mode, 1) === 30));
});

// ── Emphasis, hook and SFX ──────────────────────────────────────────────
const words = (texts, step = 1) => texts.flatMap((text, i) => [
  { text, start: i * step + 0.2, end: i * step + 0.8, type: "word" },
  ...(i < texts.length - 1 ? [{ text: " ", start: i * step + 0.8, end: (i + 1) * step + 0.2, type: "spacing" }] : []),
]);
test("emphasis phrases match across spacing tokens, punctuation and case", () => {
  const spoken = words(["The", "rider", "checks", "the", "RED", "wheel,", "then", "leaves"]);
  const groups = findEmphasisWordGroups(spoken, ["red wheel", "leaves", "missing phrase"]);
  assert.deepEqual(groups.map((group) => group.map((i) => spoken[i].text)), [["RED", "wheel,"], ["leaves"]]);
});
test("punch frames: one per phrase, spaced, clear of cuts and the edges", () => {
  const spoken = words(Array.from({ length: 20 }, (_, i) => `w${i}`));
  // Word i is at index 2i (spacing tokens sit between words) and starts at i + 0.2s.
  const groups = [[2], [4], [6], [16], [38]];
  // w1 → 36; w2 at 66 is too close to it; w3 → 96; w8 at 246 sits on a cut; w19 → 576.
  const frames = emphasisPunchFrames({ words: spoken, groups, fps: 30, timingScale: 1, durationInFrames: 600, cutFrames: [250] });
  assert.deepEqual(frames, [36, 96, 576]);
  // Nothing in the last half second.
  assert.deepEqual(emphasisPunchFrames({ words: spoken, groups: [[38]], fps: 30, timingScale: 1, durationInFrames: 590, cutFrames: [] }), []);
  const dense = emphasisPunchFrames({ words: spoken, groups: [[2], [6], [10]], fps: 30, timingScale: 1, durationInFrames: 600, cutFrames: [] });
  assert.deepEqual(dense, [36, 96, 156]);
});
test("hook text accepts short titles only", () => {
  assert.equal(hookOverlayText("  The   Lost City "), "The Lost City");
  assert.equal(hookOverlayText("abc"), null);
  assert.equal(hookOverlayText("x".repeat(71)), null);
  assert.equal(hookOverlayText(null), null);
});
test("transition SFX are off until explicitly enabled with a base URL", () => {
  const transitions = [{ startFrame: 300, transition: { preset: "whip_slide", frames: 14 } }];
  assert.deepEqual(transitionSoundEffects({ transitions, fps: 30, durationInFrames: 900, enabled: true, env: {} }), []);
  const env = { VIDEO_TRANSITION_SFX_ENABLED: "true", R2_PUBLIC_BASE_URL: "https://cdn.example.com/" };
  assert.deepEqual(transitionSoundEffects({ transitions, fps: 30, durationInFrames: 900, enabled: true, env }),
    [{ url: "https://cdn.example.com/sfx/whoosh-fast.mp3", startFrame: 290, durationInFrames: 24, volume: 0.32 }]);
  assert.deepEqual(transitionSoundEffects({ transitions, fps: 30, durationInFrames: 900, enabled: false, env }), []);
});

// ── buildMainVideoInputProps ────────────────────────────────────────────
const transcript = (texts, duration) => ({ text: texts.join(" "), languageCode: "eng", modelId: "test",
  audioDurationSecs: duration, words: words(texts, duration / texts.length) });
const scene = (index, voiceover) => ({ index, voiceover, imagePrompt: "Workshop", image: { url: `https://example.com/${index}.png` }, video: null });
const base = (extra = {}) => ({ aspect: "9:16", title: "The Lost City", voiceAudioUrl: "https://example.com/voice.mp3",
  scenes: [scene(1, "one two three"), scene(2, "four five six")],
  transcript: transcript(["one", "two", "three", "four", "five", "six"], 30),
  targetDurationSeconds: 30, captionStyleId: "tiktok", musicTrackId: null, musicAudioUrl: null,
  transitionPreset: "whip_slide", ...extra });
test("v1 props are byte-identical whether or not v2 inputs are passed", () => {
  const legacy = buildMainVideoInputProps(base());
  const withV2Inputs = buildMainVideoInputProps(base({ pipelineVersion: 1, fps: 24, hookText: "Hook",
    emphasisPhrases: ["five"], transitionSound: true }));
  assert.deepEqual(withV2Inputs, legacy);
  assert.equal(legacy.fps, 30);
  assert.equal(legacy.pipelineVersion, undefined);
  assert.equal(legacy.scenes[1].transitionIn, undefined);
});
test("v2 renders at the requested fps with a centred paired transition", () => {
  const props = buildMainVideoInputProps(base({ pipelineVersion: 2, fps: 24, hookText: "The Lost City", emphasisPhrases: ["five"] }));
  assert.equal(props.fps, 24);
  // Phase 2 natural duration: last word ends at 25.8s, + 0.8s hold = 26.6s.
  assert.equal(props.durationInFrames, 638);
  assert.equal(props.voicePlaybackRate, 1);
  assert.equal(props.pipelineVersion, 2);
  assert.equal(props.scenes[0].transitionIn, null);
  assert.deepEqual(props.scenes[1].transitionIn, { preset: "whip_slide", frames: 10 });
  assert.equal(props.scenes[0].startFrame, 0);
  assert.equal(props.scenes[1].startFrame, props.scenes[0].endFrame, "windows stay contiguous");
  assert.equal(props.scenes.at(-1).endFrame, 638);
  assert.deepEqual(props.hook, { text: "The Lost City", endFrame: 53 });
  assert.deepEqual(props.soundEffects, []);
  const emphasised = props.captions.chunks.flatMap((chunk) => chunk.words).filter((word) => word.emphasis);
  assert.deepEqual(emphasised.map((word) => word.text), ["five"]);
  assert.equal(props.captions.chunks.at(-1).endFrame <= 638, true);
  assert.ok(props.scenes[1].emphasisFrames?.length === 1);
});
test("v2 music without a ducking envelope fades in and out", () => {
  const props = buildMainVideoInputProps(base({ pipelineVersion: 2, fps: 30, musicTrackId: "cin-rise",
    musicAudioUrl: "https://example.com/music.mp3" }));
  assert.ok(props.backgroundMusic, "fixture track must resolve");
  assert.deepEqual(props.musicFade, { inFrames: 15, outFrames: 45 });
  const legacy = buildMainVideoInputProps(base({ musicTrackId: "cin-rise", musicAudioUrl: "https://example.com/music.mp3" }));
  assert.equal(legacy.musicFade, undefined);
});
test("v2 skips transitions next to clips that carry their own audio", () => {
  const audioClip = (index) => ({ ...scene(index, "speech"), video: { url: `https://example.com/${index}.mp4`,
    sourceDurationSeconds: 15, durationSeconds: 15, muted: false, modelId: "prunaai/p-video-avatar", resolution: "720p" } });
  const props = buildMainVideoInputProps(base({ pipelineVersion: 2, fps: 24, scenes: [audioClip(1), audioClip(2)],
    voiceAudioUrl: "", preferSceneVideo: true, sceneTimingMode: "equal" }));
  assert.equal(props.scenes[1].transitionIn, null);
});

// ── Provider cost measurement ───────────────────────────────────────────
test("provider cost uses whole returned seconds, image megapixels and allowances", () => {
  const report = computeProviderCost({
    videoClips: [
      { modelId: "prunaai/p-video", resolution: "720p", billedSeconds: 5.2 },
      { modelId: "prunaai/p-video", resolution: "720p", billedSeconds: 6 },
      { modelId: "prunaai/unknown", resolution: "720p", billedSeconds: 3 },
    ],
    images: [{ modelId: "black-forest-labs/flux-2-pro", megapixels: 2 }, { modelId: "black-forest-labs/flux-schnell" }],
    voice: { characters: 1000, modelId: "eleven_turbo_v2_5" },
    transcribedSeconds: 3600,
    musicSeconds: 60,
    outputSeconds: 60,
  });
  const byKey = Object.fromEntries(report.lines.map((line) => [`${line.key}:${line.model}`, line.costUsd]));
  assert.equal(byKey["video:prunaai/p-video@720p"], 0.24);
  assert.equal(byKey["image:black-forest-labs/flux-2-pro"], 0.045);
  assert.equal(byKey["image:black-forest-labs/flux-schnell"], 0.003);
  assert.equal(byKey["voice:eleven_turbo_v2_5"], 0.05);
  assert.equal(byKey["transcription:elevenlabs-scribe"], 0.22);
  assert.equal(byKey["music:elevenlabs-music"], 0.15);
  assert.equal(byKey["render:lambda+r2+queue"], 0.13);
  assert.deepEqual(report.unpricedModels, ["prunaai/unknown@720p"]);
  assert.equal(report.totalUsd, 0.838);
});

// ── Env, encoding, FLUX opt-in, migration ───────────────────────────────
test("env validation covers the v2 rollout switches", () => {
  assert.ok(validateQualityEnvironment({ VIDEO_PIPELINE_V2: "maybe" }).errors.some((e) => e.includes("VIDEO_PIPELINE_V2")));
  assert.ok(validateQualityEnvironment({ VIDEO_PIPELINE_V2: "allowlist" }).warnings.some((w) => w.includes("allowlist")));
  assert.ok(validateQualityEnvironment({ VIDEO_TRANSITION_SFX_ENABLED: "true" }).errors.some((e) => e.includes("SFX")));
  assert.ok(validateQualityEnvironment({ VIDEO_PRO_PROMPT_UPSAMPLER: "huge" }).errors.length > 0);
  assert.equal(validateQualityEnvironment({ VIDEO_PIPELINE_V2: "on", VIDEO_PRO_PROMPT_UPSAMPLER: "turbo" }).valid, true);
});
test("FLUX 2 resolution is opt-in and never touches schnell", () => {
  const params = { prompt: "x", aspectRatio: "9:16", outputFormat: "webp" };
  assert.deepEqual(buildFluxInput({ ...params, modelId: "black-forest-labs/flux-2-pro", env: {} }),
    { prompt: "x", aspect_ratio: "9:16", output_format: "webp", safety_tolerance: 5 });
  assert.deepEqual(buildFluxInput({ ...params, modelId: "black-forest-labs/flux-2-max", env: { VIDEO_FLUX2_RESOLUTION: "2 MP" } }),
    { prompt: "x", aspect_ratio: "9:16", output_format: "webp", safety_tolerance: 5, resolution: "2 MP", output_quality: 95 });
  assert.equal(buildFluxInput({ ...params, modelId: "black-forest-labs/flux-schnell", env: { VIDEO_FLUX2_RESOLUTION: "2 MP" } }).megapixels, "1");
});
test("v2 encoding options apply only to v2 renders", async () => {
  const source = await readFile("lib/remotion/render-lambda.ts", "utf8");
  assert.match(source, /if \(inputProps\.pipelineVersion !== 2\) return \{\};/);
  assert.match(source, /jpegQuality: 95/);
});
test("foundation migration is additive and widens the transition check with auto", async () => {
  const sql = await readFile("supabase/migrations/20261101120000_pipeline_v2_foundation.sql", "utf8");
  for (const column of ["pipeline_version smallint not null default 1", "provider_cost_usd numeric(10, 4)",
    "transition_sound boolean not null default true", "hook_overlay boolean not null default true"]) {
    assert.ok(sql.includes(column), column);
  }
  assert.ok(sql.includes("'auto',"));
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
if (failed) {
  console.error(`${failed} pipeline-v2 test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} pipeline-v2 phase-1 tests passed (no network).`);

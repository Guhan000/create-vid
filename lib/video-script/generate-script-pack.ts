import { createAiObservabilityContext, createObservedOpenAI } from "@/lib/analytics/ai-observability";
import { parseVideoScriptPack } from "./parse-script-pack";
import { requiredSceneCount, type ScriptPackDuration } from "./scene-count";
import type { VideoScriptPack } from "./types";
import { buildVideoStylePrompt, getVideoStyleLabel } from "@/lib/video-styles/catalog";
import { promptQualityEnabled, QUALITY_IMAGE_PROMPT_RULE, QUALITY_PRESENTER_PROMPT_RULE } from "./prompt-quality";

import { textModel, textRequestOptions } from "./model-config";
import { narrationProfile, countNarrationUnits } from "./locale";
import { scriptResponseFormat } from "./schema";
import { attachProductionPlan, createStoryOutline } from "./plan-script";
import { observeScriptModel, type ScriptObserver } from "./telemetry";
import { analyzeVideoInput, type VideoInputAnalysis } from "./analyze-input";
import { genreScriptDirection, resolveVideoGenre, type VideoGenreChoice } from "@/lib/video-genres/catalog";
import { strengthenHook } from "./hook-pass";
import { workloadReasoning } from "./model-config";
import { applyProductBeats, claimsRevisionNote, productScriptDirection, unsupportedClaims, type ProductBeat, type ScriptProductBrief } from "@/lib/ugc-product/script";

type SpokenWordBudget = {
  min: number;
  target: number;
  max: number;
};

// min/max stay inside the narration timing check's natural-speed window
// (0.92–1.08× of the target, see reconcile-narration.ts) so a script that
// fits its own budget is not rewritten after paid TTS.
// "standard" pace: undirected narration (gameplay, tools), measured ~2.5–2.9 w/s.
export const SPOKEN_WORD_BUDGETS: Record<ScriptPackDuration, SpokenWordBudget> = {
  30: { min: 69, target: 74, max: 79 },
  60: { min: 138, target: 148, max: 158 },
  90: { min: 207, target: 222, max: 237 },
};

/**
 * "directed" pace: faceless narration runs through the voice director (Eleven
 * v3 performance tags), which speaks slower. Production median 2.36 words/s
 * (range 1.91–2.67, Oct 2026), aimed at the reconciled voice length
 * (duration − 0.8 s) with ±5% so TTS variance still lands in the ±8% window.
 * The 2.47 w/s standard budget made 30 s scripts run ~31.4 s on average.
 */
export const DIRECTED_SPOKEN_WORD_BUDGETS: Record<ScriptPackDuration, SpokenWordBudget> = {
  30: { min: 66, target: 69, max: 72 },
  60: { min: 133, target: 140, max: 147 },
  90: { min: 201, target: 211, max: 221 },
};
/** Directed narration is ~4.5% slower than standard (2.36 / 2.47 w/s). */
const DIRECTED_PACE_FACTOR = 0.955;
/** Seconds reserved after the last word (matches reconcile-narration.ts). */
const NARRATION_TAIL_SECONDS = 0.8;

export type NarrationPace = "directed" | "standard";

const PRESENTER_SPOKEN_WORD_BUDGETS: Record<ScriptPackDuration, SpokenWordBudget> = {
  30: { min: 64, target: 72, max: 82 },
  60: { min: 128, target: 144, max: 164 },
  90: { min: 192, target: 216, max: 246 },
};

const TALKING_CHARACTER_SPOKEN_WORD_BUDGETS: Record<ScriptPackDuration, SpokenWordBudget> = {
  30: { min: 55, target: 62, max: 70 },
  60: { min: 110, target: 122, max: 135 },
  90: { min: 165, target: 183, max: 202 },
};

type VisualMode = "generated" | "stock" | "presenter" | "talking_character";
type SceneWordBudget = SpokenWordBudget & { slotSeconds: number };

function isPresenterVisualMode(visualMode: VisualMode): boolean {
  return visualMode === "presenter" || visualMode === "talking_character";
}

function stripJsonFences(text: string): string {
  const t = text.trim();
  const m = /^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i.exec(t);
  if (m?.[1]) {
    return m[1].trim();
  }
  return t;
}

function countSpokenWords(text: string): number {
  return text.match(/[A-Za-z0-9]+(?:'[A-Za-z0-9]+)?/g)?.length ?? 0;
}

export function scriptModel(): string {
  return textModel("video_script");
}

function trimToSpokenWordLimit(text: string, maxWords: number): string {
  if (countSpokenWords(text) <= maxWords) {
    return text.trim();
  }

  const tokens = text.trim().split(/\s+/).filter(Boolean);
  const kept: string[] = [];
  let usedWords = 0;

  for (const token of tokens) {
    const tokenWords = countSpokenWords(token);
    if (usedWords + tokenWords > maxWords) {
      break;
    }
    kept.push(token);
    usedWords += tokenWords;
  }

  const trimmed = kept.join(" ").replace(/[\s,;:]+$/, "");
  if (!trimmed) {
    return "";
  }
  const lastSentenceEnd = Math.max(trimmed.lastIndexOf("."), trimmed.lastIndexOf("!"), trimmed.lastIndexOf("?"));
  if (lastSentenceEnd >= 0) {
    const complete = trimmed.slice(0, lastSentenceEnd + 1).trim();
    if (countSpokenWords(complete) >= Math.floor(maxWords * 0.75)) return complete;
  }
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/** English presenter budgets relative to standard, applied to every locale. */
function presenterBudgetFactor(visualMode: VisualMode, durationSeconds: ScriptPackDuration): number {
  if (visualMode === "talking_character") {
    return TALKING_CHARACTER_SPOKEN_WORD_BUDGETS[durationSeconds].target / SPOKEN_WORD_BUDGETS[durationSeconds].target;
  }
  if (visualMode === "presenter") {
    return PRESENTER_SPOKEN_WORD_BUDGETS[durationSeconds].target / SPOKEN_WORD_BUDGETS[durationSeconds].target;
  }
  return 1;
}

/**
 * Pipeline v2 natural duration: the target stays the aim, but the accepted
 * range spans ±NATURAL_BUDGET_SECONDS of speech (inside the renderer's ±7s
 * window) so a complete story is never trimmed or padded to an exact second.
 * Presenter modes keep fixed per-scene slots until their single-take path.
 */
const NATURAL_BUDGET_SECONDS = 6;

function naturalizeBudget(budget: SpokenWordBudget, durationSeconds: ScriptPackDuration): SpokenWordBudget {
  const perSecond = budget.target / durationSeconds;
  return {
    min: Math.min(budget.min, Math.round(perSecond * (durationSeconds - NATURAL_BUDGET_SECONDS))),
    target: budget.target,
    max: Math.max(budget.max, Math.round(perSecond * (durationSeconds + NATURAL_BUDGET_SECONDS))),
  };
}

function spokenWordBudget(
  durationSeconds: ScriptPackDuration,
  visualMode: VisualMode = "generated",
  locale = "en-US",
  pace: NarrationPace = "standard",
  natural = false,
): SpokenWordBudget {
  const fixed = fixedSpokenWordBudget(durationSeconds, visualMode, locale, pace);
  return natural && !isPresenterVisualMode(visualMode) ? naturalizeBudget(fixed, durationSeconds) : fixed;
}

function fixedSpokenWordBudget(
  durationSeconds: ScriptPackDuration,
  visualMode: VisualMode,
  locale: string,
  pace: NarrationPace,
): SpokenWordBudget {
  const profile = narrationProfile(locale);
  // Presenter clips have their own tail buffers; the voice director only
  // narrates faceless videos.
  const directed = pace === "directed" && !isPresenterVisualMode(visualMode);
  if (profile.language !== "en") {
    const target = directed
      ? Math.round((durationSeconds - NARRATION_TAIL_SECONDS) * profile.unitsPerSecond * DIRECTED_PACE_FACTOR)
      : Math.round(durationSeconds * profile.unitsPerSecond * presenterBudgetFactor(visualMode, durationSeconds));
    return { min: Math.ceil(target * 0.93), target, max: Math.floor(target * 1.07) };
  }
  return visualMode === "talking_character"
    ? TALKING_CHARACTER_SPOKEN_WORD_BUDGETS[durationSeconds]
    : visualMode === "presenter"
    ? PRESENTER_SPOKEN_WORD_BUDGETS[durationSeconds]
    : directed
    ? DIRECTED_SPOKEN_WORD_BUDGETS[durationSeconds]
    : SPOKEN_WORD_BUDGETS[durationSeconds];
}

function sceneWordBudget(
  durationSeconds: ScriptPackDuration,
  sceneCount: number,
  visualMode: VisualMode,
  locale = "en-US",
  pace: NarrationPace = "standard",
  natural = false,
): SceneWordBudget {
  const budget = spokenWordBudget(durationSeconds, visualMode, locale, pace, natural);
  const slotSeconds = durationSeconds / sceneCount;
  const min = Math.max(4, Math.floor(budget.min / sceneCount));
  const target = Math.max(min, Math.round(budget.target / sceneCount));
  const max = Math.max(target + 1, Math.ceil(budget.max / sceneCount));
  return { min, target, max, slotSeconds };
}

function sceneWordRange(
  durationSeconds: ScriptPackDuration,
  sceneCount: number,
  visualMode: VisualMode,
  pace: NarrationPace = "standard",
  natural = false,
): string {
  const budget = sceneWordBudget(durationSeconds, sceneCount, visualMode, "en-US", pace, natural);
  return `${budget.min}-${budget.max}`;
}

function scriptBudgetMismatch(
  script: VideoScriptPack,
  durationSeconds: ScriptPackDuration,
  visualMode: VisualMode,
  locale = "en-US",
  pace: NarrationPace = "standard",
  natural = false,
): string | null {
  const budget = spokenWordBudget(durationSeconds, visualMode, locale, pace, natural);
  const fullScriptWords = countNarrationUnits(script.fullVoiceoverScript, locale);
  const sceneWords = countNarrationUnits(script.scenes.map((scene) => scene.voiceover).join(" "), locale);
  const range = `${budget.min}-${budget.max}`;
  const perSceneBudget = sceneWordBudget(
    durationSeconds,
    script.scenes.length,
    visualMode,
    locale,
    pace,
    natural,
  );

  if (fullScriptWords < budget.min || fullScriptWords > budget.max) {
    return `fullVoiceoverScript has ${fullScriptWords} spoken words; required range is ${range}.`;
  }
  if (sceneWords < budget.min || sceneWords > budget.max) {
    return `scene voiceovers total ${sceneWords} spoken words; required range is ${range}.`;
  }
  if (isPresenterVisualMode(visualMode)) {
    const badScene = script.scenes.find((scene) => {
      const count = countNarrationUnits(scene.voiceover, locale);
      return count < perSceneBudget.min || count > perSceneBudget.max;
    });
    if (badScene) {
      const count = countNarrationUnits(badScene.voiceover, locale);
      return `scene ${badScene.index} has ${count} spoken words; presenter scenes must each be ${perSceneBudget.min}-${perSceneBudget.max} words, target ${perSceneBudget.target}, for a ${perSceneBudget.slotSeconds.toFixed(1)}-second slot.`;
    }
  }
  return null;
}

function normalizeScriptNarration(script: VideoScriptPack): VideoScriptPack {
  const sceneNarration = script.scenes
    .map((scene) => scene.voiceover.trim())
    .filter(Boolean)
    .join(" ");

  return {
    ...script,
    fullVoiceoverScript: sceneNarration || script.fullVoiceoverScript,
  };
}

function allocateSceneWordLimits(
  script: VideoScriptPack,
  maxWords: number,
  countWords: (text: string) => number = countSpokenWords,
): number[] {
  const counts = script.scenes.map((scene) =>
    Math.max(1, countWords(scene.voiceover)),
  );
  const totalWords = counts.reduce((sum, count) => sum + count, 0);
  const limits = counts.map((count) =>
    Math.max(1, Math.min(count, Math.floor((count / totalWords) * maxWords))),
  );

  let used = limits.reduce((sum, limit) => sum + limit, 0);
  while (used < maxWords) {
    let changed = false;
    for (let i = 0; i < limits.length && used < maxWords; i++) {
      if (limits[i] < counts[i]) {
        limits[i] += 1;
        used += 1;
        changed = true;
      }
    }
    if (!changed) break;
  }

  while (used > maxWords) {
    let largestIndex = 0;
    for (let i = 1; i < limits.length; i++) {
      if (limits[i] > limits[largestIndex]) {
        largestIndex = i;
      }
    }
    if (limits[largestIndex] <= 1) break;
    limits[largestIndex] -= 1;
    used -= 1;
  }

  return limits;
}

function fitOverlongScriptToBudget(
  script: VideoScriptPack,
  durationSeconds: ScriptPackDuration,
  visualMode: VisualMode,
  pace: NarrationPace = "standard",
  natural = false,
): VideoScriptPack {
  const budget = spokenWordBudget(durationSeconds, visualMode, "en-US", pace, natural);
  const sceneWords = countSpokenWords(
    script.scenes.map((scene) => scene.voiceover).join(" "),
  );
  if (sceneWords <= budget.max) {
    return script;
  }

  const limits = allocateSceneWordLimits(script, budget.max);
  return normalizeScriptNarration({
    ...script,
    scenes: script.scenes.map((scene, index) => ({
      ...scene,
      voiceover: trimToSpokenWordLimit(scene.voiceover, limits[index]),
    })),
  });
}

function normalizePresenterScriptTiming(
  script: VideoScriptPack,
  durationSeconds: ScriptPackDuration,
): VideoScriptPack {
  const budget = spokenWordBudget(durationSeconds, "presenter");
  const perSceneBudget = sceneWordBudget(
    durationSeconds,
    script.scenes.length,
    "presenter",
  );

  let normalized = normalizeScriptNarration({
    ...script,
    scenes: script.scenes.map((scene) => {
      const count = countSpokenWords(scene.voiceover);
      return count > perSceneBudget.max
        ? {
            ...scene,
            voiceover: trimToSpokenWordLimit(scene.voiceover, perSceneBudget.max),
          }
        : scene;
    }),
  });

  const sceneWords = countSpokenWords(
    normalized.scenes.map((scene) => scene.voiceover).join(" "),
  );
  if (sceneWords <= budget.max) {
    return normalized;
  }

  const limits = allocateSceneWordLimits(normalized, budget.max);
  normalized = normalizeScriptNarration({
    ...normalized,
    scenes: normalized.scenes.map((scene, index) => ({
      ...scene,
      voiceover: trimToSpokenWordLimit(
        scene.voiceover,
        Math.min(limits[index], perSceneBudget.max),
      ),
    })),
  });

  return normalized;
}

/**
 * Locale-aware fallback for valid multilingual drafts that missed the narrow
 * prompt-only word ranges. ElevenLabs measures the actual audio later, so
 * short scenes can be paced naturally; overlong scenes must still be bounded.
 */
function normalizeLocalizedScriptTiming(
  script: VideoScriptPack,
  durationSeconds: ScriptPackDuration,
  visualMode: VisualMode,
  locale: string,
  pace: NarrationPace = "standard",
  natural = false,
): VideoScriptPack | null {
  const budget = spokenWordBudget(durationSeconds, visualMode, locale, pace, natural);
  const perSceneBudget = sceneWordBudget(durationSeconds, script.scenes.length, visualMode, locale, pace, natural);
  const segmenter = new Intl.Segmenter(locale, { granularity: "word" });
  const trimToUnits = (text: string, maxUnits: number): string => {
    const words = [...segmenter.segment(text)].filter((part) => part.isWordLike);
    if (words.length <= maxUnits) return text.trim();
    const nextWord = words[maxUnits];
    const bounded = text.slice(0, nextWord.index).trim().replace(/[\s,;:]+$/u, "");
    if (/[.!?।。؟！]$/u.test(bounded)) return bounded;
    const sentences = [...new Intl.Segmenter(locale, { granularity: "sentence" }).segment(bounded)];
    const complete = sentences.slice(0, -1).map((part) => part.segment).join("").trim();
    return complete && countNarrationUnits(complete, locale) >= Math.floor(maxUnits * 0.75) ? complete : bounded;
  };

  let scenes = script.scenes.map((scene) => ({
    ...scene,
    voiceover: isPresenterVisualMode(visualMode)
      ? trimToUnits(scene.voiceover, perSceneBudget.max)
      : scene.voiceover,
  }));
  const total = countNarrationUnits(scenes.map((scene) => scene.voiceover).join(" "), locale);
  if (total > budget.max) {
    const limits = allocateSceneWordLimits(
      { ...script, scenes },
      budget.max,
      (text) => countNarrationUnits(text, locale),
    );
    scenes = scenes.map((scene, index) => ({
      ...scene,
      voiceover: trimToUnits(scene.voiceover, limits[index]),
    }));
  }

  const fitted = normalizeScriptNarration({ ...script, scenes });
  const fittedTotal = countNarrationUnits(fitted.fullVoiceoverScript, locale);
  // A severe shortfall cannot fill the chosen runtime and must not be passed
  // off as a successful script. Mild shortfalls are checked against real TTS.
  if (fittedTotal < Math.floor(budget.target * 0.7) || fittedTotal > budget.max) return null;
  if (isPresenterVisualMode(visualMode) && scenes.some((scene) => {
    const units = countNarrationUnits(scene.voiceover, locale);
    return units < Math.floor(perSceneBudget.target * 0.7) || units > perSceneBudget.max;
  })) return null;
  return fitted;
}

function buildSystemPrompt(
  sceneCount: number,
  durationSeconds: ScriptPackDuration,
  visualMode: VisualMode,
  locale = "en-US",
  enhancedNarration = false,
  delivery: VideoInputAnalysis["delivery"] = "story",
  pace: NarrationPace = "standard",
  naturalDuration = false,
): string {
  const natural = naturalDuration && !isPresenterVisualMode(visualMode);
  const budget = spokenWordBudget(durationSeconds, visualMode, locale, pace, natural);
  const wordRange = `${budget.min}-${budget.max}`;
  const perSceneBudget = sceneWordBudget(durationSeconds, sceneCount, visualMode, locale, pace, natural);
  const perSceneRange = locale.startsWith("en") ? sceneWordRange(durationSeconds, sceneCount, visualMode, pace, natural) : `${perSceneBudget.min}-${perSceneBudget.max}`;
  return [
    "You write structured short-form vertical video (TikTok, Reels, YouTube Shorts) scripts.",
    enhancedNarration
      ? delivery === "story"
        ? "Build a concrete opening, causal progression and earned payoff. Preserve the user's chronology and point of view. Give each beat one narrative purpose and a visual change motivated by the spoken content. Use speakable sentences and natural breath points. Avoid filler, invented quotations and unsupported factual claims."
        : "Write a direct voiceover, not a fictional story. Open with the user's clearest point, explain it in a logical order, and end with an appropriate takeaway or requested CTA. Give each beat one purpose and a visual motivated by the spoken content. Avoid generic hooks, filler, invented quotations and unsupported factual claims."
      : null,
    `Write the title and natural spoken narration in ${locale}; visual prompts and stock searches remain English. Word budgets refer to locale-aware word segments, not English-only tokens. Do not translate proper names unnecessarily.`,
    "Output MUST be a single valid JSON object only: no markdown, no code fences, no text before or after the JSON.",
    "The JSON shape is exactly:",
    visualMode === "stock"
      ? '{"title":string,"fullVoiceoverScript":string,"scenes":[{"index":number,"voiceover":string,"imagePrompt":string,"stockSearchQuery":string}]}'
      : '{"title":string,"fullVoiceoverScript":string,"scenes":[{"index":number,"voiceover":string,"imagePrompt":string}]}',
    `Rules:`,
    `- scenes: exactly ${sceneCount} objects, with index 1 through ${sceneCount} in order.`,
    natural
      ? `- Target runtime: about ${durationSeconds} seconds. The finished video follows the narration and may run anywhere from ${durationSeconds - 7} to ${durationSeconds + 7} seconds, so tell the complete story with a real ending: never cut an idea short or pad to hit an exact second.`
      : `- Runtime is selected by the user and is non-negotiable: ${durationSeconds} seconds.`,
    isPresenterVisualMode(visualMode)
      ? `- fullVoiceoverScript: one continuous narration suitable for presenter TTS, ${wordRange} spoken words total, aiming near ${budget.target} words. This budget leaves a small end buffer so every talking-video scene can finish its final word cleanly.`
      : `- fullVoiceoverScript: one continuous narration suitable for voiceover/TTS, ${wordRange} spoken words total, aiming near ${budget.target} words.`,
    `- Never make the script longer because the creative brief is long. Compress, prioritize, and omit weaker details so the spoken word count stays inside ${wordRange}.`,
    natural
      ? `- If the brief is short, expand only enough to tell it well near the target. Do not pad with filler.`
      : `- If the brief is short, expand only enough to reach the selected duration. Do not pad with filler.`,
    natural
      ? `- End on a satisfying final line (payoff, reveal or takeaway) that lands as the last spoken words; no trailing call to wait or abrupt stop.`
      : null,
    `- Keep a natural conversational pace with short speakable sentences and room for breath. Do not depend on rushed delivery, long theatrical pauses, or artificially slowed TTS to fill the runtime.`,
    `- Each scene voiceover is one beat of the same narration; read in order they must flow naturally and together match fullVoiceoverScript.`,
    isPresenterVisualMode(visualMode)
      ? `- Hard presenter timing rule: each scene is exactly ${perSceneBudget.slotSeconds.toFixed(1)} seconds in the final edit. EACH scene voiceover must be ${perSceneRange} spoken words, target ${perSceneBudget.target}. End each scene on a complete sentence with no trailing conjunction, cliffhanger fragment, or unfinished phrase.`
      : `- Each scene voiceover should usually be ${perSceneRange} spoken words, adjusted only for natural sentence flow.`,
    isPresenterVisualMode(visualMode)
      ? `- imagePrompt: write a scene direction for the presenter clip that supports that beat; specify expression, gesture, head/body motion, camera energy, background/lighting cue, and the emotional shift. Keep it compatible with one recurring on-camera avatar/character. No on-image text, captions, UI, or watermarks.`
      : `- imagePrompt: write a rich English prompt for one cinematic video frame that supports that beat; describe subject, action, environment, lighting, lens/composition, depth, and mood; make it motion-friendly for a moving-image edit; no on-image text, captions, UI, or watermarks unless the user explicitly asked for text in frame.`,
    // Quality wording (on unless VIDEO_PROMPT_QUALITY_ENABLED=false); word budgets and format are untouched.
    promptQualityEnabled()
      ? (isPresenterVisualMode(visualMode) ? QUALITY_PRESENTER_PROMPT_RULE : QUALITY_IMAGE_PROMPT_RULE)
      : null,
    visualMode === "stock"
      ? `- stockSearchQuery: write 2-6 plain English keywords for stock-video search; use concrete searchable nouns/actions/places only, under 100 characters; avoid camera jargon, style words, brand names, and full sentences.`
      : null,
    isPresenterVisualMode(visualMode)
      ? `- Scene continuity is mandatory: each scene must feel like a deliberate cut in the same presenter video. Keep the same presenter identity, framing family, lighting direction, palette, and setting logic while changing expression, gesture, emphasis, or camera motion per beat.`
      : `- Visual continuity is mandatory: all imagePrompts must feel like consecutive frames from one coherent video, not unrelated stock images.`,
    isPresenterVisualMode(visualMode)
      ? `- Establish a reusable presenter bible in scene 1, then repeat key identity traits and compatible production details where relevant.`
      : `- Establish reusable continuity anchors in scene 1, then repeat them where relevant: main subject description, wardrobe, color palette, era, location motifs, lens language, lighting direction, and material/illustration style.`,
    `- If a recurring person, character, object, or place appears, describe it consistently in every relevant imagePrompt using the same key traits.`,
    `- Each imagePrompt depicts exactly this scene's spoken beat: one concrete subject/action and a visually legible state. Preserve stable attributes but update position, action, and prop state causally. Avoid contradictory details, impossible simultaneous actions, and excessive camera/style adjectives.`,
    `- Title: short, scroll-stopping, no clickbait lies.`,
    `- Keep language natural for spoken voiceover; avoid bullet symbols and meta stage directions unless essential.`,
  ]
    .filter(Boolean)
    .join("\n");
}

function buildUserPrompt(params: {
  prompt: string;
  scriptMode: boolean;
  durationSeconds: ScriptPackDuration;
  videoStyle: string | null;
  sceneCount: number;
  visualMode: VisualMode;
  generationId?: string | null;
  narrationLocale?: string;
  narrationPace?: NarrationPace;
  naturalDuration?: boolean;
  analysis: VideoInputAnalysis;
}): string {
  const natural = Boolean(params.naturalDuration) && !isPresenterVisualMode(params.visualMode);
  const stylePrompt = buildVideoStylePrompt(params.videoStyle);
  const styleLabel = getVideoStyleLabel(params.videoStyle);
  const styleLine = stylePrompt
    ? [
        stylePrompt,
        `Every imagePrompt must explicitly preserve the ${styleLabel ?? "selected"} style and the same continuity anchors across the sequence.`,
      ].join(" ")
    : "No specific visual style was chosen; use cohesive cinematic imagery that fits the topic.";
  const continuityLine =
    params.visualMode === "stock"
      ? "For stock mode, keep the visual plan coherent across scenes, but make stockSearchQuery broad enough to find real footage. Prefer searchable scene subjects and actions over exact generated-image details."
      : isPresenterVisualMode(params.visualMode)
        ? "Before writing scene directions, mentally define one presenter bible: identity, silhouette, wardrobe/materials, palette, lighting direction, camera family, and speaking style. Every scene direction should preserve that bible while adding a clear beat-specific expression, gesture, motion, or camera emphasis."
      : "Before writing scene prompts, mentally define a visual bible for the whole video: recurring subject traits, setting motifs, palette, lighting, lens, texture, and mood. Bake those details into each imagePrompt so generated images continue from one another.";
  const budget = spokenWordBudget(params.durationSeconds, params.visualMode, params.narrationLocale, params.narrationPace, natural);
  const perSceneBudget = sceneWordBudget(
    params.durationSeconds,
    params.sceneCount,
    params.visualMode,
    params.narrationLocale,
    params.narrationPace,
    natural,
  );
  const budgetLine = `Spoken narration budget: ${budget.min}-${budget.max} total words, target ${budget.target}. This limit overrides the length of the user's prompt.`;
  const presenterTimingLine =
    isPresenterVisualMode(params.visualMode)
      ? `Presenter timing budget: ${params.sceneCount} equal scenes, ${perSceneBudget.slotSeconds.toFixed(1)} seconds each. Every scene voiceover must be ${perSceneBudget.min}-${perSceneBudget.max} spoken words, target ${perSceneBudget.target}, with a clean complete-sentence ending before the scene boundary.`
      : null;
  const uniquenessLine = params.generationId
    ? `Run-specific uniqueness seed: ${params.generationId}. Use it only to avoid repeated generic structure; do not mention it, invent facts from it, or include it in output.`
    : null;
  const analysisLine =
    `Approved input analysis (direction only; user input remains the source of truth): ${JSON.stringify(params.analysis)}. Preserve its ${params.analysis.delivery} delivery, viewpoint, chronology, required details, and continuity bible. Do not invent unsupported claims.`;

  if (params.scriptMode || params.analysis.sourceKind === "narration") {
    return [
      `The user provided source narration. Preserve its wording, ${params.analysis.delivery} format, point of view, order, tone, and specific details wherever possible.`,
      natural
        ? `Make only the minimum edits needed for natural delivery at about ${params.durationSeconds} seconds (anything from ${params.durationSeconds - 7} to ${params.durationSeconds + 7} seconds is fine): condense only if clearly too long, expand lightly only if clearly too short. Never change the core meaning.`
        : `Make only the minimum edits needed for natural delivery at ${params.durationSeconds} seconds: condense if too long, expand lightly if too short. Never change the core meaning.`,
      analysisLine,
      uniquenessLine,
      budgetLine,
      presenterTimingLine,
      `Split the final narration across exactly ${params.sceneCount} scenes for pacing and visuals.`,
      styleLine,
      continuityLine,
      "",
      "USER SCRIPT (source of truth for spoken content):",
      params.prompt.trim(),
    ]
      .filter((line): line is string => line !== null)
      .join("\n");
  }

  return [
    `Write a ${params.analysis.delivery === "story" ? "chronological story" : "direct voiceover"} from this creative brief for ${natural ? "an about " : "a "}${params.durationSeconds}-second short-form video.`,
    analysisLine,
    uniquenessLine,
    budgetLine,
    presenterTimingLine,
    `Treat the creative brief as source material, not as required script length. Select the best ideas and compress them into the selected runtime.`,
    `Use exactly ${params.sceneCount} scenes.`,
    styleLine,
    continuityLine,
    "",
    "CREATIVE BRIEF:",
    params.prompt.trim(),
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

/**
 * Calls OpenAI and returns a validated {@link VideoScriptPack}.
 */
export async function generateVideoScriptPack(params: {
  modelOverride?: string;
  observe?: ScriptObserver;
  planningEligible?: boolean;
  mediaMode?: "moving" | "full_ai" | "stock";
  aspect?: "9:16" | "16:9" | "1:1";
  prompt: string;
  scriptMode: boolean;
  durationSeconds: ScriptPackDuration;
  videoStyle: string | null;
  visualMode?: VisualMode;
  generationId?: string | null;
  narrationLocale?: string;
  /** "directed" for faceless (voice director narration); budgets differ by pace. */
  narrationPace?: NarrationPace;
  /** Pipeline v2: aim at the target but accept target ± 6s of speech. */
  naturalDuration?: boolean;
  /** 2 = quality pipeline: genre presets, reasoning, hook check. */
  pipelineVersion?: 1 | 2;
  /** User genre choice (v2); "auto" uses the detected genre. */
  genre?: VideoGenreChoice | null;
  /** v2 UGC with a product: ad structure, product beats and the claims guard. */
  product?: ScriptProductBrief | null;
}): Promise<VideoScriptPack> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for script generation.");
  }

  const sceneCount = requiredSceneCount(params.durationSeconds);
  const visualMode = params.visualMode ?? "generated";
  const pace = params.narrationPace ?? "standard";
  const natural = Boolean(params.naturalDuration);
  const profile = narrationProfile(params.narrationLocale);
  const model = params.modelOverride ?? scriptModel();
  const quality = params.pipelineVersion === 2;
  const analysis = await analyzeVideoInput({
    prompt: params.prompt, scriptMode: params.scriptMode, locale: profile.locale,
    durationSeconds: params.durationSeconds, modelOverride: model, observe: params.observe,
    detectGenre: quality,
  });
  const resolvedGenre = quality ? resolveVideoGenre(params.genre, analysis.genre) : undefined;
  const genreDirection = quality ? genreScriptDirection(resolvedGenre) : [];
  const recurringSubject = quality && analysis.recurringSubject && analysis.recurringSubject !== "none specified"
    ? analysis.recurringSubject.slice(0, 300) : null;
  const planningEnabled = params.planningEligible !== false && process.env.VIDEO_SCRIPT_PLANNING_ENABLED === "true";
  const storyOutline = planningEnabled ? await createStoryOutline({
    prompt: params.prompt, scriptMode: params.scriptMode, durationSeconds: params.durationSeconds,
    locale: profile.locale, videoStyle: params.videoStyle, observe: params.observe, analysis,
  }) : null;
  const finish = async (draft: VideoScriptPack) => {
    // v2: a weak opening gets one targeted rewrite before planning.
    const script = quality
      ? await strengthenHook({ script: draft, locale: profile.locale, genre: resolvedGenre, observe: params.observe })
      : draft;
    const result = { ...script, narrationLocale: profile.locale, scriptModel: model,
      ...(quality ? { genre: resolvedGenre, recurringSubject } : {}),
      ...(params.product ? { scenes: applyProductBeats(script.scenes, latestBeats, params.durationSeconds) } : {}) };
    if (!planningEnabled) return result;
    if (!storyOutline) return { ...result, planningStatus: "failed" as const, productionPlan: null };
    return attachProductionPlan(result,
      { durationSeconds: params.durationSeconds, locale: profile.locale, visualMode,
        videoStyle: params.videoStyle, mediaMode: params.mediaMode, aspect: params.aspect, observe: params.observe, storyOutline,
        ...(quality ? { reasoning: workloadReasoning("shot_planner") } : {}) });
  };
  const aiContext = createAiObservabilityContext({
    sessionId: params.generationId ? `generation-${params.generationId}` : undefined,
  });
  const openai = createObservedOpenAI({ apiKey, timeout: 90_000 }, aiContext);
  let revisionNote: string | null = null;
  let lastParsed: VideoScriptPack | null = null;
  const localizedDrafts: VideoScriptPack[] = [];
  let lastError: Error | null = null;
  const productLines = params.product ? productScriptDirection(params.product, sceneCount, params.durationSeconds) : null;
  let latestBeats = new Map<number, ProductBeat>();

  for (let attempt = 0; attempt < 3; attempt++) {
    const userPrompt = [
      buildUserPrompt({
        ...params,
        sceneCount,
        visualMode,
        narrationLocale: profile.locale,
        analysis,
      }),
      storyOutline ? `STORY OUTLINE (creative direction, not spoken text; preserve its arc and continuity):\n${JSON.stringify(storyOutline)}` : null,
      genreDirection.length ? ["", "GENRE DIRECTION (structure and tone; the brief stays the source of truth):", ...genreDirection].join("\n") : null,
      productLines ? productLines.join("\n") : null,
      revisionNote
        ? [
            "",
            "REVISION REQUIREMENT:",
            revisionNote,
            "Return a corrected JSON object only. Keep the same duration, scene count, visual style, and visual continuity.",
          ].join("\n")
        : null,
    ]
      .filter(Boolean)
      .join("\n");

    const startedAt = Date.now();
    const completion = await openai.chat.completions.create({
      ...textRequestOptions(
        model,
        4096,
        quality ? workloadReasoning("video_script") : "none",
        isPresenterVisualMode(visualMode)
          ? attempt === 0 ? 0.68 : 0.35
          : attempt === 0 ? 0.62 : 0.3,
      ),
      store: false,
      response_format: scriptResponseFormat(visualMode === "stock", Boolean(params.product)),
      messages: [
        {
          role: "system",
          content: buildSystemPrompt(sceneCount, params.durationSeconds, visualMode, profile.locale, Boolean(storyOutline), analysis.delivery, pace, natural),
        },
        {
          role: "user",
          content: userPrompt,
        },
      ],
    });

    observeScriptModel(params.observe, {
      workload: "video_script", model, attempt: attempt + 1, latencyMs: Date.now() - startedAt,
      inputTokens: completion.usage?.prompt_tokens ?? 0,
      cachedInputTokens: completion.usage?.prompt_tokens_details?.cached_tokens ?? 0,
      outputTokens: completion.usage?.completion_tokens ?? 0,
      reasoningTokens: completion.usage?.completion_tokens_details?.reasoning_tokens ?? 0,
    });
    const choice = completion.choices[0];
    if (choice?.message.refusal) throw new Error("OpenAI declined this script request.");
    if (choice?.finish_reason !== "stop") {
      lastError = new Error("OpenAI returned an incomplete script response.");
      continue;
    }
    const content = choice.message.content;
    if (!content?.trim()) {
      lastError = new Error("OpenAI returned an empty script response.");
      continue;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(stripJsonFences(content));
    } catch {
      lastError = new Error("OpenAI returned non-JSON content.");
      continue;
    }

    let script: VideoScriptPack;
    try {
      const pack = parseVideoScriptPack(parsed, sceneCount);
      if (params.product) {
        latestBeats = new Map(pack.scenes.flatMap((scene) => (scene.productBeat ? [[scene.index, scene.productBeat] as const] : [])));
      }
      script = normalizeScriptNarration(pack);
    } catch {
      lastError = new Error("OpenAI returned an invalid script structure.");
      revisionNote = "Follow the required schema with non-empty scenes indexed sequentially from 1.";
      continue;
    }
    const mismatch = scriptBudgetMismatch(script, params.durationSeconds, visualMode, profile.locale, pace, natural);
    if (!mismatch) {
      if (params.product) {
        const claims = unsupportedClaims(`${script.title}\n${script.fullVoiceoverScript}`,
          [params.prompt, params.product.printedText, params.product.name]);
        if (claims.length && attempt < 2) {
          lastParsed = script;
          revisionNote = claimsRevisionNote(claims);
          continue;
        }
        if (claims.length) console.warn("Product script kept unsupported claims after revisions", { generationId: params.generationId, kinds: claims.map((c) => c.kind) });
      }
      return finish(script);
    }
    lastParsed = script;
    if (profile.language !== "en") localizedDrafts.push(script);
    revisionNote = `${mismatch} The final narration and the combined scene voiceovers must both fit the ${natural ? "word range for the about " : "selected "}${params.durationSeconds}-second duration. For presenter mode, fix every individual scene duration by rewriting the scene voiceovers to the exact per-scene word budget.`;
  }

  if (lastParsed) {
    if (profile.language !== "en") {
      // The last revision can be worse than an earlier valid draft. Prefer the
      // newest draft that can be bounded without leaving severely short scenes.
      for (const draft of localizedDrafts.reverse()) {
        const fitted = normalizeLocalizedScriptTiming(draft, params.durationSeconds, visualMode, profile.locale, pace, natural);
        if (fitted) return finish(fitted);
      }
      throw new Error("Narration could not fit the selected locale's duration budget. Try a shorter brief.");
    }
    const mismatch = scriptBudgetMismatch(
      lastParsed,
      params.durationSeconds,
      visualMode,
      "en-US",
      pace,
      natural,
    );
    if (isPresenterVisualMode(visualMode) && mismatch) {
      return finish(normalizePresenterScriptTiming(lastParsed, params.durationSeconds));
    }
    return finish(fitOverlongScriptToBudget(
      lastParsed,
      params.durationSeconds,
      visualMode,
      pace,
      natural,
    ));
  }
  throw lastError ?? new Error("OpenAI could not generate a valid script response.");
}

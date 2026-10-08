import OpenAI from "openai";
import { parseVideoScriptPack } from "./parse-script-pack";
import { requiredSceneCount, type ScriptPackDuration } from "./scene-count";
import type { VideoScriptPack } from "./types";
import { buildVideoStylePrompt, getVideoStyleLabel } from "@/lib/video-styles/catalog";

const DEFAULT_SCRIPT_MODEL = "gpt-4.1-mini";

type SpokenWordBudget = {
  min: number;
  target: number;
  max: number;
};

export const SPOKEN_WORD_BUDGETS: Record<ScriptPackDuration, SpokenWordBudget> = {
  30: { min: 65, target: 74, max: 82 },
  60: { min: 130, target: 148, max: 162 },
  90: { min: 195, target: 222, max: 242 },
};

const PRESENTER_SPOKEN_WORD_BUDGETS: Record<ScriptPackDuration, SpokenWordBudget> = {
  30: { min: 95, target: 105, max: 115 },
  60: { min: 180, target: 198, max: 216 },
  90: { min: 270, target: 297, max: 324 },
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
  return process.env.OPENAI_SCRIPT_MODEL?.trim() || DEFAULT_SCRIPT_MODEL;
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
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function spokenWordBudget(
  durationSeconds: ScriptPackDuration,
  visualMode: VisualMode = "generated",
): SpokenWordBudget {
  return visualMode === "talking_character"
    ? TALKING_CHARACTER_SPOKEN_WORD_BUDGETS[durationSeconds]
    : visualMode === "presenter"
    ? PRESENTER_SPOKEN_WORD_BUDGETS[durationSeconds]
    : SPOKEN_WORD_BUDGETS[durationSeconds];
}

function sceneWordBudget(
  durationSeconds: ScriptPackDuration,
  sceneCount: number,
  visualMode: VisualMode,
): SceneWordBudget {
  const budget = spokenWordBudget(durationSeconds, visualMode);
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
): string {
  const budget = sceneWordBudget(durationSeconds, sceneCount, visualMode);
  return `${budget.min}-${budget.max}`;
}

function scriptBudgetMismatch(
  script: VideoScriptPack,
  durationSeconds: ScriptPackDuration,
  visualMode: VisualMode,
): string | null {
  const budget = spokenWordBudget(durationSeconds, visualMode);
  const fullScriptWords = countSpokenWords(script.fullVoiceoverScript);
  const sceneWords = countSpokenWords(
    script.scenes.map((scene) => scene.voiceover).join(" "),
  );
  const range = `${budget.min}-${budget.max}`;
  const perSceneBudget = sceneWordBudget(
    durationSeconds,
    script.scenes.length,
    visualMode,
  );

  if (fullScriptWords < budget.min || fullScriptWords > budget.max) {
    return `fullVoiceoverScript has ${fullScriptWords} spoken words; required range is ${range}.`;
  }
  if (sceneWords < budget.min || sceneWords > budget.max) {
    return `scene voiceovers total ${sceneWords} spoken words; required range is ${range}.`;
  }
  if (isPresenterVisualMode(visualMode)) {
    const badScene = script.scenes.find((scene) => {
      const count = countSpokenWords(scene.voiceover);
      return count < perSceneBudget.min || count > perSceneBudget.max;
    });
    if (badScene) {
      const count = countSpokenWords(badScene.voiceover);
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

function allocateSceneWordLimits(script: VideoScriptPack, maxWords: number): number[] {
  const counts = script.scenes.map((scene) =>
    Math.max(1, countSpokenWords(scene.voiceover)),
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
): VideoScriptPack {
  const budget = spokenWordBudget(durationSeconds, visualMode);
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

function buildSystemPrompt(
  sceneCount: number,
  durationSeconds: ScriptPackDuration,
  visualMode: VisualMode,
): string {
  const budget = spokenWordBudget(durationSeconds, visualMode);
  const wordRange = `${budget.min}-${budget.max}`;
  const perSceneBudget = sceneWordBudget(durationSeconds, sceneCount, visualMode);
  const perSceneRange = sceneWordRange(durationSeconds, sceneCount, visualMode);
  return [
    "You write structured short-form vertical video (TikTok, Reels, YouTube Shorts) scripts.",
    "Output MUST be a single valid JSON object only: no markdown, no code fences, no text before or after the JSON.",
    "The JSON shape is exactly:",
    visualMode === "stock"
      ? '{"title":string,"fullVoiceoverScript":string,"scenes":[{"index":number,"voiceover":string,"imagePrompt":string,"stockSearchQuery":string}]}'
      : '{"title":string,"fullVoiceoverScript":string,"scenes":[{"index":number,"voiceover":string,"imagePrompt":string}]}',
    `Rules:`,
    `- scenes: exactly ${sceneCount} objects, with index 1 through ${sceneCount} in order.`,
    `- Runtime is selected by the user and is non-negotiable: ${durationSeconds} seconds.`,
    isPresenterVisualMode(visualMode)
      ? `- fullVoiceoverScript: one continuous narration suitable for presenter TTS, ${wordRange} spoken words total, aiming near ${budget.target} words. This budget leaves a small end buffer so every talking-video scene can finish its final word cleanly.`
      : `- fullVoiceoverScript: one continuous narration suitable for voiceover/TTS, ${wordRange} spoken words total, aiming near ${budget.target} words.`,
    `- Never make the script longer because the creative brief is long. Compress, prioritize, and omit weaker details so the spoken word count stays inside ${wordRange}.`,
    `- If the brief is short, expand only enough to reach the selected duration. Do not pad with filler.`,
    `- Each scene voiceover is one beat of the same narration; read in order they must flow naturally and together match fullVoiceoverScript.`,
    isPresenterVisualMode(visualMode)
      ? `- Hard presenter timing rule: each scene is exactly ${perSceneBudget.slotSeconds.toFixed(1)} seconds in the final edit. EACH scene voiceover must be ${perSceneRange} spoken words, target ${perSceneBudget.target}. End each scene on a complete sentence with no trailing conjunction, cliffhanger fragment, or unfinished phrase.`
      : `- Each scene voiceover should usually be ${perSceneRange} spoken words, adjusted only for natural sentence flow.`,
    isPresenterVisualMode(visualMode)
      ? `- imagePrompt: write a scene direction for the presenter clip that supports that beat; specify expression, gesture, head/body motion, camera energy, background/lighting cue, and the emotional shift. Keep it compatible with one recurring on-camera avatar/character. No on-image text, captions, UI, or watermarks.`
      : `- imagePrompt: write a rich English prompt for one cinematic video frame that supports that beat; describe subject, action, environment, lighting, lens/composition, depth, and mood; make it motion-friendly for a moving-image edit; no on-image text, captions, UI, or watermarks unless the user explicitly asked for text in frame.`,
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
}): string {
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
  const budget = spokenWordBudget(params.durationSeconds, params.visualMode);
  const perSceneBudget = sceneWordBudget(
    params.durationSeconds,
    params.sceneCount,
    params.visualMode,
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
    "Before writing, silently analyze the prompt for topic, audience, intended emotion, concrete entities, setting, stakes, chronology, and strongest hook. Preserve specific user details and avoid generic boilerplate.";

  if (params.scriptMode) {
    return [
      `The user provided source narration. Adapt it to the selected runtime while preserving the core meaning, hook, tone, and strongest details.`,
      `If the source is too long, condense it. If it is too short, expand it slightly. The final spoken script must fit ${params.durationSeconds} seconds.`,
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
    `Write from this creative brief for a ${params.durationSeconds}-second short-form video.`,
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
  prompt: string;
  scriptMode: boolean;
  durationSeconds: ScriptPackDuration;
  videoStyle: string | null;
  visualMode?: VisualMode;
  generationId?: string | null;
}): Promise<VideoScriptPack> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for script generation.");
  }

  const sceneCount = requiredSceneCount(params.durationSeconds);
  const visualMode = params.visualMode ?? "generated";
  const openai = new OpenAI({ apiKey });
  let revisionNote: string | null = null;
  let lastParsed: VideoScriptPack | null = null;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    const userPrompt = [
      buildUserPrompt({
        ...params,
        sceneCount,
        visualMode,
      }),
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

    const completion = await openai.chat.completions.create({
      model: scriptModel(),
      store: false,
      temperature:
        isPresenterVisualMode(visualMode)
          ? attempt === 0
            ? 0.68
            : 0.35
          : attempt === 0
            ? 0.62
            : 0.3,
      frequency_penalty: attempt === 0 ? 0.15 : 0,
      presence_penalty: attempt === 0 ? 0.1 : 0,
      max_tokens: 4096,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: buildSystemPrompt(sceneCount, params.durationSeconds, visualMode),
        },
        {
          role: "user",
          content: userPrompt,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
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

    const script = normalizeScriptNarration(parseVideoScriptPack(parsed, sceneCount));
    const mismatch = scriptBudgetMismatch(
      script,
      params.durationSeconds,
      visualMode,
    );
    if (!mismatch) {
      return script;
    }
    lastParsed = script;
    revisionNote = `${mismatch} The final narration and the combined scene voiceovers must both fit the selected ${params.durationSeconds}-second duration. For presenter mode, fix every individual scene duration by rewriting the scene voiceovers to the exact per-scene word budget.`;
  }

  if (lastParsed) {
    const mismatch = scriptBudgetMismatch(
      lastParsed,
      params.durationSeconds,
      visualMode,
    );
    if (isPresenterVisualMode(visualMode) && mismatch) {
      return normalizePresenterScriptTiming(lastParsed, params.durationSeconds);
    }
    return fitOverlongScriptToBudget(
      lastParsed,
      params.durationSeconds,
      visualMode,
    );
  }
  throw lastError ?? new Error("OpenAI could not generate a valid script response.");
}

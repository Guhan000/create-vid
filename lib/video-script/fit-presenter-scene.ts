import { aiObservabilityProperties, createAiObservation, createObservedOpenAI } from "@/lib/analytics/posthog-ai";
import { synthesizeSpeechToTargetDurationMp3 } from "@/lib/elevenlabs/synthesize";
import type { VoiceDeliveryStyle } from "@/lib/elevenlabs/delivery-style";
import { countNarrationUnits, narrationProfile } from "./locale";
import { textModel, textRequestOptions } from "./model-config";

export class PresenterSceneTimingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PresenterSceneTimingError";
  }
}

type SceneSpeech = Awaited<ReturnType<typeof synthesizeSpeechToTargetDurationMp3>>;
const MAX_SCENE_REVISIONS = 4;
const MAX_REWRITE_ATTEMPTS = 2;
// Must match assertPresenterClipPlaybackPace (0.8×) with a little margin, or
// speech accepted here produces a clip the pace gate rejects on every retry.
const MIN_CLIP_FILL_RATIO = 0.82;

const WRITING_SYSTEMS = [
  /\p{Script=Tamil}/u, /\p{Script=Devanagari}/u, /\p{Script=Arabic}/u,
  /\p{Script=Hebrew}/u, /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
  /\p{Script=Bengali}/u, /\p{Script=Hangul}/u,
  /\p{Script=Thai}/u, /\p{Script=Kannada}/u, /\p{Script=Malayalam}/u,
  /\p{Script=Telugu}/u, /\p{Script=Gujarati}/u, /\p{Script=Gurmukhi}/u,
  /\p{Script=Cyrillic}/u, /\p{Script=Georgian}/u, /\p{Script=Armenian}/u,
  /\p{Script=Myanmar}/u, /\p{Script=Oriya}/u, /\p{Script=Ethiopic}/u,
  /\p{Script=Latin}/u,
];

function preservesWritingSystem(original: string, revised: string): boolean {
  const counts = WRITING_SYSTEMS.map((script) =>
    Array.from(original).filter((character) => script.test(character)).length);
  const dominant = counts.indexOf(Math.max(...counts));
  return counts[dominant] === 0 || WRITING_SYSTEMS[dominant].test(revised);
}

/** One weak rewrite should not end the job: give the model a second try. */
async function reviseSceneNarration(params: {
  text: string;
  locale: string;
  measuredSeconds: number;
  targetSeconds: number;
  direction: "shorter" | "longer";
}): Promise<string> {
  let lastError: unknown;
  for (let attempt = 0; attempt < MAX_REWRITE_ATTEMPTS; attempt += 1) {
    try {
      return await requestSceneNarrationRevision(params);
    } catch (error) {
      if (!(error instanceof PresenterSceneTimingError)) throw error;
      lastError = error;
    }
  }
  throw lastError;
}

async function requestSceneNarrationRevision(params: {
  text: string;
  locale: string;
  measuredSeconds: number;
  targetSeconds: number;
  direction: "shorter" | "longer";
}): Promise<string> {
  const currentUnits = countNarrationUnits(params.text, params.locale);
  const ratio = params.targetSeconds / params.measuredSeconds;
  const targetUnits = Math.max(1, params.direction === "shorter"
    ? Math.floor(currentUnits * ratio * 0.9)
    : Math.ceil(currentUnits * ratio * 0.95));
  const observation = createAiObservation();
  const { client, flush } = createObservedOpenAI(process.env.OPENAI_API_KEY, observation, { timeout: 90_000, maxRetries: 1 });
  const response = await client.chat.completions.create({
    ...textRequestOptions(textModel("video_script"), 800),
    ...aiObservabilityProperties(observation),
    store: false,
    response_format: { type: "json_schema", json_schema: {
      name: "presenter_scene_narration_fit_v1", strict: true,
      schema: { type: "object", additionalProperties: false, required: ["voiceover"],
        properties: { voiceover: { type: "string" } } },
    } },
    messages: [
      { role: "system", content: [
        `Return JSON containing a ${params.direction} spoken voiceover for this single scene.`,
        "Keep the same language and locale, speaker, point of view, core meaning, names, facts, and tone.",
        params.direction === "shorter"
          ? "Use a natural complete sentence. Remove only less important detail."
          : "Use a natural complete sentence. Elaborate only on the same stated idea without adding facts or filler.",
        "Do not add unsupported facts, pronunciation tricks, or performance tags.",
        "The original narration was measured by TTS and misses a fixed lip-sync clip duration.",
        params.direction === "shorter"
          ? "The current narration is too long. Substantially reduce spoken length while retaining the key fact and a complete sentence. Obey maximumSpokenUnits as a strict upper bound."
          : "The current narration is too short. Add only meaningful detail already present in the original idea; aim for maximumSpokenUnits spoken units.",
      ].join("\n") },
      { role: "user", content: JSON.stringify({ locale: params.locale, measuredSeconds: params.measuredSeconds,
        targetSeconds: params.targetSeconds, maximumSpokenUnits: targetUnits, voiceover: params.text }) },
    ],
  });
  await flush();
  const choice = response.choices[0];
  if (choice?.message.refusal || choice?.finish_reason !== "stop" || !choice.message.content) {
    throw new PresenterSceneTimingError("Could not revise the scene narration to fit its lip-sync clip.");
  }
  let voiceover: unknown;
  try { voiceover = (JSON.parse(choice.message.content) as { voiceover?: unknown }).voiceover; }
  catch { throw new PresenterSceneTimingError("Scene narration revision was invalid."); }
  const revisedUnits = typeof voiceover === "string" ? countNarrationUnits(voiceover, params.locale) : 0;
  if (typeof voiceover !== "string" || !voiceover.trim() ||
      (params.direction === "shorter" ? revisedUnits >= currentUnits : revisedUnits <= currentUnits) ||
      !preservesWritingSystem(params.text, voiceover)) {
    throw new PresenterSceneTimingError("Scene narration could not be revised naturally for its lip-sync clip.");
  }
  return voiceover.trim();
}

/** Bounded, measured fit for manual talking-character speech in every supported language. */
export async function fitPresenterSceneSpeech(params: {
  text: string;
  elevenLabsVoiceId: string;
  targetDurationSeconds: number;
  maxDurationSeconds: number;
  narrationLocale?: string;
  voiceDeliveryStyle?: VoiceDeliveryStyle;
}): Promise<{ text: string; speech: SceneSpeech }> {
  const locale = params.narrationLocale ?? "en-US";
  const minimumDurationSeconds = Math.min(
    params.maxDurationSeconds,
    Math.max(params.targetDurationSeconds * 0.85, params.maxDurationSeconds * MIN_CLIP_FILL_RATIO),
  );
  let text = params.text.trim();
  let lastDuration = 0;
  for (let revision = 0; revision <= MAX_SCENE_REVISIONS; revision += 1) {
    const speech = await synthesizeSpeechToTargetDurationMp3({
      ...params, text, narrationLocale: locale, allowTimingMismatch: true,
    });
    const duration = speech.audioDurationSecs;
    if (!duration || !Number.isFinite(duration)) {
      throw new PresenterSceneTimingError("Scene narration duration could not be measured for lip-sync.");
    }
    lastDuration = duration;
    if (duration <= params.maxDurationSeconds && duration >= minimumDurationSeconds) {
      return { text, speech };
    }
    if (revision === MAX_SCENE_REVISIONS) break;
    console.info("Presenter scene narration timing adjustment", {
      revision: revision + 1,
      measuredSeconds: Number(duration.toFixed(2)),
      targetSeconds: params.targetDurationSeconds,
      maximumSeconds: params.maxDurationSeconds,
      locale,
    });
    text = await reviseSceneNarration({ text, locale, measuredSeconds: duration,
      targetSeconds: params.targetDurationSeconds,
      direction: duration > params.maxDurationSeconds ? "shorter" : "longer" });
  }
  throw new PresenterSceneTimingError(
    `Scene narration remained ${lastDuration.toFixed(1)}s for a ${params.maxDurationSeconds}s lip-sync clip after ${MAX_SCENE_REVISIONS} revisions.`,
  );
}

/**
 * "Video voice" talking characters speak the text themselves, so there is no
 * TTS audio to measure. Estimate the spoken length from the locale's speaking
 * rate and rewrite text that clearly cannot fit the clip; otherwise the clip
 * fails the 0.8–1.2× pace check after it has been paid for.
 */
export async function fitVideoVoiceSceneText(params: {
  text: string;
  targetDurationSeconds: number;
  narrationLocale?: string;
}): Promise<string> {
  const locale = params.narrationLocale ?? "en-US";
  const text = params.text.trim();
  const unitsPerSecond = narrationProfile(locale).unitsPerSecond;
  const estimatedSeconds = countNarrationUnits(text, locale) / unitsPerSecond;
  const target = params.targetDurationSeconds;
  if (!text || !Number.isFinite(estimatedSeconds) || !Number.isFinite(target) || target <= 0) return text;
  const direction = estimatedSeconds > target * 1.1
    ? "shorter"
    : estimatedSeconds < target * 0.75
      ? "longer"
      : null;
  if (!direction) return text;
  try {
    return await reviseSceneNarration({ text, locale, measuredSeconds: estimatedSeconds, targetSeconds: target, direction });
  } catch (error) {
    // The estimate is only a heuristic; keep the original text rather than
    // failing a generation that might still pass the measured pace check.
    if (error instanceof PresenterSceneTimingError) return text;
    throw error;
  }
}

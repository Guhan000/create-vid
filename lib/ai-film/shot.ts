/**
 * One AI Film shot: the keyframe opens the clip and the video model performs
 * the shot with its own dialogue and sound. With references in the shot it
 * runs on p-video-2-pro-reference (identity from the images); without, on
 * p-video-2-pro. Dialogue shots are transcribed and re-rolled once if the
 * planned line isn't heard; sound-only shots are re-rolled once if a voice
 * appears that the plan didn't ask for.
 */
import { isNoSpeechError } from "@/lib/captions/final-video-transcript";
import type { TranscriptionStepResult } from "@/lib/captions/types";
import { transcribeAudioFromUrl } from "@/lib/elevenlabs/speech-to-text";
import {
  buildPVideo2ProInput,
  buildPVideo2ProReferenceInput,
  P_VIDEO_2_PRO_MODEL_ID,
  P_VIDEO_2_PRO_REFERENCE_MODEL_ID,
  referenceImageCount,
  stableSeed,
  type PromptUpsampler,
} from "@/lib/replicate/pruna-v2";
import { runReplicateVideoModel } from "@/lib/replicate/run-video-model";
import { PRUNA_PRO_FALLBACK_RULES } from "@/lib/replicate/validation-fallback";
import { storeProClip, type SceneVideoResult } from "@/lib/scene-videos/persist-scene-video";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedVideoGenerationFields } from "@/lib/db/video-generations";
import type { VideoGenerationAspectId } from "@/lib/types/database";
import { getVideoStyleLabel } from "@/lib/video-styles/catalog";
import type { AiFilmPlan, AiFilmShot } from "./plan-types";
import { normalizeAiFilmSettings, type AiFilmSettings } from "./settings";
import { aiFilmLanguageName, aiFilmLanguageNativeName, isEnglish } from "./language";
import { containsSpeech, DIALOGUE_MATCH_THRESHOLD, lineMatchPercent, plansGroupVocals } from "./verify";
import { shotPlayWindow } from "./natural-timing";
import { aiFilmPlanLanguage } from "./plan-helpers";
import { isQualityV2Plan, isQualityV3Plan } from "./quality";
import { AI_FILM_V3_UPSAMPLER, aiFilmV3VideoMode, buildAiFilmV3ShotPrompt, type AiFilmVideoMode } from "./v3-video";

/** Executor time kept for the clip transfer once the prediction finishes. */
const TRANSFER_RESERVE_MS = 180_000;

/** Display name for a speaker id ("ref-1" → its reference name). */
function speakerName(speaker: string, settings: AiFilmSettings): string {
  const ref = settings.references.find((item) => item.id === speaker);
  return ref ? ref.name || `the ${ref.role} from the reference image` : speaker;
}

/** The video prompt for one shot (pure; tested). */
export function buildAiFilmShotPrompt(params: {
  shot: AiFilmShot;
  plan: Pick<AiFilmPlan, "voiceCards" | "quality">;
  settings: AiFilmSettings;
  styleLabel: string | null;
  hasReferences: boolean;
}): string {
  const { shot, settings } = params;
  const parts = [shot.motionPrompt, `Camera: ${shot.camera}.`];
  if (params.hasReferences) {
    parts.push("Keep every character, object and place from the reference images identical: same face, body, colors, clothing and props.");
  }
  if (shot.dialogue) {
    const name = speakerName(shot.dialogue.speaker, settings);
    const voice = params.plan.voiceCards[shot.dialogue.speaker];
    // English keeps the Phase 0 wording; other languages name the language spoken.
    const english = isEnglish(settings.language);
    const languageName = aiFilmLanguageName(settings.language);
    const nativeName = aiFilmLanguageNativeName(settings.language);
    const spokenIn = english ? "" : ` in ${languageName}`;
    parts.push(
      `${name}${voice ? ` (voice: ${voice})` : ""} says${spokenIn}, ${shot.dialogue.delivery}: "${shot.dialogue.line}"`,
      ...(english ? [] : [`Spoken language: ${languageName}${nativeName ? ` (${nativeName})` : ""}. ${name} says this exact ${languageName} line word for word with native pronunciation and natural rhythm: not translated, not in English.`]),
      `The mouth moves in exact sync with the spoken words; only ${name} speaks, and says nothing else.`,
      // Quality v2: less silent lead-in to trim (the render trims what's left).
      ...(isQualityV2Plan(params.plan) ? [`${name} starts speaking within the first second of the shot.`] : []),
      `Sound: ${shot.sound}`,
    );
  } else {
    const vocals = plansGroupVocals(shot.sound, shot.motionPrompt);
    parts.push(
      `Sound: ${shot.sound}`,
      vocals
        ? "No spoken dialogue: only the vocal sounds described above."
        : "Nobody speaks: no dialogue, no voices, no singing.",
    );
  }
  parts.push("No background music.");
  if (params.styleLabel) parts.push(`${params.styleLabel} style throughout.`);
  return parts.join(" ");
}

/** Prompt upsampler for a shot: "Expressive" turns it off on dialogue shots only. */
export function aiFilmShotUpsampler(shot: AiFilmShot, settings: AiFilmSettings): PromptUpsampler | undefined {
  return shot.dialogue && settings.voiceStyle === "expressive" ? "off" : undefined;
}

/** Model + input for one shot attempt (pure; tested). */
export function buildAiFilmShotRequest(params: {
  prompt: string;
  keyframeUrl: string;
  referenceUrls: string[];
  durationSeconds: number;
  aspect: VideoGenerationAspectId;
  seed: number;
  promptUpsampler?: PromptUpsampler;
  /** Pruna mode (AI Film v3); absent = the builders' default ("cost"), as before. */
  mode?: AiFilmVideoMode;
}): { modelId: string; input: Record<string, unknown> } {
  if (params.referenceUrls.length) {
    return {
      modelId: P_VIDEO_2_PRO_REFERENCE_MODEL_ID,
      input: buildPVideo2ProReferenceInput({
        prompt: params.prompt,
        firstFrameUrl: params.keyframeUrl,
        referenceImageUrls: params.referenceUrls,
        durationSeconds: params.durationSeconds,
        aspect: params.aspect,
        seed: params.seed,
        ...(params.promptUpsampler ? { promptUpsampler: params.promptUpsampler } : {}),
        // The reference model has no quality mode.
        ...(params.mode ? { mode: params.mode === "quality" ? "speed" as const : params.mode } : {}),
      }),
    };
  }
  return {
    modelId: P_VIDEO_2_PRO_MODEL_ID,
    input: buildPVideo2ProInput({
      prompt: params.prompt,
      imageUrl: params.keyframeUrl,
      durationSeconds: params.durationSeconds,
      aspect: params.aspect,
      seed: params.seed,
      ...(params.promptUpsampler ? { promptUpsampler: params.promptUpsampler } : {}),
      ...(params.mode ? { mode: params.mode } : {}),
    }),
  };
}

export type ShotAudioVerdict = {
  /** Dialogue: % of the planned line heard; null for sound-only shots. */
  lineMatch: number | null;
  /** Sound-only shot with an unplanned voice. */
  strayVoice: boolean;
  /** True when the clip needs no re-roll. */
  ok: boolean;
};

/** Judge one clip's audio against its plan (pure; tested). */
export function judgeShotAudio(shot: AiFilmShot, heard: Pick<TranscriptionStepResult, "text" | "words">, language?: string | null): ShotAudioVerdict {
  if (shot.dialogue) {
    // A v3 scene clip is checked on its whole exchange, in order; older shots on their one line, as before.
    const planned = shot.lines?.length ? shot.lines.map((line) => line.line).join(" ") : shot.dialogue.line;
    const lineMatch = lineMatchPercent(planned, heard.text, language);
    return { lineMatch, strayVoice: false, ok: lineMatch >= DIALOGUE_MATCH_THRESHOLD };
  }
  const strayVoice = !plansGroupVocals(shot.sound, shot.motionPrompt) && containsSpeech(heard);
  return { lineMatch: null, strayVoice, ok: !strayVoice };
}

/** Pick the better of two attempts (pure; tested). */
export function betterAttempt(first: ShotAudioVerdict, second: ShotAudioVerdict): 0 | 1 {
  if (first.lineMatch !== null && second.lineMatch !== null) return second.lineMatch > first.lineMatch ? 1 : 0;
  return first.ok || !second.ok ? 0 : 1;
}

async function hear(videoUrl: string, language: string): Promise<Pick<TranscriptionStepResult, "text" | "words">> {
  try {
    // English auto-detects (as tested in Phase 0); other languages are named so
    // the transcript comes back in the same script as the planned line.
    return await transcribeAudioFromUrl({ audioUrl: videoUrl, sourceKind: "video",
      ...(isEnglish(language) ? {} : { languageCode: language }) });
  } catch (error) {
    if (isNoSpeechError(error)) return { text: "", words: [] };
    throw error;
  }
}

/** Generate, store and check one AI Film shot (resumable via job keys). */
export async function generateAndPersistAiFilmShot(params: {
  userId: string;
  generationId: string;
  shotIndex: number;
  keyframeUrl: string;
}): Promise<SceneVideoResult> {
  const { data, error } = await getOwnedVideoGenerationFields(createAdminClient(), params.generationId, params.userId, ["ai_film_plan", "ai_film_settings", "video_style", "aspect"]);
  if (error || !data?.ai_film_plan) throw new Error("Could not load the AI Film plan.");
  const plan = data.ai_film_plan;
  const normalized = normalizeAiFilmSettings(data.ai_film_settings);
  // v3: the language the story writer chose (the prompt's, else the picker's). Older plans: unchanged.
  const settings = { ...normalized, language: aiFilmPlanLanguage(plan, normalized) };
  const shot = plan.shots.find((item) => item.index === params.shotIndex);
  if (!shot) throw new Error(`AI Film shot ${params.shotIndex} is missing from the plan.`);
  if (!params.keyframeUrl.startsWith("https://")) throw new Error(`AI Film shot ${params.shotIndex} is missing its keyframe.`);

  const referenceUrls = settings.references.filter((ref) => shot.refIds.includes(ref.id)).map((ref) => ref.url);
  const styleLabel = getVideoStyleLabel(data.video_style) ?? null;
  // v3 (C4/C5): Pruna-style prompt with the film's own music, turbo always, speed/quality mode.
  const v3 = isQualityV3Plan(plan);
  const referenceIds = settings.references.filter((ref) => shot.refIds.includes(ref.id)).map((ref) => ref.id);
  // v3: Pruna's directed (timed) format for every clip, with the turbo upsampler.
  const prompt = v3
    ? buildAiFilmV3ShotPrompt({ shot, plan, settings, styleLabel, referenceIds, speakerName: (speaker) => speakerName(speaker, settings) })
    : buildAiFilmShotPrompt({ shot, plan, settings, styleLabel, hasReferences: referenceUrls.length > 0 });
  const promptUpsampler: PromptUpsampler | undefined = v3 ? AI_FILM_V3_UPSAMPLER : aiFilmShotUpsampler(shot, settings);
  const mode = v3 ? aiFilmV3VideoMode(settings.quality, referenceUrls.length ? "reference" : "pro") : undefined;
  const shotId = String(shot.index).padStart(2, "0");
  const resolution = settings.quality === "ultra_high" ? "1080p" as const : "768p" as const;

  const attempt = async (roll: number) => {
    const request = buildAiFilmShotRequest({
      prompt, keyframeUrl: params.keyframeUrl, referenceUrls, durationSeconds: shot.durationSeconds,
      aspect: data.aspect, seed: stableSeed(`${params.generationId}:ai-film:${shot.index}:${roll}`), promptUpsampler,
      ...(mode ? { mode } : {}),
    });
    const generated = await runReplicateVideoModel({
      modelId: request.modelId,
      label: request.modelId === P_VIDEO_2_PRO_REFERENCE_MODEL_ID ? "Pruna P-Video 2 Pro Reference" : "Pruna P-Video 2 Pro",
      input: request.input,
      maxWaitMs: 300_000,
      job: { generationId: params.generationId, jobKey: `ai-film:shot-${shotId}:r${roll}:d${shot.durationSeconds}` },
      resumeReserveMs: TRANSFER_RESERVE_MS,
      validationFallback: PRUNA_PRO_FALLBACK_RULES,
    });
    const stored = await storeProClip({
      userId: params.userId, generationId: params.generationId,
      fileStem: `film-shot-${shotId}${roll ? `-r${roll}` : ""}`, jobStem: `film-shot-${shotId}:r${roll}`,
      generated, resolution,
    });
    const heard = await hear(stored.videoUrl, settings.language);
    const verdict = judgeShotAudio(shot, heard, settings.language);
    return { request, generated, stored, verdict, heard };
  };

  let chosen = await attempt(0);
  if (!chosen.verdict.ok) {
    const retry = await attempt(1);
    console.info("AI Film shot re-rolled", {
      generationId: params.generationId, shot: shot.index, first: chosen.verdict, second: retry.verdict,
    });
    if (betterAttempt(chosen.verdict, retry.verdict) === 1) chosen = retry;
  }

  const { request, generated, stored, verdict, heard } = chosen;
  // A sound-only shot that still carries a stray voice plays at ambient level.
  const quiet = verdict.strayVoice;
  // Quality v2: a dialogue clip plays from just before its first word to just
  // after its last, so the model's silent lead-in never reaches the film.
  const lastIndex = Math.max(...plan.shots.map((item) => item.index));
  const playWindow = isQualityV2Plan(plan) && shot.dialogue && !quiet
    // Unknown clip length: the clip is never shorter than its planned seconds.
    ? shotPlayWindow({ clipSeconds: stored.seconds ?? shot.durationSeconds, words: heard.words, finalShot: shot.index === lastIndex })
    : null;
  const providerMode = generated.input.mode === "speed" ? "speed" as const : undefined;
  return {
    sceneIndex: shot.index,
    videoUrl: stored.videoUrl,
    objectKey: stored.objectKey,
    predictionId: generated.predictionId,
    modelId: request.modelId,
    contentType: "video/mp4",
    // The planned length: the render trims the clip's extra ~0.3s tail.
    durationSeconds: shot.durationSeconds,
    ...(request.modelId === P_VIDEO_2_PRO_REFERENCE_MODEL_ID ? { referenceImages: referenceImageCount(request.input) } : {}),
    ...(stored.seconds ? { sourceDurationSeconds: stored.seconds } : {}),
    resolution: stored.upscaled ? "1080p" : "768p",
    ...(stored.upscaled ? { upscaled: true } : {}),
    ...(providerMode ? { providerMode } : {}),
    fps: 24,
    // The film's sound IS the clips' sound: play it at full level.
    muted: quiet,
    ...(quiet ? { ambientAudio: true } : {}),
    ...(playWindow ? { playWindow } : {}),
  };
}

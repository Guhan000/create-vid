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
import { isVideoModerationRejection, rewriteFlaggedVideoPrompt } from "@/lib/scene-videos/safe-video-prompt";
import { findWorkflowJob } from "@/lib/video-workflow/jobs";
import { createAdminClient } from "@/lib/supabase/admin";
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

/** Pro retry without references (older plans): identity comes from the first frame alone. */
export const AI_FILM_FIRST_FRAME_LOOK = "Keep every character, outfit, object and place exactly as they look in the first frame: same face, body, colors and props.";

/** Model id recorded for a shot shown as its keyframe (no clip could be made). */
export const AI_FILM_STILL_MODEL_ID = "still" as const;

/** One way to try a shot's clip; a later rung runs only after the content filter blocked the earlier ones. */
export type AiFilmShotRung = "base" | "safe" | "safe-pro";

/** Ladder for one roll (pure; tested): planned request, neutral rewrite, then Pro without references. */
export function aiFilmShotRungs(hasReferences: boolean): AiFilmShotRung[] {
  return hasReferences ? ["base", "safe", "safe-pro"] : ["base", "safe"];
}

/** Job key for one rung (pure; tested). "base" keeps the original key, so running jobs resume unchanged. */
export function aiFilmShotJobKey(shotId: string, roll: number, durationSeconds: number, rung: AiFilmShotRung): string {
  const key = `ai-film:shot-${shotId}:r${roll}:d${durationSeconds}`;
  return rung === "base" ? key : `${key}:${rung}`;
}

/** A shot with no clip: the render shows its keyframe for the planned seconds (pure; tested). */
export function aiFilmStillShotResult(shot: Pick<AiFilmShot, "index" | "durationSeconds">): SceneVideoResult {
  return {
    sceneIndex: shot.index,
    videoUrl: "",
    objectKey: "",
    predictionId: "",
    modelId: AI_FILM_STILL_MODEL_ID,
    contentType: "video/mp4",
    durationSeconds: shot.durationSeconds,
    resolution: "768p",
    fps: 24,
    muted: true,
    still: true,
  };
}

/** Generate, store and check one AI Film shot (resumable via job keys). */
export async function generateAndPersistAiFilmShot(params: {
  userId: string;
  generationId: string;
  shotIndex: number;
  keyframeUrl: string;
}): Promise<SceneVideoResult> {
  const { data, error } = await createAdminClient().from("video_generations")
    .select("ai_film_plan, ai_film_settings, video_style, aspect")
    .eq("id", params.generationId).eq("user_id", params.userId).single();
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
  // `withRefs` false: the same shot for Pro alone (no reference images named).
  const promptFor = (withRefs: boolean) => v3
    ? buildAiFilmV3ShotPrompt({ shot, plan, settings, styleLabel, referenceIds: withRefs ? referenceIds : [],
      speakerName: (speaker) => speakerName(speaker, settings) })
    : withRefs || !referenceUrls.length
      ? buildAiFilmShotPrompt({ shot, plan, settings, styleLabel, hasReferences: referenceUrls.length > 0 })
      // The Pro retry has no reference images: the first frame carries every look.
      : `${buildAiFilmShotPrompt({ shot, plan, settings, styleLabel, hasReferences: false })} ${AI_FILM_FIRST_FRAME_LOOK}`;
  const prompt = promptFor(true);
  const promptUpsampler: PromptUpsampler | undefined = v3 ? AI_FILM_V3_UPSAMPLER : aiFilmShotUpsampler(shot, settings);
  const modeFor = (model: "pro" | "reference") => v3 ? aiFilmV3VideoMode(settings.quality, model) : undefined;
  const shotId = String(shot.index).padStart(2, "0");
  const resolution = settings.quality === "ultra_high" ? "1080p" as const : "768p" as const;
  const spokenLines = [...(shot.lines ?? []), ...(shot.dialogue ? [shot.dialogue] : [])].map((line) => line.line.trim()).filter(Boolean);
  const log = { generationId: params.generationId, shot: shot.index };

  // Neutral rewrites, made once per prompt variant (null: the rewrite failed).
  const safePrompts = new Map<boolean, string | null>();
  const safePromptFor = async (withRefs: boolean): Promise<string | null> => {
    if (!safePrompts.has(withRefs)) {
      const original = promptFor(withRefs);
      try {
        safePrompts.set(withRefs, await rewriteFlaggedVideoPrompt(original, spokenLines.filter((line) => original.includes(line))));
      } catch (error) {
        console.warn("AI Film flagged shot prompt could not be rewritten", { ...log, withRefs,
          message: error instanceof Error ? error.message : String(error) });
        safePrompts.set(withRefs, null);
      }
    }
    return safePrompts.get(withRefs) ?? null;
  };

  /**
   * One clip for one roll, down the content-filter ladder: the planned
   * request, then a neutral rewrite, then (with references) Pro from the
   * keyframe alone. Null when the filter blocked every rung.
   */
  const runClip = async (roll: number) => {
    const rungs = aiFilmShotRungs(referenceUrls.length > 0);
    const job = (rung: AiFilmShotRung) => ({ generationId: params.generationId, jobKey: aiFilmShotJobKey(shotId, roll, shot.durationSeconds, rung) });
    // A recorded later rung means the earlier ones were already blocked on a
    // previous run of this step: resume there instead of paying for them again.
    // A failed lookup only costs a repeat try, so it never fails the shot.
    let start = 0;
    for (let i = rungs.length - 1; i > 0 && !start; i--) {
      if (await findWorkflowJob(job(rungs[i])).catch(() => null)) start = i;
    }
    for (const rung of rungs.slice(start)) {
      const withRefs = rung !== "safe-pro" && referenceUrls.length > 0;
      let text = prompt;
      if (rung !== "base") {
        const safe = await safePromptFor(withRefs);
        // The same wording would be blocked again; Pro without references may still pass it.
        if (safe === null && rung === "safe") continue;
        text = safe ?? promptFor(false);
      }
      const mode = modeFor(withRefs ? "reference" : "pro");
      const request = buildAiFilmShotRequest({
        prompt: text, keyframeUrl: params.keyframeUrl, referenceUrls: withRefs ? referenceUrls : [], durationSeconds: shot.durationSeconds,
        aspect: data.aspect, seed: stableSeed(`${params.generationId}:ai-film:${shot.index}:${roll}${rung === "base" ? "" : `:${rung}`}`),
        // Retries send our own neutral wording as written.
        promptUpsampler: rung === "base" ? promptUpsampler : "off",
        ...(mode ? { mode } : {}),
      });
      try {
        const generated = await runReplicateVideoModel({
          modelId: request.modelId,
          label: request.modelId === P_VIDEO_2_PRO_REFERENCE_MODEL_ID ? "Pruna P-Video 2 Pro Reference" : "Pruna P-Video 2 Pro",
          input: request.input,
          maxWaitMs: 300_000,
          job: job(rung),
          resumeReserveMs: TRANSFER_RESERVE_MS,
          validationFallback: PRUNA_PRO_FALLBACK_RULES,
        });
        if (rung !== "base") console.info("AI Film shot made after a content-filter block", { ...log, roll, rung, modelId: request.modelId });
        return { request, generated };
      } catch (error) {
        if (!isVideoModerationRejection(error)) throw error;
        console.warn("AI Film shot blocked by the provider's content filter", { ...log, roll, rung, modelId: request.modelId,
          message: error instanceof Error ? error.message.slice(0, 300) : String(error) });
      }
    }
    return null;
  };

  const attempt = async (roll: number) => {
    const clip = await runClip(roll);
    if (!clip) return null;
    const { request, generated } = clip;
    const stored = await storeProClip({
      userId: params.userId, generationId: params.generationId,
      fileStem: `film-shot-${shotId}${roll ? `-r${roll}` : ""}`, jobStem: `film-shot-${shotId}:r${roll}`,
      generated, resolution,
    });
    const heard = await hear(stored.videoUrl, settings.language);
    const verdict = judgeShotAudio(shot, heard, settings.language);
    return { request, generated, stored, verdict, heard };
  };

  const first = await attempt(0);
  if (!first) {
    // Never lose the whole film to one blocked shot: it shows its keyframe
    // (the render caps how many shots may do this).
    console.warn("AI Film shot shown as its keyframe: every clip try was blocked by the content filter", log);
    return aiFilmStillShotResult(shot);
  }
  let chosen = first;
  if (!chosen.verdict.ok) {
    const retry = await attempt(1);
    console.info("AI Film shot re-rolled", {
      ...log, first: chosen.verdict, second: retry?.verdict ?? "blocked by the content filter",
    });
    if (retry && betterAttempt(chosen.verdict, retry.verdict) === 1) chosen = retry;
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

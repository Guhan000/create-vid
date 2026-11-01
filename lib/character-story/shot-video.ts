import { sliceMp3 } from "@/lib/audio/mp3-slice";
import { buildGenerationAssetKey, contentVersion, versionedFilename } from "@/lib/r2/object-keys";
import { uploadPublicAudio } from "@/lib/r2/upload-public-audio";
import {
  buildPVideo2ProAvatarInput,
  buildPVideo2ProReferenceInput,
  P_VIDEO_2_PRO_AVATAR_MODEL_ID,
  P_VIDEO_2_PRO_REFERENCE_MODEL_ID,
  referenceImageCount,
  stableSeed,
} from "@/lib/replicate/pruna-v2";
import { transcribeAudioFromUrl } from "@/lib/elevenlabs/speech-to-text";
import { runReplicateVideoModel } from "@/lib/replicate/run-video-model";
import { PRUNA_PRO_FALLBACK_RULES, PRUNA_REFERENCE_AUDIO_FALLBACK_RULES } from "@/lib/replicate/validation-fallback";
import { storeProClip, type SceneVideoResult } from "@/lib/scene-videos/persist-scene-video";
import { getVideoStyleLabel } from "@/lib/video-styles/catalog";
import type { VideoGenerationAspectId } from "@/lib/types/database";

/** Upper bound for the narration MP3 read into memory (90s at 320 kbps is ~3.6 MB). */
const MAX_NARRATION_BYTES = 16 * 1024 * 1024;

/** Executor time kept for the clip transfer once the prediction finishes. */
const STORY_TRANSFER_RESERVE_MS = 180_000;

export type StorySpeakingModel = "avatar" | "reference";

/**
 * Speaking shots run on Pro Avatar (best lip sync; the clip is exactly as long
 * as its narration slice). VIDEO_STORY_SPEAKING_MODEL=reference switches back
 * to Pro Reference + keep_audio.
 */
export function storySpeakingModel(env: Record<string, string | undefined> = process.env): StorySpeakingModel {
  return env.VIDEO_STORY_SPEAKING_MODEL?.trim() === "reference" ? "reference" : "avatar";
}

/** The model call for one speaking shot (pure, for tests). */
export function buildStorySpeakingRequest(params: {
  model: StorySpeakingModel;
  keyframeUrl: string;
  referenceImageUrls: string[];
  soundtrackUrl: string;
  prompt: string;
  durationSeconds: number;
  aspect: VideoGenerationAspectId;
  resolution: "768p" | "1080p";
  seed: number;
}): { modelId: string; input: Record<string, unknown> } {
  if (params.model === "avatar") {
    return {
      modelId: P_VIDEO_2_PRO_AVATAR_MODEL_ID,
      // Animates the scene keyframe (identity comes from it) to the exact
      // narration slice; 1080p is native (768p generation + built-in upscale).
      input: buildPVideo2ProAvatarInput({
        imageUrl: params.keyframeUrl,
        speech: { kind: "audio", audioUrl: params.soundtrackUrl },
        prompt: params.prompt,
        resolution: params.resolution,
        seed: params.seed,
      }),
    };
  }
  return {
    modelId: P_VIDEO_2_PRO_REFERENCE_MODEL_ID,
    input: buildPVideo2ProReferenceInput({
      prompt: params.prompt,
      firstFrameUrl: params.keyframeUrl,
      referenceImageUrls: params.referenceImageUrls.length ? params.referenceImageUrls : [params.keyframeUrl],
      durationSeconds: params.durationSeconds,
      aspect: params.aspect,
      seed: params.seed,
      soundtrackUrl: params.soundtrackUrl,
    }),
  };
}

/**
 * True when a generated clip's own audio contains speech (the model or its
 * prompt rewriter sometimes adds voices). Such a clip is muted so no second
 * voice plays under the narration; when unsure, treat it as speech.
 */
export async function clipHasSpeech(videoUrl: string): Promise<boolean> {
  try {
    const transcript = await transcribeAudioFromUrl({ audioUrl: videoUrl, sourceKind: "video" });
    return transcript.words.filter((word) => word.type === "word").length >= 2;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // A silent clip is not speech; any other failure mutes to be safe.
    return !/no (?:speech|audio|voice)|silent|empty audio/i.test(message);
  }
}

/**
 * Cut [startSeconds, endSeconds) out of the narration MP3 and store it as a
 * small public file: the speaking clip's soundtrack. Deterministic, so a
 * retried step rewrites the same bytes under the same key.
 */
export async function storeNarrationSlice(params: {
  userId: string;
  generationId: string;
  voiceAudioUrl: string;
  startSeconds: number;
  endSeconds: number;
  fileStem: string;
}): Promise<{ url: string; durationSeconds: number }> {
  const response = await fetch(params.voiceAudioUrl, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`Could not read the narration for a speaking shot (${response.status}).`);
  // The narration MP3 is small (~1-2.5 MB for 90s); refuse anything that could
  // pressure the executor's 128 MB isolate instead of buffering it.
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > MAX_NARRATION_BYTES) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error("The narration file is too large to slice for a speaking shot.");
  }
  const narration = new Uint8Array(await response.arrayBuffer());
  if (narration.byteLength > MAX_NARRATION_BYTES) throw new Error("The narration file is too large to slice for a speaking shot.");
  const slice = sliceMp3(narration, params.startSeconds, params.endSeconds);
  if (slice.durationSeconds < 1) throw new Error("A speaking shot needs at least 1 second of narration.");
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: versionedFilename(`${params.fileStem}-voice.mp3`, await contentVersion(slice.bytes)),
  });
  const url = await uploadPublicAudio({ objectKey, body: Buffer.from(slice.bytes), contentType: "audio/mpeg" });
  return { url, durationSeconds: slice.durationSeconds };
}

/**
 * One 3D Story clip on p-video-2-pro-reference (768p, cost mode): the scene
 * keyframe opens it and the character sheets carry identity. Speaking clips
 * also carry their narration slice as the soundtrack (keep_audio), so the
 * character lip-syncs to the exact words the voice track plays there; the
 * renderer mutes the clip and plays the continuous narration instead.
 */
export async function generateAndPersistStoryShot(params: {
  userId: string;
  generationId: string;
  sceneIndex: number;
  partIndex: number;
  keyframeUrl: string;
  referenceImageUrls: string[];
  motionPrompt: string;
  videoStyle: string | null;
  durationSeconds: number;
  aspect: VideoGenerationAspectId;
  resolution: "768p" | "1080p";
  /** Speaking clips: where the narration slice sits on the timeline. */
  speech?: { voiceAudioUrl: string; startSeconds: number; endSeconds: number } | null;
}): Promise<SceneVideoResult> {
  const sceneId = String(params.sceneIndex).padStart(2, "0");
  const partName = params.partIndex ? `-part-${params.partIndex + 1}` : "";
  const partKey = params.partIndex ? `:p${params.partIndex}` : "";
  const fileStem = `story-scene-${sceneId}${partName}`;
  const speaking = Boolean(params.speech);
  const soundtrack = params.speech
    ? await storeNarrationSlice({
        userId: params.userId, generationId: params.generationId, voiceAudioUrl: params.speech.voiceAudioUrl,
        startSeconds: params.speech.startSeconds, endSeconds: params.speech.endSeconds, fileStem,
      })
    : null;
  const style = getVideoStyleLabel(params.videoStyle);
  const seed = stableSeed(`${params.generationId}:story:${params.sceneIndex}:${params.partIndex}`);
  const speakingModel = storySpeakingModel();
  const prompt = [
    params.motionPrompt,
    speaking
      ? "Only this one character is on screen and speaking; the mouth moves in sync with the speech audio, with natural expressions and gestures."
      : "Keep every character identical to their reference sheet: same face, body, colours, outfit and props. Nobody talks: mouths stay closed apart from brief reactions; no voices.",
    style ? `${style} style throughout.` : null,
  ].filter(Boolean).join(" ");
  const request = soundtrack
    ? buildStorySpeakingRequest({
        model: speakingModel, keyframeUrl: params.keyframeUrl, referenceImageUrls: params.referenceImageUrls,
        soundtrackUrl: soundtrack.url, prompt, durationSeconds: params.durationSeconds, aspect: params.aspect,
        resolution: params.resolution, seed,
      })
    : {
        modelId: P_VIDEO_2_PRO_REFERENCE_MODEL_ID,
        input: buildPVideo2ProReferenceInput({
          prompt,
          firstFrameUrl: params.keyframeUrl,
          referenceImageUrls: params.referenceImageUrls.length ? params.referenceImageUrls : [params.keyframeUrl],
          durationSeconds: params.durationSeconds,
          aspect: params.aspect,
          seed,
        }),
      };
  const onAvatar = request.modelId === P_VIDEO_2_PRO_AVATAR_MODEL_ID;
  const generated = await runReplicateVideoModel({
    modelId: request.modelId,
    label: speaking ? "Story speaking shot" : "Story action shot",
    input: request.input,
    // An avatar take is as long as its line; give it the presenter-take budget.
    maxWaitMs: onAvatar ? 900_000 : 300_000,
    job: { generationId: params.generationId,
      jobKey: `story-${speaking ? (onAvatar ? "speak-avatar" : "speak") : "action"}:scene-${sceneId}${partKey}:d${Math.round(params.durationSeconds)}` },
    resumeReserveMs: STORY_TRANSFER_RESERVE_MS,
    ...(onAvatar ? {} : { validationFallback: speaking ? PRUNA_REFERENCE_AUDIO_FALLBACK_RULES : PRUNA_PRO_FALLBACK_RULES }),
  });
  // Pro Avatar renders 1080p itself; Pro Reference clips are upscaled for Ultra.
  const stored = await storeProClip({
    userId: params.userId, generationId: params.generationId,
    fileStem, jobStem: `story-scene-${sceneId}${partKey}`, generated,
    resolution: onAvatar ? "768p" : params.resolution,
  });
  // Action clips keep their ambient bed only when it carries no voices.
  const ambient = !speaking && !(await clipHasSpeech(stored.videoUrl));
  if (!speaking && !ambient) {
    console.info("Story action clip audio contains speech; muting it", { generationId: params.generationId, sceneIndex: params.sceneIndex });
  }
  const providerMode = generated.input.mode === "speed" ? "speed" as const : undefined;
  const resolution = onAvatar ? params.resolution : stored.upscaled ? "1080p" : "768p";
  return {
    sceneIndex: params.sceneIndex,
    ...(params.partIndex ? { partIndex: params.partIndex } : {}),
    videoUrl: stored.videoUrl,
    objectKey: stored.objectKey,
    predictionId: generated.predictionId,
    modelId: request.modelId,
    contentType: "video/mp4",
    durationSeconds: onAvatar && soundtrack ? Math.ceil(soundtrack.durationSeconds) : Math.round(params.durationSeconds),
    ...(onAvatar ? {} : { referenceImages: referenceImageCount(request.input) }),
    ...(stored.seconds ? { sourceDurationSeconds: stored.seconds } : {}),
    resolution,
    ...(stored.upscaled ? { upscaled: true } : {}),
    ...(providerMode ? { providerMode } : {}),
    fps: 24,
    // The narration track carries the voice; clean action clips add their ambient bed.
    muted: true,
    ...(ambient ? { ambientAudio: true } : {}),
    ...(params.speech ? { windowSeconds: Math.round((params.speech.endSeconds - params.speech.startSeconds) * 1000) / 1000 } : {}),
  };
}

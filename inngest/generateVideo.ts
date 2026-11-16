import type { TranscriptionStepResult } from "@/lib/captions/types";
import {
  avatarPresetFromObjectKey,
} from "@/lib/avatar/presets";
import {
  DEFAULT_CAPTION_SETTINGS,
} from "@/lib/captions/styles";
import { buildSyntheticTranscriptFromScript } from "@/lib/captions/synthetic-transcript";
import { transcribeFinalSceneVideos } from "@/lib/captions/final-video-transcript";
import { persistVoiceMp3 } from "@/lib/elevenlabs/persist-voice-audio";
import { transcribeAudioFromUrl } from "@/lib/elevenlabs/speech-to-text";
import {
  estimateElevenLabsMp3DurationSeconds,
  synthesizeExpressiveStoryToMp3,
  synthesizeSpeechToTargetDurationMp3,
} from "@/lib/elevenlabs/synthesize";
import type { VoiceoverStepResult } from "@/lib/elevenlabs/voice-step-result";
import { getGameplayClipById } from "@/lib/gameplay/catalog";
import {
  generateAndPersistBackgroundMusic,
  type BackgroundMusicStepResult,
} from "@/lib/music/persist-background-music";
import {
  DEFAULT_MUSIC_SETTINGS,
} from "@/lib/music/catalog";
import { alignScenesToTranscript } from "@/lib/remotion/scene-alignment";
import { buildMainVideoInputProps, type BuildInputPropsInput } from "@/lib/remotion/build-input-props";
import { prepareGenerationEdit } from "@/lib/video-generations/prepare-edit";
import { isVideoQualityFailure } from "@/lib/video-quality/errors";
import {
  isContentModerationMessage,
  isPermanentHttpStatus,
  stepErrorKind,
} from "@/lib/video-workflow/errors";
import { VIDEO_FPS } from "@/lib/remotion/composition-config";
import { buildRenderProfile } from "@/lib/video-workflow/render-options";
import { genreDeliveryStyle } from "@/lib/video-genres/catalog";
import {
  CLIP_MARGIN_SECONDS,
  naturalClipPlan,
  naturalOutputSeconds,
  naturalSceneWindows,
  PRO_CLIP_LIMITS,
} from "@/lib/video-workflow/natural-timing";
import { gameplayClipChainFor, gameplaySceneVideo } from "@/lib/gameplay/scene-video";
import {
  generateAndPersistPresenterTake,
  presenterQualityToResolution,
  presenterTakeSpeech,
} from "@/lib/scene-videos/persist-presenter-take";
import { transcribePresenterTake } from "@/lib/captions/final-video-transcript";
import type { VisualTransformPresetId } from "@/lib/remotion/transforms";
import {
  isRenderFailedMessage,
  triggerRemotionRender,
  waitForRemotionRender,
  type LambdaRenderHandle,
  type LambdaRenderResult,
} from "@/lib/remotion/render-lambda";
import {
  composeStyledImagePrompt,
  generateAndPersistSceneImage,
  type SceneImageResult,
} from "@/lib/scene-images/persist-scene-image";
import {
  fullAiClipDurationSeconds,
  fullAiQualityToResolution,
  generateAndPersistSceneVideo,
  type FullAiQualityId,
  type SceneVideoResult,
} from "@/lib/scene-videos/persist-scene-video";
import {
  avatarQualityToResolution,
  generateAndPersistAvatarVideo,
  type AvatarQualityId,
} from "@/lib/scene-videos/persist-avatar-video";
import {
  composeTalkingCharacterImagePrompt,
  generateAndPersistTalkingCharacterVideo,
  talkingCharacterQualityToResolution,
  type TalkingCharacterQualityId,
  type TalkingCharacterVoiceSource,
} from "@/lib/scene-videos/persist-talking-character-video";
import { generateAndPersistStockSceneVideo } from "@/lib/stock-video/persist-stock-video";
import { DEFAULT_STOCK_SETTINGS } from "@/lib/stock-video/types";
import type {
  VideoGenerationFullAiQualityId,
  VideoGenerationImageQualityId,
  VideoGenerationScene,
  VideoGenerationTranscript,
} from "@/lib/types/database";
import { generateVideoScriptForGeneration as generateVideoScriptPack } from "@/lib/video-generations/generate-script";
import type { VideoScriptPack, VideoScriptScene } from "@/lib/video-script/types";
import { presenterSpeechTargetDurationSeconds } from "@/lib/video-workflow/presenter-timing";
import { NarrationTimingFitError, reconcileNarrationTiming } from "@/lib/video-script/reconcile-narration";
import { InputAnalysisError } from "@/lib/video-script/analyze-input";
import { fitPresenterSceneSpeech, PresenterSceneTimingError } from "@/lib/video-script/fit-presenter-scene";
import { continuesPreviousVisual } from "@/lib/scene-images/continuity";
import { isCharacterStoryPayload } from "@/lib/character-story/settings";
import { storyClipJobs, storySceneSpans } from "@/lib/character-story/timing";
import { storyCastLine, storySheetUrls, storyShotFor } from "@/lib/character-story/plan-helpers";
import { prepareStoryPlan, type PersistedStoryPlan } from "@/lib/character-story/prepare";
import { generateAndPersistStoryShot } from "@/lib/character-story/shot-video";
import type { VideoGenerationWorkflowPayload } from "@/lib/video-workflow/types";
import {
  isAiWorkflowPayload,
  type AiClipWorkflowPayload,
  type AiFilmWorkflowPayload,
  type AiWorkflowPayload,
} from "@/lib/video-workflow/ai-payloads";
import { generateAndStoreAiClip, persistAiClip, type AiClipVideoResult } from "@/lib/ai-clip/generate";
import { prepareAiFilmPlan } from "@/lib/ai-film/prepare";
import { generateAndPersistAiFilmShot } from "@/lib/ai-film/shot";
import {
  aiFilmCaptionLocale,
  aiFilmKeyframeModel,
  aiFilmKeyframePrompt,
  aiFilmPlanLanguage,
  AI_FILM_V3_KEYFRAME_RESOLUTION,
  aiFilmKeyframeReferences,
  aiFilmQualityMetrics,
  aiFilmRenderExtras,
  aiFilmScriptPack,
  EMPTY_TRANSCRIPT,
} from "@/lib/ai-film/plan-helpers";
import { aiFilmQualityVersion, isQualityV3Plan } from "@/lib/ai-film/quality";
import { aiFilmKeyframeChain, type AiFilmKeyframeChain } from "@/lib/ai-film/continuity";
import { captureServerEvent } from "@/lib/analytics/server-capture";
import {
  markGenerationFailed,
  persistAvatarVideoAndStartRendering,
  persistImagesAndStartRendering,
  persistImagesAndStartVideoing,
  persistGameplayVideoAndStartRendering,
  persistMusicResult,
  persistRenderHandle,
  persistScriptResult,
  persistTranscriptResult,
  persistFinalCaptionTranscript,
  persistVideoAndComplete,
  persistVoiceResult,
} from "@/lib/video-generations/persist";
import { NonRetriableError, type GetStepTools } from "inngest";
import { inngest } from "./client";

/** `moving_ai` -> stills; `full_ai` -> generated clips; `stock` -> provider clips; `avatar` / `talking_character` -> presenter clips. */
export type VideoGenerationMode =
  | "moving_ai"
  | "full_ai"
  | "stock"
  | "avatar"
  | "talking_character"
  | "gameplay";

/** Output aspect ratio — forwarded to Flux Schnell for every scene image. */
export type VideoGenerationAspect = "9:16" | "16:9" | "1:1";

function fullAiQualityToImageQuality(
  quality: VideoGenerationFullAiQualityId | null | undefined,
): VideoGenerationImageQualityId {
  return quality === "ultra_high" ? "ultra_high" : "high";
}

function scenesForTiming(script: VideoScriptPack): VideoGenerationScene[] {
  return script.scenes.map((scene) => ({
    index: scene.index,
    voiceover: scene.voiceover,
    imagePrompt: scene.imagePrompt,
    stockSearchQuery: scene.stockSearchQuery ?? null,
    image: null,
    video: null,
  }));
}

function transcriptDurationSeconds(transcript: VideoGenerationTranscript): number {
  if (transcript.audioDurationSecs && transcript.audioDurationSecs > 0) {
    return transcript.audioDurationSecs;
  }
  return transcript.words.reduce((max, word) => Math.max(max, word.end), 0);
}

function sceneClipDurationMap(params: {
  script: VideoScriptPack;
  transcript: VideoGenerationTranscript;
  totalDurationSeconds: 30 | 60 | 90;
}): Map<number, number> {
  if (params.script.editDecisionList) return new Map(params.script.editDecisionList.shots.map((shot) =>
    [shot.index, Math.ceil((shot.endFrame - shot.startFrame + shot.transition.frames) / params.script.editDecisionList!.fps)]));
  const aligned = alignScenesToTranscript(
    scenesForTiming(params.script),
    params.transcript,
  );
  const sourceDuration = Math.max(
    0.1,
    transcriptDurationSeconds(params.transcript) ||
      aligned[aligned.length - 1]?.endSec ||
      params.totalDurationSeconds,
  );
  const timingScale = params.totalDurationSeconds / sourceDuration;
  return new Map(
    aligned.map((scene) => [
      scene.index,
      Math.max(
        1,
        Math.min(10, Math.round((scene.endSec - scene.startSec) * timingScale)),
      ),
    ]),
  );
}

function equalPresenterClipDurationSeconds(params: {
  totalDurationSeconds: 30 | 60 | 90;
  sceneCount: number;
}): number {
  const sceneCount = Math.max(1, params.sceneCount);
  return Math.max(1, Math.min(10, params.totalDurationSeconds / sceneCount));
}

function scriptVisualMode(
  generationMode: VideoGenerationMode,
): "generated" | "stock" | "presenter" | "talking_character" {
  if (generationMode === "stock") return "stock";
  if (generationMode === "talking_character") return "talking_character";
  if (generationMode === "avatar") return "presenter";
  return "generated";
}

async function generatePresenterSceneVoice(params: {
  userId: string;
  generationId: string;
  scene: VideoScriptScene;
  elevenLabsVoiceId: string;
  targetDurationSeconds: number;
  narrationLocale?: string;
  voiceDeliveryStyle?: import("@/lib/elevenlabs/delivery-style").VoiceDeliveryStyle;
}): Promise<VoiceoverStepResult & { audioUrl: string; spokenText: string }> {
  const sceneIdPadded = String(params.scene.index).padStart(2, "0");
  const fitted = await fitPresenterSceneSpeech({
    text: params.scene.voiceover,
    elevenLabsVoiceId: params.elevenLabsVoiceId,
    targetDurationSeconds: presenterSpeechTargetDurationSeconds(
      params.targetDurationSeconds,
    ),
    maxDurationSeconds: params.targetDurationSeconds,
    narrationLocale: params.narrationLocale,
    voiceDeliveryStyle: params.voiceDeliveryStyle,
  });
  const timedSpeech = fitted.speech;
  const persisted = await persistVoiceMp3({
    userId: params.userId,
    generationId: params.generationId,
    buffer: timedSpeech.buffer,
    filename: `voiceover-scene-${sceneIdPadded}.mp3`,
  });
  return {
    format: "audio/mpeg",
    audioUrl: persisted.audioUrl,
    audioObjectKey: persisted.audioObjectKey,
    audioMp3Base64: persisted.audioMp3Base64,
    elevenLabsVoiceId: params.elevenLabsVoiceId,
    modelId: timedSpeech.modelId,
    mastering: persisted.mastering,
    characterCount: fitted.text.length,
    spokenText: fitted.text,
    audioDurationSecs: timedSpeech.audioDurationSecs,
    voiceSpeed: timedSpeech.voiceSpeed,
  };
}

const MAX_RENDER_ATTEMPTS = 3;
const REPLICATE_PARALLEL_LIMIT = 2;

/** Limit simultaneous Replicate requests (same pacing as the Cloudflare workflow). */
async function inReplicateBatches<T, R>(items: T[], run: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (let index = 0; index < items.length; index += REPLICATE_PARALLEL_LIMIT) {
    results.push(...await Promise.all(items.slice(index, index + REPLICATE_PARALLEL_LIMIT).map(run)));
  }
  return results;
}


export type VideoGenerationRequestedEvent = {
  name: "app/video.generation.requested";
  data: VideoGenerationWorkflowPayload | AiWorkflowPayload;
};

/** Typed step errors decide first: permanent → NonRetriable, retriable → null. */
function typedStepError(error: unknown): NonRetriableError | null | undefined {
  const kind = stepErrorKind(error);
  if (!kind) return undefined;
  return kind === "permanent"
    ? new NonRetriableError((error as Error).message, { cause: error })
    : null;
}

function toNonRetriableVoiceError(error: unknown): NonRetriableError | null {
  const typed = typedStepError(error);
  if (typed !== undefined) return typed;
  if (error instanceof PresenterSceneTimingError) {
    return new NonRetriableError(error.message, { cause: error });
  }
  if (!(error instanceof Error)) {
    return null;
  }

  const message = error.message;
  if (
    message.includes("Missing ELEVENLABS_API_KEY") ||
    message.includes("Missing R2_BUCKET_NAME") ||
    message.includes("Missing R2_PUBLIC_BASE_URL") ||
    message.includes("R2 is not configured")
  ) {
    return new NonRetriableError(message, { cause: error });
  }

  const maybeStatusCode = error as Error & { statusCode?: number };
  if (
    typeof maybeStatusCode.statusCode === "number" &&
    isPermanentHttpStatus(maybeStatusCode.statusCode)
  ) {
    return new NonRetriableError(message, { cause: error });
  }

  return null;
}

function toNonRetriableImageError(error: unknown): NonRetriableError | null {
  const typed = typedStepError(error);
  if (typed !== undefined) return typed;
  if (isVideoQualityFailure(error)) return new NonRetriableError((error as Error).message, { cause: error });
  if (!(error instanceof Error)) {
    return null;
  }
  const message = error.message;
  if (
    message.includes("Missing REPLICATE_API_TOKEN") ||
    message.includes("Missing R2_BUCKET_NAME") ||
    message.includes("Missing R2_PUBLIC_BASE_URL") ||
    message.includes("R2 is not configured")
  ) {
    return new NonRetriableError(message, { cause: error });
  }
  if (
    message.includes("Replicate request failed: 401") ||
    message.includes("Replicate request failed: 402") ||
    message.includes("Replicate request failed: 403") ||
    message.includes("Replicate request failed: 422") ||
    message.includes("Replicate P-Video request failed: 401") ||
    message.includes("Replicate P-Video request failed: 402") ||
    message.includes("Replicate P-Video request failed: 403") ||
    message.includes("Replicate P-Video request failed: 422") ||
    message.includes("Replicate P-Video Avatar request failed: 401") ||
    message.includes("Replicate P-Video Avatar request failed: 402") ||
    message.includes("Replicate P-Video Avatar request failed: 403") ||
    message.includes("Replicate P-Video Avatar request failed: 422") ||
    message.includes("Flux image exceeds the maximum supported size.") ||
    isContentModerationMessage(message)
  ) {
    return new NonRetriableError(message, { cause: error });
  }
  return null;
}

function toNonRetriableStockError(error: unknown): NonRetriableError | null {
  const typed = typedStepError(error);
  if (typed !== undefined) return typed;
  if (!(error instanceof Error)) {
    return null;
  }
  const message = error.message;
  if (
    message.includes("Missing PEXELS_API_KEY") ||
    message.includes("Missing PIXABAY_API_KEY") ||
    message.includes("Missing R2_BUCKET_NAME") ||
    message.includes("Missing R2_PUBLIC_BASE_URL") ||
    message.includes("R2 is not configured") ||
    message.includes("Pexels video search failed: 401") ||
    message.includes("Pexels video search failed: 403") ||
    message.includes("Pixabay video search failed: 401") ||
    message.includes("Pixabay video search failed: 403")
  ) {
    return new NonRetriableError(message, { cause: error });
  }
  return null;
}

function toNonRetriableRenderError(error: unknown): NonRetriableError | null {
  const typed = typedStepError(error);
  if (typed !== undefined) return typed;
  if (isVideoQualityFailure(error)) return new NonRetriableError((error as Error).message, { cause: error });
  if (!(error instanceof Error)) return null;
  const message = error.message;
  if (
    message.includes("Missing REMOTION_AWS_REGION") ||
    message.includes("Missing REMOTION_FUNCTION_NAME") ||
    message.includes("Missing REMOTION_SERVE_URL")
  ) {
    return new NonRetriableError(message, { cause: error });
  }
  return null;
}

/**
 * AI Film on the Inngest fallback: the same steps as the Cloudflare workflow
 * (plan → keyframes → audio-checked shots → stitched render), calling the
 * shared lib functions directly.
 */
async function runAiFilmWithInngest(payload: AiFilmWorkflowPayload, step: GetStepTools<typeof inngest>) {
  const { generationId, userId, aspect } = payload;
  const settings = payload.aiFilm;
  const guard = async <T>(run: () => Promise<T>, toPermanent: (error: unknown) => NonRetriableError | null): Promise<T> => {
    try {
      return await run();
    } catch (error) {
      const permanent = toPermanent(error);
      if (permanent) throw permanent;
      throw error;
    }
  };
  const plan = await step.run("prepare-ai-film-plan", () => prepareAiFilmPlan({ generationId }));
  const script = aiFilmScriptPack(plan);
  const shotFor = (index: number) => {
    const shot = plan.shots.find((item) => item.index === index);
    if (!shot) throw new NonRetriableError(`AI Film shot ${index} is missing from the plan.`);
    return shot;
  };
  const keyframeStep = (index: number, chain?: AiFilmKeyframeChain) => {
    const shot = shotFor(index);
    return step.run(`generate-ai-film-keyframe-shot-${String(shot.index).padStart(2, "0")}`,
      (): Promise<SceneImageResult> => guard(() => generateAndPersistSceneImage({
        userId,
        generationId,
        sceneIndex: shot.index,
        // v3: the structured keyframe is sent as-is, at 2 MP; older plans unchanged.
        prompt: isQualityV3Plan(plan)
          ? aiFilmKeyframePrompt(shot, plan, settings, chain)
          : composeStyledImagePrompt(aiFilmKeyframePrompt(shot, plan, settings), payload.videoStyle),
        aspectRatio: aspect,
        imageModelId: aiFilmKeyframeModel(plan, settings.quality),
        referenceImages: aiFilmKeyframeReferences(shot, plan, settings, chain),
        pipelineVersion: 2,
        ...(isQualityV3Plan(plan) ? { fluxResolution: AI_FILM_V3_KEYFRAME_RESOLUTION } : {}),
      }), toNonRetriableImageError));
  };
  let images: SceneImageResult[];
  if (isQualityV3Plan(plan)) {
    // v3 (D2): one after another, each frame edited from the previous one in the same place.
    images = [];
    for (const [i, scene] of script.scenes.entries()) {
      images.push(await keyframeStep(scene.index, aiFilmKeyframeChain(plan.shots, i, images.map((image) => image.imageUrl))));
    }
  } else {
    images = await inReplicateBatches(script.scenes, (scene) => keyframeStep(scene.index));
  }
  await step.run("persist-ai-film-keyframes-and-mark-videoing", () =>
    persistImagesAndStartVideoing(generationId, script, images));

  const videos: SceneVideoResult[] = [];
  for (const [i, shot] of plan.shots.entries()) {
    const keyframe = images.find((image) => image.sceneIndex === shot.index);
    if (!keyframe?.imageUrl) throw new NonRetriableError(`Missing keyframe for AI Film shot ${shot.index}.`);
    const suffix = String(shot.index).padStart(2, "0");
    videos.push(await step.run(`develop-ai-film-shot-${suffix}`, (): Promise<SceneVideoResult> =>
      guard(() => generateAndPersistAiFilmShot({ userId, generationId, shotIndex: shot.index, keyframeUrl: keyframe.imageUrl }),
        toNonRetriableImageError)));
    if (i < plan.shots.length - 1) await step.sleep(`pace-ai-film-shot-after-${suffix}`, "12s");
  }
  const scenes = await step.run("persist-ai-film-scenes-and-mark-rendering", () =>
    persistImagesAndStartRendering(generationId, script, images, videos));

  // v3: captions in the language the film actually speaks (older plans: the settings' language).
  const captionLocale = aiFilmCaptionLocale(aiFilmPlanLanguage(plan, settings));
  const renderInput: BuildInputPropsInput = {
    aspect,
    title: plan.title,
    voiceAudioUrl: "",
    scenes,
    targetDurationSeconds: payload.durationSeconds,
    transcript: EMPTY_TRANSCRIPT,
    musicTrackId: null,
    musicAudioUrl: null,
    musicSettings: null,
    captionStyleId: payload.captionStyleId,
    captionSettings: payload.captionSettings,
    pipelineVersion: 2,
    fps: 24,
    hookText: null,
    emphasisPhrases: [],
    transitionSound: false,
    grade: null,
    transitionPreset: "off",
    preferSceneVideo: true,
    sceneTimingMode: "scene_duration",
    sceneSound: true,
    aiFilm: true,
    // Captions in the dialogue language (English films: unchanged).
    ...(captionLocale ? { narrationLocale: captionLocale } : {}),
    // Quality v2 films only: natural length and the plan's score (older plans: nothing).
    ...aiFilmRenderExtras(plan),
  };
  if (payload.captionStyleId && payload.captionStyleId !== "off") {
    const preliminary = await step.run("build-preliminary-ai-film-input", async () => buildMainVideoInputProps(renderInput));
    const spoken = await step.run("transcribe-ai-film-dialogue", () => transcribeFinalSceneVideos(preliminary, captionLocale));
    await step.run("persist-ai-film-caption-transcript", () => persistFinalCaptionTranscript(generationId, spoken));
    renderInput.transcript = spoken;
  }
  const inputProps = await step.run("build-ai-film-remotion-input", async () => buildMainVideoInputProps(renderInput));

  let renderResult: LambdaRenderResult | null = null;
  for (let attempt = 1; !renderResult; attempt += 1) {
    const suffix = attempt === 1 ? "" : `-attempt-${attempt}`;
    const renderHandle = await step.run(`trigger-ai-film-render${suffix}`, (): Promise<LambdaRenderHandle> =>
      guard(() => triggerRemotionRender({
        inputProps, outName: `${generationId}.mp4`, job: { generationId, jobKey: `render:attempt-${attempt}` },
      }), toNonRetriableRenderError));
    await step.run(`persist-ai-film-render-handle${suffix}`, () => persistRenderHandle(generationId, renderHandle));
    const waited = await step.run(`wait-for-ai-film-render${suffix}`,
      async (): Promise<{ result: LambdaRenderResult | null; renderFailed: string | null }> => {
        try {
          return { result: await waitForRemotionRender(renderHandle), renderFailed: null };
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          if (isRenderFailedMessage(message)) return { result: null, renderFailed: message };
          throw error;
        }
      });
    if (waited.result) renderResult = waited.result;
    else if (attempt >= MAX_RENDER_ATTEMPTS) throw new NonRetriableError(waited.renderFailed ?? "Lambda render failed.");
    else await step.sleep(`pause-before-ai-film-render-attempt-${attempt + 1}`, "45s");
  }
  const finalRender = renderResult;
  await step.run("persist-ai-film-and-complete", async () => {
    const filmSeconds = inputProps.durationInFrames / (inputProps.fps || VIDEO_FPS);
    await persistVideoAndComplete(generationId, finalRender, filmSeconds);
    // Quality v2 films only (A7): how the film came out. Never throws, at most a few seconds.
    if (aiFilmQualityVersion(plan) >= 2) {
      await captureServerEvent({ distinctId: userId, event: "ai_film_quality", properties: aiFilmQualityMetrics({
        generationId, plan, settings, scenes, filmSeconds, targetSeconds: payload.durationSeconds }) });
    }
  });
  return { ok: true as const, generationId, videoUrl: finalRender.outputUrl };
}

/** AI Clip on the Inngest fallback: same steps as the Cloudflare workflow. */
async function runAiClipWithInngest(payload: AiClipWorkflowPayload, step: GetStepTools<typeof inngest>) {
  const { generationId, userId } = payload;
  const clip = await step.run("generate-ai-clip", async (): Promise<AiClipVideoResult> => {
    try {
      return await generateAndStoreAiClip({ userId, generationId });
    } catch (error) {
      const permanent = toNonRetriableImageError(error);
      if (permanent) throw permanent;
      throw error;
    }
  });
  const scenes = await step.run("persist-ai-clip", () => persistAiClip({ generationId, clip }));
  if (!clip.needsTrim) return { ok: true as const, generationId, videoUrl: clip.videoUrl };

  const inputProps = await step.run("build-ai-clip-trim-input", async () => buildMainVideoInputProps({
    aspect: payload.aspect,
    title: null,
    voiceAudioUrl: "",
    scenes,
    targetDurationSeconds: 30,
    exactSeconds: payload.aiClip.durationSeconds,
    transcript: EMPTY_TRANSCRIPT,
    musicTrackId: null,
    musicAudioUrl: null,
    musicSettings: null,
    captionStyleId: "off",
    captionSettings: null,
    pipelineVersion: 2,
    fps: 30,
    hookText: null,
    emphasisPhrases: [],
    transitionSound: false,
    grade: null,
    transitionPreset: "off",
    preferSceneVideo: true,
    sceneTimingMode: "scene_duration",
    sceneSound: true,
    aiFilm: true,
  }));
  const renderHandle = await step.run("trigger-ai-clip-render", async (): Promise<LambdaRenderHandle> => {
    try {
      return await triggerRemotionRender({ inputProps, outName: `${generationId}.mp4`, job: { generationId, jobKey: "render:attempt-1" } });
    } catch (error) {
      const permanent = toNonRetriableRenderError(error);
      if (permanent) throw permanent;
      throw error;
    }
  });
  await step.run("persist-ai-clip-render-handle", () => persistRenderHandle(generationId, renderHandle));
  const rendered = await step.run("wait-for-ai-clip-render", () => waitForRemotionRender(renderHandle));
  await step.run("persist-ai-clip-and-complete", () =>
    persistVideoAndComplete(generationId, rendered, inputProps.durationInFrames / (inputProps.fps || VIDEO_FPS)));
  return { ok: true as const, generationId, videoUrl: rendered.outputUrl };
}

export default inngest.createFunction(
  {
    id: "generate-video",
    name: "Generate Video",
    triggers: [{ event: "app/video.generation.requested" }],
    /**
     * Cap how many video generations may run at once. Each Lambda render
     * uses several parallel worker invocations, so two simultaneous renders
     * compete for the same AWS Lambda concurrency pool and produce
     * "Rate Exceeded" errors. Override via INNGEST_GENERATE_VIDEO_CONCURRENCY
     * if your account quota is comfortably high.
     */
    concurrency:
      Number(process.env.INNGEST_GENERATE_VIDEO_CONCURRENCY ?? 1) || 1,
    /**
     * Up to 4 retries with exponential backoff for the WHOLE function. The
     * non-rendering steps (script / TTS / STT / images) are wrapped in
     * `NonRetriableError`s for permanent failures, so retries here only
     * fire on transient issues — most importantly AWS Lambda throttling
     * surfaced as `LambdaRateLimitError`.
     */
    retries: 4,
    /**
     * Terminal failure handler — marks the DB row as failed after Inngest has
     * exhausted retries. The original event payload is on `event.data.event`.
     */
    onFailure: async ({ event, error }) => {
      const generationId =
        (event.data.event?.data as { generationId?: string } | undefined)
          ?.generationId ?? null;
      if (!generationId) {
        return;
      }
      const message =
        error instanceof Error ? error.message : "Generation failed.";
      await markGenerationFailed(generationId, message);
    },
  },
  async ({ event, step }) => {
    // AI Film / AI Clip never enter the narrated pipeline below.
    if (isAiWorkflowPayload(event.data)) {
      const ai = event.data as AiWorkflowPayload;
      if (ai.generationMode === "ai_clip") return await runAiClipWithInngest(ai, step);
      return await runAiFilmWithInngest(ai, step);
    }
    const {
      generationId,
      userId,
      prompt,
      narrationLocale,
      voiceDeliveryStyle: requestedDeliveryStyle = "auto",
      generationMode,
      durationSeconds,
      scriptMode,
      videoStyle,
      imageQuality = null,
      fullAiQuality = "high",
      stockSettings = DEFAULT_STOCK_SETTINGS,
      avatarPresetId = null,
      avatarQuality = "high",
      talkingCharacterQuality = "high",
      talkingCharacterVoiceSource = "manual",
      gameplayClipId = null,
      elevenLabsVoiceId,
      musicTrackId,
      musicSettings = DEFAULT_MUSIC_SETTINGS,
      captionStyleId,
      captionSettings = DEFAULT_CAPTION_SETTINGS,
      transitionPreset = null,
      transformPreset = null,
      aspect,
      pipelineVersion = 1,
      transitionSound = false,
      hookOverlay = true,
      voiceEngine = "elevenlabs",
      prunaVoice = null,
      prunaVoiceLanguage = null,
      sceneSound = true,
      characterFormat = null,
    } = event.data;
    // v2 3D Story: shot-based animated story (Pro Reference shots, character sheets).
    const characterStory = isCharacterStoryPayload({ pipelineVersion, generationMode, characterFormat });
    // Pipeline v2 UGC/3D: one Pro-avatar take for the whole narration.
    const presenterTakeV2 = pipelineVersion === 2 && !characterStory &&
      (generationMode === "avatar" || generationMode === "talking_character");
    const prunaSpeaks = presenterTakeV2 && voiceEngine === "pruna";

    if (generationMode === "avatar" && !elevenLabsVoiceId && !prunaSpeaks) {
      throw new NonRetriableError("Avatar video generation requires a voiceover.");
    }
    if (generationMode === "gameplay" && !elevenLabsVoiceId) {
      throw new NonRetriableError("Gameplay video generation requires a voiceover.");
    }
    if (
      generationMode === "talking_character" &&
      (presenterTakeV2 ? !prunaSpeaks : talkingCharacterVoiceSource === "manual") &&
      !elevenLabsVoiceId
    ) {
      throw new NonRetriableError(
        "Manual talking-character generation requires a voiceover.",
      );
    }

    // ─── 1. Script ────────────────────────────────────────────────────────
    const renderTransformPreset: VisualTransformPresetId | null =
      generationMode === "moving_ai" ? transformPreset : null;
    const usesPresenterSceneVoice =
      !presenterTakeV2 &&
      !characterStory &&
      generationMode === "talking_character" &&
      talkingCharacterVoiceSource === "manual";

    let scriptResult = await step.run(
      "generate-video-script",
      async (): Promise<VideoScriptPack> => {
        try {
          return await generateVideoScriptPack({
            prompt,
            scriptMode,
            durationSeconds,
            videoStyle,
            visualMode: scriptVisualMode(generationMode),
            generationId,
          });
        } catch (error) {
          if (error instanceof InputAnalysisError) throw new NonRetriableError(error.message, { cause: error });
          throw error;
        }
      },
    );

    // v2: when delivery is on Auto, the genre's delivery style is used.
    const voiceDeliveryStyle = genreDeliveryStyle(requestedDeliveryStyle, scriptResult.genre);

    await step.run("persist-script", async () => {
      try {
        await persistScriptResult(
          generationId,
          scriptResult,
          elevenLabsVoiceId && !usesPresenterSceneVoice && !prunaSpeaks ? "voicing" : "transcribing",
        );
      } catch (error) {
        if (isVideoQualityFailure(error)) throw new NonRetriableError((error as Error).message, { cause: error });
        throw error;
      }
    });

    // ─── 2. Voice (TTS) ───────────────────────────────────────────────────
    let voiceResult: VoiceoverStepResult | null =
      elevenLabsVoiceId && !usesPresenterSceneVoice && !prunaSpeaks
        ? await step.run(
          "generate-voice-elevenlabs-tts",
          async (): Promise<VoiceoverStepResult> => {
            try {
              const text = scriptResult.fullVoiceoverScript;
              // v2 takes follow natural narration; v1 UGC fitted it to the tier.
              const timedSpeech =
                generationMode === "avatar" && !presenterTakeV2
                  ? await synthesizeSpeechToTargetDurationMp3({
                      text,
                      elevenLabsVoiceId,
                      targetDurationSeconds: durationSeconds,
                      narrationLocale,
                      voiceDeliveryStyle,
                    })
                  : null;
              const expressiveSpeech =
                !timedSpeech
                  ? await synthesizeExpressiveStoryToMp3({
                      text,
                      storySegments: scriptResult.scenes.map((scene) => ({
                        index: scene.index,
                        text: scene.voiceover,
                      })),
                      elevenLabsVoiceId,
                      generationId,
                      narrationLocale,
                      voiceDeliveryStyle,
                    })
                  : null;
              const speech = timedSpeech ?? expressiveSpeech;
              if (!speech) throw new Error("Narration synthesis returned no audio.");
              const buffer = speech.buffer;
              const persisted = await persistVoiceMp3({
                userId,
                generationId,
                buffer,
              });
              return {
                format: "audio/mpeg",
                audioUrl: persisted.audioUrl,
                audioObjectKey: persisted.audioObjectKey,
                audioMp3Base64: persisted.audioMp3Base64,
                elevenLabsVoiceId,
                modelId: speech.modelId,
                direction: expressiveSpeech?.direction,
                mastering: persisted.mastering,
                characterCount: text.length,
                audioDurationSecs: timedSpeech?.audioDurationSecs ?? estimateElevenLabsMp3DurationSeconds(buffer),
                voiceSpeed: timedSpeech?.voiceSpeed ?? null,
              };
            } catch (error) {
              const nonRetriable = toNonRetriableVoiceError(error);
              if (nonRetriable) {
                throw nonRetriable;
              }
              throw error;
            }
          },
        )
      : null;

    if (voiceResult) {
      await step.run("persist-voice", async () => {
        await persistVoiceResult(generationId, voiceResult!);
      });
    }

    // ─── 3. Transcript / Captions (STT) ───────────────────────────────────
    let transcriptResult = await step.run(
      voiceResult
        ? "transcribe-voice-with-elevenlabs-stt"
        : "build-script-timed-transcript",
      async (): Promise<TranscriptionStepResult> => {
        if (!voiceResult) {
          return buildSyntheticTranscriptFromScript({
            script: scriptResult,
            durationSeconds,
          });
        }
        if (!voiceResult.audioUrl) {
          throw new NonRetriableError(
            "STT requires the voice MP3 to be hosted at a public URL; R2 is not configured.",
          );
        }
        try {
          return await transcribeAudioFromUrl({
            audioUrl: voiceResult.audioUrl,
            languageCode: narrationLocale,
            requireSpokenWords: true,
          });
        } catch (error) {
          const nonRetriable = toNonRetriableVoiceError(error);
          if (nonRetriable) {
            throw nonRetriable;
          }
          throw error;
        }
      },
    );

    if (voiceResult) {
      const corrected = await step.run("reconcile-narration-timing", async () => {
        try {
          return await reconcileNarrationTiming({
            script: scriptResult, transcript: transcriptResult, voice: voiceResult!,
            targetSeconds: durationSeconds, userId, generationId, narrationLocale,
            voiceDeliveryStyle, generationMode, videoStyle, aspect,
            mediaMode: generationMode === "moving_ai" ? "moving" :
              characterStory ? "full_ai" :
              generationMode === "full_ai" || generationMode === "stock" ? generationMode : undefined,
            pipelineVersion,
          });
        } catch (error) {
          if (error instanceof NarrationTimingFitError) throw new NonRetriableError(error.message, { cause: error });
          throw error;
        }
      });
      if (corrected.revised) {
        scriptResult = corrected.script;
        voiceResult = corrected.voice;
        transcriptResult = corrected.transcript;
        await step.run("persist-timing-revised-script", () => persistScriptResult(generationId, scriptResult, "voicing"));
        await step.run("persist-timing-revised-voice", () => persistVoiceResult(generationId, voiceResult!));
      }
    }

    await step.run("persist-transcript", async () => {
      await persistTranscriptResult(
        generationId,
        transcriptResult,
        musicTrackId ? "music" : "imaging",
      );
    });

    scriptResult = await step.run("prepare-shot-edit", async () => {
      try { return await prepareGenerationEdit(generationId, scriptResult); }
      catch (error) {
        if (isVideoQualityFailure(error)) throw new NonRetriableError((error as Error).message, { cause: error });
        throw error;
      }
    });

    // ─── 4. Scene images (Flux Schnell, parallel per scene) ───────────────
    // Music is decoration: a refused prompt or provider outage must not cost
    // the user the whole video, so render without it after retries run out.
    let musicResult: BackgroundMusicStepResult | null = null;
    try {
      musicResult = await step.run(
        "generate-and-persist-background-music",
        async (): Promise<BackgroundMusicStepResult | null> => {
          try {
            return await generateAndPersistBackgroundMusic({
              userId,
              generationId,
              musicTrackId,
              musicSettings,
              title: scriptResult.title,
              videoPrompt: prompt,
              // v2: score the natural length plus its fade-out.
              durationSeconds: pipelineVersion === 2
                ? Math.ceil(naturalOutputSeconds(transcriptResult, durationSeconds) + 1.5)
                : durationSeconds,
            });
          } catch (error) {
            const nonRetriable = toNonRetriableVoiceError(error);
            if (nonRetriable) {
              throw nonRetriable;
            }
            throw error;
          }
        },
      );
    } catch (error) {
      console.error("Background music failed; rendering without music", {
        generationId,
        message: error instanceof Error ? error.message : String(error),
      });
      musicResult = null;
    }

    await step.run("persist-music", async () => {
      try { await persistMusicResult(generationId, musicResult); }
      catch (error) {
        if (isVideoQualityFailure(error)) throw new NonRetriableError((error as Error).message, { cause: error });
        throw error;
      }
    });

    // 3D Story: plan every shot and draw one sheet per character first.
    const storyPlan = characterStory
      ? (await step.run("prepare-story-plan", () =>
          prepareStoryPlan({ generationId, script: scriptResult }))) as PersistedStoryPlan
      : null;

    const imageResults: SceneImageResult[] =
      storyPlan
        ? await inReplicateBatches(scriptResult.scenes, (scene) => {
            const shot = storyShotFor(storyPlan, scene.index);
            return step.run(`generate-story-keyframe-scene-${String(scene.index).padStart(2, "0")}`,
              async (): Promise<SceneImageResult> => {
                try {
                  return await generateAndPersistSceneImage({
                    userId,
                    generationId,
                    sceneIndex: scene.index,
                    prompt: composeStyledImagePrompt(
                      [shot.keyframe, storyCastLine(storyPlan, shot.characterIds)].filter(Boolean).join("\n"),
                      videoStyle,
                    ),
                    aspectRatio: aspect,
                    imageModelId: talkingCharacterQuality === "ultra_high"
                      ? "black-forest-labs/flux-2-max" : "black-forest-labs/flux-2-pro",
                    referenceImages: storySheetUrls(storyPlan, shot.characterIds),
                    pipelineVersion: 2,
                  });
                } catch (error) {
                  const nonRetriable = toNonRetriableImageError(error);
                  if (nonRetriable) throw nonRetriable;
                  throw error;
                }
              });
          })
        : generationMode === "stock" ||
      generationMode === "avatar" ||
      generationMode === "gameplay"
        ? []
        : generationMode === "talking_character"
          ? talkingCharacterVoiceSource === "video" && !presenterTakeV2
            ? await inReplicateBatches(scriptResult.scenes, (scene) => {
                  const sceneIdPadded = String(scene.index).padStart(2, "0");
                  return step.run(
                    `generate-talking-character-image-scene-${sceneIdPadded}`,
                    async (): Promise<SceneImageResult> => {
                      try {
                        return await generateAndPersistSceneImage({
                          userId,
                          generationId,
                          sceneIndex: scene.index,
                          prompt: composeTalkingCharacterImagePrompt({
                            prompt: `${prompt}\nScene direction: ${scene.imagePrompt}`,
                            title: scriptResult.title,
                            aspect,
                          }),
                          aspectRatio: aspect,
                          imageModelId: "black-forest-labs/flux-2-max",
                        });
                      } catch (error) {
                        const nonRetriable = toNonRetriableImageError(error);
                        if (nonRetriable) {
                          throw nonRetriable;
                        }
                        throw error;
                      }
                    },
                  );
                })
            : [
                await step.run(
                  "generate-talking-character-anchor-image",
                  async (): Promise<SceneImageResult> => {
                    try {
                      return await generateAndPersistSceneImage({
                        userId,
                        generationId,
                        sceneIndex: 1,
                        prompt: composeTalkingCharacterImagePrompt({
                          prompt,
                          title: scriptResult.title,
                          aspect,
                          singleTake: presenterTakeV2,
                        }),
                        aspectRatio: aspect,
                        imageModelId: "black-forest-labs/flux-2-max",
                      });
                    } catch (error) {
                      const nonRetriable = toNonRetriableImageError(error);
                      if (nonRetriable) {
                        throw nonRetriable;
                      }
                      throw error;
                    }
                  },
                ),
              ]
        : await (async () => {
            const generateImage = (scene: VideoScriptPack["scenes"][number], referenceImages?: string[]) => {
              const sceneIdPadded = String(scene.index).padStart(2, "0");
              const sceneImageQuality =
                generationMode === "full_ai"
                  ? fullAiQualityToImageQuality(fullAiQuality)
                  : imageQuality;
              return step.run(
                `generate-image-scene-${sceneIdPadded}`,
                async (): Promise<SceneImageResult> => {
                  try {
                    return await generateAndPersistSceneImage({
                      userId,
                      generationId,
                      sceneIndex: scene.index,
                      prompt: composeStyledImagePrompt(scene.imagePrompt, videoStyle),
                      aspectRatio: aspect,
                      imageQuality: sceneImageQuality,
                      referenceImages,
                      ...(pipelineVersion === 2 ? { pipelineVersion: 2 as const } : {}),
                    });
                  } catch (error) {
                    const nonRetriable = toNonRetriableImageError(error);
                    if (nonRetriable) {
                      throw nonRetriable;
                    }
                    throw error;
                  }
                },
              );
            };
            if (process.env.VIDEO_FLUX3_CONTINUITY_ENABLED !== "true" ||
              !scriptResult.scenes.some((scene) => continuesPreviousVisual(scriptResult, scene.index))) {
              return inReplicateBatches(scriptResult.scenes, (scene) => generateImage(scene));
            }
            const images: SceneImageResult[] = [];
            for (const scene of scriptResult.scenes) {
              const previous = images.at(-1);
              images.push(await generateImage(scene,
                previous && continuesPreviousVisual(scriptResult, scene.index) ? [previous.imageUrl] : undefined));
            }
            return images;
          })();

    // ─── 5. Persist scenes + transition to 'rendering' ────────────────────
    const videoResults: SceneVideoResult[] =
      storyPlan
        ? await (async () => {
            await step.run("persist-character-keyframes-and-mark-videoing", async () => {
              await persistImagesAndStartVideoing(generationId, scriptResult, imageResults);
            });
            const voiceAudioUrl = voiceResult?.audioUrl;
            if (!voiceAudioUrl) throw new NonRetriableError("A 3D story needs its narration audio.");
            const keyframes = new Map(imageResults.map((image) => [image.sceneIndex, image.imageUrl]));
            const jobs = storyClipJobs({
              spans: storySceneSpans({ script: scriptResult, transcript: transcriptResult, targetSeconds: durationSeconds }),
              shotKinds: new Map(storyPlan.shots.map((shot) => [shot.sceneIndex, shot.kind])),
            });
            return await inReplicateBatches(jobs, (job) => {
              const shot = storyShotFor(storyPlan, job.sceneIndex);
              const suffix = `${String(job.sceneIndex).padStart(2, "0")}${job.partIndex ? `-part-${job.partIndex + 1}` : ""}`;
              return step.run(`develop-story-shot-scene-${suffix}`, async (): Promise<SceneVideoResult> => {
                const keyframeUrl = keyframes.get(job.sceneIndex);
                if (!keyframeUrl) throw new Error(`Missing keyframe for story scene ${job.sceneIndex}.`);
                try {
                  return await generateAndPersistStoryShot({
                    userId,
                    generationId,
                    sceneIndex: job.sceneIndex,
                    partIndex: job.partIndex,
                    keyframeUrl,
                    referenceImageUrls: storySheetUrls(storyPlan, shot.characterIds),
                    motionPrompt: shot.motion,
                    videoStyle,
                    durationSeconds: job.durationSeconds,
                    aspect,
                    resolution: talkingCharacterQuality === "ultra_high" ? "1080p" : "768p",
                    speech: job.speech ? { voiceAudioUrl, ...job.speech } : null,
                  });
                } catch (error) {
                  const nonRetriable = toNonRetriableImageError(error);
                  if (nonRetriable) throw nonRetriable;
                  throw error;
                }
              });
            });
          })()
        : generationMode === "full_ai"
        ? await (async () => {
            await step.run("persist-images-and-mark-videoing", async () => {
              await persistImagesAndStartVideoing(
                generationId,
                scriptResult,
                imageResults,
              );
            });

            const clipDurationSeconds = fullAiClipDurationSeconds({
              totalDurationSeconds: durationSeconds,
              sceneCount: scriptResult.scenes.length,
            });
            const clipDurationBySceneIndex = sceneClipDurationMap({
              script: scriptResult,
              transcript: transcriptResult,
              totalDurationSeconds: durationSeconds,
            });
            const resolution = fullAiQualityToResolution(
              fullAiQuality as FullAiQualityId,
            );
            const imageBySceneIndex = new Map(
              imageResults.map((image) => [image.sceneIndex, image]),
            );

            // v2: clips sized to the natural scene windows; long scenes get
            // extra shots instead of one slowed-down clip.
            const naturalPlan = pipelineVersion === 2
              ? naturalClipPlan({ script: scriptResult, transcript: transcriptResult, targetSeconds: durationSeconds, ...PRO_CLIP_LIMITS })
              : null;
            const clipJobs = scriptResult.scenes.flatMap((scene) => {
              const parts = naturalPlan?.get(scene.index)
                ?? [clipDurationBySceneIndex.get(scene.index) ?? clipDurationSeconds];
              return parts.map((seconds, partIndex) => ({ scene, seconds, partIndex, partCount: parts.length }));
            });

            return await inReplicateBatches(clipJobs, ({ scene, seconds, partIndex, partCount }) => {
                const sceneIdPadded = String(scene.index).padStart(2, "0");
                return step.run(
                  `develop-video-from-image-scene-${sceneIdPadded}${partIndex ? `-part-${partIndex + 1}` : ""}`,
                  async (): Promise<SceneVideoResult> => {
                    try {
                      const image = imageBySceneIndex.get(scene.index);
                      if (!image?.imageUrl) {
                        throw new Error(
                          `Missing image anchor for Full AI scene ${scene.index}.`,
                        );
                      }
                      return await generateAndPersistSceneVideo({
                        minimumDurationSeconds: naturalPlan ? undefined : scene.editDurationSeconds,
                        userId,
                        generationId,
                        sceneIndex: scene.index,
                        imageUrl: image.imageUrl,
                        prompt: scene.imagePrompt,
                        videoPrompt: scene.videoPrompt,
                        videoStyle,
                        durationSeconds: seconds,
                        resolution,
                        ...(naturalPlan ? { partIndex, partCount, pipelineVersion: 2 as const, aspect } : {}),
                      });
                    } catch (error) {
                      const nonRetriable = toNonRetriableImageError(error);
                      if (nonRetriable) {
                        throw nonRetriable;
                      }
                      throw error;
                    }
                  },
                );
              });
          })()
          : generationMode === "stock"
          ? await (async () => {
              await step.run("persist-script-scenes-and-mark-videoing", async () => {
                await persistImagesAndStartVideoing(generationId, scriptResult, []);
              });

              const clipDurationSeconds = fullAiClipDurationSeconds({
                totalDurationSeconds: durationSeconds,
                sceneCount: scriptResult.scenes.length,
              });
              const clipDurationBySceneIndex = sceneClipDurationMap({
                script: scriptResult,
                transcript: transcriptResult,
                totalDurationSeconds: durationSeconds,
              });
              const usedSourceIds = new Set<string>();
              const providerOrder = [
                stockSettings?.primaryProvider ?? "pexels",
                stockSettings?.fallbackProvider ?? "pixabay",
              ].filter(
                (provider, index, providers) =>
                  providers.indexOf(provider) === index,
              );
              const results: SceneVideoResult[] = [];

              // v2: real-time stock footage; a clip shorter than its scene is
              // followed by another clip instead of being slowed down.
              const naturalWindows = pipelineVersion === 2
                ? naturalSceneWindows({ script: scriptResult, transcript: transcriptResult, targetSeconds: durationSeconds })
                : null;
              for (const scene of scriptResult.scenes) {
                const sceneIdPadded = String(scene.index).padStart(2, "0");
                const windowSeconds = naturalWindows?.get(scene.index);
                let coveredSeconds = 0;
                for (let partIndex = 0; partIndex < (naturalWindows ? 3 : 1); partIndex++) {
                  if (partIndex > 0 && (windowSeconds === undefined || coveredSeconds >= windowSeconds - 0.3)) break;
                  const result = await step.run(
                    `find-and-persist-stock-video-scene-${sceneIdPadded}${partIndex ? `-part-${partIndex + 1}` : ""}`,
                    async (): Promise<SceneVideoResult> => {
                      try {
                        return await generateAndPersistStockSceneVideo({
                          userId,
                          generationId,
                          scene,
                          title: scriptResult.title,
                          originalPrompt: prompt,
                          aspect,
                          targetDurationSeconds: windowSeconds !== undefined
                            ? Math.max(1, Math.ceil(windowSeconds - coveredSeconds + CLIP_MARGIN_SECONDS))
                            : clipDurationBySceneIndex.get(scene.index) ?? clipDurationSeconds,
                          excludeSourceIds: usedSourceIds,
                          providerOrder,
                          ...(partIndex ? { partIndex } : {}),
                        });
                      } catch (error) {
                        const nonRetriable = toNonRetriableStockError(error);
                        if (nonRetriable) {
                          throw nonRetriable;
                        }
                        throw error;
                      }
                    },
                  );
                  usedSourceIds.add(result.sourceId ?? result.predictionId);
                  results.push(result);
                  coveredSeconds += result.sourceDurationSeconds ?? result.durationSeconds;
                }
              }

              return results;
            })()
          : generationMode === "gameplay"
            ? await (async () => {
                await step.run("persist-script-scenes-and-mark-videoing", async () => {
                  await persistImagesAndStartVideoing(generationId, scriptResult, []);
                });

                const clip = getGameplayClipById(gameplayClipId);
                if (!clip) {
                  throw new NonRetriableError("Invalid gameplay clip selected.");
                }

                // v2: chain further clips of the same game instead of looping.
                const chain = pipelineVersion === 2
                  ? gameplayClipChainFor(clip, naturalOutputSeconds(transcriptResult, durationSeconds))
                  : [clip];
                const gameplayVideos: SceneVideoResult[] = [];
                for (const [partIndex, partClip] of chain.entries()) {
                  gameplayVideos.push(await step.run(
                    `resolve-gameplay-video-clip${partIndex ? `-part-${partIndex + 1}` : ""}`,
                    async (): Promise<SceneVideoResult> => gameplaySceneVideo(partClip, durationSeconds, partIndex),
                  ));
                }
                return gameplayVideos;
              })()
          : presenterTakeV2
            ? await (async () => {
                await step.run("persist-script-scenes-and-mark-avataring", async () => {
                  await persistImagesAndStartVideoing(generationId, scriptResult, generationMode === "talking_character" ? imageResults : []);
                });
                const preset = generationMode === "avatar" ? avatarPresetFromObjectKey(avatarPresetId ?? "") : null;
                if (generationMode === "avatar" && !preset) throw new NonRetriableError("Invalid avatar preset selected.");
                const imageUrl = preset?.imageUrl ?? imageResults[0]?.imageUrl;
                if (!imageUrl) throw new NonRetriableError("The 3D character image is missing.");
                if (!prunaSpeaks && !voiceResult?.audioUrl) {
                  throw new NonRetriableError("The presenter take requires a public voiceover URL.");
                }
                const take = await step.run("generate-presenter-take", async (): Promise<SceneVideoResult> => {
                  try {
                    return await generateAndPersistPresenterTake({
                      userId,
                      generationId,
                      kind: generationMode === "avatar" ? "ugc" : "3d",
                      imageUrl,
                      speech: presenterTakeSpeech({
                        voiceEngine,
                        script: scriptResult.fullVoiceoverScript,
                        prunaVoice,
                        prunaVoiceLanguage,
                        narrationLocale,
                        voiceDeliveryStyle,
                        audioUrl: voiceResult?.audioUrl,
                      }),
                      speechDurationSeconds: voiceResult?.audioDurationSecs ?? null,
                      presetPrompt: preset?.videoPrompt ?? null,
                      resolution: presenterQualityToResolution(
                        generationMode === "avatar" ? avatarQuality : talkingCharacterQuality,
                      ),
                      sourceId: preset?.id,
                      searchQuery: preset?.label ?? scriptResult.title,
                      targetSeconds: durationSeconds,
                      narrationLocale,
                    });
                  } catch (error) {
                    const nonRetriable = toNonRetriableVoiceError(error) ?? toNonRetriableImageError(error);
                    if (nonRetriable) throw nonRetriable;
                    throw error;
                  }
                });
                return [take];
              })()
          : generationMode === "avatar"
            ? await (async () => {
                await step.run("persist-script-scenes-and-mark-avataring", async () => {
                  await persistImagesAndStartVideoing(generationId, scriptResult, []);
                });

                const preset = avatarPresetFromObjectKey(avatarPresetId ?? "");
                if (!preset) {
                  throw new NonRetriableError("Invalid avatar preset selected.");
                }
                const resolution = avatarQualityToResolution(
                  avatarQuality as AvatarQualityId,
                );
                const avatarImageUrl = preset.imageUrl;
                if (!voiceResult?.audioUrl) {
                  throw new NonRetriableError(
                    "Avatar video generation requires a public voiceover URL.",
                  );
                }
                const avatarAudioUrl = voiceResult.audioUrl;

                const avatarVideo = await step.run(
                  "generate-avatar-video",
                  async (): Promise<SceneVideoResult> => {
                    try {
                      return await generateAndPersistAvatarVideo({
                        userId,
                        generationId,
                        avatarImageUrl,
                        avatarPreset: preset,
                        userPrompt: prompt,
                        title: scriptResult.title,
                        fullScript: scriptResult.fullVoiceoverScript,
                        audioUrl: avatarAudioUrl,
                        audioDurationSeconds:
                          voiceResult.audioDurationSecs ?? durationSeconds,
                        targetDurationSeconds: durationSeconds,
                        resolution,
                      });
                    } catch (error) {
                      const nonRetriable =
                        toNonRetriableVoiceError(error) ??
                        toNonRetriableImageError(error);
                      if (nonRetriable) {
                        throw nonRetriable;
                      }
                      throw error;
                    }
                  },
                );
                return [avatarVideo];
              })()
            : generationMode === "talking_character"
              ? await (async () => {
                  await step.run("persist-character-image-and-mark-videoing", async () => {
                    await persistImagesAndStartVideoing(
                      generationId,
                      scriptResult,
                      imageResults,
                    );
                  });

                  const resolution = talkingCharacterQualityToResolution(
                    talkingCharacterQuality as TalkingCharacterQualityId,
                  );
                  const resolvedVoiceSource =
                    (talkingCharacterVoiceSource ??
                      "manual") as TalkingCharacterVoiceSource;

                  if (resolvedVoiceSource === "video") {
                    const clipDurationSeconds = equalPresenterClipDurationSeconds({
                      totalDurationSeconds: durationSeconds,
                      sceneCount: scriptResult.scenes.length,
                    });
                    const imageBySceneIndex = new Map(
                      imageResults.map((image) => [image.sceneIndex, image]),
                    );
                    return await inReplicateBatches(scriptResult.scenes, (scene) => {
                        const sceneIdPadded = String(scene.index).padStart(2, "0");
                        const targetDurationSeconds = clipDurationSeconds;
                        return step.run(
                          `generate-talking-character-video-scene-${sceneIdPadded}`,
                          async (): Promise<SceneVideoResult> => {
                            try {
                              const image = imageBySceneIndex.get(scene.index);
                              if (!image?.imageUrl) {
                                throw new Error(
                                  `Missing talking-character image for scene ${scene.index}.`,
                                );
                              }
                              return await generateAndPersistTalkingCharacterVideo({
                                userId,
                                generationId,
                                sceneIndex: scene.index,
                                image,
                                prompt,
                                script: scriptResult,
                                speechText: scene.voiceover,
                                voiceSource: resolvedVoiceSource,
                                audioUrl: null,
                                targetDurationSeconds,
                                resolution,
                              });
                            } catch (error) {
                              const nonRetriable = toNonRetriableImageError(error);
                              if (nonRetriable) {
                                throw nonRetriable;
                              }
                              throw error;
                            }
                          },
                        );
                      });
                  }

                  const image = imageResults[0];
                  if (!image?.imageUrl) {
                    throw new NonRetriableError(
                      "Talking-character generation is missing its Flux character image.",
                    );
                  }
                  const clipDurationSeconds = equalPresenterClipDurationSeconds({
                    totalDurationSeconds: durationSeconds,
                    sceneCount: scriptResult.scenes.length,
                  });

                  const talkingCharacterVideos: SceneVideoResult[] = [];
                  // Each scene performs its own ElevenLabs TTS request. Keep
                  // these sequential so one video cannot exhaust the account's
                  // shared TTS concurrency allowance by itself.
                  for (const scene of scriptResult.scenes) {
                    const sceneIdPadded = String(scene.index).padStart(2, "0");
                    const targetDurationSeconds = clipDurationSeconds;
                    const sceneVideo = await step.run(
                      `generate-talking-character-video-scene-${sceneIdPadded}`,
                      async (): Promise<SceneVideoResult & { spokenText: string }> => {
                        try {
                          const sceneVoice = await generatePresenterSceneVoice({
                            userId,
                            generationId,
                            scene,
                            elevenLabsVoiceId: elevenLabsVoiceId!,
                            targetDurationSeconds,
                            narrationLocale,
                            voiceDeliveryStyle,
                          });
                          const generated = await generateAndPersistTalkingCharacterVideo({
                            userId,
                            generationId,
                            sceneIndex: scene.index,
                            image,
                            prompt,
                            script: scriptResult,
                            speechText: sceneVoice.spokenText,
                            voiceSource: resolvedVoiceSource,
                            audioUrl: sceneVoice.audioUrl,
                            audioDurationSeconds:
                              sceneVoice.audioDurationSecs ?? targetDurationSeconds,
                            targetDurationSeconds,
                            resolution,
                          });
                          return { ...generated, spokenText: sceneVoice.spokenText };
                        } catch (error) {
                          const nonRetriable =
                            toNonRetriableVoiceError(error) ??
                            toNonRetriableImageError(error);
                          if (nonRetriable) {
                            throw nonRetriable;
                          }
                          throw error;
                        }
                      },
                    );
                    if (sceneVideo.spokenText !== scene.voiceover) {
                      scene.voiceover = sceneVideo.spokenText;
                      scriptResult.fullVoiceoverScript = scriptResult.scenes.map((part) => part.voiceover).join(" ");
                    }
                    talkingCharacterVideos.push(sceneVideo);
                  }
                  return talkingCharacterVideos;
                })()
        : [];

    const persistedScenes =
      presenterTakeV2
        ? await step.run("persist-presenter-take-and-mark-rendering", async () => {
            if (videoResults.length !== 1) throw new Error("Missing the presenter take.");
            return await persistAvatarVideoAndStartRendering(generationId, scriptResult, videoResults[0]!);
          })
      : generationMode === "avatar"
        ? await step.run("persist-avatar-scenes-and-mark-rendering", async () => {
            if (videoResults.length === 0) {
              throw new Error("Missing generated avatar videos.");
            }
            if (videoResults.length === 1) {
              return await persistAvatarVideoAndStartRendering(
                generationId,
                scriptResult,
                videoResults[0]!,
              );
            }
            return await persistImagesAndStartRendering(
              generationId,
              scriptResult,
              imageResults,
              videoResults,
            );
          })
        : generationMode === "talking_character" &&
            talkingCharacterVoiceSource === "manual"
          ? await step.run(
              "persist-talking-character-scenes-and-mark-rendering",
              async () => {
                if (videoResults.length === 0) {
                  throw new Error("Missing generated talking-character videos.");
                }
                return await persistImagesAndStartRendering(
                  generationId,
                  scriptResult,
                  imageResults,
                  videoResults,
                );
              },
            )
        : generationMode === "gameplay"
          ? await step.run("persist-gameplay-video-and-mark-rendering", async () => {
              const [gameplayVideo, ...gameplayParts] = videoResults;
              if (!gameplayVideo) {
                throw new Error("Missing selected gameplay video.");
              }
              return await persistGameplayVideoAndStartRendering(
                generationId,
                scriptResult,
                gameplayVideo,
                gameplayParts,
              );
            })
        : await step.run("persist-scenes-and-mark-rendering", async () => {
            return await persistImagesAndStartRendering(
              generationId,
              scriptResult,
              imageResults,
              videoResults,
            );
          });

    // ─── 6. Build Remotion input props ────────────────────────────────────
    const renderInput: BuildInputPropsInput = (() => {
      const useSceneVideoAudio =
        generationMode === "avatar" ||
        ((generationMode === "talking_character" &&
          !characterStory &&
          talkingCharacterVoiceSource === "manual") &&
          persistedScenes.length > 1);
      return {
        editDecisionList: scriptResult.editDecisionList,
        narrationLocale,
        aspect,
        title: scriptResult.title,
        voiceAudioUrl: useSceneVideoAudio ? "" : voiceResult?.audioUrl ?? "",
        scenes: persistedScenes,
        targetDurationSeconds: durationSeconds,
        transcript: {
          text: transcriptResult.text,
          languageCode: transcriptResult.languageCode,
          modelId: transcriptResult.modelId,
          audioDurationSecs: transcriptResult.audioDurationSecs,
          words: transcriptResult.words.map((w) => ({
            text: w.text,
            start: w.start,
            end: w.end,
            type: w.type,
          })),
        },
        musicTrackId,
        musicAudioUrl: musicResult?.audioUrl ?? null,
        musicSettings,
        captionStyleId,
        captionSettings,
        ...buildRenderProfile(
          { generationMode, pipelineVersion, transitionPreset, transitionSound, hookOverlay },
          scriptResult,
        ),
        transformPreset: renderTransformPreset,
        preferSceneVideo:
          generationMode === "full_ai" ||
          generationMode === "stock" ||
          generationMode === "avatar" ||
          generationMode === "talking_character" ||
          generationMode === "gameplay",
        // v2 chains gameplay clips; only legacy renders loop one clip.
        loopSceneVideo: pipelineVersion !== 2 && generationMode === "gameplay" && durationSeconds > 30,
        transitionBetweenParts: generationMode === "gameplay",
        presenterTake: presenterTakeV2,
        sceneSound,
        ...(characterStory ? { characterStory: true } : {}),
        sceneTimingMode: presenterTakeV2
          ? "scene_duration"
          : characterStory
            ? "transcript"
          : generationMode === "talking_character"
            ? "equal"
            : generationMode === "avatar"
              ? "scene_duration"
              : "transcript",
      };
    })();

    if (presenterTakeV2) {
      // Captions, emphasis and shot cuts all follow the take's real speech.
      const takeTranscript = await step.run("transcribe-presenter-take", async () =>
        transcribePresenterTake(persistedScenes[0]?.video?.url ?? "", narrationLocale));
      await step.run("persist-final-caption-transcript", async () =>
        persistFinalCaptionTranscript(generationId, takeTranscript));
      renderInput.transcript = takeTranscript;
    } else if (!characterStory && (generationMode === "avatar" || generationMode === "talking_character") &&
        renderInput.captionStyleId && renderInput.captionStyleId !== "off") {
      const finalTranscript = await step.run("transcribe-final-presenter-clips", async () =>
        transcribeFinalSceneVideos(buildMainVideoInputProps(renderInput), narrationLocale));
      await step.run("persist-final-caption-transcript", async () =>
        persistFinalCaptionTranscript(generationId, finalTranscript));
      renderInput.transcript = finalTranscript;
    }
    const inputProps = await step.run("build-remotion-input-props", async () =>
      buildMainVideoInputProps(renderInput));

    // ─── 7–8. Trigger the Lambda render and wait for it ───────────────────
    // A fatal render leaves a dead renderId, so start a fresh render a bounded
    // number of times instead of polling it again. Attempt 1 keeps the original
    // step names so in-flight runs replay their memoized results.
    let renderResult: LambdaRenderResult | null = null;
    for (let attempt = 1; !renderResult; attempt += 1) {
      const suffix = attempt === 1 ? "" : `-attempt-${attempt}`;
      const renderHandle = await step.run(
        `trigger-remotion-render${suffix}`,
        async (): Promise<LambdaRenderHandle> => {
          try {
            return await triggerRemotionRender({
              inputProps,
              outName: `${generationId}.mp4`,
              job: { generationId, jobKey: `render:attempt-${attempt}` },
            });
          } catch (error) {
            const nonRetriable = toNonRetriableRenderError(error);
            if (nonRetriable) throw nonRetriable;
            throw error;
          }
        },
      );

      await step.run(`persist-render-handle${suffix}`, async () => {
        await persistRenderHandle(generationId, renderHandle);
      });

      const waited = await step.run(
        `wait-for-remotion-render${suffix}`,
        async (): Promise<{ result: LambdaRenderResult | null; renderFailed: string | null }> => {
          try {
            return { result: await waitForRemotionRender(renderHandle), renderFailed: null };
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            if (isRenderFailedMessage(message)) return { result: null, renderFailed: message };
            throw error;
          }
        },
      );
      if (waited.result) {
        renderResult = waited.result;
      } else if (attempt >= MAX_RENDER_ATTEMPTS) {
        throw new NonRetriableError(waited.renderFailed ?? "Lambda render failed.");
      } else {
        await step.sleep(`pause-before-render-attempt-${attempt + 1}`, "45s");
      }
    }
    const finalRender = renderResult;

    // ─── 9. Persist final MP4 + mark completed ────────────────────────────
    await step.run("persist-video-and-complete", async () => {
      const durationSecs = inputProps.durationInFrames / (inputProps.fps || VIDEO_FPS);
      try {
        await persistVideoAndComplete(generationId, finalRender, durationSecs);
      } catch (error) {
        if (isVideoQualityFailure(error)) throw new NonRetriableError((error as Error).message, { cause: error });
        throw error;
      }
    });

    return {
      ok: true as const,
      generationId,
      videoUrl: finalRender.outputUrl,
    };
  },
);

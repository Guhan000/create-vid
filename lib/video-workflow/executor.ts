import { avatarPresetFromObjectKey } from "@/lib/avatar/presets";
import { buildSyntheticTranscriptFromScript } from "@/lib/captions/synthetic-transcript";
import { transcribeFinalSceneVideos, transcribePresenterTake } from "@/lib/captions/final-video-transcript";
import { persistVoiceMp3 } from "@/lib/elevenlabs/persist-voice-audio";
import { transcribeAudioFromUrl } from "@/lib/elevenlabs/speech-to-text";
import { NarrationTimingFitError, reconcileNarrationTiming } from "@/lib/video-script/reconcile-narration";
import { InputAnalysisError } from "@/lib/video-script/analyze-input";
import { fitPresenterSceneSpeech, PresenterSceneTimingError } from "@/lib/video-script/fit-presenter-scene";
import {
  estimateElevenLabsMp3DurationSeconds,
  synthesizeExpressiveStoryToMp3,
  synthesizeSpeechToTargetDurationMp3,
} from "@/lib/elevenlabs/synthesize";
import { getGameplayClipById } from "@/lib/gameplay/catalog";
import { gameplaySceneVideo } from "@/lib/gameplay/scene-video";
import { generateAndPersistPresenterTake } from "@/lib/scene-videos/persist-presenter-take";
import { composeProductFrame } from "@/lib/ugc-product/composite";
import { checkProductTake } from "@/lib/ugc-product/take-check";
import { generateAndPersistProductShot, planGenerationProductShots } from "@/lib/ugc-product/shot-video";
import { withProductRender } from "@/lib/ugc-product/render-input";
import { generateAndPersistBackgroundMusic } from "@/lib/music/persist-background-music";
import { buildMainVideoInputProps } from "@/lib/remotion/build-input-props";
import { prepareGenerationEdit } from "@/lib/video-generations/prepare-edit";
import { isVideoQualityFailure } from "@/lib/video-quality/errors";
import {
  isContentModerationMessage,
  isPermanentHttpStatus,
  permanentStepError,
  stepErrorKind,
} from "@/lib/video-workflow/errors";
import {
  LambdaRateLimitError,
  triggerRemotionRender,
  waitForRemotionRender,
} from "@/lib/remotion/render-lambda";
import {
  composeStyledImagePrompt,
  generateAndPersistSceneImage,
} from "@/lib/scene-images/persist-scene-image";
import { generateAndPersistSceneVideo } from "@/lib/scene-videos/persist-scene-video";
import { generateAndPersistAvatarVideo } from "@/lib/scene-videos/persist-avatar-video";
import {
  composeTalkingCharacterImagePrompt,
  generateAndPersistTalkingCharacterVideo,
} from "@/lib/scene-videos/persist-talking-character-video";
import { generateAndPersistStockSceneVideo } from "@/lib/stock-video/persist-stock-video";
import { prepareStoryPlan } from "@/lib/character-story/prepare";
import { generateAndPersistStoryShot } from "@/lib/character-story/shot-video";
import { prepareAiFilmPlan } from "@/lib/ai-film/prepare";
import { captureServerEvent } from "@/lib/analytics/server-capture";
import { generateAndPersistAiFilmShot } from "@/lib/ai-film/shot";
import { generateAndStoreAiClip, persistAiClip } from "@/lib/ai-clip/generate";
import { generateVideoScriptForGeneration as generateVideoScriptPack } from "@/lib/video-generations/generate-script";
import { readCapacityProfile } from "@/lib/video-workflow/capacity-profile";
import {
  clearQueueState,
  markGenerationFailed,
  persistAvatarVideoAndStartRendering,
  persistGameplayVideoAndStartRendering,
  persistImagesAndStartRendering,
  persistImagesAndStartVideoing,
  persistMusicResult,
  persistQueueState,
  persistRenderHandle,
  persistScriptResult,
  persistTranscriptResult,
  persistFinalCaptionTranscript,
  persistVideoAndComplete,
  persistVoiceResult,
} from "@/lib/video-generations/persist";
import {
  isStepPending,
  pendingStepResult,
  runWithStepDeadline,
} from "@/lib/video-workflow/step-deadline";
import type {
  VideoGenerationMode,
  VideoWorkflowExecutorRequest,
  VideoWorkflowExecutorResult,
  VideoWorkflowStepCategory,
} from "@/lib/video-workflow/types";

// Workflow steps time out at 10 minutes and the worker aborts its request at
// 9.5; long provider waits pause at this deadline and resume in a new step.
const EXECUTOR_DEADLINE_MS = 7 * 60 * 1000;

function json(data: VideoWorkflowExecutorResult, init?: ResponseInit): Response {
  return Response.json(data, {
    headers: {
      "Cache-Control": "no-store",
      ...init?.headers,
    },
    status: init?.status,
  });
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function categoryForAction(
  action: VideoWorkflowExecutorRequest["action"],
): VideoWorkflowStepCategory {
  if (action.includes("voice") || action.includes("transcribe") || action.includes("music")) {
    return "voice";
  }
  if (action.includes("stock")) {
    return "stock";
  }
  if (
    action.includes("image") ||
    action.includes("video") ||
    action.includes("gameplay") ||
    action.includes("avatar") ||
    action.includes("talking_character")
  ) {
    return "image";
  }
  if (action.includes("render") || action.includes("remotion") || action.includes("complete")) {
    return "render";
  }
  return "script";
}

function isNonRetriableByMessage(
  category: VideoWorkflowStepCategory,
  error: unknown,
): boolean {
  // Typed errors know best; message matching below is the legacy fallback.
  const typedKind = stepErrorKind(error);
  if (typedKind) return typedKind === "permanent";
  if (isVideoQualityFailure(error)) return true;
  if (error instanceof PresenterSceneTimingError) return true;
  if (error instanceof NarrationTimingFitError) return true;
  if (error instanceof InputAnalysisError) return true;
  if (!(error instanceof Error)) {
    return false;
  }
  const message = error.message;
  const maybeStatusCode = error as Error & { statusCode?: number };

  if (
    message.includes("Missing ") ||
    message.includes("R2 is not configured") ||
    message.includes("Invalid ") ||
    message.includes("requires a public") ||
    message.includes("requires the original") ||
    message.includes("requires a voice") ||
    message.includes("missing its")
  ) {
    return true;
  }

  // ElevenLabs SDK errors carry statusCode: quota (401), bad voice (404),
  // over-long text or unsupported language (400/422) never fix themselves.
  if (
    category === "voice" &&
    typeof maybeStatusCode.statusCode === "number" &&
    isPermanentHttpStatus(maybeStatusCode.statusCode)
  ) {
    return true;
  }
  if (category === "voice" && (
    message.includes("Scene narration exceeds its lip-sync clip") ||
    message.includes("Narration timing did not fit the selected video duration")
  )) {
    return true;
  }

  if (category === "image") {
    if (isContentModerationMessage(message)) return true;
    return (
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
      message.includes("Flux image exceeds the maximum supported size.")
    );
  }

  if (category === "stock") {
    // Rate limits (429) are deliberately absent: they clear with backoff.
    return (
      message.includes("Pexels video search failed: 401") ||
      message.includes("Pexels video search failed: 403") ||
      message.includes("Pixabay video search failed: 401") ||
      message.includes("Pixabay video search failed: 403")
    );
  }

  if (category === "render") {
    return (
      !(error instanceof LambdaRateLimitError) &&
      (message.includes("Missing REMOTION_AWS_REGION") ||
        message.includes("Missing REMOTION_FUNCTION_NAME") ||
        message.includes("Missing REMOTION_SERVE_URL"))
    );
  }

  return false;
}

function scriptVisualMode(
  generationMode: VideoGenerationMode,
): "generated" | "stock" | "presenter" | "talking_character" {
  if (generationMode === "stock") return "stock";
  if (generationMode === "talking_character") return "talking_character";
  if (generationMode === "avatar") return "presenter";
  return "generated";
}

function authorize(request: Request): Response | null {
  const expected = process.env.VIDEO_WORKFLOW_TRIGGER_SECRET?.trim();
  if (!expected) {
    return json(
      {
        ok: false,
        message: "Missing VIDEO_WORKFLOW_TRIGGER_SECRET.",
        retriable: false,
      },
      { status: 500 },
    );
  }
  const authorization = request.headers.get("authorization") ?? "";
  if (authorization !== `Bearer ${expected}`) {
    return json(
      {
        ok: false,
        message: "Unauthorized video workflow executor request.",
        retriable: false,
      },
      { status: 401 },
    );
  }
  return null;
}

async function runAction(request: VideoWorkflowExecutorRequest): Promise<unknown> {
  switch (request.action) {
    case "generate_script":
      return await generateVideoScriptPack({
        prompt: request.payload.prompt,
        scriptMode: request.payload.scriptMode,
        durationSeconds: request.payload.durationSeconds,
        videoStyle: request.payload.videoStyle,
        visualMode: scriptVisualMode(request.payload.generationMode),
        generationId: request.payload.generationId,
      });

    case "persist_script":
      await persistScriptResult(
        request.payload.generationId,
        request.payload.script,
        request.payload.nextStep,
      );
      return { ok: true };

    case "generate_voice": {
      const fittedScene = request.payload.fitPresenterScene && request.payload.targetDurationSeconds && request.payload.maxDurationSeconds
        ? await fitPresenterSceneSpeech({
            text: request.payload.text,
            elevenLabsVoiceId: request.payload.elevenLabsVoiceId,
            targetDurationSeconds: request.payload.targetDurationSeconds,
            maxDurationSeconds: request.payload.maxDurationSeconds,
            narrationLocale: request.payload.narrationLocale,
            voiceDeliveryStyle: request.payload.voiceDeliveryStyle,
          })
        : null;
      const timedSpeech = fittedScene?.speech ?? (request.payload.targetDurationSeconds
        ? await synthesizeSpeechToTargetDurationMp3({
            text: request.payload.text,
            elevenLabsVoiceId: request.payload.elevenLabsVoiceId,
            targetDurationSeconds: request.payload.targetDurationSeconds,
            maxDurationSeconds: request.payload.maxDurationSeconds,
            narrationLocale: request.payload.narrationLocale,
            voiceDeliveryStyle: request.payload.voiceDeliveryStyle,
          })
        : null);
      const expressiveSpeech =
        !timedSpeech && request.payload.storySegments?.length
          ? await synthesizeExpressiveStoryToMp3({
              text: request.payload.text,
              storySegments: request.payload.storySegments,
              elevenLabsVoiceId: request.payload.elevenLabsVoiceId,
              generationId: request.payload.generationId,
              narrationLocale: request.payload.narrationLocale,
              voiceDeliveryStyle: request.payload.voiceDeliveryStyle,
            })
          : null;
      const speech = timedSpeech ?? expressiveSpeech;
      if (!speech) throw new Error("Narration synthesis requires a timed target or story segments.");
      const buffer = speech.buffer;
      const audioDurationSecs =
        timedSpeech?.audioDurationSecs ?? estimateElevenLabsMp3DurationSeconds(buffer);
      const persisted = await persistVoiceMp3({
        userId: request.payload.userId,
        generationId: request.payload.generationId,
        buffer,
        filename: request.payload.audioFilename,
      });
      return {
        format: "audio/mpeg",
        audioUrl: persisted.audioUrl,
        audioObjectKey: persisted.audioObjectKey,
        audioMp3Base64: persisted.audioMp3Base64,
        elevenLabsVoiceId: request.payload.elevenLabsVoiceId,
        modelId: speech.modelId,
        direction: expressiveSpeech?.direction,
        mastering: persisted.mastering,
        characterCount: (fittedScene?.text ?? request.payload.text).length,
        spokenText: fittedScene?.text,
        audioDurationSecs,
        voiceSpeed: timedSpeech?.voiceSpeed ?? null,
      };
    }

    case "persist_voice":
      await persistVoiceResult(request.payload.generationId, request.payload.voice);
      return { ok: true };

    case "reconcile_narration_timing":
      return await reconcileNarrationTiming(request.payload);

    case "transcribe_voice":
      return await transcribeAudioFromUrl({
        audioUrl: request.payload.audioUrl,
        languageCode: request.payload.narrationLocale,
        requireSpokenWords: true,
      });

    case "build_synthetic_transcript":
      return buildSyntheticTranscriptFromScript(request.payload);

    case "persist_transcript":
      await persistTranscriptResult(
        request.payload.generationId,
        request.payload.transcript,
        request.payload.nextStep,
      );
      return { ok: true };

    case "generate_music":
      return await generateAndPersistBackgroundMusic(request.payload);

    case "persist_music":
      await persistMusicResult(request.payload.generationId, request.payload.music);
      return { ok: true };

    case "generate_scene_image": {
      const prompt =
        request.payload.promptMode === "styled"
          ? composeStyledImagePrompt(
              request.payload.prompt,
              request.payload.videoStyle ?? null,
            )
          : request.payload.promptMode === "talking_character"
            ? composeTalkingCharacterImagePrompt({
                prompt: request.payload.prompt,
                title: request.payload.title ?? null,
                aspect: request.payload.aspect,
                singleTake: request.payload.singleTake,
              })
            : request.payload.prompt;
      return await generateAndPersistSceneImage({
        userId: request.payload.userId,
        generationId: request.payload.generationId,
        sceneIndex: request.payload.sceneIndex,
        prompt,
        aspectRatio: request.payload.aspect,
        imageQuality: request.payload.imageQuality,
        imageModelId: request.payload.imageModelId,
        referenceImages: request.payload.referenceImages,
        pipelineVersion: request.payload.pipelineVersion,
        ...(request.payload.fluxResolution ? { fluxResolution: request.payload.fluxResolution } : {}),
      });
    }

    case "persist_images_start_videoing":
      return await persistImagesAndStartVideoing(
        request.payload.generationId,
        request.payload.script,
        request.payload.images,
      );

    case "persist_images_start_rendering":
      return await persistImagesAndStartRendering(
        request.payload.generationId,
        request.payload.script,
        request.payload.images,
        request.payload.videos,
      );

    case "generate_scene_video":
      return await generateAndPersistSceneVideo(request.payload);

    case "find_stock_video":
      return await generateAndPersistStockSceneVideo({
        ...request.payload,
        excludeSourceIds: new Set(request.payload.excludeSourceIds),
      });

    case "generate_presenter_take": {
      const { avatarPresetId, imageUrl, productClause, ...take } = request.payload;
      const preset = avatarPresetId ? avatarPresetFromObjectKey(avatarPresetId) : null;
      if (avatarPresetId && !preset) throw new Error("Invalid avatar preset selected.");
      // UGC with a product passes the composite frame as imageUrl next to its
      // preset; without a product exactly one of the two is set (unchanged).
      const portrait = (preset && imageUrl ? imageUrl : null) ?? preset?.imageUrl ?? imageUrl;
      if (!portrait) throw new Error("The presenter take is missing its portrait image.");
      const presetPrompt = take.presetPrompt ?? preset?.videoPrompt ?? null;
      return await generateAndPersistPresenterTake({
        ...take,
        imageUrl: portrait,
        presetPrompt: productClause?.trim() ? [presetPrompt, productClause.trim()].filter(Boolean).join(" ") : presetPrompt,
        sourceId: take.sourceId ?? preset?.id,
        searchQuery: take.searchQuery ?? preset?.label,
      });
    }

    case "compose_product_frame":
      return await composeProductFrame(request.payload);

    case "check_product_take":
      return await checkProductTake(request.payload);

    case "plan_product_shots":
      return await planGenerationProductShots(request.payload);

    case "generate_product_shot":
      return await generateAndPersistProductShot(request.payload);

    case "transcribe_presenter_take":
      return await transcribePresenterTake(request.payload.takeUrl, request.payload.languageCode);

    case "prepare_story_plan":
      return await prepareStoryPlan(request.payload);

    case "generate_story_shot":
      return await generateAndPersistStoryShot(request.payload);

    case "prepare_ai_film":
      return await prepareAiFilmPlan(request.payload);

    case "generate_ai_film_video":
      return await generateAndPersistAiFilmShot(request.payload);

    case "generate_ai_clip_video":
      return await generateAndStoreAiClip(request.payload);

    case "persist_ai_clip":
      return await persistAiClip(request.payload);

    case "resolve_gameplay_video": {
      const clip = getGameplayClipById(request.payload.gameplayClipId);
      if (!clip) {
        throw new Error("Invalid gameplay clip selected.");
      }
      return gameplaySceneVideo(clip, request.payload.durationSeconds, request.payload.partIndex ?? 0);
    }

    case "persist_gameplay_video_start_rendering":
      return await persistGameplayVideoAndStartRendering(
        request.payload.generationId,
        request.payload.script,
        request.payload.video,
        request.payload.parts ?? [],
      );

    case "generate_avatar_video": {
      const preset = avatarPresetFromObjectKey(request.payload.avatarPresetId ?? "");
      if (!preset) {
        throw new Error("Invalid avatar preset selected.");
      }
      return await generateAndPersistAvatarVideo({
        userId: request.payload.userId,
        generationId: request.payload.generationId,
        sceneIndex: request.payload.sceneIndex,
        avatarImageUrl: preset.imageUrl,
        avatarPreset: preset,
        scene: request.payload.scene,
        sceneCount: request.payload.sceneCount,
        title: request.payload.title,
        userPrompt: request.payload.userPrompt,
        fullScript: request.payload.fullScript,
        audioUrl: request.payload.audioUrl,
        audioDurationSeconds: request.payload.audioDurationSeconds,
        targetDurationSeconds: request.payload.targetDurationSeconds,
        resolution: request.payload.resolution,
      });
    }

    case "persist_avatar_video_start_rendering":
      return await persistAvatarVideoAndStartRendering(
        request.payload.generationId,
        request.payload.script,
        request.payload.video,
      );

    case "generate_talking_character_video":
      return await generateAndPersistTalkingCharacterVideo(request.payload);

    case "prepare_edit":
      return prepareGenerationEdit(request.payload.generationId, request.payload.script);
    case "build_remotion_input":
      return buildMainVideoInputProps(request.payload.productGenerationId
        ? await withProductRender(request.payload) : request.payload);

    case "transcribe_final_scene_videos":
      return await transcribeFinalSceneVideos(request.payload.inputProps, request.payload.languageCode);

    case "persist_final_caption_transcript":
      await persistFinalCaptionTranscript(request.payload.generationId, request.payload.transcript);
      return { ok: true };

    case "trigger_render":
      return await triggerRemotionRender({
        inputProps: request.payload.inputProps,
        outName: request.payload.outName,
        job: request.payload.generationId
          ? { generationId: request.payload.generationId, jobKey: `render:attempt-${request.payload.attempt ?? 1}` }
          : undefined,
      });

    case "persist_render_handle":
      await persistRenderHandle(
        request.payload.generationId,
        request.payload.handle,
      );
      return { ok: true };

    case "wait_render":
      return await waitForRemotionRender(request.payload.handle);

    case "persist_complete":
      await persistVideoAndComplete(
        request.payload.generationId,
        request.payload.renderResult,
        request.payload.durationSecs,
      );
      // AI Film v2 quality metrics: sent only after the film is saved; never throws, at most a few seconds.
      if (request.payload.qualityEvent) {
        await captureServerEvent({ distinctId: request.payload.qualityEvent.distinctId, event: "ai_film_quality",
          properties: request.payload.qualityEvent.properties });
      }
      return { ok: true };

    case "get_capacity_profile":
      return await readCapacityProfile(request.payload.userId);

    case "set_queue_state":
      await persistQueueState(request.payload.generationId, request.payload.state, request.payload.queuedAt);
      return { ok: true };

    case "clear_queue_state":
      await clearQueueState(request.payload.generationId);
      return { ok: true };

    case "mark_failed":
      await markGenerationFailed(
        request.payload.generationId,
        request.payload.errorMessage,
      );
      return { ok: true };

    default:
      // A workflow deployed ahead of this executor sends actions it does not
      // know yet. Answering {ok:true, data:undefined} let the workflow crash
      // later on an undefined script ("reading 'title'"); fail clearly instead.
      throw permanentStepError(
        `Unknown executor action "${String((request as { action?: unknown }).action)}"; deploy the executor before the workflow.`,
      );
  }
}

/**
 * Runs one workflow executor action. Served by the dedicated executor Worker
 * (workers/video-executor.ts) and, as the rollback path, by the Next route.
 */
export async function handleExecutorRequest(request: Request): Promise<Response> {
  const authError = authorize(request);
  if (authError) return authError;

  const body = (await request.json().catch(() => null)) as
    | VideoWorkflowExecutorRequest
    | null;
  if (!body?.action) {
    return json(
      { ok: false, message: "Invalid workflow executor request.", retriable: false },
      { status: 400 },
    );
  }

  try {
    const data = await runWithStepDeadline(
      Date.now() + EXECUTOR_DEADLINE_MS,
      () => runAction(body),
    );
    return json({ ok: true, data });
  } catch (error) {
    if (isStepPending(error)) {
      // Not a failure: the provider job is recorded and still running. The
      // workflow sleeps, then calls this action again to resume it.
      return json({ ok: true, data: pendingStepResult(error.message) });
    }
    const category = categoryForAction(body.action);
    const retriable = !isNonRetriableByMessage(category, error);
    console.error("Video workflow executor action failed", {
      action: body.action,
      category,
      retriable,
      message: errorMessage(error),
    });
    return json(
      {
        ok: false,
        message: errorMessage(error),
        retriable,
      },
      { status: retriable ? 500 : 200 },
    );
  }
}

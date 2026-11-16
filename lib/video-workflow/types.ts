import type { TranscriptionStepResult } from "@/lib/captions/types";
import type { CaptionSettings } from "@/lib/captions/styles";
import type { VoiceoverStepResult } from "@/lib/elevenlabs/voice-step-result";
import type { VoiceDeliveryStyle } from "@/lib/elevenlabs/delivery-style";
import type { MusicSettings } from "@/lib/music/catalog";
import type { BackgroundMusicStepResult } from "@/lib/music/persist-background-music";
import type {
  LambdaRenderHandle,
  LambdaRenderResult,
} from "@/lib/remotion/render-lambda";
import type { MainVideoInputProps } from "@/lib/remotion/types";
import type { TransitionSelectionId, VisualTransitionPresetId } from "@/lib/remotion/transitions";
import type { RenderGrade } from "@/lib/remotion/types";
import type { VisualTransformPresetId } from "@/lib/remotion/transforms";
import type { SceneImageResult } from "@/lib/scene-images/persist-scene-image";
import type {
  SceneVideoResult,
} from "@/lib/scene-videos/persist-scene-video";
import type {
  TalkingCharacterVoiceSource,
} from "@/lib/scene-videos/persist-talking-character-video";
import type { StockSearchSettings } from "@/lib/stock-video/types";
import type {
  VideoGenerationFullAiQualityId,
  VideoGenerationImageQualityId,
  VideoGenerationAvatarQualityId,
  VideoGenerationTalkingCharacterQualityId,
  VideoGenerationTalkingCharacterVoiceSource,
  VideoGenerationScene,
  VideoGenerationTranscript,
} from "@/lib/types/database";
import type { VideoScriptPack, VideoScriptScene } from "@/lib/video-script/types";
import type { VoiceStorySegment } from "@/lib/elevenlabs/story-director";

export type VideoGenerationMode =
  | "moving_ai"
  | "full_ai"
  | "stock"
  | "avatar"
  | "talking_character"
  | "gameplay";

export type VideoGenerationAspect = "9:16" | "16:9" | "1:1";
export type VideoWorkflowVideoResolution = "720p" | "1080p";
export type VideoWorkflowImageModelId =
  | "black-forest-labs/flux-schnell"
  | "black-forest-labs/flux-2-pro"
  | "black-forest-labs/flux-2-max";

export type VideoGenerationWorkflowPayload = {
  generationId: string;
  /**
   * Set by the workflow Worker's /start for instances created after the
   * capacity gates shipped; instances already running never gain new steps.
   */
  capacityGates?: boolean;
  narrationLocale?: string;
  voiceDeliveryStyle?: VoiceDeliveryStyle;
  userId: string;
  prompt: string;
  generationMode: VideoGenerationMode;
  durationSeconds: 30 | 60 | 90;
  scriptMode: boolean;
  videoStyle: string | null;
  imageQuality?: VideoGenerationImageQualityId | null;
  fullAiQuality?: VideoGenerationFullAiQualityId | null;
  stockSettings?: StockSearchSettings | null;
  avatarPresetId?: string | null;
  avatarQuality?: VideoGenerationAvatarQualityId | null;
  talkingCharacterQuality?: VideoGenerationTalkingCharacterQualityId | null;
  talkingCharacterVoiceSource?: VideoGenerationTalkingCharacterVoiceSource | null;
  gameplayGameId?: string | null;
  gameplayClipId?: string | null;
  elevenLabsVoiceId: string | null;
  musicTrackId: string | null;
  musicSettings?: MusicSettings | null;
  captionStyleId: string | null;
  captionSettings?: CaptionSettings | null;
  /** Stored selection: a concrete preset or "auto" (resolved at render). */
  transitionPreset?: TransitionSelectionId | null;
  transformPreset?: VisualTransformPresetId | null;
  aspect: VideoGenerationAspect;
  /** Fixed at insert; absent on payloads queued before pipeline v2 shipped. */
  pipelineVersion?: 1 | 2;
  transitionSound?: boolean;
  hookOverlay?: boolean;
  /** v2 UGC/3D: who speaks the take (Pruna's own voice or ElevenLabs audio). */
  voiceEngine?: "elevenlabs" | "pruna";
  prunaVoice?: string | null;
  prunaVoiceLanguage?: string | null;
  /** v2 Full AI: mix generated ambient sound under the narration. */
  sceneSound?: boolean;
  /** v2 3D: "story" = shot-based animated story; absent/"talking" = single take. */
  characterFormat?: import("@/lib/character-story/settings").CharacterFormat | null;
  /** v2 UGC: the creator presents this product (lib/ugc-product). Absent = no product. */
  product?: import("@/lib/ugc-product/types").WorkflowProductPayload | null;
};

export type VideoWorkflowStepCategory =
  | "script"
  | "voice"
  | "image"
  | "stock"
  | "render";

export type VideoWorkflowExecutorRequest =
  | { action: "prepare_edit"; payload: { generationId: string; script: VideoScriptPack } }
  | {
      action: "generate_script";
      payload: Pick<
        VideoGenerationWorkflowPayload,
        | "generationId"
        | "prompt"
        | "scriptMode"
        | "durationSeconds"
        | "videoStyle"
        | "generationMode"
      >;
    }
  | {
      action: "persist_script";
      payload: {
        generationId: string;
        script: VideoScriptPack;
        nextStep: "voicing" | "transcribing";
      };
    }
  | {
      action: "generate_voice";
      payload: {
        userId: string;
        generationId: string;
        text: string;
        /** Existing script beats used only to direct expressive full-story narration. */
        storySegments?: VoiceStorySegment[];
        elevenLabsVoiceId: string;
        audioFilename?: string;
        targetDurationSeconds?: number;
        maxDurationSeconds?: number;
        fitPresenterScene?: boolean;
        narrationLocale?: string;
        voiceDeliveryStyle?: VoiceDeliveryStyle;
      };
    }
  | { action: "persist_voice"; payload: { generationId: string; voice: VoiceoverStepResult } }
  | {
      action: "reconcile_narration_timing";
      payload: Parameters<typeof import("@/lib/video-script/reconcile-narration").reconcileNarrationTiming>[0];
    }
  | {
      action: "transcribe_voice";
      payload: { audioUrl: string; narrationLocale?: string };
    }
  | {
      action: "build_synthetic_transcript";
      payload: {
        script: VideoScriptPack;
        durationSeconds: 30 | 60 | 90;
      };
    }
  | {
      action: "persist_transcript";
      payload: {
        generationId: string;
        transcript: TranscriptionStepResult;
        nextStep: "music" | "imaging";
      };
    }
  | {
      action: "generate_music";
      payload: {
        userId: string;
        generationId: string;
        musicTrackId: string | null;
        musicSettings?: MusicSettings | null;
        title: string | null;
        videoPrompt: string;
        durationSeconds: number;
      };
    }
  | {
      action: "persist_music";
      payload: {
        generationId: string;
        music: BackgroundMusicStepResult | null;
      };
    }
  | {
      action: "generate_scene_image";
      payload: {
        userId: string;
        generationId: string;
        sceneIndex: number;
        prompt: string;
        promptMode?: "raw" | "styled" | "talking_character";
        videoStyle?: string | null;
        title?: string | null;
        aspect: VideoGenerationAspect;
        imageQuality?: VideoGenerationImageQualityId | null;
        imageModelId?: VideoWorkflowImageModelId;
        referenceImages?: string[];
        /** FLUX 2 output size for this image (AI Film v3 keyframes: "2 MP"); absent = unchanged default. */
        fluxResolution?: string;
        /** v2 3D single take: frame with room for closer crops. */
        singleTake?: boolean;
        /** v2 faceless: condition on the continuity character sheet. */
        pipelineVersion?: 1 | 2;
      };
    }
  | {
      action: "generate_presenter_take";
      /** UGC passes avatarPresetId (resolved by the executor); 3D passes imageUrl. */
      payload: Omit<Parameters<typeof import("@/lib/scene-videos/persist-presenter-take").generateAndPersistPresenterTake>[0], "imageUrl"> & {
        imageUrl?: string;
        avatarPresetId?: string | null;
        /** UGC product: how the creator handles the product, appended to the preset direction. */
        productClause?: string | null;
      };
    }
  | {
      /** UGC product: the creator-with-product first frame (FLUX 2 Max × 2 + judge + fallbacks). */
      action: "compose_product_frame";
      payload: Parameters<typeof import("@/lib/ugc-product/composite").composeProductFrame>[0];
    }
  | {
      /** UGC product: log-only product consistency check of the finished take. */
      action: "check_product_take";
      payload: Parameters<typeof import("@/lib/ugc-product/take-check").checkProductTake>[0];
    }
  | {
      /** UGC product: which 3D product shots to make (from the script's product beats). */
      action: "plan_product_shots";
      payload: Parameters<typeof import("@/lib/ugc-product/shot-video").planGenerationProductShots>[0];
    }
  | {
      /** UGC product: one 3D product shot (FLUX 2 Max still → Pro Reference 5s), or its card fallback. */
      action: "generate_product_shot";
      payload: Parameters<typeof import("@/lib/ugc-product/shot-video").generateAndPersistProductShot>[0];
    }
  | {
      action: "transcribe_presenter_take";
      payload: { takeUrl: string; languageCode?: string };
    }
  | {
      /** 3D Story: plan the shots and make one character sheet per character. */
      action: "prepare_story_plan";
      payload: { generationId: string; script: VideoScriptPack };
    }
  | {
      /** 3D Story: one speaking or action clip (Pro Reference, character sheets). */
      action: "generate_story_shot";
      payload: Parameters<typeof import("@/lib/character-story/shot-video").generateAndPersistStoryShot>[0];
    }
  | {
      /** AI Film: plan the film once (+ the recurring-subject sheet for reference-free films). */
      action: "prepare_ai_film";
      payload: { generationId: string };
    }
  | {
      /** AI Film: one shot with its own dialogue and sound (Pro / Pro Reference), audio-checked. */
      action: "generate_ai_film_video";
      payload: Parameters<typeof import("@/lib/ai-film/shot").generateAndPersistAiFilmShot>[0];
    }
  | {
      /** AI Clip: one model run streamed into R2. */
      action: "generate_ai_clip_video";
      payload: { userId: string; generationId: string };
    }
  | {
      /** AI Clip: store the clip as the row's scene; completes it unless a trim render follows. */
      action: "persist_ai_clip";
      payload: Parameters<typeof import("@/lib/ai-clip/generate").persistAiClip>[0];
    }
  | {
      action: "persist_images_start_videoing";
      payload: {
        generationId: string;
        script: VideoScriptPack;
        images: SceneImageResult[];
      };
    }
  | {
      action: "persist_images_start_rendering";
      payload: {
        generationId: string;
        script: VideoScriptPack;
        images: SceneImageResult[];
        videos: SceneVideoResult[];
      };
    }
  | {
      action: "generate_scene_video";
      payload: {
        minimumDurationSeconds?: number;
        userId: string;
        generationId: string;
        sceneIndex: number;
        imageUrl: string;
        prompt: string;
        videoPrompt?: string;
        videoStyle: string | null;
        durationSeconds: number;
        resolution: VideoWorkflowVideoResolution;
        /** Pipeline v2: clip position/count when one scene needs several clips. */
        partIndex?: number;
        partCount?: number;
        pipelineVersion?: 1 | 2;
        aspect?: VideoGenerationAspect;
      };
    }
  | {
      action: "find_stock_video";
      payload: {
        userId: string;
        generationId: string;
        scene: VideoScriptScene;
        title: string;
        originalPrompt: string;
        aspect: VideoGenerationAspect;
        targetDurationSeconds: number;
        excludeSourceIds: string[];
        providerOrder: Array<"pexels" | "pixabay">;
        partIndex?: number;
      };
    }
  | {
      action: "resolve_gameplay_video";
      payload: {
        gameplayClipId: string | null | undefined;
        durationSeconds: number;
        /** Pipeline v2: position in the chained clip list. */
        partIndex?: number;
      };
    }
  | {
      action: "persist_gameplay_video_start_rendering";
      payload: {
        generationId: string;
        script: VideoScriptPack;
        video: SceneVideoResult;
        parts?: SceneVideoResult[];
      };
    }
  | {
      action: "generate_avatar_video";
      payload: {
        userId: string;
        generationId: string;
        avatarPresetId: string | null | undefined;
        sceneIndex?: number;
        scene?: VideoScriptScene | null;
        sceneCount?: number | null;
        title?: string | null;
        userPrompt?: string | null;
        fullScript?: string | null;
        audioUrl: string;
        audioDurationSeconds: number | null;
        targetDurationSeconds: number;
        resolution: VideoWorkflowVideoResolution;
      };
    }
  | {
      action: "persist_avatar_video_start_rendering";
      payload: {
        generationId: string;
        script: VideoScriptPack;
        video: SceneVideoResult;
      };
    }
  | {
      action: "generate_talking_character_video";
      payload: {
        userId: string;
        generationId: string;
        sceneIndex?: number;
        image: SceneImageResult;
        prompt: string;
        script: VideoScriptPack;
        speechText?: string;
        voiceSource: TalkingCharacterVoiceSource;
        audioUrl: string | null;
        audioDurationSeconds?: number | null;
        targetDurationSeconds: number;
        resolution: VideoWorkflowVideoResolution;
      };
    }
  | {
      action: "transcribe_final_scene_videos";
      payload: { inputProps: MainVideoInputProps; languageCode?: string };
    }
  | {
      action: "persist_final_caption_transcript";
      payload: { generationId: string; transcript: TranscriptionStepResult };
    }
  | {
      action: "build_remotion_input";
      payload: {
        editDecisionList?: import("@/lib/remotion/edit-decisions").EditDecisionList;
        narrationLocale?: string;
        aspect: VideoGenerationAspect;
        title: string | null;
        voiceAudioUrl: string;
        scenes: VideoGenerationScene[];
        targetDurationSeconds: 30 | 60 | 90;
        transcript: VideoGenerationTranscript;
        musicTrackId: string | null;
        musicAudioUrl: string | null;
        musicSettings?: MusicSettings | null;
        captionStyleId: string | null;
        captionSettings?: CaptionSettings | null;
        transitionPreset?: VisualTransitionPresetId | null;
        transformPreset?: VisualTransformPresetId | null;
        preferSceneVideo?: boolean;
        syncSceneVideoToTarget?: boolean;
        loopSceneVideo?: boolean;
        sceneTimingMode?: "transcript" | "equal" | "scene_duration";
        pipelineVersion?: 1 | 2;
        fps?: number;
        hookText?: string | null;
        emphasisPhrases?: string[];
        transitionSound?: boolean;
        grade?: RenderGrade | null;
        transitionBetweenParts?: boolean;
        presenterTake?: boolean;
        sceneSound?: boolean;
        characterStory?: boolean;
        /** AI Film: clips' own audio, planned shot lengths, exact target length. */
        aiFilm?: boolean;
        /** AI Clip trim: exact output seconds (with aiFilm). */
        exactSeconds?: number;
        /** AI Film quality v2: natural length, trimmed lead-ins, ducked score. */
        aiFilmNatural?: boolean;
        /** AI Film quality v3 (C3): every clip in full; the end card overlays the final clip. */
        aiFilmFullClips?: boolean;
        /** AI Film quality v2 (A4): message cards and the end card. */
        aiFilmText?: { endCard?: string | null; messages?: Array<{ shotIndex: number; text: string }> } | null;
        /** UGC product video: the executor loads its shots/boxes/end card from this generation. */
        productGenerationId?: string;
      };
    }
  | {
      action: "trigger_render";
      payload: {
        inputProps: MainVideoInputProps;
        outName: string;
        /** With attempt, the render is recorded so a retried trigger reuses it. */
        generationId?: string;
        attempt?: number;
      };
    }
  | {
      action: "persist_render_handle";
      payload: {
        generationId: string;
        handle: LambdaRenderHandle;
      };
    }
  | {
      action: "wait_render";
      payload: { handle: LambdaRenderHandle };
    }
  | {
      action: "persist_complete";
      payload: {
        generationId: string;
        renderResult: LambdaRenderResult;
        durationSecs: number;
        /** AI Film quality v2 (A7): a product event sent after completion (never affects it). */
        qualityEvent?: { distinctId: string; properties: Record<string, string | number | boolean | null> };
      };
    }
  | {
      /** Capacity queue: the user's plan, for queue priority and per-user caps. */
      action: "get_capacity_profile";
      payload: { userId: string };
    }
  | {
      /** Capacity queue: show where a running generation waits (dashboard). */
      action: "set_queue_state";
      payload: {
        generationId: string;
        state: import("@/lib/types/database").VideoGenerationQueueState;
        queuedAt: string;
      };
    }
  | {
      action: "clear_queue_state";
      payload: { generationId: string };
    }
  | {
      action: "mark_failed";
      payload: {
        generationId: string;
        errorMessage: string;
      };
    };

export type VideoWorkflowExecutorResult =
  | { ok: true; data: unknown }
  | {
      ok: false;
      message: string;
      retriable: boolean;
    };

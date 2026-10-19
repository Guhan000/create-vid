import { chunkTranscriptWords } from "@/lib/captions/chunk-words";
import { buildMusicEnvelope } from "@/lib/music/ducking";
import { reconcileCaptionWords } from "@/lib/captions/reconcile";
import { captionLanguage } from "@/lib/captions/locale";
import {
  applyCaptionSettings,
  captionLayout,
  CAPTION_OFF_ID,
  getCaptionStyleById,
  normalizeCaptionSettings,
  type CaptionSettings,
} from "@/lib/captions/styles";
import {
  getMusicTrackById,
  normalizeMusicSettings,
  type MusicSettings,
} from "@/lib/music/catalog";
import { secondsToFrames, VIDEO_FPS } from "@/lib/remotion/composition-config";
import { contiguousFrameWindows } from "./frame-windows";
import { narrationSourceDuration } from "./narration-alignment";
import { inferStillMotion } from "./still-motion";
import { fitEditedClip, validateEditDecisionList, type EditDecisionList } from "./edit-decisions";
import {
  alignScenesToTranscript,
  type AlignedScene,
} from "@/lib/remotion/scene-alignment";
import {
  normalizeVisualTransitionPreset,
  type VisualTransitionPresetId,
} from "@/lib/remotion/transitions";
import {
  normalizeVisualTransformPreset,
  type VisualTransformPresetId,
} from "@/lib/remotion/transforms";
import type {
  RenderBackgroundMusic,
  MainVideoInputProps,
  RenderCaptionChunk,
  RenderScene,
  SceneAnimation,
} from "@/lib/remotion/types";
import type {
  VideoGenerationAspectId,
  VideoGenerationScene,
  VideoGenerationTranscript,
} from "@/lib/types/database";

const SCENE_ANIMATIONS: SceneAnimation[] = [
  "fadeIn",
  "zoomIn",
  "slideUp",
  "slideDown",
];

function pickSceneAnimation(index: number): SceneAnimation {
  return SCENE_ANIMATIONS[index % SCENE_ANIMATIONS.length];
}

export type BuildInputPropsInput = {
  editDecisionList?: EditDecisionList;
  narrationLocale?: string;
  aspect: VideoGenerationAspectId;
  title: string | null;
  voiceAudioUrl: string;
  scenes: VideoGenerationScene[];
  transcript: VideoGenerationTranscript;
  targetDurationSeconds: 30 | 60 | 90;
  captionStyleId: string | null;
  musicTrackId: string | null;
  musicAudioUrl: string | null;
  musicSettings?: Partial<MusicSettings> | null;
  captionSettings?: Partial<CaptionSettings> | null;
  transitionPreset?: VisualTransitionPresetId | null;
  transformPreset?: VisualTransformPresetId | null;
  preferSceneVideo?: boolean;
  syncSceneVideoToTarget?: boolean;
  loopSceneVideo?: boolean;
  sceneTimingMode?: "transcript" | "equal" | "scene_duration";
};

function resolveBackgroundMusic(
  musicTrackId: string | null,
  musicAudioUrl: string | null,
  musicSettings?: Partial<MusicSettings> | null,
): RenderBackgroundMusic | null {
  const track = getMusicTrackById(musicTrackId);
  if (!track || !musicAudioUrl) {
    return null;
  }
  const settings = normalizeMusicSettings(musicSettings);

  return {
    trackId: track.id,
    url: musicAudioUrl,
    volume: settings.volume,
  };
}

function transcriptDurationSeconds(transcript: VideoGenerationTranscript): number {
  return narrationSourceDuration(transcript);
}

function clampPlaybackRate(rate: number): number {
  if (!Number.isFinite(rate) || rate <= 0) {
    return 1;
  }
  return Math.max(0.25, Math.min(4, rate));
}

function scaleSeconds(value: number, scale: number, maxSeconds: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(maxSeconds, value * scale));
}

function fitVideoPlaybackRate(params: {
  videoDurationSeconds: number | null;
  sceneDurationSeconds: number;
  fallbackRate: number;
}): number {
  if (
    !params.videoDurationSeconds ||
    params.videoDurationSeconds <= 0 ||
    params.sceneDurationSeconds <= 0
  ) {
    return params.fallbackRate;
  }
  return clampPlaybackRate(params.videoDurationSeconds / params.sceneDurationSeconds);
}

/**
 * Stock footage is real-time video: play it at natural speed and let the
 * scene window trim the rest. Only slow it down when the clip is too short.
 */
function fitStockPlaybackRate(params: {
  videoDurationSeconds: number | null;
  sceneDurationSeconds: number;
}): number {
  return Math.min(1, fitVideoPlaybackRate({ ...params, fallbackRate: 1 }));
}

const STOCK_VIDEO_PROVIDERS = new Set(["pexels", "pixabay"]);

function alignScenesEqually(
  scenes: VideoGenerationScene[],
  totalSeconds: number,
): AlignedScene[] {
  const sorted = [...scenes].sort((a, b) => a.index - b.index);
  const segment = totalSeconds / Math.max(1, sorted.length);
  return sorted.map((scene, index) => ({
    index: scene.index,
    voiceover: scene.voiceover,
    imagePrompt: scene.imagePrompt,
    imageUrl: scene.image?.url ?? null,
    videoUrl: scene.video?.url ?? null,
    videoDurationSeconds:
      scene.video?.sourceDurationSeconds ?? scene.video?.durationSeconds ?? null,
    videoMuted: scene.video?.muted ?? true,
    startSec: segment * index,
    endSec: index === sorted.length - 1 ? totalSeconds : segment * (index + 1),
  }));
}

function alignScenesToSceneDurations(
  scenes: VideoGenerationScene[],
  totalSeconds: number,
): AlignedScene[] {
  const sorted = [...scenes].sort((a, b) => a.index - b.index);
  const fallbackSegment = totalSeconds / Math.max(1, sorted.length);
  const rawDurations = sorted.map((scene) => {
    const duration =
      scene.video?.sourceDurationSeconds ??
      scene.video?.durationSeconds ??
      fallbackSegment;
    return Number.isFinite(duration) && duration > 0 ? duration : fallbackSegment;
  });
  const rawTotal =
    rawDurations.reduce((sum, duration) => sum + duration, 0) || totalSeconds;
  const scale = totalSeconds / rawTotal;
  let cursor = 0;

  return sorted.map((scene, index) => {
    const startSec = cursor;
    const endSec =
      index === sorted.length - 1
        ? totalSeconds
        : Math.min(totalSeconds, cursor + rawDurations[index] * scale);
    cursor = endSec;
    return {
      index: scene.index,
      voiceover: scene.voiceover,
      imagePrompt: scene.imagePrompt,
      imageUrl: scene.image?.url ?? null,
      videoUrl: scene.video?.url ?? null,
      videoDurationSeconds:
        scene.video?.sourceDurationSeconds ?? scene.video?.durationSeconds ?? null,
      videoMuted: scene.video?.muted ?? true,
      startSec,
      endSec: Math.max(startSec + 0.1, endSec),
    };
  });
}

/**
 * Pure orchestrator that turns the persisted generation data into a ready-to-
 * render Remotion input payload. Runs in the Inngest function (server side)
 * just before triggering the Lambda render.
 */
export function buildMainVideoInputProps(
  input: BuildInputPropsInput,
): MainVideoInputProps {
  const edits = input.editDecisionList;
  if (edits) validateEditDecisionList(edits, input.scenes.map((s) => s.index), transcriptDurationSeconds(input.transcript));
  // Edit decisions are stored in source-audio frames; the finished video still
  // has the user's selected runtime, even when TTS is slightly longer/shorter.
  const totalSec = input.targetDurationSeconds;
  const usesFixedSceneTiming =
    input.sceneTimingMode === "equal" ||
    input.sceneTimingMode === "scene_duration";
  const aligned = edits ? input.scenes.map((scene, i) => ({
    index: scene.index, voiceover: scene.voiceover, imagePrompt: scene.imagePrompt,
    imageUrl: scene.image?.url ?? null, videoUrl: scene.video?.url ?? null,
    videoDurationSeconds: scene.video?.sourceDurationSeconds ?? scene.video?.durationSeconds ?? null,
    videoMuted: true, startSec: edits.shots[i].startFrame / VIDEO_FPS, endSec: edits.shots[i].endFrame / VIDEO_FPS,
  })) : input.sceneTimingMode === "equal"
      ? alignScenesEqually(input.scenes, totalSec)
      : input.sceneTimingMode === "scene_duration"
        ? alignScenesToSceneDurations(input.scenes, totalSec)
      : alignScenesToTranscript(input.scenes, {
          ...input.transcript,
          audioDurationSecs: transcriptDurationSeconds(input.transcript) || totalSec,
        });
  const sourceDurationSec = usesFixedSceneTiming
    ? totalSec
    : edits
      ? edits.sourceDurationSeconds
    : Math.max(
        0.1,
        transcriptDurationSeconds(input.transcript) ||
          aligned[aligned.length - 1]?.endSec ||
          totalSec,
      );
  const timingScale = usesFixedSceneTiming ? 1 : totalSec / sourceDurationSec;
  const voicePlaybackRate = input.voiceAudioUrl
    ? clampPlaybackRate(sourceDurationSec / totalSec)
    : 1;
  const durationInFrames = secondsToFrames(totalSec);
  if (!Number.isFinite(durationInFrames) || durationInFrames < 1) {
    throw new Error(`Invalid render duration (${String(input.targetDurationSeconds)}s).`);
  }

  const stockSceneIndexes = new Set(input.scenes
    .filter((scene) => STOCK_VIDEO_PROVIDERS.has(scene.video?.provider ?? ""))
    .map((scene) => scene.index));
  const renderableAlignedScenes = aligned.filter((s) =>
    Boolean(input.preferSceneVideo ? s.videoUrl : s.imageUrl),
  );
  // Neighbours may stretch over one missing asset, but a video with no
  // visuals at all would render as black frames under the narration.
  if (!input.preferSceneVideo && aligned.length && !renderableAlignedScenes.length) {
    throw new Error("No scene has a rendered image or video; regenerate the visuals.");
  }
  if (edits && renderableAlignedScenes.length !== edits.shots.length) throw new Error("An edited shot is missing its asset; replacement is required.");
  const windows = contiguousFrameWindows(renderableAlignedScenes.map((scene) =>
    scaleSeconds(scene.endSec, timingScale, totalSec)), durationInFrames, VIDEO_FPS);

  const renderScenes: RenderScene[] = renderableAlignedScenes
    .map((s, i) => {
      const { startFrame, endFrame } = windows[i];
      const sceneDurationSeconds = (endFrame - startFrame) / VIDEO_FPS;
      const videoPlaybackRate = input.loopSceneVideo
        ? 1
        : input.syncSceneVideoToTarget
        ? voicePlaybackRate
        : input.preferSceneVideo
          ? stockSceneIndexes.has(s.index)
            ? fitStockPlaybackRate({
                videoDurationSeconds: s.videoDurationSeconds,
                sceneDurationSeconds,
              })
            : fitVideoPlaybackRate({
                videoDurationSeconds: s.videoDurationSeconds,
                sceneDurationSeconds,
                fallbackRate: 1,
              })
          : 1;
      const edit = edits?.shots[i];
      const clip = edit && input.preferSceneVideo ? fitEditedClip(s.videoDurationSeconds ?? 0,
        endFrame - startFrame + edit.transition.frames) : null;
      return {
        ...(edit ? { editTransition: edit.transition,
          directedMotion: { ...inferStillMotion(edit.motion), focalPoint: input.scenes[i].image?.qualityReview?.focalPoint ?? edit.focalPoint,
            intensity: edit.motionIntensity, focalSource: "provided" as const },
          ...(clip ? { videoPlayFrames: clip.playFrames, videoHoldFrames: clip.holdFrames } : {}) } : {}),
        ...(!edit && !input.preferSceneVideo && process.env.VIDEO_DIRECTED_STILL_MOTION_ENABLED === "true"
          ? { directedMotion: inferStillMotion(s.imagePrompt, input.transformPreset) } : {}),
        index: s.index,
        sourceType: input.preferSceneVideo ? "video" : "image",
        imageUrl: s.imageUrl ?? "",
        videoUrl: s.videoUrl,
        videoDurationSeconds: s.videoDurationSeconds,
        videoPlaybackRate: clip?.rate ?? videoPlaybackRate,
        videoMuted: s.videoMuted,
        videoShouldLoop: Boolean(input.loopSceneVideo),
        transformPreset: input.preferSceneVideo
          ? null
          : normalizeVisualTransformPreset(input.transformPreset),
        startFrame,
        endFrame,
        animation: pickSceneAnimation(i),
      };
    });

  if (input.preferSceneVideo) {
    const missingVideoScenes = aligned
      .filter((scene) => !scene.videoUrl)
      .map((scene) => scene.index);
    if (missingVideoScenes.length > 0) {
      throw new Error(
        `Scene-video render is missing video clips for scene(s): ${missingVideoScenes.join(", ")}.`,
      );
    }
  }

  const captionStyle = getCaptionStyleById(input.captionStyleId ?? CAPTION_OFF_ID);
  const resolvedStyle = captionStyle ?? getCaptionStyleById(CAPTION_OFF_ID)!;
  const backgroundMusic = resolveBackgroundMusic(
    input.musicTrackId,
    input.musicAudioUrl,
    input.musicSettings,
  );
  const normalizedCaptionSettings = normalizeCaptionSettings(input.captionSettings);
  const renderCaptionStyle = applyCaptionSettings(resolvedStyle.render, normalizedCaptionSettings);
  const captionMetrics = captionLayout(input.aspect, normalizedCaptionSettings.size);

  if (backgroundMusic && process.env.VIDEO_MUSIC_DUCKING_ENABLED === "true") {
    const track = getMusicTrackById(input.musicTrackId);
    backgroundMusic.envelope = buildMusicEnvelope(input.transcript.words, VIDEO_FPS, timingScale,
      track?.intensity === "high" || Boolean(track?.tags.some((tag) => /bass|808|trap/.test(tag))));
  }
  const captionLocale = process.env.VIDEO_MULTILINGUAL_CAPTIONS_ENABLED === "true"
    ? input.narrationLocale ?? input.transcript.languageCode
    : input.narrationLocale && captionLanguage(input.narrationLocale) !== "en"
      ? input.narrationLocale
      : undefined;
  const captionWords = captionLocale ? reconcileCaptionWords(input.transcript.words,
    [...input.scenes].sort((a, b) => a.index - b.index).map((scene) => scene.voiceover).join(" "), captionLocale) : input.transcript.words;
  const chunks: RenderCaptionChunk[] =
    resolvedStyle.id === "off"
      ? []
      : chunkTranscriptWords(captionWords, {
          maxWordsPerChunk: resolvedStyle.render.maxWordsPerChunk,
          locale: captionLocale,
          maxTextUnits: Math.floor(captionMetrics.laneWidthPx * 2 / captionMetrics.fontSizePx),
        }).map((chunk) => ({
          text: chunk.text,
          startFrame: secondsToFrames(
            scaleSeconds(chunk.startSec, timingScale, totalSec),
          ),
          endFrame: secondsToFrames(
            Math.min(
              totalSec,
              Math.max(
                scaleSeconds(chunk.startSec, timingScale, totalSec) + 0.1,
                scaleSeconds(chunk.endSec, timingScale, totalSec),
              ),
            ),
          ),
          words: chunk.words.map((w) => {
            const startFrame = secondsToFrames(scaleSeconds(w.startSec, timingScale, totalSec));
            const endFrame = secondsToFrames(
              Math.min(
                totalSec,
                Math.max(
                  scaleSeconds(w.startSec, timingScale, totalSec) + 0.03,
                  scaleSeconds(w.endSec, timingScale, totalSec),
                ),
              ),
            );
            // A very short word must still own at least one frame, or it is
            // never highlighted.
            return {
              text: w.text,
              startFrame,
              endFrame: Math.min(durationInFrames, Math.max(endFrame, startFrame + 1)),
            };
          }),
        }));

  return {
    aspect: input.aspect,
    fps: VIDEO_FPS,
    durationInFrames,
    voiceAudioUrl: input.voiceAudioUrl,
    voicePlaybackRate,
    backgroundMusic,
    transitionPreset: normalizeVisualTransitionPreset(input.transitionPreset),
    transformPreset: input.preferSceneVideo
      ? null
      : normalizeVisualTransformPreset(input.transformPreset),
    title: input.title,
    scenes: renderScenes,
    captions: {
      ...(captionLocale ? { locale: captionLocale } : {}),
      styleId: resolvedStyle.id,
      size: normalizedCaptionSettings.size,
      render: renderCaptionStyle,
      chunks,
    },
  };
}

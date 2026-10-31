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
  RenderGrade,
  RenderScene,
  RenderSceneTransition,
  SceneAnimation,
} from "@/lib/remotion/types";
import {
  emphasisPunchFrames,
  findEmphasisWordGroups,
  hookOverlayText,
  sceneTransitionAt,
  transitionSoundEffects,
} from "@/lib/remotion/v2-effects";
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
  /** 2 = quality pipeline. Everything below only applies to v2. */
  pipelineVersion?: 1 | 2;
  /** Composition frame rate (v2 renders Pruna modes at 24fps). */
  fps?: number;
  /** Opening hook card text (already chosen by the pipeline), or null. */
  hookText?: string | null;
  /** Production-plan emphasis phrases for punch-ins and keyword captions. */
  emphasisPhrases?: string[];
  /** Transition sound effects toggle (row `transition_sound`). */
  transitionSound?: boolean;
  grade?: RenderGrade | null;
};

const HOOK_SECONDS = 2.2;
const MUSIC_FADE_IN_SECONDS = 0.5;
const MUSIC_FADE_OUT_SECONDS = 1.5;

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
  const v2 = input.pipelineVersion === 2;
  // v1 always rendered at 30fps; keep it byte-for-byte identical.
  const fps = v2 && input.fps && Number.isFinite(input.fps) && input.fps > 0 ? input.fps : VIDEO_FPS;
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
    videoMuted: true, startSec: edits.shots[i].startFrame / edits.fps, endSec: edits.shots[i].endFrame / edits.fps,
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
  const durationInFrames = secondsToFrames(totalSec, fps);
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
    scaleSeconds(scene.endSec, timingScale, totalSec)), durationInFrames, fps);

  // v2: paired transitions centred on each cut. Scenes keep contiguous
  // [startFrame, endFrame) windows (preflight + audio sync rely on that); only
  // their rendered layers overlap by half a transition on each side.
  const transitionsIn: (RenderSceneTransition | null)[] = renderableAlignedScenes.map((s, i) => {
    if (!v2 || i === 0) return null;
    const previous = renderableAlignedScenes[i - 1];
    const carriesAudio = Boolean(input.preferSceneVideo)
      && (s.videoMuted === false || previous.videoMuted === false);
    const shot = edits?.shots[i];
    const previousShot = edits?.shots[i - 1];
    const hardCut = Boolean(shot && previousShot && shot.beatIndex === previousShot.beatIndex
      && (shot.transition.kind === "cut" || shot.transition.kind === "match_cut"));
    return sceneTransitionAt(input.transitionPreset ?? null, {
      startFrame: windows[i].startFrame,
      previousSceneFrames: windows[i - 1].endFrame - windows[i - 1].startFrame,
      nextSceneFrames: windows[i].endFrame - windows[i].startFrame,
      carriesAudio,
      hardCut,
    }, fps);
  });
  const renderedFrames = (i: number) => {
    const window = windows[i].endFrame - windows[i].startFrame;
    if (!v2) return window;
    const into = transitionsIn[i]?.frames ?? 0;
    const out = transitionsIn[i + 1]?.frames ?? 0;
    return window + into / 2 + out / 2;
  };

  const renderScenes: RenderScene[] = renderableAlignedScenes
    .map((s, i) => {
      const { startFrame, endFrame } = windows[i];
      const sceneDurationSeconds = (v2 ? renderedFrames(i) : endFrame - startFrame) / fps;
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
        v2 ? renderedFrames(i) : endFrame - startFrame + edit.transition.frames, fps) : null;
      return {
        ...(edit ? { ...(v2 ? {} : { editTransition: edit.transition }),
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
        ...(v2 ? { transitionIn: transitionsIn[i] } : {}),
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
    backgroundMusic.envelope = buildMusicEnvelope(input.transcript.words, fps, timingScale,
      track?.intensity === "high" || Boolean(track?.tags.some((tag) => /bass|808|trap/.test(tag))));
  }
  const captionLocale = process.env.VIDEO_MULTILINGUAL_CAPTIONS_ENABLED === "true"
    ? input.narrationLocale ?? input.transcript.languageCode
    : input.narrationLocale && captionLanguage(input.narrationLocale) !== "en"
      ? input.narrationLocale
      : undefined;
  const captionWords = captionLocale ? reconcileCaptionWords(input.transcript.words,
    [...input.scenes].sort((a, b) => a.index - b.index).map((scene) => scene.voiceover).join(" "), captionLocale) : input.transcript.words;
  // v2 emphasis: production-plan phrases matched against the spoken words.
  const emphasisGroups = v2 && input.emphasisPhrases?.length
    ? findEmphasisWordGroups(input.transcript.words, input.emphasisPhrases)
    : [];
  const emphasisStarts = new Set(emphasisGroups.flat()
    .map((index) => Math.round((input.transcript.words[index]?.start ?? -1) * 100)));
  const isEmphasisWord = (startSec: number) => emphasisStarts.has(Math.round(startSec * 100));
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
            fps,
          ),
          endFrame: secondsToFrames(
            Math.min(
              totalSec,
              Math.max(
                scaleSeconds(chunk.startSec, timingScale, totalSec) + 0.1,
                scaleSeconds(chunk.endSec, timingScale, totalSec),
              ),
            ),
            fps,
          ),
          words: chunk.words.map((w) => {
            const startFrame = secondsToFrames(scaleSeconds(w.startSec, timingScale, totalSec), fps);
            const endFrame = secondsToFrames(
              Math.min(
                totalSec,
                Math.max(
                  scaleSeconds(w.startSec, timingScale, totalSec) + 0.03,
                  scaleSeconds(w.endSec, timingScale, totalSec),
                ),
              ),
              fps,
            );
            // A very short word must still own at least one frame, or it is
            // never highlighted.
            return {
              text: w.text,
              startFrame,
              endFrame: Math.min(durationInFrames, Math.max(endFrame, startFrame + 1)),
              ...(emphasisStarts.size && isEmphasisWord(w.startSec) ? { emphasis: true } : {}),
            };
          }),
        }));

  const v2Extras: Partial<MainVideoInputProps> = {};
  if (v2) {
    const cutFrames = renderScenes.slice(1).map((scene) => scene.startFrame);
    const punchFrames = emphasisPunchFrames({
      words: input.transcript.words,
      groups: emphasisGroups,
      fps,
      timingScale,
      durationInFrames,
      cutFrames,
    });
    for (const scene of renderScenes) {
      const frames = punchFrames.filter((frame) => frame >= scene.startFrame && frame < scene.endFrame);
      if (frames.length) scene.emphasisFrames = frames;
    }
    const hookText = hookOverlayText(input.hookText);
    v2Extras.pipelineVersion = 2;
    v2Extras.hook = hookText
      ? { text: hookText, endFrame: Math.min(durationInFrames, Math.round(HOOK_SECONDS * fps)) }
      : null;
    v2Extras.soundEffects = transitionSoundEffects({
      transitions: renderScenes.flatMap((scene) => scene.transitionIn
        ? [{ startFrame: scene.startFrame, transition: scene.transitionIn }] : []),
      fps,
      durationInFrames,
      enabled: input.transitionSound !== false,
    });
    v2Extras.grade = input.grade ?? null;
    v2Extras.musicFade = backgroundMusic && !backgroundMusic.envelope
      ? {
          inFrames: Math.round(MUSIC_FADE_IN_SECONDS * fps),
          outFrames: Math.round(MUSIC_FADE_OUT_SECONDS * fps),
        }
      : null;
  }

  return {
    ...v2Extras,
    aspect: input.aspect,
    fps,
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

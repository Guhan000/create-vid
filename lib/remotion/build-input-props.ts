import { chunkTranscriptWords } from "@/lib/captions/chunk-words";
import { buildMusicEnvelope } from "@/lib/music/ducking";
import { reconcileCaptionWords } from "@/lib/captions/reconcile";
import { captionLanguage } from "@/lib/captions/locale";
import {
  applyCaptionSettings,
  applyCaptionSettingsV2,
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
import { keepInFrameBox, planProductCutaways, reframeKeeping, spliceCutaways, type ProductRenderInput } from "./product-edit";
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
  RenderTextCard,
  SceneAnimation,
} from "@/lib/remotion/types";
import { leadingSilenceTrimSeconds, naturalOutputSeconds, shiftTranscript } from "@/lib/video-workflow/natural-timing";
import type { AlignedScene as TimedScene } from "@/lib/remotion/scene-alignment";
import {
  emphasisPunchFrames,
  findEmphasisWordGroups,
  hookOverlayText,
  presetFramesAt,
  presenterShots,
  AMBIENT_SCENE_VOLUME,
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

/** UGC product end card length (overlaid on the take's last line). */
export const PRODUCT_END_CARD_SECONDS = 2.5;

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
  /** v2: also transition between a scene's chained clips (gameplay joins). */
  transitionBetweenParts?: boolean;
  /**
   * v2 UGC/3D: the single scene is one continuous presenter take. It is cut
   * into reframed shots and its own audio becomes the voice track.
   */
  presenterTake?: boolean;
  /** v2 UGC with a product (presenter take only): reframes, cutaways, end card. */
  product?: ProductRenderInput | null;
  /**
   * v2 3D Story: speaking clips lip-sync to narration slices cut at exact
   * timeline positions, so the narration is never trimmed or shifted.
   */
  characterStory?: boolean;
  /** v2: mix generated clips' ambient sound under the narration (default on). */
  sceneSound?: boolean;
  /**
   * AI Film: no narration; every shot plays its own dialogue and sound for
   * exactly its planned whole seconds (the clips' ~0.3s extra tail is cut), so
   * the film is exactly the target length.
   */
  aiFilm?: boolean;
  /**
   * With `aiFilm`: an exact output length other than 30/60/90 (AI Clip trims
   * a clip generated at the model's minimum down to the picked 1-15s).
   */
  exactSeconds?: number;
  /**
   * AI Film quality v2 (with `aiFilm`): natural length.
   * - Dialogue clips play only their `playWindow`, so the silent lead-in is cut.
   * - Other clips play their planned seconds.
   * - The film is the sum, never padded to the target.
   * - Clip audio fades briefly at cuts, and the score ducks under each line.
   * Absent: the exact-length AI Film render, unchanged.
   */
  aiFilmNatural?: boolean;
  /**
   * AI Film quality v2 (A4, with `aiFilmNatural`): text the film needs read.
   * - Message cards sit over their shot.
   * - An end card holds the last frame, dimmed, for a few seconds under the
   *   closing text (never a black screen).
   */
  aiFilmText?: {
    endCard?: string | null;
    messages?: Array<{ shotIndex: number; text: string }>;
  } | null;
  /**
   * AI Film quality v3 (C3, with `aiFilm`): every clip plays its full returned
   * length, with no trims and no freeze. The film is the sum of the clips (the
   * planned length plus the model's small tail). Short audio fades at cuts.
   * Message cards over their shot, and the end card as an overlay on the final
   * clip's last seconds (`aiFilmText`). Absent: unchanged.
   */
  aiFilmFullClips?: boolean;
};

const HOOK_SECONDS = 2.2;
/** AI Film v2: audio fade at each cut (no clicks, no hard jumps between shots). */
const AI_FILM_AUDIO_FADE_SECONDS = 0.12;
/** AI Film v2: share of the score kept under a line (it ducks while someone speaks). */
const AI_FILM_MUSIC_SPEECH_GAIN = 0.35;
/** AI Film v2 (A4): the last frame holds this long under the end card. */
export const AI_FILM_END_CARD_SECONDS = 2.5;
const AI_FILM_CARD_TEXT_MAX = 120;

function cardText(value: string | null | undefined): string {
  return (value ?? "").replace(/[ \t]+/g, " ").trim().slice(0, AI_FILM_CARD_TEXT_MAX);
}

/** Seconds the film's last frame holds under its end card (0 without one, and for every other render). */
function aiFilmEndHoldSeconds(input: BuildInputPropsInput): number {
  return input.aiFilm && input.aiFilmNatural && cardText(input.aiFilmText?.endCard) ? AI_FILM_END_CARD_SECONDS : 0;
}

/**
 * AI Film scenes that show their keyframe because the clip was blocked
 * (persisted with no video, an image and `stillSeconds`). Empty elsewhere.
 */
export function aiFilmStillSceneIndexes(input: Pick<BuildInputPropsInput, "aiFilm" | "scenes">): Set<number> {
  if (!input.aiFilm) return new Set();
  return new Set(input.scenes
    .filter((scene) => !scene.video?.url && Boolean(scene.image?.url) && isPositiveSeconds(scene.stillSeconds))
    .map((scene) => scene.index));
}

function isPositiveSeconds(value: number | undefined | null): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/** Seconds one shot plays in a v3 AI Film: the whole clip Replicate returned (planned seconds when unknown). */
export function aiFilmFullClipSeconds(scene: Pick<VideoGenerationScene, "video" | "stillSeconds">): number {
  const video = scene.video;
  if (!video && isPositiveSeconds(scene.stillSeconds)) return scene.stillSeconds;
  const source = video?.sourceDurationSeconds;
  if (source && Number.isFinite(source) && source > 0) return source;
  const planned = video?.durationSeconds;
  return planned && Number.isFinite(planned) && planned > 0 ? planned : 5;
}

/** v3 end card: overlay on the final clip's last seconds (no hold, no added time). */
export const AI_FILM_END_CARD_OVERLAY_SECONDS = 2.5;

/** Seconds one shot plays in a natural (quality v2) AI Film. */
export function aiFilmNaturalSeconds(scene: Pick<VideoGenerationScene, "video" | "stillSeconds">): number {
  const video = scene.video;
  if (!video && isPositiveSeconds(scene.stillSeconds)) return scene.stillSeconds;
  const window = video?.playWindow;
  if (window && Number.isFinite(window.startSec) && Number.isFinite(window.endSec) && window.endSec > window.startSec) {
    return window.endSec - window.startSec;
  }
  const planned = video?.durationSeconds ?? 0;
  const source = video?.sourceDurationSeconds;
  const seconds = source && source > 0 && planned > 0 ? Math.min(planned, source) : planned || source || 0;
  return seconds > 0 ? seconds : 5;
}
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
  /** AI Film: windows follow the planned shot lengths, not the returned clips. */
  plannedLengths = false,
  /** AI Film quality v2: windows follow each shot's natural play length. */
  naturalLengths = false,
  /** AI Film quality v2: the last shot also holds its final frame this long (end card). */
  endHoldSeconds = 0,
  /** AI Film quality v3: windows are each clip's full returned length. */
  fullLengths = false,
): AlignedScene[] {
  const sorted = [...scenes].sort((a, b) => a.index - b.index);
  const fallbackSegment = totalSeconds / Math.max(1, sorted.length);
  const rawDurations = sorted.map((scene, i) => {
    if (fullLengths) return aiFilmFullClipSeconds(scene);
    if (naturalLengths) return aiFilmNaturalSeconds(scene) + (i === sorted.length - 1 ? endHoldSeconds : 0);
    const duration = plannedLengths
      ? scene.video?.durationSeconds ?? scene.stillSeconds ?? fallbackSegment
      : scene.video?.sourceDurationSeconds ??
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
 * v2 render length. Narrated modes end at the last spoken word plus a short
 * hold; presenter modes (audio inside the clips) run for their clips' length.
 */
function naturalRenderSeconds(input: BuildInputPropsInput): number {
  if (input.aiFilm) {
    if (input.aiFilmFullClips) {
      // v3: every clip in full; the film is their sum (the planned length + the model's tail).
      const total = input.scenes.reduce((sum, scene) => sum + aiFilmFullClipSeconds(scene), 0);
      return Math.round(total * 100) / 100;
    }
    if (input.aiFilmNatural) {
      // Natural length: the sum of what each shot plays (never padded), plus the end-card hold.
      const total = input.scenes.reduce((sum, scene) => sum + aiFilmNaturalSeconds(scene), 0) + aiFilmEndHoldSeconds(input);
      return Math.round(total * 100) / 100;
    }
    return input.exactSeconds && Number.isFinite(input.exactSeconds) && input.exactSeconds > 0
      ? input.exactSeconds : input.targetDurationSeconds;
  }
  if (input.sceneTimingMode === "equal" || input.sceneTimingMode === "scene_duration") {
    const seconds = input.scenes.flatMap((scene) => scene.video
      ? [scene.video, ...(scene.videoParts ?? [])].map((clip) => clip.sourceDurationSeconds ?? clip.durationSeconds)
      : []);
    if (seconds.length && seconds.every((value) => Number.isFinite(value) && value > 0)) {
      return seconds.reduce((sum, value) => sum + value, 0);
    }
    return input.targetDurationSeconds;
  }
  return naturalOutputSeconds(input.transcript, input.targetDurationSeconds);
}

/** Slowest a v2 clip may play before it holds its last frame instead. */
const MIN_NATURAL_PLAYBACK_RATE = 0.9;

/**
 * v2 clip fit: real-time playback trimmed by the window. A slightly short clip
 * plays down to 0.9×; anything shorter plays at 0.9× and holds its final frame
 * (the clip planners size clips so this is a rare fallback, never 0.25× slow-mo).
 */
export function fitNaturalClip(
  clipSeconds: number | null | undefined,
  frames: number,
  fps: number,
): { rate: number; playFrames?: number; holdFrames?: number } {
  if (!clipSeconds || !Number.isFinite(clipSeconds) || clipSeconds <= 0 || frames <= 0) return { rate: 1 };
  const needed = frames / fps;
  if (clipSeconds >= needed - 0.5 / fps) return { rate: 1 };
  const rate = clipSeconds / needed;
  if (rate >= MIN_NATURAL_PLAYBACK_RATE) return { rate: Math.round(rate * 10_000) / 10_000 };
  const playFrames = Math.max(1, Math.min(frames - 1, Math.floor((clipSeconds / MIN_NATURAL_PLAYBACK_RATE) * fps + 1e-6)));
  return { rate: MIN_NATURAL_PLAYBACK_RATE, playFrames, holdFrames: frames - playFrames };
}

/** 3D Story speaking clip: always 1×, frozen through the lead-in, held if short. */
export function fitLipSyncClip(
  clipSeconds: number | null | undefined,
  frames: number,
  leadFrames: number,
  fps: number,
): { rate: number; playFrames?: number; holdFrames?: number } {
  if (!clipSeconds || !Number.isFinite(clipSeconds) || clipSeconds <= 0 || frames <= 0) return { rate: 1 };
  const playFrames = Math.floor(leadFrames + clipSeconds * fps + 1e-6);
  return playFrames >= frames ? { rate: 1 } : { rate: 1, playFrames: Math.max(1, playFrames), holdFrames: frames - Math.max(1, playFrames) };
}

type V2Segment = {
  scene: TimedScene;
  sceneOrdinal: number;
  part: number;
  startFrame: number;
  endFrame: number;
  clipSeconds: number | null;
  videoUrl: string | null;
  muted: boolean;
  ambient?: boolean;
  continuousTake?: boolean;
  reframe?: { scale: number; focalX: number; focalY: number };
  /** 3D Story speaking clip: 1× playback anchored to its window (lip sync). */
  lipSync?: boolean;
  /** AI Film v2: seconds of the clip skipped at its start (silent lead-in). */
  trimStartSec?: number;
  /** UGC product: a 3D product shot ("clip") or the 2.5D product card over the take. */
  productCut?: "clip" | "card";
};

/**
 * v2 scenes: each scene window is split across its clips (a long scene's
 * extra shots, a second stock clip, chained gameplay), transitions are paired
 * and centred on cuts, and clips play in real time.
 */
function buildV2RenderScenes(args: {
  input: BuildInputPropsInput;
  aligned: TimedScene[];
  windows: { startFrame: number; endFrame: number }[];
  fps: number;
  edits?: EditDecisionList;
}): RenderScene[] {
  const { input, aligned, windows, fps, edits } = args;
  const persistedByIndex = new Map(input.scenes.map((scene) => [scene.index, scene]));
  const stillScenes = aiFilmStillSceneIndexes(input);
  const minPartFrames = Math.round(fps * 0.5);
  // A join with a transition overlaps half of it into the outgoing clip; end
  // that clip early by the same amount so it still plays at 1×.
  const joinPreset = input.transitionBetweenParts ? input.transitionPreset ?? null : null;
  const partReserve = joinPreset && joinPreset !== "off" ? Math.ceil(presetFramesAt(joinPreset, fps) / 2) : 0;
  const segments: V2Segment[] = [];
  const takeScene = input.presenterTake && aligned.length === 1 ? persistedByIndex.get(aligned[0].index) : undefined;
  if (takeScene?.video && input.product) {
    // UGC product: crops keep face + product in frame; product shots cut in
    // over the take's picture while its voice keeps playing.
    const keep = keepInFrameBox(input.product);
    const shots = presenterShots({ words: input.transcript.words, totalFrames: windows[0].endFrame, fps })
      .map((shot) => (keep ? { ...shot, reframe: reframeKeeping(keep, shot.reframe.scale) } : shot));
    const cutaways = planProductCutaways({ product: input.product, words: input.transcript.words, totalFrames: windows[0].endFrame, fps });
    for (const [part, piece] of spliceCutaways(shots, cutaways, minPartFrames).entries()) {
      segments.push(piece.kind === "take"
        ? { scene: aligned[0], sceneOrdinal: 0, part, startFrame: piece.startFrame, endFrame: piece.endFrame,
            clipSeconds: null, videoUrl: takeScene.video.url, muted: true, continuousTake: true, reframe: piece.reframe }
        : { scene: aligned[0], sceneOrdinal: 0, part, startFrame: piece.startFrame, endFrame: piece.endFrame,
            clipSeconds: piece.clipSeconds, videoUrl: piece.videoUrl, muted: true, productCut: piece.card ? "card" : "clip" });
    }
  } else if (takeScene?.video) {
    // One continuous take, cut into camera shots; its audio is the voice track.
    for (const [part, shot] of presenterShots({
      words: input.transcript.words, totalFrames: windows[0].endFrame, fps,
    }).entries()) {
      segments.push({ scene: aligned[0], sceneOrdinal: 0, part, startFrame: shot.startFrame, endFrame: shot.endFrame,
        clipSeconds: null, videoUrl: takeScene.video.url, muted: true, continuousTake: true, reframe: shot.reframe });
    }
  }
  if (!segments.length) aligned.forEach((scene, i) => {
    const { startFrame, endFrame } = windows[i];
    const persisted = persistedByIndex.get(scene.index);
    const clips = input.preferSceneVideo && persisted?.video
      ? [persisted.video, ...(persisted.videoParts ?? [])] : [];
    if (clips.length <= 1) {
      // AI Film v2: a dialogue clip starts at its play window (lead-in cut).
      const trimStartSec = input.aiFilm && input.aiFilmNatural ? persisted?.video?.playWindow?.startSec ?? 0 : 0;
      segments.push({ scene, sceneOrdinal: i, part: 0, startFrame, endFrame,
        clipSeconds: trimStartSec > 0 && scene.videoDurationSeconds
          ? Math.max(0.1, scene.videoDurationSeconds - trimStartSec) : scene.videoDurationSeconds,
        videoUrl: scene.videoUrl, muted: scene.videoMuted,
        ambient: Boolean(persisted?.video?.ambientAudio),
        ...(trimStartSec > 0 ? { trimStartSec } : {}),
        ...(input.preferSceneVideo && persisted?.video?.windowSeconds ? { lipSync: true } : {}) });
      return;
    }
    let cursor = startFrame;
    for (let j = 0; j < clips.length; j++) {
      const clip = clips[j];
      // A Story speaking clip owns exactly its narration slice on the timeline.
      const seconds = clip.windowSeconds ?? clip.sourceDurationSeconds ?? clip.durationSeconds;
      const wanted = Math.max(1, (clip.windowSeconds ? Math.round(seconds * fps) : Math.floor(seconds * fps)) - partReserve);
      const last = j === clips.length - 1 || cursor + wanted >= endFrame - minPartFrames;
      const end = last ? endFrame : cursor + wanted;
      segments.push({ scene, sceneOrdinal: i, part: j, startFrame: cursor, endFrame: end,
        // Playback fitting uses the clip's real length (a slightly short clip holds its last frame).
        clipSeconds: clip.sourceDurationSeconds ?? clip.durationSeconds,
        videoUrl: clip.url, muted: clip.muted ?? true, ambient: Boolean(clip.ambientAudio),
        ...(clip.windowSeconds ? { lipSync: true } : {}) });
      cursor = end;
      if (last) break;
    }
  });

  const transitions = segments.map((segment, k) => {
    if (k === 0) return null;
    const previous = segments[k - 1];
    // Product cutaways are hard cuts in and out (classic UGC B-roll).
    if (segment.productCut || previous.productCut) return null;
    const sameScene = previous.sceneOrdinal === segment.sceneOrdinal;
    // Presenter shots are camera changes inside one take: they transition too.
    if (sameScene && !input.transitionBetweenParts && !segment.continuousTake) return null;
    const shot = sameScene ? undefined : edits?.shots[segment.sceneOrdinal];
    const previousShot = sameScene ? undefined : edits?.shots[previous.sceneOrdinal];
    return sceneTransitionAt(input.transitionPreset ?? null, {
      startFrame: segment.startFrame,
      previousSceneFrames: previous.endFrame - previous.startFrame,
      nextSceneFrames: segment.endFrame - segment.startFrame,
      carriesAudio: Boolean(input.preferSceneVideo) && (segment.muted === false || previous.muted === false),
      hardCut: Boolean(shot && previousShot && shot.beatIndex === previousShot.beatIndex
        && (shot.transition.kind === "cut" || shot.transition.kind === "match_cut")),
    }, fps);
  });

  // AI Film v2 (A4): the last shot freezes on its final frame under the end card.
  const endHoldFrames = Math.round(aiFilmEndHoldSeconds(input) * fps);
  return segments.map((segment, k) => {
    const window = segment.endFrame - segment.startFrame;
    const rendered = window + (transitions[k]?.frames ?? 0) / 2 + (transitions[k + 1]?.frames ?? 0) / 2;
    const heldTail = endHoldFrames > 0 && k === segments.length - 1 && rendered > endHoldFrames
      ? { rate: 1, playFrames: rendered - endHoldFrames, holdFrames: endHoldFrames } : null;
    // Speaking clips never change speed: hold the first frame through the
    // transition lead-in (the sequence starts half a transition early), play
    // at 1× from the window start, and hold the last frame if they run short.
    const lead = segment.lipSync ? Math.min(segment.startFrame, (transitions[k]?.frames ?? 0) / 2) : 0;
    const fit = heldTail ?? (segment.lipSync
      ? fitLipSyncClip(segment.clipSeconds, rendered, lead, fps)
      : input.preferSceneVideo && !input.loopSceneVideo && !segment.continuousTake
        ? fitNaturalClip(segment.clipSeconds, rendered, fps) : null);
    const edit = edits?.shots[segment.sceneOrdinal];
    const persisted = persistedByIndex.get(segment.scene.index);
    const still = stillScenes.has(segment.scene.index);
    return {
      ...(edit ? { directedMotion: { ...inferStillMotion(edit.motion),
        focalPoint: persisted?.image?.qualityReview?.focalPoint ?? edit.focalPoint,
        intensity: edit.motionIntensity, focalSource: "provided" as const } } : {}),
      ...(!edit && !input.preferSceneVideo && process.env.VIDEO_DIRECTED_STILL_MOTION_ENABLED === "true"
        ? { directedMotion: inferStillMotion(segment.scene.imagePrompt, input.transformPreset) } : {}),
      ...(fit?.holdFrames ? { videoPlayFrames: fit.playFrames, videoHoldFrames: fit.holdFrames } : {}),
      ...(lead > 0 ? { videoLeadFrames: lead } : {}),
      index: segment.scene.index,
      sourceType: segment.productCut === "card" || still ? "image" as const : input.preferSceneVideo ? "video" as const : "image" as const,
      imageUrl: segment.productCut === "card" ? input.product?.imageUrl ?? "" : segment.scene.imageUrl ?? "",
      videoUrl: segment.videoUrl,
      videoDurationSeconds: segment.clipSeconds,
      videoPlaybackRate: fit?.rate ?? 1,
      videoMuted: segment.muted,
      videoShouldLoop: Boolean(input.loopSceneVideo),
      transformPreset: input.preferSceneVideo
        ? null
        : normalizeVisualTransformPreset(input.transformPreset),
      startFrame: segment.startFrame,
      endFrame: segment.endFrame,
      animation: pickSceneAnimation(segment.sceneOrdinal + segment.part),
      transitionIn: transitions[k],
      ...(segment.ambient && input.sceneSound !== false ? { ambientVolume: AMBIENT_SCENE_VOLUME } : {}),
      ...(segment.continuousTake ? { continuousTake: true, reframe: segment.reframe } : {}),
      ...(segment.productCut === "card" ? { productCard: { name: input.product?.name ?? "" } } : segment.productCut === "clip" ? { productShot: true } : {}),
      ...(segment.trimStartSec ? { videoTrimStartFrames: Math.round(segment.trimStartSec * fps) } : {}),
      ...(input.aiFilm && (input.aiFilmNatural || input.aiFilmFullClips)
        ? { audioFadeFrames: Math.max(1, Math.round(AI_FILM_AUDIO_FADE_SECONDS * fps)) } : {}),
      ...(still ? { stillFallback: true } : {}),
    };
  });
}

/**
 * AI Film v2 (A4): message cards over their shots and the end card over the
 * frozen last frame. Nothing for any other render.
 */
export function aiFilmTextCards(input: BuildInputPropsInput, renderScenes: RenderScene[], fps: number, durationInFrames: number): RenderTextCard[] {
  if (input.aiFilm && input.aiFilmFullClips && input.aiFilmText) return aiFilmV3TextCards(input, renderScenes, fps, durationInFrames);
  if (!input.aiFilm || !input.aiFilmNatural || !input.aiFilmText) return [];
  const holdFrames = Math.round(aiFilmEndHoldSeconds(input) * fps);
  const lastIndex = renderScenes.at(-1)?.index;
  const cards: RenderTextCard[] = [];
  for (const message of input.aiFilmText.messages ?? []) {
    const text = cardText(message.text);
    const scene = renderScenes.find((item) => item.index === message.shotIndex);
    if (!text || !scene) continue;
    const startFrame = scene.startFrame + Math.round(fps * 0.25);
    const endFrame = scene.endFrame - (scene.index === lastIndex ? holdFrames : 0);
    if (endFrame - startFrame >= Math.round(fps * 0.8)) cards.push({ kind: "message", text, startFrame, endFrame });
  }
  const endCard = cardText(input.aiFilmText.endCard);
  if (endCard && holdFrames > 0) cards.push({ kind: "end", text: endCard, startFrame: durationInFrames - holdFrames, endFrame: durationInFrames });
  return cards;
}

/**
 * AI Film v3 (C3): message cards over their shots, and the end card overlaid
 * on the final clip's last ~2.5s (the clip keeps playing underneath; nothing
 * freezes, nothing is added).
 */
function aiFilmV3TextCards(input: BuildInputPropsInput, renderScenes: RenderScene[], fps: number, durationInFrames: number): RenderTextCard[] {
  const cards: RenderTextCard[] = [];
  const endCard = cardText(input.aiFilmText?.endCard);
  const overlayFrames = endCard ? Math.min(durationInFrames, Math.round(AI_FILM_END_CARD_OVERLAY_SECONDS * fps)) : 0;
  const endStart = durationInFrames - overlayFrames;
  for (const message of input.aiFilmText?.messages ?? []) {
    const text = cardText(message.text);
    const scene = renderScenes.find((item) => item.index === message.shotIndex);
    if (!text || !scene) continue;
    const startFrame = scene.startFrame + Math.round(fps * 0.25);
    const endFrame = Math.min(scene.endFrame, endStart);
    if (endFrame - startFrame >= Math.round(fps * 0.8)) cards.push({ kind: "message", text, startFrame, endFrame });
  }
  if (endCard && overlayFrames > 0) cards.push({ kind: "endOverlay", text: endCard, startFrame: endStart, endFrame: durationInFrames });
  return cards;
}

/**
 * AI Film v2: when each line is spoken on the film's timeline (frames), from
 * the shots' play windows. The score ducks under these spans, so ducking
 * works with captions on or off.
 */
export function aiFilmSpeechSpans(renderScenes: RenderScene[], scenes: VideoGenerationScene[], fps: number): { start: number; end: number; type: string }[] {
  const byIndex = new Map(scenes.map((scene) => [scene.index, scene]));
  return renderScenes.flatMap((renderScene) => {
    const window = byIndex.get(renderScene.index)?.video?.playWindow;
    if (!window) return [];
    const offset = renderScene.startFrame / fps - (renderScene.videoTrimStartFrames ?? 0) / fps;
    const start = Math.max(renderScene.startFrame / fps, offset + window.speechStartSec);
    const end = Math.min(renderScene.endFrame / fps, offset + window.speechEndSec);
    return end > start ? [{ start, end, type: "word" }] : [];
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
  // v2: narration that opens on noticeable dead air starts ~0.3s in. Shot-edit
  // frames are fixed to the untrimmed audio, so edited videos keep it.
  const voiceTrimSeconds = v2 && !edits && !input.presenterTake && !input.characterStory && input.voiceAudioUrl
    ? leadingSilenceTrimSeconds(input.transcript) : 0;
  if (voiceTrimSeconds) input = { ...input, transcript: shiftTranscript(input.transcript, voiceTrimSeconds) };
  // v1 always rendered at 30fps; keep it byte-for-byte identical.
  const fps = v2 && input.fps && Number.isFinite(input.fps) && input.fps > 0 ? input.fps : VIDEO_FPS;
  // v1: edit decisions are stored in source-audio frames and the finished video
  // keeps the user's selected runtime (voice/scenes/captions are retimed).
  // v2: the video follows the narration (natural duration), nothing is retimed.
  const totalSec = v2 ? naturalRenderSeconds(input) : input.targetDurationSeconds;
  const sceneTimingMode = v2 && input.sceneTimingMode === "equal" ? "scene_duration" : input.sceneTimingMode;
  const usesFixedSceneTiming =
    sceneTimingMode === "equal" ||
    sceneTimingMode === "scene_duration";
  const aligned = edits ? input.scenes.map((scene, i) => ({
    index: scene.index, voiceover: scene.voiceover, imagePrompt: scene.imagePrompt,
    imageUrl: scene.image?.url ?? null, videoUrl: scene.video?.url ?? null,
    videoDurationSeconds: scene.video?.sourceDurationSeconds ?? scene.video?.durationSeconds ?? null,
    videoMuted: true, startSec: edits.shots[i].startFrame / edits.fps, endSec: edits.shots[i].endFrame / edits.fps,
  })) : sceneTimingMode === "equal"
      ? alignScenesEqually(input.scenes, totalSec)
      : sceneTimingMode === "scene_duration"
        ? alignScenesToSceneDurations(input.scenes, totalSec, Boolean(input.aiFilm), Boolean(input.aiFilm && input.aiFilmNatural), aiFilmEndHoldSeconds(input),
          Boolean(input.aiFilm && input.aiFilmFullClips))
      : alignScenesToTranscript(input.scenes, {
          ...input.transcript,
          audioDurationSecs: transcriptDurationSeconds(input.transcript) || totalSec,
        });
  const sourceDurationSec = v2 || usesFixedSceneTiming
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
  // AI Film: a shot whose clip was blocked plays its keyframe instead.
  const stillScenes = aiFilmStillSceneIndexes(input);
  const renderableAlignedScenes = aligned.filter((s) =>
    Boolean(input.preferSceneVideo ? s.videoUrl || (stillScenes.has(s.index) && s.imageUrl) : s.imageUrl),
  );
  // Neighbours may stretch over one missing asset, but a video with no
  // visuals at all would render as black frames under the narration.
  if (!input.preferSceneVideo && aligned.length && !renderableAlignedScenes.length) {
    throw new Error("No scene has a rendered image or video; regenerate the visuals.");
  }
  if (edits && renderableAlignedScenes.length !== edits.shots.length) throw new Error("An edited shot is missing its asset; replacement is required.");
  const windows = contiguousFrameWindows(renderableAlignedScenes.map((scene) =>
    scaleSeconds(scene.endSec, timingScale, totalSec)), durationInFrames, fps);

  const renderScenes: RenderScene[] = v2
    ? buildV2RenderScenes({ input, aligned: renderableAlignedScenes, windows, fps, edits })
    : renderableAlignedScenes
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
      .filter((scene) => !scene.videoUrl && !stillScenes.has(scene.index))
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
  // v2 captions: per-style looks, colour/background word highlight, motion.
  const renderCaptionStyle = v2
    ? applyCaptionSettingsV2(resolvedStyle.render, normalizedCaptionSettings)
    : applyCaptionSettings(resolvedStyle.render, normalizedCaptionSettings);
  const captionMetrics = captionLayout(input.aspect, normalizedCaptionSettings.size);

  if (backgroundMusic && input.aiFilm && input.aiFilmNatural) {
    // AI Film v2: the score always ducks under the characters' lines.
    backgroundMusic.envelope = {
      ...buildMusicEnvelope(aiFilmSpeechSpans(renderScenes, input.scenes, fps), fps, 1, false),
      speechGain: AI_FILM_MUSIC_SPEECH_GAIN,
    };
  } else if (backgroundMusic && process.env.VIDEO_MUSIC_DUCKING_ENABLED === "true") {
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
      if (scene.productCard || scene.productShot) continue;
      const frames = punchFrames.filter((frame) => frame >= scene.startFrame && frame < scene.endFrame);
      if (frames.length) scene.emphasisFrames = frames;
    }
    const hookText = hookOverlayText(input.hookText);
    v2Extras.pipelineVersion = 2;
    if (voiceTrimSeconds) v2Extras.voiceTrimBeforeFrames = Math.round(voiceTrimSeconds * fps);
    v2Extras.hook = hookText
      ? { text: hookText, endFrame: Math.min(durationInFrames, Math.round(HOOK_SECONDS * fps)) }
      : null;
    v2Extras.soundEffects = transitionSoundEffects({
      transitions: renderScenes.flatMap((scene) => scene.transitionIn
        ? [{ startFrame: scene.startFrame, transition: scene.transitionIn }] : []),
      fps,
      durationInFrames,
      enabled: input.transitionSound !== false,
      speechFrames: input.transcript.words
        .filter((word) => word.type === "word" && Number.isFinite(word.start) && Number.isFinite(word.end))
        .map((word) => ({ startFrame: Math.floor(word.start * timingScale * fps), endFrame: Math.ceil(word.end * timingScale * fps) })),
    });
    v2Extras.grade = input.grade ?? null;
    // UGC product end card (optional): the product photo + name over the last 2.5s.
    if (input.presenterTake && input.product?.endCard && input.product.imageUrl) {
      v2Extras.productEndCard = {
        imageUrl: input.product.imageUrl,
        name: input.product.name,
        startFrame: Math.max(0, durationInFrames - Math.round(PRODUCT_END_CARD_SECONDS * fps)),
        endFrame: durationInFrames,
      };
    }
    const textCards = aiFilmTextCards(input, renderScenes, fps, durationInFrames);
    if (textCards.length) {
      v2Extras.textCards = textCards;
      if (input.narrationLocale) v2Extras.textCardLocale = input.narrationLocale;
    }
    v2Extras.musicFade = backgroundMusic && !backgroundMusic.envelope
      ? {
          inFrames: Math.round(MUSIC_FADE_IN_SECONDS * fps),
          outFrames: Math.round(MUSIC_FADE_OUT_SECONDS * fps),
        }
      : null;
  }

  // v2 presenter take: the take's own speech plays as the voice track (the
  // video layers are muted), so shots can cut and transition freely.
  const takeVoiceUrl = v2 && input.presenterTake && input.scenes.length === 1
    ? input.scenes[0].video?.url ?? null : null;

  return {
    ...v2Extras,
    aspect: input.aspect,
    fps,
    durationInFrames,
    voiceAudioUrl: takeVoiceUrl ?? input.voiceAudioUrl,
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

// Relative imports — this module is pulled into the Remotion bundle, whose
// webpack reserves the "@" alias for Remotion internals.
import type { CaptionRender, CaptionSize, CaptionStyleId } from "../captions/styles";
import type { VisualTransitionPresetId } from "./transitions";
import type { VisualTransformPresetId } from "./transforms";
import type { VideoGenerationAspectId } from "../types/database";

/** Per-scene image animation. Picked deterministically from the scene index. */
export type SceneAnimation = "fadeIn" | "zoomIn" | "slideUp" | "slideDown";

export type RenderScene = {
  editTransition?: import("./edit-decisions").EditDecision["transition"];
  videoPlayFrames?: number;
  videoHoldFrames?: number;
  directedMotion?: import("./still-motion").DirectedStillMotion;
  index: number;
  sourceType: "image" | "video";
  imageUrl: string;
  videoUrl?: string | null;
  videoDurationSeconds?: number | null;
  videoPlaybackRate?: number;
  videoMuted?: boolean;
  videoShouldLoop?: boolean;
  transformPreset?: VisualTransformPresetId | null;
  /** Inclusive start of this scene in frames (relative to the video start). */
  startFrame: number;
  /** Exclusive end frame. */
  endFrame: number;
  animation: SceneAnimation;
  /**
   * Pipeline v2: paired transition INTO this scene, centred on `startFrame`
   * (half the overlap before it, half after). Absent = hard cut.
   */
  transitionIn?: RenderSceneTransition | null;
  /** Pipeline v2: absolute frames of emphasised words that get a punch-in. */
  emphasisFrames?: number[];
  /** Pipeline v2: play the clip's own ambient sound at this volume (0–1). */
  ambientVolume?: number;
  /**
   * Pipeline v2 presenter take: the clip's time equals composition time, so
   * consecutive shots of one take stay continuous (lips, gestures, audio).
   */
  continuousTake?: boolean;
  /** Pipeline v2 presenter shot: crop around a focal point (1 = full frame). */
  reframe?: { scale: number; focalX: number; focalY: number };
  /**
   * v2 3D Story speaking clip: frames of transition lead-in before its window.
   * The clip holds its first frame through them and starts playing exactly at
   * the window, so its lips stay on the narration.
   */
  videoLeadFrames?: number;
  /**
   * AI Film quality v2: start the clip this many frames in (its silent
   * lead-in is cut). Absent = from the start, as before.
   */
  videoTrimStartFrames?: number;
  /**
   * AI Film quality v2: fade the clip's own audio in and out over this many
   * frames at its cuts (no clicks or hard jumps). Absent = no fade, as before.
   */
  audioFadeFrames?: number;
  /** UGC product: a 3D product shot cut in over the take (muted; the take's voice continues). */
  productShot?: boolean;
  /** UGC product: render the 2.5D product card from `imageUrl` instead of a clip. */
  productCard?: { name: string };
  /** AI Film: the shot's clip was blocked, so this scene shows its keyframe (no clip, no audio). */
  stillFallback?: boolean;
};

export type RenderSceneTransition = {
  preset: VisualTransitionPresetId;
  /** Total overlap length in frames (even). */
  frames: number;
};

export type RenderSoundEffect = {
  url: string;
  /** Absolute frame where the file starts playing. */
  startFrame: number;
  durationInFrames: number;
  volume: number;
};

/**
 * AI Film quality v2 (A4): text drawn over the film, never by the image or
 * video model. "message" is a phone/notification card over one shot. "end"
 * is closing text over the dimmed, frozen last frame.
 */
export type RenderTextCard = {
  /** "endOverlay" (v3): closing text over the still-playing final clip, on a bottom gradient. */
  kind: "message" | "end" | "endOverlay";
  text: string;
  startFrame: number;
  /** Exclusive. */
  endFrame: number;
};

export type RenderHookOverlay = {
  text: string;
  /** Exclusive last frame of the card (it animates out before this). */
  endFrame: number;
};

/** Pipeline v2 colour grade, applied to the picture layer (never captions). */
export type RenderGrade = {
  contrast: number;
  saturation: number;
  /** 0 = neutral, 1 = strong warm tint. */
  warmth: number;
  brightness: number;
  /** 0 = none, 1 = heavy animated film grain over the picture. */
  grain?: number;
};

export type RenderCaptionWord = {
  text: string;
  startFrame: number;
  endFrame: number;
  /** Pipeline v2: keyword highlighted in any caption animation. */
  emphasis?: boolean;
};

export type RenderCaptionChunk = {
  text: string;
  startFrame: number;
  endFrame: number;
  words: RenderCaptionWord[];
};

export type RenderBackgroundMusic = {
  envelope?: import("../music/ducking").MusicEnvelope;
  trackId: string;
  url: string;
  volume: number;
};

/**
 * Complete input payload sent to the Remotion composition (and forwarded to
 * Lambda). This shape is the API contract between the Inngest pipeline and the
 * Remotion bundle — keep additive only.
 */
export type MainVideoInputProps = {
  aspect: VideoGenerationAspectId;
  fps: number;
  durationInFrames: number;
  voiceAudioUrl: string;
  voicePlaybackRate: number;
  backgroundMusic: RenderBackgroundMusic | null;
  transitionPreset: VisualTransitionPresetId;
  transformPreset: VisualTransformPresetId | null;
  /** Optional title overlay during the first second or two (skipped for v1). */
  title: string | null;
  scenes: RenderScene[];
  captions: {
    locale?: string;
    styleId: CaptionStyleId;
    size?: CaptionSize;
    /** Frozen at render time so the composition is self-contained. */
    render: CaptionRender;
    chunks: RenderCaptionChunk[];
  };
  /** 2 = quality pipeline. Absent on legacy renders, which must stay unchanged. */
  pipelineVersion?: 2;
  hook?: RenderHookOverlay | null;
  /** AI Film quality v2: message and end cards (absent everywhere else). */
  textCards?: RenderTextCard[];
  /** Language of the text cards' words, so the right script font loads (absent = Latin). */
  textCardLocale?: string;
  soundEffects?: RenderSoundEffect[];
  grade?: RenderGrade | null;
  /** Music fade lengths used when no ducking envelope is present (v2). */
  musicFade?: { inFrames: number; outFrames: number } | null;
  /** v2: skip this many frames of leading silence in the narration audio. */
  voiceTrimBeforeFrames?: number;
  /** UGC product (optional): product photo + name card over the final seconds. */
  productEndCard?: RenderProductEndCard | null;
};

export type RenderProductEndCard = {
  imageUrl: string;
  name: string;
  startFrame: number;
  /** Exclusive. */
  endFrame: number;
};

export const DEFAULT_INPUT_PROPS: MainVideoInputProps = {
  aspect: "9:16",
  fps: 30,
  durationInFrames: 30,
  voiceAudioUrl: "",
  voicePlaybackRate: 1,
  backgroundMusic: null,
  transitionPreset: "off",
  transformPreset: null,
  title: null,
  scenes: [],
  captions: {
    styleId: "off",
    size: "standard",
    render: {
      positionY: 0.8,
      fontFamily: "Inter, system-ui, sans-serif",
      fontWeight: 600,
      fontSizeFactor: 0.75,
      letterSpacing: 0,
      textTransform: "none",
      color: "#FFFFFF",
      strokeColor: null,
      strokeWidth: 0,
      highlightColor: null,
      textShadow: null,
      background: null,
      backgroundPaddingX: 0,
      backgroundPaddingY: 0,
      backgroundRadius: 0,
      animation: "none",
      maxWordsPerChunk: 0,
    },
    chunks: [],
  },
};

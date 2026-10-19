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
};

export type RenderCaptionWord = {
  text: string;
  startFrame: number;
  endFrame: number;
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

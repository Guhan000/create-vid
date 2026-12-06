/**
 * The EDL (edit decision list): everything the StudioEpisode composition
 * draws, in timeline seconds (R1a · A5). Built by lib/engine/edl.ts, stored
 * in studio_timeline.edl, rendered by remotion/studio/StudioEpisode.tsx.
 *
 * Only relative imports on purpose: Remotion's bundler can't resolve "@/..."
 * paths, so the composition imports this file by relative path.
 */

import type { BoldColor, TemplateId, TemplateTheme } from "./templates";

export const STUDIO_COMPOSITION_ID = "StudioEpisode";
export const EDL_FPS = 30;

export type EdlAspect = "9:16" | "16:9" | "1:1" | "4:5" | "3:4" | "4:3" | "21:9";
export type EdlCaptionStyle = "word-pop" | "phrase" | "subtitles" | "none";
export type EdlTransition = "cut" | "fade" | "flash";
export type EdlOverlayKind = "phone" | "chat" | "counter" | "title" | "lower_third" | "caption_card";

/** The camera move over an animated still (R2a · A2). */
export type EdlMotion = "push-in" | "pull-out" | "pan-left" | "pan-right" | "parallax";

export type EdlClip = {
  id: string;
  /** Video (or image) URL; null draws a placeholder card (a beat still to come, or a preview). */
  src: string | null;
  /** "image": an animated still with a camera move. Absent = video. */
  kind?: "video" | "image";
  motion?: EdlMotion;
  /** Parallax: the subject cut out of the still (PNG with transparency). */
  layer?: string;
  /** A short stock clip plays again from its start to fill the beat. */
  loop?: boolean;
  /** With loop: the clip's own length, seconds. */
  sourceSeconds?: number;
  /** Timeline start, seconds. */
  from: number;
  seconds: number;
  /** Seconds cut from the clip's start (model warm-up frames). */
  trimStart: number;
  /** The clip's own sound (0 when its voice was converted). */
  volume: number;
  transitionIn: EdlTransition;
  /** Extra seconds the last frame is held (narration running past the picture). */
  hold?: number;
  label?: string;
};

/** A motion-graphics template drawn full frame (R2a · A1). */
export type EdlTemplate = {
  id: TemplateId;
  props: Record<string, unknown>;
  theme: TemplateTheme;
  color?: BoldColor;
  /** Narration words over the card, seconds from its start (kinetic text follows them). */
  words?: EdlWord[];
};

/** Text cards: older template beats (title cards), templates, and the end card. */
export type EdlCard = { id: string; kind: "title" | "end" | "template"; text: string; from: number; seconds: number; template?: EdlTemplate };

export type EdlAudio = {
  id: string;
  kind: "narration" | "voice" | "sfx" | "music";
  src: string;
  from: number;
  /** Plays to its end when absent. */
  seconds?: number;
  volume: number;
  loop?: boolean;
};

export type EdlOverlay = { id: string; kind: EdlOverlayKind; text: string; from: number; until: number };

export type EdlWord = { text: string; start: number; end: number };

export type Edl = {
  version: 1;
  fps: number;
  width: number;
  height: number;
  aspect: EdlAspect;
  /** Whole video, seconds. */
  seconds: number;
  title: string;
  clips: EdlClip[];
  cards: EdlCard[];
  audio: EdlAudio[];
  overlays: EdlOverlay[];
  captions: { style: EdlCaptionStyle; language: string; words: EdlWord[] };
  /** Speech windows [start, end]: the music dips under them. */
  duck: [number, number][];
  /** Music level outside and inside speech. */
  music: { level: number; ducked: number };
};

export const EDL_SIZES: Record<EdlAspect, [number, number]> = {
  "9:16": [1080, 1920],
  "16:9": [1920, 1080],
  "1:1": [1080, 1080],
  "4:5": [1080, 1350],
  "3:4": [1080, 1440],
  "4:3": [1440, 1080],
  "21:9": [2520, 1080],
};

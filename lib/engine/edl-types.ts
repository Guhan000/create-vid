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

/** What a main-track clip is, for the editor's clip cards (R4). */
export type EdlClipType = "ai" | "still" | "stock" | "graphic" | "upload";
/** How clips fill a frame of another shape (R4 · E-D11): crop to fill, or fit over a blurred copy. */
export type EdlFit = "crop" | "blur";
export type EdlCaptionPosition = "bottom" | "middle" | "top";
export type EdlCaptionSize = "s" | "m" | "l";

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
  /** R4: the plan beat this clip came from (absent for uploads and stock added in the editor). */
  beatId?: string;
  /** R4: what the clip is (clip cards); read from the plan for older timelines. */
  type?: EdlClipType;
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
export type EdlCard = { id: string; kind: "title" | "end" | "template"; text: string; from: number; seconds: number; template?: EdlTemplate; /** R4: the plan beat it came from. */ beatId?: string };

export type EdlAudio = {
  id: string;
  kind: "narration" | "voice" | "sfx" | "music";
  src: string;
  from: number;
  /** Plays to its end when absent. */
  seconds?: number;
  volume: number;
  loop?: boolean;
  /** R4: seconds cut from the audio's start (a converted voice follows its clip's trim). */
  trimStart?: number;
  /** R4: the main-track clip this belongs to ("linked": it moves with it). */
  clipId?: string;
  /** R4, narration: the words spoken, its own length and the voice (Re-voice). */
  text?: string;
  duration?: number;
  voiceId?: string;
};

export type EdlOverlay = {
  id: string;
  kind: EdlOverlayKind;
  text: string;
  from: number;
  until: number;
  /** R4: the clip it belongs to, and its lane on the Text & graphics track (0 or 1). */
  clipId?: string;
  lane?: 0 | 1;
};

/** `clipId`: the clip it belongs to (R4). `line`: the narration audio it was spoken in (absent = said in the clip itself). */
export type EdlWord = { text: string; start: number; end: number; clipId?: string; line?: string };

/** R4: one speech window the music dips under, kept with its clip so edits can move it. */
export type EdlSpeech = { start: number; end: number; clipId?: string; line?: string };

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
  captions: {
    style: EdlCaptionStyle;
    language: string;
    words: EdlWord[];
    /** R4: where and how big (defaults: the style's own place, medium). */
    position?: EdlCaptionPosition;
    size?: EdlCaptionSize;
    /** R4: clips with captions hidden. */
    hidden?: string[];
  };
  /** Speech windows [start, end]: the music dips under them. */
  duck: [number, number][];
  /** Music level outside and inside speech. `remake`: a mood to make new music in on Export (R4). */
  music: { level: number; ducked: number; remake?: string };
  /** R4: crop or blurred fit when the clips are another shape (default crop). */
  fit?: EdlFit;
  /** R4: the shape the clips were made in (set the first time the editor opens the timeline). */
  source?: { aspect: EdlAspect };
  /** R4: picture and sound fade to black over the last second. */
  fadeOut?: boolean;
  /** R4: the speech windows with their clips; `duck` is rebuilt from them after an edit. */
  speech?: EdlSpeech[];
  /** R4: the end card's text while it is switched off. */
  endText?: string;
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

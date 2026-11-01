// Pure helpers for pipeline v2 render polish. Server-side (build-input-props)
// and unit-tested; nothing here touches the network or the Remotion runtime.
import { transitionOverlapFrames } from "./presentations";
import { transitionSfxForPreset, transitionSfxUrl } from "./sfx";
import {
  getVisualTransitionPreset,
  type TransitionGenerationMode,
  type VisualTransitionPresetId,
} from "./transitions";
import type { RenderSceneTransition, RenderSoundEffect } from "./types";

/**
 * Composition frame rate per mode. Pruna P-Video / avatar clips are 24fps, so
 * rendering those modes at 24 avoids the 24→30 repeated-frame judder. Stills,
 * stock and gameplay footage stay at 30 for smoother camera motion.
 */
export function renderFpsForMode(
  mode: TransitionGenerationMode,
  pipelineVersion: 1 | 2,
): 24 | 30 {
  if (pipelineVersion !== 2) return 30;
  return mode === "full_ai" || mode === "avatar" || mode === "talking_character" ? 24 : 30;
}

const TOKEN_PATTERN = /[^\p{L}\p{N}]+/gu;

function normalizeToken(text: string): string {
  return text.toLocaleLowerCase().replace(TOKEN_PATTERN, "");
}

export type TimedWord = { text: string; start: number; end: number; type?: string };

/**
 * Emphasis phrase matches, one group of `words` indices per matched phrase.
 * Each phrase matches its first unused occurrence. Non-word tokens (spacing,
 * audio events) are skipped transparently, so phrases match across them.
 */
export function findEmphasisWordGroups(words: TimedWord[], phrases: string[]): number[][] {
  const spoken = words
    .map((word, index) => ({ index, token: normalizeToken(word.text), type: word.type }))
    .filter((word) => (word.type === undefined || word.type === "word") && word.token);
  const used = new Set<number>();
  const groups: number[][] = [];
  for (const phrase of phrases) {
    const tokens = phrase.split(/\s+/).map(normalizeToken).filter(Boolean);
    if (!tokens.length || tokens.length > 6) continue;
    for (let start = 0; start + tokens.length <= spoken.length; start++) {
      const candidate = spoken.slice(start, start + tokens.length);
      if (candidate.some((word) => used.has(word.index))) continue;
      if (candidate.every((word, offset) => word.token === tokens[offset])) {
        for (const word of candidate) used.add(word.index);
        groups.push(candidate.map((word) => word.index));
        break;
      }
    }
  }
  return groups.sort((a, b) => a[0] - b[0]);
}

/**
 * Punch-in frames for emphasised phrases: one per phrase (its first word),
 * spaced at least `minSpacingSeconds` apart and kept clear of scene cuts so a
 * punch never fights a transition.
 */
export function emphasisPunchFrames(params: {
  words: TimedWord[];
  groups: number[][];
  fps: number;
  timingScale: number;
  durationInFrames: number;
  cutFrames: number[];
  minSpacingSeconds?: number;
  cutClearanceSeconds?: number;
}): number[] {
  const minSpacing = Math.round((params.minSpacingSeconds ?? 1.6) * params.fps);
  const clearance = Math.round((params.cutClearanceSeconds ?? 0.5) * params.fps);
  const frames: number[] = [];
  for (const group of params.groups) {
    const word = params.words[group[0]];
    if (!word || !Number.isFinite(word.start)) continue;
    const frame = Math.round(word.start * params.timingScale * params.fps);
    if (frame < params.fps * 0.5 || frame >= params.durationInFrames - params.fps * 0.5) continue;
    if (params.cutFrames.some((cut) => Math.abs(cut - frame) < clearance)) continue;
    if (frames.length && frame - frames[frames.length - 1] < minSpacing) continue;
    frames.push(frame);
  }
  return frames;
}

/** Preset frame counts are authored at 30fps; scale them to the render fps. */
export function presetFramesAt(preset: VisualTransitionPresetId, fps: number): number {
  return Math.round((getVisualTransitionPreset(preset).durationFrames * fps) / 30);
}

export type SceneBoundary = {
  /** Frame where the incoming scene starts. */
  startFrame: number;
  previousSceneFrames: number;
  nextSceneFrames: number;
  /** Either side carries its own audio (presenter clips) — no overlap yet. */
  carriesAudio: boolean;
  /** Intra-beat shot cut from the edit list: keep it a hard cut for pacing. */
  hardCut: boolean;
};

/** Paired transition for one scene boundary, or null for a hard cut. */
export function sceneTransitionAt(
  preset: VisualTransitionPresetId | null,
  boundary: SceneBoundary,
  fps: number,
): RenderSceneTransition | null {
  if (!preset || preset === "off" || boundary.carriesAudio || boundary.hardCut) return null;
  const frames = transitionOverlapFrames({
    presetFrames: presetFramesAt(preset, fps),
    previousSceneFrames: boundary.previousSceneFrames,
    nextSceneFrames: boundary.nextSceneFrames,
  });
  // Under ~1/6s a transition reads as a glitch; cut cleanly instead.
  return frames >= Math.max(4, Math.round(fps / 6)) ? { preset, frames } : null;
}

/** Under speech a whoosh sits this much lower (about −5 dB) so words stay clear. */
export const SFX_SPEECH_DUCK = 0.55;

/** One SFX per transition, peaking on the cut frame, ducked under speech. */
export function transitionSoundEffects(params: {
  transitions: Array<{ startFrame: number; transition: RenderSceneTransition }>;
  fps: number;
  durationInFrames: number;
  enabled: boolean;
  env?: Record<string, string | undefined>;
  /** Spoken word spans in frames; an SFX overlapping one is ducked. */
  speechFrames?: Array<{ startFrame: number; endFrame: number }>;
}): RenderSoundEffect[] {
  if (!params.enabled) return [];
  const effects: RenderSoundEffect[] = [];
  for (const { startFrame, transition } of params.transitions) {
    const asset = transitionSfxForPreset(transition.preset);
    if (!asset) continue;
    const url = transitionSfxUrl(asset, params.env);
    if (!url) continue;
    const start = Math.max(0, startFrame - Math.round(asset.peakOffsetSeconds * params.fps));
    const length = Math.min(
      Math.ceil(asset.durationSeconds * params.fps),
      params.durationInFrames - start,
    );
    if (length <= 0) continue;
    const overSpeech = (params.speechFrames ?? []).some((word) => word.startFrame < start + length && word.endFrame > start);
    const volume = Math.round(asset.volume * (overSpeech ? SFX_SPEECH_DUCK : 1) * 1000) / 1000;
    effects.push({ url, startFrame: start, durationInFrames: length, volume });
  }
  return effects;
}

/** Hook card text: short, single-line-ish titles only. */
export function hookOverlayText(title: string | null | undefined): string | null {
  const text = title?.replace(/\s+/g, " ").trim();
  if (!text || text.length < 4 || text.length > 70) return null;
  return text;
}

export type PresenterShot = {
  startFrame: number;
  endFrame: number;
  reframe: { scale: number; focalX: number; focalY: number };
};

/** Wide → medium → wide → close → medium: varied without feeling jumpy. */
const PRESENTER_CROPS = [1, 1.14, 1, 1.26, 1.08];
/** Faces sit in the upper third of presenter portraits. */
const PRESENTER_FOCUS = { focalX: 0.5, focalY: 0.36 };
const SENTENCE_END = /[.!?…。！？]["'”’)\]]*$/u;

/**
 * Camera shots inside one continuous presenter take: cuts land between words,
 * preferring sentence ends, then pauses; each shot is 2.8–6.5s. Without word
 * timings the take is cut at even intervals. Pure and deterministic.
 */
export function presenterShots(params: {
  words: TimedWord[];
  totalFrames: number;
  fps: number;
  minSeconds?: number;
  maxSeconds?: number;
}): PresenterShot[] {
  const { totalFrames, fps } = params;
  const min = Math.round((params.minSeconds ?? 2.8) * fps);
  const max = Math.round((params.maxSeconds ?? 6.5) * fps);
  const spoken = params.words
    .filter((word) => (word.type === undefined || word.type === "word") && Number.isFinite(word.start) && Number.isFinite(word.end))
    .sort((a, b) => a.start - b.start);
  type Candidate = { frame: number; strength: 0 | 1 | 2 };
  const candidates: Candidate[] = [];
  for (let i = 0; i < spoken.length - 1; i++) {
    const word = spoken[i], next = spoken[i + 1];
    const frame = Math.round(((word.end + next.start) / 2) * fps);
    if (frame <= 0 || frame >= totalFrames) continue;
    const sentence = SENTENCE_END.test(word.text.trim());
    const pause = next.start - word.end >= 0.25;
    candidates.push({ frame, strength: sentence ? 2 : pause ? 1 : 0 });
  }
  const cuts: number[] = [];
  let last = 0;
  while (totalFrames - last > max) {
    const window = candidates.filter((c) => c.frame - last >= min && c.frame - last <= max);
    const best = window.reduce<Candidate | null>((pick, c) =>
      !pick || c.strength > pick.strength || (c.strength === pick.strength && c.frame < pick.frame) ? c : pick, null);
    // Prefer an early sentence end, but don't cut on a weak boundary too soon.
    const cut = best && (best.strength === 2 || best.frame - last >= (min + max) / 2)
      ? best.frame
      : best?.frame ?? last + Math.round((min + max) / 2);
    cuts.push(cut);
    last = cut;
  }
  // A last fragment shorter than ~2s reads as a glitch: merge it.
  if (cuts.length && totalFrames - cuts[cuts.length - 1] < Math.round(fps * 2)) cuts.pop();
  const bounds = [0, ...cuts, totalFrames];
  return bounds.slice(0, -1).map((startFrame, i) => ({
    startFrame,
    endFrame: bounds[i + 1],
    reframe: { scale: PRESENTER_CROPS[i % PRESENTER_CROPS.length], ...PRESENTER_FOCUS },
  }));
}

/** Generated ambient sound sits well under the narration (about −17 dB). */
export const AMBIENT_SCENE_VOLUME = 0.14;

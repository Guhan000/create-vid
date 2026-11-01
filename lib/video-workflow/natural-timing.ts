// Pipeline v2 natural duration. Relative imports only: shared by the Next app,
// the Inngest function, the Cloudflare workflow and the executor Worker.
import { alignScenesToTranscript } from "../remotion/scene-alignment";
import type {
  VideoGenerationScene,
  VideoGenerationTranscript,
} from "../types/database";
import type { VideoScriptPack } from "../video-script/types";

/**
 * The selected 30/60/90 is a TARGET: the narration may land anywhere inside
 * target ± NATURAL_TOLERANCE_SECONDS and the video follows it. Credits stay
 * on the selected tier; the +7s cap bounds provider cost.
 */
export const NATURAL_TOLERANCE_SECONDS = 7;
/** Picture held after the last spoken word so the ending never clips. */
export const NATURAL_TAIL_SECONDS = 0.8;
/** Longest clip the current faceless video model returns (P-Video: 10s). */
export const DEFAULT_MAX_CLIP_SECONDS = 10;
/** Extra seconds per generated clip so transition overlaps never run it dry. */
export const CLIP_MARGIN_SECONDS = 0.75;

export function naturalDurationWindow(targetSeconds: number): { min: number; max: number } {
  return {
    min: Math.max(1, targetSeconds - NATURAL_TOLERANCE_SECONDS),
    max: targetSeconds + NATURAL_TOLERANCE_SECONDS,
  };
}

type TimedTranscript = Pick<VideoGenerationTranscript, "words" | "audioDurationSecs">;

/** Leading silence kept before the first word (a natural breath, not dead air). */
export const NATURAL_LEAD_SECONDS = 0.3;
/** Trim only noticeable dead air; tiny TTS lead-ins are left alone. */
const LEAD_TRIM_THRESHOLD_SECONDS = 0.6;

/** Seconds of narration audio to skip so speech starts ~0.3s in (0 = no trim). */
export function leadingSilenceTrimSeconds(transcript: TimedTranscript): number {
  const first = transcript.words.find((word) => (word.type === "word" || word.type === undefined) && Number.isFinite(word.start));
  if (!first || first.start <= LEAD_TRIM_THRESHOLD_SECONDS) return 0;
  return Math.round((first.start - NATURAL_LEAD_SECONDS) * 1000) / 1000;
}

/** The same transcript with every timestamp moved earlier by `seconds`. */
export function shiftTranscript<T extends TimedTranscript>(transcript: T, seconds: number): T {
  if (!seconds) return transcript;
  return {
    ...transcript,
    audioDurationSecs: transcript.audioDurationSecs ? Math.max(0, transcript.audioDurationSecs - seconds) : transcript.audioDurationSecs,
    words: transcript.words.map((word) => ({ ...word, start: Math.max(0, word.start - seconds), end: Math.max(0, word.end - seconds) })),
  };
}

/** End of the last spoken word; trailing silence is not part of the story. */
export function spokenEndSeconds(transcript: TimedTranscript): number | null {
  let end = 0;
  for (const word of transcript.words) {
    if ((word.type === "word" || word.type === undefined) && Number.isFinite(word.end)) {
      end = Math.max(end, word.end);
    }
  }
  return end > 0 ? end : null;
}

/**
 * Natural output length: last spoken word + tail. Falls back to the target
 * when there is no measurable speech (silent/synthetic timelines).
 */
export function naturalOutputSeconds(transcript: TimedTranscript, targetSeconds: number): number {
  const spoken = spokenEndSeconds(transcript);
  if (!spoken) return targetSeconds;
  const audio = transcript.audioDurationSecs;
  // Never run past the audio itself by more than the tail.
  const end = audio && Number.isFinite(audio) && audio > 0 ? Math.min(spoken, audio) : spoken;
  return Math.round((end + NATURAL_TAIL_SECONDS) * 1000) / 1000;
}

function scenesForTiming(script: Pick<VideoScriptPack, "scenes">): VideoGenerationScene[] {
  return script.scenes.map((scene) => ({
    index: scene.index,
    voiceover: scene.voiceover,
    imagePrompt: scene.imagePrompt,
    image: null,
    video: null,
  }));
}

/**
 * Seconds each scene is on screen in a v2 render (source audio time, no
 * scaling). Edit-list shots use their frames; otherwise scenes align to the
 * transcript and the last one runs to the natural end.
 */
export function naturalSceneWindows(params: {
  script: Pick<VideoScriptPack, "scenes" | "editDecisionList">;
  transcript: VideoGenerationTranscript;
  targetSeconds: number;
}): Map<number, number> {
  const edits = params.script.editDecisionList;
  if (edits) {
    return new Map(edits.shots.map((shot) => [shot.index, (shot.endFrame - shot.startFrame) / edits.fps]));
  }
  const total = naturalOutputSeconds(params.transcript, params.targetSeconds);
  const aligned = alignScenesToTranscript(scenesForTiming(params.script), {
    ...params.transcript,
    audioDurationSecs: total,
  });
  return new Map(aligned.map((scene, i) => {
    const end = i === aligned.length - 1 ? total : Math.min(total, scene.endSec);
    return [scene.index, Math.max(0.1, end - Math.min(scene.startSec, end))];
  }));
}

/**
 * Split one scene window into generated clip lengths (whole seconds, as the
 * provider bills), each at most `maxClipSeconds`, together covering the window
 * plus a small margin. A 14s window with a 10s model becomes [8, 8].
 */
export function planClipParts(
  windowSeconds: number,
  maxClipSeconds = DEFAULT_MAX_CLIP_SECONDS,
  minClipSeconds = 1,
): number[] {
  const needed = Math.max(minClipSeconds, windowSeconds + CLIP_MARGIN_SECONDS);
  const parts = Math.max(1, Math.ceil(needed / maxClipSeconds - 1e-9));
  const each = Math.min(maxClipSeconds, Math.max(minClipSeconds, Math.ceil(needed / parts - 1e-9)));
  return Array.from({ length: parts }, () => each);
}

/** v2 clip plan for every scene of a generated/stock video. */
export function naturalClipPlan(params: {
  script: Pick<VideoScriptPack, "scenes" | "editDecisionList">;
  transcript: VideoGenerationTranscript;
  targetSeconds: number;
  maxClipSeconds?: number;
  minClipSeconds?: number;
}): Map<number, number[]> {
  const windows = naturalSceneWindows(params);
  return new Map([...windows].map(([index, seconds]) =>
    [index, planClipParts(seconds, params.maxClipSeconds ?? DEFAULT_MAX_CLIP_SECONDS, params.minClipSeconds ?? 1)]));
}

/** Pipeline v2 Full AI runs on p-video-2-pro: whole-second clips of 5–15s. */
export const PRO_CLIP_LIMITS = { maxClipSeconds: 15, minClipSeconds: 5 } as const;

/**
 * Gameplay: chain clips of the same game (starting from the chosen one)
 * until the narration is covered, instead of looping one clip.
 */
export function gameplayClipChain<T extends { id: string; durationSeconds: number }>(params: {
  clips: T[];
  startClipId: string;
  neededSeconds: number;
  maxClips?: number;
}): T[] {
  const start = Math.max(0, params.clips.findIndex((clip) => clip.id === params.startClipId));
  const ordered = [...params.clips.slice(start), ...params.clips.slice(0, start)];
  const chain: T[] = [];
  let covered = 0;
  for (const clip of ordered) {
    if (chain.length >= (params.maxClips ?? 6)) break;
    chain.push(clip);
    covered += clip.durationSeconds;
    if (covered >= params.neededSeconds) break;
  }
  return chain;
}

// Relative imports only: shared by the Next app, Inngest and the Workers.
import { narrationSourceDuration } from "../remotion/narration-alignment";
import { alignScenesToTranscript } from "../remotion/scene-alignment";
import type { VideoGenerationScene, VideoGenerationTranscript } from "../types/database";
import { naturalOutputSeconds, planClipParts, PRO_CLIP_LIMITS } from "../video-workflow/natural-timing";
import type { VideoScriptPack } from "../video-script/types";

/**
 * Where each Story scene sits on the final timeline. Story renders keep the
 * narration untrimmed and unscaled, so render time = narration time, and the
 * spans below are exactly the render's scene windows (contiguous: a scene runs
 * from the previous scene's last word to its own; the last runs to the end).
 */
export function storySceneSpans(params: {
  script: Pick<VideoScriptPack, "scenes">;
  transcript: VideoGenerationTranscript;
  targetSeconds: number;
}): Map<number, { startSeconds: number; endSeconds: number }> {
  const total = naturalOutputSeconds(params.transcript, params.targetSeconds);
  const scenes: VideoGenerationScene[] = params.script.scenes.map((scene) => ({
    index: scene.index, voiceover: scene.voiceover, imagePrompt: scene.imagePrompt, image: null, video: null,
  }));
  // Same call as the renderer's transcript timing mode.
  const aligned = alignScenesToTranscript(scenes, {
    ...params.transcript,
    audioDurationSecs: narrationSourceDuration(params.transcript) || total,
  });
  const spans = new Map<number, { startSeconds: number; endSeconds: number }>();
  let cursor = 0;
  aligned.forEach((scene, i) => {
    const end = i === aligned.length - 1 ? total : Math.min(total, Math.max(cursor + 0.1, scene.endSec));
    spans.set(scene.index, { startSeconds: round3(cursor), endSeconds: round3(end) });
    cursor = end;
  });
  return spans;
}

export type StoryShotKind = "speaking" | "action";

export type StoryClipJob = {
  sceneIndex: number;
  partIndex: number;
  partCount: number;
  /** Whole seconds billed by the model (5–15). */
  durationSeconds: number;
  /** Speaking clips: the narration slice the character lip-syncs to. */
  speech: { startSeconds: number; endSeconds: number } | null;
  /** Speaking clips: seconds this clip covers on the timeline. */
  windowSeconds: number | null;
};

const MAX_SPEAKING_CLIP_SECONDS = PRO_CLIP_LIMITS.maxClipSeconds;
/** Lip sync needs a real line: shorter speaking scenes are shown as action. */
export const MIN_SPEAKING_SECONDS = 2;

/**
 * Generated clips for a Story. Action scenes use plain 5–15s clips covering
 * their window. Speaking scenes are cut into equal parts of at most 15s (the
 * model's clip and audio-reference limit); each part carries its own slice of
 * the narration so the lips match the voice track at that exact moment.
 */
export function storyClipJobs(params: {
  spans: Map<number, { startSeconds: number; endSeconds: number }>;
  shotKinds: Map<number, StoryShotKind>;
}): StoryClipJob[] {
  const jobs: StoryClipJob[] = [];
  for (const [sceneIndex, span] of params.spans) {
    const window = Math.max(0.1, span.endSeconds - span.startSeconds);
    if (params.shotKinds.get(sceneIndex) !== "speaking" || window < MIN_SPEAKING_SECONDS) {
      const parts = planClipParts(window, PRO_CLIP_LIMITS.maxClipSeconds, PRO_CLIP_LIMITS.minClipSeconds);
      parts.forEach((seconds, partIndex) => jobs.push({
        sceneIndex, partIndex, partCount: parts.length, durationSeconds: seconds, speech: null, windowSeconds: null,
      }));
      continue;
    }
    const partCount = Math.max(1, Math.ceil(window / MAX_SPEAKING_CLIP_SECONDS - 1e-9));
    const each = window / partCount;
    for (let partIndex = 0; partIndex < partCount; partIndex++) {
      const startSeconds = round3(span.startSeconds + each * partIndex);
      const endSeconds = partIndex === partCount - 1 ? span.endSeconds : round3(span.startSeconds + each * (partIndex + 1));
      const length = endSeconds - startSeconds;
      jobs.push({
        sceneIndex, partIndex, partCount,
        // Within 1s of the audio the model's clip follows the audio length.
        durationSeconds: Math.min(PRO_CLIP_LIMITS.maxClipSeconds, Math.max(PRO_CLIP_LIMITS.minClipSeconds, Math.round(length))),
        speech: { startSeconds, endSeconds },
        windowSeconds: round3(length),
      });
    }
  }
  return jobs;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

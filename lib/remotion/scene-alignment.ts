import type { VideoGenerationScene, VideoGenerationTranscript } from "../types/database";
import { alignNarrationSegments } from "./narration-alignment";

export type AlignedScene = {
  index: number;
  voiceover: string;
  imagePrompt: string;
  imageUrl: string | null;
  videoUrl: string | null;
  videoDurationSeconds: number | null;
  videoMuted: boolean;
  startSec: number;
  endSec: number;
};

/** Content-matched word boundaries, with safe estimates when STT diverges. */
export function alignScenesToTranscript(
  scenes: VideoGenerationScene[],
  transcript: VideoGenerationTranscript,
): AlignedScene[] {
  const sorted = [...scenes].sort((a, b) => a.index - b.index);
  const aligned = alignNarrationSegments(
    sorted.map((scene) => ({ index: scene.index, text: scene.voiceover })), transcript,
  );
  return sorted.map((scene, i) => ({
    index: scene.index,
    voiceover: scene.voiceover,
    imagePrompt: scene.imagePrompt,
    imageUrl: scene.image?.url ?? null,
    videoUrl: scene.video?.url ?? null,
    videoDurationSeconds: scene.video?.sourceDurationSeconds ?? scene.video?.durationSeconds ?? null,
    videoMuted: scene.video?.muted ?? true,
    startSec: aligned.segments[i].startSec,
    endSec: aligned.segments[i].endSec,
  }));
}

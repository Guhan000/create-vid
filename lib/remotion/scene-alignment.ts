import type {
  VideoGenerationScene,
  VideoGenerationTranscript,
} from "@/lib/types/database";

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

function countWords(text: string): number {
  return text.split(/\s+/).filter((w) => w.trim().length > 0).length;
}

function endOfLastWord(transcript: VideoGenerationTranscript): number {
  let max = 0;
  for (const w of transcript.words) {
    if (w.end > max) max = w.end;
  }
  return max;
}

/**
 * Distribute the transcript's word-level timings across scenes proportional to
 * each scene's voiceover word count. The result is a list of {start,end}
 * windows in seconds, contiguous and covering the full audio duration.
 *
 * We anchor the first scene at 0 and the last at the audio's true end so the
 * video bookends exactly with the voiceover.
 */
export function alignScenesToTranscript(
  scenes: VideoGenerationScene[],
  transcript: VideoGenerationTranscript,
): AlignedScene[] {
  const sorted = [...scenes].sort((a, b) => a.index - b.index);

  const audioDuration =
    transcript.audioDurationSecs && transcript.audioDurationSecs > 0
      ? transcript.audioDurationSecs
      : endOfLastWord(transcript);

  const wordsOnly = transcript.words.filter((w) => w.type === "word");
  const totalTranscriptWords = wordsOnly.length;

  if (totalTranscriptWords === 0 || sorted.length === 0) {
    // Fallback: equal split.
    const segment = audioDuration / Math.max(1, sorted.length);
    return sorted.map((scene, i) => ({
      index: scene.index,
      voiceover: scene.voiceover,
      imagePrompt: scene.imagePrompt,
      imageUrl: scene.image?.url ?? null,
      videoUrl: scene.video?.url ?? null,
      videoDurationSeconds:
        scene.video?.sourceDurationSeconds ?? scene.video?.durationSeconds ?? null,
      videoMuted: scene.video?.muted ?? true,
      startSec: segment * i,
      endSec: segment * (i + 1),
    }));
  }

  const sceneWordCounts = sorted.map((s) => Math.max(1, countWords(s.voiceover)));
  const totalSceneWords =
    sceneWordCounts.reduce((a, b) => a + b, 0) || sorted.length;

  // Pick the index of the FIRST transcript word for each scene.
  const startWordIndices: number[] = [0];
  let cursor = 0;
  for (let i = 0; i < sorted.length - 1; i++) {
    cursor += Math.round(
      (sceneWordCounts[i] / totalSceneWords) * totalTranscriptWords,
    );
    cursor = Math.max(
      startWordIndices[startWordIndices.length - 1] + 1,
      Math.min(cursor, totalTranscriptWords - 1),
    );
    startWordIndices.push(cursor);
  }

  return sorted.map((scene, i) => {
    const startSec = i === 0 ? 0 : wordsOnly[startWordIndices[i]]?.start ?? 0;
    const endSec =
      i === sorted.length - 1
        ? audioDuration
        : wordsOnly[startWordIndices[i + 1]]?.start ?? audioDuration;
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

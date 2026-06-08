import type { TranscriptionStepResult, TranscriptWord } from "./types";
import type { VideoScriptPack } from "@/lib/video-script/types";

function tokenizeWords(text: string): string[] {
  return text
    .split(/\s+/)
    .map((word) => word.trim())
    .filter(Boolean);
}

export function buildSyntheticTranscriptFromScript(params: {
  script: VideoScriptPack;
  durationSeconds: number;
}): TranscriptionStepResult {
  const text = params.script.fullVoiceoverScript;
  const words = tokenizeWords(text);
  const duration = Math.max(3, params.durationSeconds);
  const wordDuration = words.length > 0 ? duration / words.length : duration;

  const timedWords: TranscriptWord[] = words.map((word, index) => {
    const start = index * wordDuration;
    const end = index === words.length - 1 ? duration : (index + 1) * wordDuration;
    return {
      text: word,
      start,
      end: Math.max(start + 0.08, end),
      type: "word",
    };
  });

  return {
    text,
    languageCode: "script",
    modelId: "script_timing_v1",
    words: timedWords,
    audioDurationSecs: duration,
  };
}

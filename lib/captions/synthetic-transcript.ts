import type { TranscriptionStepResult, TranscriptWord } from "./types";
import type { VideoScriptPack } from "@/lib/video-script/types";

function tokenizeWords(text: string, locale: string): string[] {
  return [...new Intl.Segmenter(locale, { granularity: "word" }).segment(text)]
    .filter((part) => part.isWordLike)
    .map((part) => part.segment.trim())
    .filter(Boolean);
}

export function buildSyntheticTranscriptFromScript(params: {
  script: VideoScriptPack;
  durationSeconds: number;
}): TranscriptionStepResult {
  const text = params.script.fullVoiceoverScript;
  const locale = params.script.narrationLocale ?? "en-US";
  const words = tokenizeWords(text, locale);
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
    languageCode: locale,
    modelId: "script_timing_v1",
    words: timedWords,
    audioDurationSecs: duration,
  };
}

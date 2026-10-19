import type { TranscriptionStepResult, TranscriptWord } from "./types";
import type { MainVideoInputProps, RenderScene } from "../remotion/types";
import { transcribeAudioFromUrl } from "../elevenlabs/speech-to-text";

type TimedClip = { scene: RenderScene; transcript: TranscriptionStepResult };

/** Convert source-MP4 timestamps into the composition timeline, including retimed clips. */
export function mapFinalClipTranscript(
  clips: TimedClip[],
  fps: number,
  durationInFrames: number,
): TranscriptionStepResult {
  const words: TranscriptWord[] = [];
  for (const { scene, transcript } of clips) {
    const rate = scene.videoPlaybackRate ?? 1;
    if (!Number.isFinite(rate) || rate <= 0) throw new Error(`Invalid video playback rate for scene ${scene.index}.`);
    const sourceWords = transcript.words.filter((word) =>
      word.type === "word" && word.text.trim() && Number.isFinite(word.start) &&
      Number.isFinite(word.end) && word.start >= 0 && word.end > word.start,
    );
    if (!sourceWords.length) throw new Error(`No usable spoken-word timestamps in scene ${scene.index}.`);
    const sceneStart = scene.startFrame / fps;
    const sceneEnd = Math.min(scene.endFrame, durationInFrames) / fps;
    const mappedBefore = words.length;
    for (const word of sourceWords) {
      const start = sceneStart + word.start / rate;
      const end = Math.min(sceneEnd, sceneStart + word.end / rate);
      if (start < sceneEnd && end > start) words.push({ ...word, start, end });
    }
    if (words.length === mappedBefore) {
      throw new Error(`Spoken-word timestamps fall outside rendered scene ${scene.index}.`);
    }
  }
  words.sort((a, b) => a.start - b.start);
  if (!words.length) throw new Error("No usable spoken-word timestamps remain in the rendered video.");
  return {
    text: words.map((word) => word.text).join(" "),
    languageCode: clips.find((clip) => clip.transcript.languageCode !== "und")?.transcript.languageCode ?? "und",
    modelId: clips[0]?.transcript.modelId ?? "scribe_v2",
    words,
    audioDurationSecs: durationInFrames / fps,
  };
}

/** Transcribe the actual presenter clips, not the script or pre-generation TTS. */
export async function transcribeFinalSceneVideos(
  input: MainVideoInputProps,
  languageCode?: string,
): Promise<TranscriptionStepResult> {
  const scenes = [...input.scenes].sort((a, b) => a.startFrame - b.startFrame);
  if (!scenes.length || scenes.some((scene) => !scene.videoUrl)) {
    throw new Error("Captioned presenter video is missing a final MP4 clip.");
  }
  const clips: TimedClip[] = [];
  // Deliberately sequential: concurrent Scribe requests share the same ElevenLabs account limit.
  for (const scene of scenes) {
    const transcript = await transcribeAudioFromUrl({
      audioUrl: scene.videoUrl!,
      languageCode,
      sourceKind: "video",
    });
    clips.push({ scene, transcript });
  }
  return mapFinalClipTranscript(clips, input.fps, input.durationInFrames);
}

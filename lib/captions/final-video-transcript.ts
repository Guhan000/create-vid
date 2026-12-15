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
  // One quiet or clipped presenter scene should lose its captions, not the
  // whole paid video. Only fail when nothing at all can be captioned.
  const skippedScenes: string[] = [];
  for (const { scene, transcript } of clips) {
    const rate = scene.videoPlaybackRate ?? 1;
    if (!Number.isFinite(rate) || rate <= 0) throw new Error(`Invalid video playback rate for scene ${scene.index}.`);
    const sourceWords = transcript.words.filter((word) =>
      word.type === "word" && word.text.trim() && Number.isFinite(word.start) &&
      Number.isFinite(word.end) && word.start >= 0 && word.end > word.start,
    );
    if (!sourceWords.length) {
      skippedScenes.push(`No usable spoken-word timestamps in scene ${scene.index}.`);
      continue;
    }
    const sceneStart = scene.startFrame / fps;
    const sceneEnd = Math.min(scene.endFrame, durationInFrames) / fps;
    // AI Film v2: the clip starts this far in (silent lead-in cut); 0 everywhere else.
    const trim = (scene.videoTrimStartFrames ?? 0) / fps;
    const mappedBefore = words.length;
    for (const word of sourceWords) {
      if (word.end - trim <= 0) continue;
      const start = sceneStart + Math.max(0, word.start - trim) / rate;
      const end = Math.min(sceneEnd, sceneStart + (word.end - trim) / rate);
      if (start < sceneEnd && end > start) words.push({ ...word, start, end });
    }
    if (words.length === mappedBefore) {
      skippedScenes.push(`Spoken-word timestamps fall outside rendered scene ${scene.index}.`);
    }
  }
  if (!words.length) {
    throw new Error(skippedScenes.length === 1
      ? skippedScenes[0]
      : `No usable spoken-word timestamps remain in the rendered video. ${skippedScenes.join(" ")}`);
  }
  if (skippedScenes.length) {
    console.warn("Final presenter captions skipped scenes", { skippedScenes });
  }
  words.sort((a, b) => a.start - b.start);
  return {
    text: words.map((word) => word.text).join(" "),
    languageCode: clips.find((clip) => clip.transcript.languageCode !== "und")?.transcript.languageCode ?? "und",
    modelId: clips[0]?.transcript.modelId ?? "scribe_v2",
    words,
    audioDurationSecs: durationInFrames / fps,
  };
}

export function isNoSpeechError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /no (?:speech|audio|voice)|silent|empty audio/i.test(message);
}

/** Transcribe the actual presenter clips, not the script or pre-generation TTS. */
export async function transcribeFinalSceneVideos(
  input: MainVideoInputProps,
  languageCode?: string,
): Promise<TranscriptionStepResult> {
  // AI Film: a shot shown as a still (its clip was blocked) has nothing to hear.
  const scenes = [...input.scenes].filter((scene) => !scene.stillFallback).sort((a, b) => a.startFrame - b.startFrame);
  if (!scenes.length || scenes.some((scene) => !scene.videoUrl)) {
    throw new Error("Captioned presenter video is missing a final MP4 clip.");
  }
  const clips: TimedClip[] = [];
  // Deliberately sequential: concurrent Scribe requests share the same ElevenLabs account limit.
  for (const scene of scenes) {
    try {
      const transcript = await transcribeAudioFromUrl({
        audioUrl: scene.videoUrl!,
        languageCode,
        sourceKind: "video",
      });
      clips.push({ scene, transcript });
    } catch (error) {
      // Scribe rejects clips it hears no speech in; treat that scene as silent
      // rather than failing every caption. Transient errors still bubble up.
      if (!isNoSpeechError(error)) throw error;
      clips.push({ scene, transcript: { text: "", languageCode: "und", modelId: "scribe_v2", words: [], audioDurationSecs: null } });
    }
  }
  return mapFinalClipTranscript(clips, input.fps, input.durationInFrames);
}

/**
 * Pipeline v2 presenter take: one continuous clip whose time is the video's
 * time, so its transcript needs no remapping. A take Scribe hears no speech in
 * yields an empty transcript (shots then cut at even intervals).
 */
export async function transcribePresenterTake(
  takeUrl: string,
  languageCode?: string,
): Promise<TranscriptionStepResult> {
  if (!takeUrl) throw new Error("The presenter take is missing its final MP4.");
  try {
    return await transcribeAudioFromUrl({ audioUrl: takeUrl, languageCode, sourceKind: "video" });
  } catch (error) {
    if (!isNoSpeechError(error)) throw error;
    return { text: "", languageCode: "und", modelId: "scribe_v2", words: [], audioDurationSecs: null };
  }
}

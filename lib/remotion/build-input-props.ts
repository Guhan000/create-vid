import { chunkTranscriptWords } from "@/lib/captions/chunk-words";
import {
  applyCaptionSettings,
  CAPTION_OFF_ID,
  getCaptionStyleById,
  type CaptionSettings,
} from "@/lib/captions/styles";
import {
  getMusicTrackById,
  normalizeMusicSettings,
  type MusicSettings,
} from "@/lib/music/catalog";
import { secondsToFrames, VIDEO_FPS } from "@/lib/remotion/composition-config";
import { alignScenesToTranscript } from "@/lib/remotion/scene-alignment";
import type {
  RenderBackgroundMusic,
  MainVideoInputProps,
  RenderCaptionChunk,
  RenderScene,
  SceneAnimation,
} from "@/lib/remotion/types";
import type {
  VideoGenerationAspectId,
  VideoGenerationScene,
  VideoGenerationTranscript,
} from "@/lib/types/database";

const SCENE_ANIMATIONS: SceneAnimation[] = [
  "fadeIn",
  "zoomIn",
  "slideUp",
  "slideDown",
];

function pickSceneAnimation(index: number): SceneAnimation {
  return SCENE_ANIMATIONS[index % SCENE_ANIMATIONS.length];
}

export type BuildInputPropsInput = {
  aspect: VideoGenerationAspectId;
  title: string | null;
  voiceAudioUrl: string;
  scenes: VideoGenerationScene[];
  transcript: VideoGenerationTranscript;
  captionStyleId: string | null;
  musicTrackId: string | null;
  musicAudioUrl: string | null;
  musicSettings?: Partial<MusicSettings> | null;
  captionSettings?: Partial<CaptionSettings> | null;
  preferSceneVideo?: boolean;
};

function resolveBackgroundMusic(
  musicTrackId: string | null,
  musicAudioUrl: string | null,
  musicSettings?: Partial<MusicSettings> | null,
): RenderBackgroundMusic | null {
  const track = getMusicTrackById(musicTrackId);
  if (!track || !musicAudioUrl) {
    return null;
  }
  const settings = normalizeMusicSettings(musicSettings);

  return {
    trackId: track.id,
    url: musicAudioUrl,
    volume: settings.volume,
  };
}

/**
 * Pure orchestrator that turns the persisted generation data into a ready-to-
 * render Remotion input payload. Runs in the Inngest function (server side)
 * just before triggering the Lambda render.
 */
export function buildMainVideoInputProps(
  input: BuildInputPropsInput,
): MainVideoInputProps {
  const aligned = alignScenesToTranscript(input.scenes, input.transcript);

  // Total duration anchored to the last aligned scene (which is anchored to
  // the audio's true end inside alignScenesToTranscript).
  const totalSec = Math.max(
    1,
    aligned[aligned.length - 1]?.endSec ?? 1,
  );
  const durationInFrames = secondsToFrames(totalSec);

  const renderScenes: RenderScene[] = aligned
    .filter((s) => Boolean(input.preferSceneVideo ? s.videoUrl : s.imageUrl))
    .map((s, i) => ({
      index: s.index,
      sourceType: input.preferSceneVideo ? "video" : "image",
      imageUrl: s.imageUrl ?? "",
      videoUrl: s.videoUrl,
      startFrame: secondsToFrames(s.startSec),
      endFrame: secondsToFrames(s.endSec),
      animation: pickSceneAnimation(i),
    }));

  if (input.preferSceneVideo) {
    const missingVideoScenes = aligned
      .filter((scene) => !scene.videoUrl)
      .map((scene) => scene.index);
    if (missingVideoScenes.length > 0) {
      throw new Error(
        `Full AI render is missing generated video clips for scene(s): ${missingVideoScenes.join(", ")}.`,
      );
    }
  }

  const captionStyle = getCaptionStyleById(input.captionStyleId ?? CAPTION_OFF_ID);
  const resolvedStyle = captionStyle ?? getCaptionStyleById(CAPTION_OFF_ID)!;
  const backgroundMusic = resolveBackgroundMusic(
    input.musicTrackId,
    input.musicAudioUrl,
    input.musicSettings,
  );
  const renderCaptionStyle = applyCaptionSettings(
    resolvedStyle.render,
    input.captionSettings,
  );

  const chunks: RenderCaptionChunk[] =
    resolvedStyle.id === "off"
      ? []
      : chunkTranscriptWords(input.transcript.words, {
          maxWordsPerChunk: resolvedStyle.render.maxWordsPerChunk,
        }).map((chunk) => ({
          text: chunk.text,
          startFrame: secondsToFrames(chunk.startSec),
          endFrame: secondsToFrames(chunk.endSec),
          words: chunk.words.map((w) => ({
            text: w.text,
            startFrame: secondsToFrames(w.startSec),
            endFrame: secondsToFrames(w.endSec),
          })),
        }));

  return {
    aspect: input.aspect,
    fps: VIDEO_FPS,
    durationInFrames,
    voiceAudioUrl: input.voiceAudioUrl,
    backgroundMusic,
    title: input.title,
    scenes: renderScenes,
    captions: {
      styleId: resolvedStyle.id,
      render: renderCaptionStyle,
      chunks,
    },
  };
}

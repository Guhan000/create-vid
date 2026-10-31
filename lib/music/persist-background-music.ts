import { composeBackgroundMusicToMp3 } from "@/lib/elevenlabs/music";
import { buildGenerationAssetKey, contentVersion, versionedFilename } from "@/lib/r2/object-keys";
import { uploadPublicMp3 } from "@/lib/r2/upload-public-mp3";
import { getMusicTrackById, normalizeMusicSettings, resolveMusicAssetUrl, type MusicSettings, type MusicTrack } from "./catalog";
import {
  buildMusicCompositionPlan,
  parseMusicPalette,
  type MusicPalette,
} from "./composition-plan";
import { readGenerationAudioContext } from "@/lib/video-generations/audio-context";
import { narrationSourceDuration } from "@/lib/remotion/narration-alignment";
import { musicModel } from "@/lib/elevenlabs/model-routing";
import { masterAudioBuffer } from "@/lib/audio-mastering/client";

const PUBLIC_AUDIO_READINESS_ATTEMPTS = 6;
const PUBLIC_AUDIO_READINESS_DELAY_MS = 350;

export type MusicGenerationMetadata = {
  mastering?: import("@/lib/audio-mastering/contract").MasteringReport;
  version: 1;
  modelId: string;
  durationSeconds: number;
  compositionPlan: import("./composition-plan").MusicCompositionPlan | null;
};

export type BackgroundMusicStepResult = {
  generation?: MusicGenerationMetadata;
  trackId: string;
  audioUrl: string;
  audioObjectKey: string;
  contentType: "audio/mpeg";
  durationSeconds: number;
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function assertPublicAudioIsReadable(audioUrl: string): Promise<void> {
  let lastError = "unknown error";

  for (
    let attempt = 1;
    attempt <= PUBLIC_AUDIO_READINESS_ATTEMPTS;
    attempt += 1
  ) {
    try {
      const headResponse = await fetch(audioUrl, {
        method: "HEAD",
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });

      if (headResponse.ok) {
        return;
      }

      // Some public object hosts do not support HEAD consistently. A tiny range
      // request validates the same URL Remotion Lambda will need to download.
      const getResponse = await fetch(audioUrl, {
        method: "GET",
        headers: { Range: "bytes=0-1" },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });

      if (getResponse.ok || getResponse.status === 206) {
        return;
      }

      lastError = `HTTP ${getResponse.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }

    await wait(PUBLIC_AUDIO_READINESS_DELAY_MS * attempt);
  }

  throw new Error(
    `Background music uploaded but is not publicly readable yet: ${audioUrl} (${lastError}).`,
  );
}

function buildElevenMusicPrompt(params: {
  track: MusicTrack;
  title: string | null;
  videoPrompt: string | null;
  palette: MusicPalette;
}): string {
  const { track, palette } = params;
  return [
    "Instrumental background music for a short-form AI video.",
    "No vocals, no lyrics, no spoken words. Leave clear space for narration.",
    `Mood: ${palette.mood ?? track.mood}. Intensity: ${palette.energy ?? track.intensity}. Target tempo: around ${palette.bpm ?? track.bpm} BPM.`,
    `Creative direction: ${track.description}`,
    `Style tags: ${track.tags.join(", ")}.`,
    palette.genre ? `Genre: ${palette.genre}.` : null,
    palette.instruments?.length ? `Featured instruments: ${palette.instruments.join(", ")}.` : null,
    palette.culturalProfile ? `User-selected regional sound: ${palette.culturalProfile}.` : null,
    palette.presentation ? `Arrangement: ${palette.presentation}.` : null,
    palette.brightness ? `Brightness: ${palette.brightness}.` : null,
    palette.percussion ? `Percussion: ${palette.percussion}.` : null,
    palette.loopable ? "Resolve to a loop-friendly ending." : null,
    params.title ? `Video title: ${params.title}.` : null,
    params.videoPrompt ? `Video topic/context: ${params.videoPrompt}.` : null,
    "Polished social-video backing track, clean mix, emotionally supportive, not distracting.",
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 2000);
}

function readOperatorPalette(): MusicPalette {
  try {
    return parseMusicPalette(JSON.parse(process.env.VIDEO_MUSIC_PALETTE_JSON || "{}"));
  } catch (error) {
    console.error("Ignoring invalid VIDEO_MUSIC_PALETTE_JSON", {
      message: error instanceof Error ? error.message : String(error),
    });
    return {};
  }
}

function isRejectedMusicPrompt(error: unknown): boolean {
  const status =
    (error as { statusCode?: unknown; status?: unknown })?.statusCode ??
    (error as { status?: unknown })?.status;
  return status === 400 || status === 422;
}

export async function generateAndPersistBackgroundMusic(params: {
  userId: string;
  generationId: string;
  musicTrackId: string | null;
  musicSettings?: MusicSettings | null;
  title: string | null;
  videoPrompt: string;
  durationSeconds: number;
}): Promise<BackgroundMusicStepResult | null> {
  const track = getMusicTrackById(params.musicTrackId);
  if (!track) {
    return null;
  }
  // Pipeline v2 "library": the catalog track is played as-is (no composition,
  // no credits). The renderer loops it under the narration with fades.
  if (params.musicSettings?.source === "library") return libraryTrackResult(track);

  const modelId = musicModel();
  const userPalette = normalizeMusicSettings(params.musicSettings).palette;
  const operatorPalette = process.env.VIDEO_STORY_MUSIC_ENABLED === "true" && modelId === "music_v2_5"
    ? readOperatorPalette()
    : {};
  // An explicit user tempo wins over the operator's suggested range instead of
  // failing validation.
  const { bpmRange: operatorBpmRange, ...operatorDefaults } = operatorPalette;
  const palette = parseMusicPalette({
    ...operatorDefaults,
    ...(userPalette?.bpm === undefined && operatorBpmRange ? { bpmRange: operatorBpmRange } : {}),
    ...userPalette,
  });

  const context =
    process.env.VIDEO_STORY_MUSIC_ENABLED === "true"
      ? await readGenerationAudioContext(params.generationId)
      : null;
  const enhanced = context?.generator_family === "faceless";
  const musicDurationSeconds = Math.max(
    3,
    enhanced && context.transcript
      ? narrationSourceDuration(context.transcript)
      : params.durationSeconds,
  );
  const compositionPlan =
    enhanced && modelId === "music_v2_5"
      ? buildMusicCompositionPlan({
          track,
          durationSeconds: musicDurationSeconds,
          story: context.production_plan?.story,
          beatTimings:
            context.audio_timeline?.scenes.method === "matched"
              ? context.audio_timeline.scenes.segments.map((segment) => ({
                  purpose:
                    context.production_plan?.beats.find(
                      (beat) => beat.sceneIndex === segment.index,
                    )?.purpose ?? "",
                  startSeconds: segment.startSec,
                }))
              : undefined,
          palette,
        })
      : undefined;
  const compose = (withVideoContext: boolean) => composeBackgroundMusicToMp3({
    prompt: buildElevenMusicPrompt({
      track,
      title: withVideoContext ? params.title : null,
      videoPrompt: withVideoContext ? params.videoPrompt : null,
      palette,
    }),
    durationSeconds: musicDurationSeconds,
    modelId,
    compositionPlan,
  });
  let buffer: Buffer;
  try {
    buffer = await compose(true);
  } catch (error) {
    // Free-form user text (artist, song or brand names) is the usual cause of
    // a rejected music prompt; retry once with the catalog direction only.
    if (compositionPlan || !isRejectedMusicPrompt(error)) throw error;
    buffer = await compose(false);
  }
  const mastered = await masterAudioBuffer(buffer, "music");
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: versionedFilename(`music-${track.id}.mp3`, await contentVersion(mastered.buffer)),
  });
  const audioUrl = await uploadPublicMp3({
    objectKey,
    body: mastered.buffer,
  });
  await assertPublicAudioIsReadable(audioUrl);

  return {
    generation: {
      version: 1,
      modelId,
      durationSeconds: musicDurationSeconds,
      compositionPlan: compositionPlan ?? null,
      mastering: mastered.report,
    },
    trackId: track.id,
    audioUrl,
    audioObjectKey: objectKey,
    contentType: "audio/mpeg",
    durationSeconds: musicDurationSeconds,
  };
}

/** A library track used as-is; its public URL comes from the music library base. */
export function libraryTrackResult(track: { id: string; assetKey: string; durationSeconds: number }): BackgroundMusicStepResult {
  const audioUrl = resolveMusicAssetUrl(track.assetKey);
  if (!audioUrl) {
    throw new Error("Library music needs MUSIC_LIBRARY_BASE_URL or R2_PUBLIC_BASE_URL to be configured.");
  }
  return {
    trackId: track.id,
    audioUrl,
    audioObjectKey: track.assetKey,
    contentType: "audio/mpeg",
    durationSeconds: track.durationSeconds,
  };
}

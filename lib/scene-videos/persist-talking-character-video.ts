import {
  generatePVideoAvatarUrl,
  type PVideoAvatarResolution,
} from "@/lib/replicate/p-video-avatar";
import { buildGenerationAssetKey } from "@/lib/r2/object-keys";
import { uploadPublicVideo } from "@/lib/r2/upload-public-video";
import type { VideoScriptPack } from "@/lib/video-script/types";
import type { SceneImageResult } from "@/lib/scene-images/persist-scene-image";
import type { SceneVideoResult } from "./persist-scene-video";

export type TalkingCharacterQualityId = "high" | "ultra_high";
export type TalkingCharacterVoiceSource = "manual" | "video";

export function talkingCharacterQualityToResolution(
  quality: TalkingCharacterQualityId | null | undefined,
): PVideoAvatarResolution {
  return quality === "ultra_high" ? "1080p" : "720p";
}

export function composeTalkingCharacterImagePrompt(params: {
  prompt: string;
  title: string | null;
  aspect: string;
}): string {
  return [
    "Create a first frame for a viral talking-character short-form video scene.",
    "Subject: one original 3D stylized character, mascot, creature, object-character, or non-human presenter designed for expressive speech and clean lip-sync.",
    "Composition: medium close-up, face and mouth clearly visible, looking at camera, strong silhouette, mobile-first framing, safe margins for captions.",
    `Aspect ratio target: ${params.aspect}.`,
    params.title ? `Video title/context: ${params.title}.` : null,
    `User concept and scene direction: ${params.prompt.trim()}.`,
    "Brainrot social format: surreal but readable, meme-ready, bright production lighting, high-detail textures, playful exaggerated expression, modern TikTok/Reels energy.",
    "If this is one scene in a sequence, preserve the same core character identity, silhouette, material/wardrobe logic, palette, and lighting while changing only the beat-specific expression, gesture, or background emphasis.",
    "Keep the character original. Do not imitate copyrighted characters, celebrities, logos, brand mascots, UI, captions, subtitles, watermark, or text overlays.",
  ]
    .filter(Boolean)
    .join(" ");
}

export function composeTalkingCharacterVideoPrompt(params: {
  prompt: string;
  script: VideoScriptPack;
  speechText?: string;
  sceneIndex?: number;
  sceneCount?: number;
  sceneDirection?: string | null;
  voiceSource: TalkingCharacterVoiceSource;
  durationSeconds: number;
}): string {
  return [
    "The character is talking directly to camera with natural lip sync.",
    params.sceneIndex && params.sceneCount
      ? `Scene ${params.sceneIndex} of ${params.sceneCount}.`
      : null,
    params.sceneDirection?.trim()
      ? `Scene direction: ${params.sceneDirection.trim()}.`
      : null,
    "Use subtle head motion, blinking, expressive facial acting, and a clean final mouth closure after the last word.",
    "Keep the same identity, framing, lighting, camera angle, and background from the source image.",
    "No subtitles, captions, lower thirds, UI, logos, watermarks, random text, extra speakers, scene cuts, frozen face, or abrupt ending.",
  ]
    .filter(Boolean)
    .join(" ");
}

function parseMp4DurationSeconds(buffer: Buffer): number | null {
  function readBoxSize(offset: number, end: number): { size: number; header: number } | null {
    if (offset + 8 > end) return null;
    const size32 = buffer.readUInt32BE(offset);
    if (size32 === 0) return { size: end - offset, header: 8 };
    if (size32 === 1) {
      if (offset + 16 > end) return null;
      const size64 = buffer.readBigUInt64BE(offset + 8);
      if (size64 > BigInt(Number.MAX_SAFE_INTEGER)) return null;
      return { size: Number(size64), header: 16 };
    }
    return { size: size32, header: 8 };
  }

  function findMvhd(start: number, end: number): number | null {
    let offset = start;
    while (offset + 8 <= end) {
      const box = readBoxSize(offset, end);
      if (!box || box.size < box.header || offset + box.size > end) return null;
      const type = buffer.toString("ascii", offset + 4, offset + 8);
      if (type === "mvhd") return offset + box.header;
      if (type === "moov") {
        const nested = findMvhd(offset + box.header, offset + box.size);
        if (nested != null) return nested;
      }
      offset += box.size;
    }
    return null;
  }

  const mvhd = findMvhd(0, buffer.length);
  if (mvhd == null || mvhd + 20 > buffer.length) return null;
  const version = buffer.readUInt8(mvhd);
  const timingOffset = version === 1 ? mvhd + 20 : mvhd + 12;
  if (version !== 0 && version !== 1) return null;
  if (timingOffset + (version === 1 ? 12 : 8) > buffer.length) return null;

  const timescale = buffer.readUInt32BE(timingOffset);
  if (!Number.isFinite(timescale) || timescale <= 0) return null;
  const duration =
    version === 1
      ? Number(buffer.readBigUInt64BE(timingOffset + 4))
      : buffer.readUInt32BE(timingOffset + 4);
  const seconds = duration / timescale;
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

export async function generateAndPersistTalkingCharacterVideo(params: {
  userId: string;
  generationId: string;
  sceneIndex?: number;
  image: SceneImageResult;
  prompt: string;
  script: VideoScriptPack;
  speechText?: string;
  voiceSource: TalkingCharacterVoiceSource;
  audioUrl: string | null;
  audioDurationSeconds?: number | null;
  targetDurationSeconds: number;
  resolution: PVideoAvatarResolution;
}): Promise<SceneVideoResult> {
  const speechText =
    params.speechText?.trim() || params.script.fullVoiceoverScript.trim();
  const pVideoResult = await generatePVideoAvatarUrl({
    imageUrl: params.image.imageUrl,
    audioUrl: params.voiceSource === "manual" ? params.audioUrl : null,
    resolution: params.resolution,
    videoPrompt: composeTalkingCharacterVideoPrompt({
      prompt: params.prompt,
      script: params.script,
      speechText,
      sceneIndex: params.sceneIndex,
      sceneCount: params.script.scenes.length,
      sceneDirection:
        params.sceneIndex != null
          ? params.script.scenes.find((scene) => scene.index === params.sceneIndex)
              ?.imagePrompt
          : null,
      voiceSource: params.voiceSource,
      durationSeconds: params.targetDurationSeconds,
    }),
    voiceScript: params.voiceSource === "video" ? speechText : null,
    voicePrompt: "Say the following.",
    voiceLanguage: "English (US)",
    voice: "Zephyr (Female)",
    negativePrompt: "",
    strengthNegativePrompt: 0.5,
    disableSafetyFilter: true,
    disablePromptUpsampling: false,
    maxWaitMs: params.voiceSource === "manual" ? 900_000 : 360_000,
  });

  const downloadRes = await fetch(pVideoResult.videoUrl);
  if (!downloadRes.ok) {
    throw new Error(
      `Failed to download P-Video talking-character clip (${downloadRes.status} ${downloadRes.statusText}).`,
    );
  }
  const arrayBuffer = await downloadRes.arrayBuffer();
  if (arrayBuffer.byteLength === 0) {
    throw new Error("P-Video returned an empty talking-character video body.");
  }
  const videoBuffer = Buffer.from(arrayBuffer);
  const actualDurationSeconds = parseMp4DurationSeconds(videoBuffer);

  const sceneIndex = params.sceneIndex ?? 1;
  const sceneIdPadded = String(sceneIndex).padStart(2, "0");
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename:
      params.voiceSource === "manual" && params.sceneIndex == null
        ? "talking-character-video.mp4"
        : `talking-character-scene-${sceneIdPadded}.mp4`,
  });
  const videoUrl = await uploadPublicVideo({
    objectKey,
    body: videoBuffer,
    contentType: "video/mp4",
  });

  return {
    sceneIndex,
    videoUrl,
    objectKey,
    predictionId: pVideoResult.predictionId,
    modelId: pVideoResult.modelId,
    contentType: "video/mp4",
    durationSeconds: params.targetDurationSeconds,
    resolution: params.resolution,
    sourceId: params.voiceSource,
    sourceUrl: params.image.imageUrl,
    thumbnailUrl: params.image.imageUrl,
    sourceDurationSeconds:
      actualDurationSeconds ??
      (params.voiceSource === "manual"
        ? params.audioDurationSeconds && params.audioDurationSeconds > 0
          ? params.audioDurationSeconds
          : params.targetDurationSeconds
        : params.targetDurationSeconds),
    searchQuery: params.script.title,
    muted: params.voiceSource === "manual" && params.sceneIndex == null,
  };
}

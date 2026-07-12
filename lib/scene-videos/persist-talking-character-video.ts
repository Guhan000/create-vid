import { generatePVideoUrl, type PVideoResolution } from "@/lib/replicate/p-video";
import { buildGenerationAssetKey } from "@/lib/r2/object-keys";
import { uploadPublicVideo } from "@/lib/r2/upload-public-video";
import type { VideoScriptPack } from "@/lib/video-script/types";
import type { SceneImageResult } from "@/lib/scene-images/persist-scene-image";
import type { SceneVideoResult } from "./persist-scene-video";

export type TalkingCharacterQualityId = "high" | "ultra_high";
export type TalkingCharacterVoiceSource = "manual" | "video";

export function talkingCharacterQualityToResolution(
  quality: TalkingCharacterQualityId | null | undefined,
): PVideoResolution {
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
  const speechDirection =
    params.voiceSource === "manual"
      ? "Use the supplied audio as the only speech source. Match mouth shapes, jaw movement, facial expression, and head motion tightly to the audio timing."
      : `Generate expressive native speech for this script and keep the delivery clear: "${params.speechText ?? params.script.fullVoiceoverScript}"`;

  return [
    "Animate the provided character image into a polished talking-character video.",
    `Target runtime: ${params.durationSeconds} seconds.`,
    params.sceneIndex && params.sceneCount
      ? `This is scene ${params.sceneIndex} of ${params.sceneCount}; it will be cut together with the other scenes in the final edit.`
      : null,
    speechDirection,
    params.sceneDirection?.trim()
      ? `Scene direction: ${params.sceneDirection.trim()}.`
      : null,
    "The character should speak directly to camera with energetic brainrot/UGC pacing, crisp facial acting, believable blinking, subtle body movement, and natural micro-expressions.",
    "Keep identity, proportions, outfit/materials, lighting, camera angle, background, and color palette consistent with the source image.",
    "The clip must maintain continuous speaking performance and character motion for the full target runtime. Do not finish early, freeze, or hold a still frame before the scene ends.",
    "Start the beat immediately and end cleanly; no intro pause, outro pause, fade to black, title card, or internal scene cut.",
    `Original user concept: ${params.prompt.trim()}.`,
    "No subtitles, no captions, no lower thirds, no UI, no logos, no watermarks, no random text, no extra speakers, no scene cuts, no malformed mouth, no frozen face.",
  ]
    .filter(Boolean)
    .join(" ");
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
  resolution: PVideoResolution;
}): Promise<SceneVideoResult> {
  const pVideoResult = await generatePVideoUrl({
    prompt: composeTalkingCharacterVideoPrompt({
      prompt: params.prompt,
      script: params.script,
      speechText: params.speechText,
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
    imageUrl: params.image.imageUrl,
    audioUrl: params.voiceSource === "manual" ? params.audioUrl : null,
    durationSeconds: params.targetDurationSeconds,
    resolution: params.resolution,
    fps: 24,
    draft: false,
    promptUpsampling: true,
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
    body: Buffer.from(arrayBuffer),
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
      params.voiceSource === "manual"
        ? params.audioDurationSeconds && params.audioDurationSeconds > 0
          ? params.audioDurationSeconds
          : params.targetDurationSeconds
        : Math.max(1, Math.min(10, Math.round(params.targetDurationSeconds))),
    searchQuery: params.script.title,
    muted: params.voiceSource === "manual" && params.sceneIndex == null,
  };
}

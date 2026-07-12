import type { AvatarPreset } from "@/lib/avatar/presets";
import {
  generatePVideoAvatarUrl,
  type PVideoAvatarResolution,
} from "@/lib/replicate/p-video-avatar";
import { buildGenerationAssetKey } from "@/lib/r2/object-keys";
import { uploadPublicVideo } from "@/lib/r2/upload-public-video";
import type { VideoScriptScene } from "@/lib/video-script/types";
import type { SceneVideoResult } from "./persist-scene-video";

export type AvatarQualityId = "high" | "ultra_high";

export function avatarQualityToResolution(
  quality: AvatarQualityId | null | undefined,
): PVideoAvatarResolution {
  return quality === "ultra_high" ? "1080p" : "720p";
}

function composeAvatarVideoPrompt(params: {
  avatarPreset: AvatarPreset;
  userPrompt?: string | null;
  scene?: VideoScriptScene | null;
  sceneCount?: number | null;
  title?: string | null;
  durationSeconds: number;
}): string {
  const sceneDirection = params.scene?.imagePrompt?.trim();
  const sceneLabel =
    params.scene && params.sceneCount && params.sceneCount > 1
      ? `scene ${params.scene.index} of ${params.sceneCount}`
      : params.scene
        ? `scene ${params.scene.index}`
        : "one continuous scene";
  return [
    params.avatarPreset.videoPrompt,
    `Create a polished ${params.durationSeconds}-second ${sceneLabel} for a short-form avatar presenter video.`,
    sceneDirection
      ? `Scene direction: ${sceneDirection}.`
      : "Scene direction: deliver the narration as one continuous creator-style talking-head take with confident eye contact and natural pacing.",
    "Audio-driven lip sync: follow the provided audio exactly. The mouth, jaw, lips, teeth, cheeks, and expression must synchronize tightly to the speech timing with no drifting or delayed mouth shapes.",
    "Use varied, organic presenter motion across the full clip: posture shifts, expressive emphasis, micro-expressions, and a little spontaneous speaking energy. Avoid robotic looping, frozen frames, sudden pose resets, internal cuts, jump cuts, or random scene changes.",
    "Start speaking immediately with no intro pause. End cleanly without a fade-out, outro card, or lingering silence because the editor will cut directly to the next scene.",
    "Keep the same identity, face, outfit, background, lighting, framing, and camera angle from the source avatar image for the entire clip. Change only expression, emphasis, mouth movement, gaze, head motion, and light gesture.",
    "Prioritize clean facial detail, stable eyes, natural teeth, consistent skin texture, and a sharp non-warping mouth area.",
    "The spoken content is already provided by the audio file. Never visualize, transcribe, translate, summarize, caption, subtitle, or display the spoken words.",
    "Absolutely no burned-in captions, subtitles, foreign-language subtitles, translated subtitles, speech bubbles, labels, signs, UI, logos, watermarks, title cards, or any visible written characters. Do not display words from the prompt or audio on screen.",
  ]
    .filter(Boolean)
    .join(" ");
}

export async function generateAndPersistAvatarVideo(params: {
  userId: string;
  generationId: string;
  sceneIndex?: number;
  avatarImageUrl: string;
  avatarPreset: AvatarPreset;
  userPrompt?: string | null;
  scene?: VideoScriptScene | null;
  sceneCount?: number | null;
  title?: string | null;
  fullScript?: string | null;
  audioUrl: string;
  audioDurationSeconds: number | null;
  targetDurationSeconds: number;
  resolution: PVideoAvatarResolution;
}): Promise<SceneVideoResult> {
  const avatarResult = await generatePVideoAvatarUrl({
    imageUrl: params.avatarImageUrl,
    audioUrl: params.audioUrl,
    resolution: params.resolution,
    videoPrompt: composeAvatarVideoPrompt({
      avatarPreset: params.avatarPreset,
      userPrompt: params.userPrompt,
      scene: params.scene,
      sceneCount: params.sceneCount,
      title: params.title,
      durationSeconds: params.targetDurationSeconds,
    }),
    strengthNegativePrompt: 4,
    disablePromptUpsampling: true,
  });

  const downloadRes = await fetch(avatarResult.videoUrl);
  if (!downloadRes.ok) {
    throw new Error(
      `Failed to download P-Video Avatar clip (${downloadRes.status} ${downloadRes.statusText}).`,
    );
  }
  const arrayBuffer = await downloadRes.arrayBuffer();
  if (arrayBuffer.byteLength === 0) {
    throw new Error("P-Video Avatar returned an empty video body.");
  }

  const sceneIndex = params.sceneIndex ?? 1;
  const sceneIdPadded = String(sceneIndex).padStart(2, "0");
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: params.sceneIndex
      ? `avatar-scene-${sceneIdPadded}.mp4`
      : "avatar-video.mp4",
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
    predictionId: avatarResult.predictionId,
    modelId: avatarResult.modelId,
    contentType: "video/mp4",
    durationSeconds: params.targetDurationSeconds,
    resolution: params.resolution,
    sourceId: params.avatarPreset.id,
    sourceUrl: params.avatarImageUrl,
    thumbnailUrl: params.avatarImageUrl,
    sourceDurationSeconds:
      params.audioDurationSeconds && params.audioDurationSeconds > 0
        ? params.audioDurationSeconds
        : params.targetDurationSeconds,
    muted: false,
    searchQuery: params.avatarPreset.label,
  };
}

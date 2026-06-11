import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { getR2S3Client } from "@/lib/r2/client";
import { publicObjectUrl } from "@/lib/r2/public-url";

const AVATAR_PREFIX = "avatars/";
const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export type AvatarPreset = {
  id: string;
  label: string;
  description: string;
  tag: string;
  objectKey: string;
  imageUrl: string;
  videoPrompt: string;
};

function extensionOf(objectKey: string): string {
  const lastDot = objectKey.lastIndexOf(".");
  return lastDot >= 0 ? objectKey.slice(lastDot).toLowerCase() : "";
}

export function isAvatarObjectKey(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.startsWith(AVATAR_PREFIX) &&
    !trimmed.includes("..") &&
    IMAGE_EXTENSIONS.has(extensionOf(trimmed))
  );
}

function filenameToLabel(objectKey: string): string {
  const filename = objectKey.split("/").pop() ?? objectKey;
  const withoutExt = filename.replace(/\.[^.]+$/, "");
  return withoutExt
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function buildAvatarVideoPrompt(label: string): string {
  return [
    `${label} speaks directly to camera in a natural UGC talking-head video.`,
    "Use realistic facial expressions, natural blinking, subtle head movement, and light conversational gestures.",
    "Keep the same person, outfit, framing, lighting, and background from the source image.",
    "No subtitles, no captions, no logos, no watermarks, no generated text overlays.",
  ].join(" ");
}

export function avatarObjectPublicUrl(objectKey: string): string {
  const publicBase = process.env.R2_PUBLIC_BASE_URL?.trim();
  if (!publicBase) {
    throw new Error("Missing R2_PUBLIC_BASE_URL for avatar preset images.");
  }
  return publicObjectUrl(publicBase, objectKey);
}

export function avatarPresetFromObjectKey(objectKey: string): AvatarPreset | null {
  const trimmed = objectKey.trim();
  if (!isAvatarObjectKey(trimmed)) {
    return null;
  }
  const label = filenameToLabel(trimmed);
  return {
    id: trimmed,
    label,
    description: `R2 avatar image: ${trimmed}`,
    tag: "R2 avatar",
    objectKey: trimmed,
    imageUrl: avatarObjectPublicUrl(trimmed),
    videoPrompt: buildAvatarVideoPrompt(label),
  };
}

export async function listAvatarPresetsFromR2(): Promise<AvatarPreset[]> {
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  if (!bucket) {
    throw new Error("Missing R2_BUCKET_NAME.");
  }

  const client = getR2S3Client();
  const response = await client.send(
    new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: AVATAR_PREFIX,
      MaxKeys: 100,
    }),
  );

  return (response.Contents ?? [])
    .map((item) => item.Key)
    .filter((key): key is string => Boolean(key && isAvatarObjectKey(key)))
    .sort((a, b) => a.localeCompare(b))
    .map((key) => avatarPresetFromObjectKey(key))
    .filter((preset): preset is AvatarPreset => Boolean(preset));
}

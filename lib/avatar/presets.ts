import { publicObjectUrl } from "@/lib/r2/public-url";

export type AvatarPresetId =
  | "ugc-founder"
  | "beauty-creator"
  | "tech-reviewer"
  | "wellness-coach"
  | "news-host"
  | "casual-guy";

export type AvatarPreset = {
  id: AvatarPresetId;
  label: string;
  description: string;
  tag: string;
  objectKey: string;
  videoPrompt: string;
};

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: "ugc-founder",
    label: "Founder UGC",
    description: "Confident young woman speaking directly to camera for product-led ads.",
    tag: "Female - Ads",
    objectKey: "avatars/ugc-founder.webp",
    videoPrompt:
      "A confident UGC creator speaks directly to camera with natural facial expressions, subtle head movement, and relaxed hand gestures.",
  },
  {
    id: "beauty-creator",
    label: "Beauty Creator",
    description: "Warm lifestyle presenter for skincare, wellness, and social proof videos.",
    tag: "Female - Lifestyle",
    objectKey: "avatars/beauty-creator.webp",
    videoPrompt:
      "A warm lifestyle creator speaks like a short-form product review, friendly smile, natural blinking, subtle expressive gestures.",
  },
  {
    id: "tech-reviewer",
    label: "Tech Reviewer",
    description: "Clear, modern creator energy for SaaS, apps, gadgets, and tutorials.",
    tag: "Female - Tech",
    objectKey: "avatars/tech-reviewer.webp",
    videoPrompt:
      "A modern tech creator explains clearly to camera, energetic but trustworthy, small hand gestures, clean UGC review style.",
  },
  {
    id: "wellness-coach",
    label: "Wellness Coach",
    description: "Calm, friendly presenter for personal growth, fitness, and education.",
    tag: "Female - Calm",
    objectKey: "avatars/wellness-coach.webp",
    videoPrompt:
      "A calm wellness creator speaks with empathy and confidence, soft smile, steady eye contact, subtle natural movement.",
  },
  {
    id: "news-host",
    label: "News Host",
    description: "Polished presenter for updates, explainers, and fast-paced facts.",
    tag: "Female - News",
    objectKey: "avatars/news-host.webp",
    videoPrompt:
      "A polished social news host speaks directly to camera with clear delivery, focused expression, and subtle broadcast-style movement.",
  },
  {
    id: "casual-guy",
    label: "Casual Guy",
    description: "Relaxed male UGC voice for reviews, reactions, and casual explainers.",
    tag: "Male - Casual",
    objectKey: "avatars/casual-guy.webp",
    videoPrompt:
      "A relaxed male UGC creator talks casually to camera, natural expression, subtle nods, conversational social-video energy.",
  },
];

const PRESET_IDS = new Set(AVATAR_PRESETS.map((preset) => preset.id));

export function isAvatarPresetId(value: string): value is AvatarPresetId {
  return PRESET_IDS.has(value as AvatarPresetId);
}

export function getAvatarPresetById(id: string | null | undefined): AvatarPreset | null {
  if (!id || !isAvatarPresetId(id)) {
    return null;
  }
  return AVATAR_PRESETS.find((preset) => preset.id === id) ?? null;
}

export function avatarPresetPublicUrl(preset: AvatarPreset): string {
  const publicBase = process.env.R2_PUBLIC_BASE_URL?.trim();
  if (!publicBase) {
    throw new Error("Missing R2_PUBLIC_BASE_URL for avatar preset images.");
  }
  return publicObjectUrl(publicBase, preset.objectKey);
}

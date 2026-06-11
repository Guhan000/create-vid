import { AVATAR_PRESETS } from "@/lib/avatar/presets";
import type { AvatarPresetId } from "@/lib/avatar/presets";

export type { AvatarPresetId };

export const AVATAR_STYLE_OPTIONS = AVATAR_PRESETS.map((preset) => ({
  ...preset,
  previewUrl: `/api/avatar/preset-image/${preset.id}`,
}));

export type AvatarQualityId = "high" | "ultra_high";

export const AVATAR_QUALITY_OPTIONS: {
  id: AvatarQualityId;
  label: string;
  description: string;
  resolutionLabel: string;
  modelLabel: string;
}[] = [
  {
    id: "high",
    label: "High",
    description: "Fast, cost-efficient avatar clips for social videos.",
    resolutionLabel: "720p",
    modelLabel: "Pruna p-video-avatar",
  },
  {
    id: "ultra_high",
    label: "Ultra High",
    description: "Sharper talking-head output when the avatar photo has enough detail.",
    resolutionLabel: "1080p",
    modelLabel: "Pruna p-video-avatar",
  },
];

export const UGC_AVATAR_VOICES = [
  {
    id: "jessica",
    label: "Jessica",
    voiceId: "cgSgspJ2msm6clMCkdW9",
    tag: "Female - bright UGC",
    description: "Fast, friendly creator delivery for ads, updates, and hooks.",
  },
  {
    id: "charlotte",
    label: "Charlotte",
    voiceId: "XB0fDUnXU5powFXDhCwa",
    tag: "Female - expressive UK",
    description: "Lively lifestyle voice with strong short-form personality.",
  },
  {
    id: "lily",
    label: "Lily",
    voiceId: "pFZP5JQG7iQjIQuC4Bku",
    tag: "Female - warm story",
    description: "Soft and trustworthy for wellness, finance, and reassurance.",
  },
  {
    id: "sky",
    label: "Sky",
    voiceId: "AZnzlk1XvdvUeBnXmlld",
    tag: "Female - playful",
    description: "Bright, social-native read for trend-led UGC.",
  },
  {
    id: "matilda",
    label: "Matilda",
    voiceId: "XrExE9yKIg1WjnnlVkGX",
    tag: "Female - educated UK",
    description: "Clear and knowledgeable for tutorials and explainers.",
  },
  {
    id: "avery",
    label: "Avery",
    voiceId: "21m00Tcm4TlvDq8ikWAM",
    tag: "Female - neutral US",
    description: "Warm, flexible voice for broad product videos.",
  },
  {
    id: "will",
    label: "Will",
    voiceId: "bIHbv24MWmeRgasZH58o",
    tag: "Male - casual UGC",
    description: "Relaxed guy-next-door voice for reviews and reactions.",
  },
  {
    id: "jordan",
    label: "Jordan",
    voiceId: "pNInz6obpgDQGcFmaJgB",
    tag: "Male - steady",
    description: "Deeper authority tone for product walkthroughs.",
  },
];

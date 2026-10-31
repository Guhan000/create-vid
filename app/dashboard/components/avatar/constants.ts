export type AvatarStyleOption = {
  id: string;
  label: string;
  description: string;
  tag: string;
  objectKey: string;
  imageUrl: string;
};

export type AvatarQualityId = "high" | "ultra_high";

export const AVATAR_QUALITY_OPTIONS: {
  id: AvatarQualityId;
  label: string;
  description: string;
  resolutionLabel: string;
  modelLabel: string;
  /** Pipeline v2 (Pruna P-Video 2 Pro Avatar, one continuous take) copy. */
  v2: { description: string; resolutionLabel: string; modelLabel: string };
}[] = [
  {
    id: "high",
    label: "High",
    description: "Fast, cost-efficient clips for social videos.",
    resolutionLabel: "720p",
    modelLabel: "Pruna p-video-avatar",
    v2: { description: "One continuous HD take with natural lip sync and camera changes.", resolutionLabel: "768p HD", modelLabel: "Pruna P-Video 2 Pro Avatar" },
  },
  {
    id: "ultra_high",
    label: "Ultra High",
    description: "Sharper lip-sync and detail, best when the creator or character image is high quality.",
    resolutionLabel: "1080p",
    modelLabel: "Pruna p-video-avatar",
    v2: { description: "Full HD continuous take: the sharpest lips, eyes and detail.", resolutionLabel: "1080p", modelLabel: "Pruna P-Video 2 Pro Avatar" },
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
    id: "lily",
    label: "Lily",
    voiceId: "pFZP5JQG7iQjIQuC4Bku",
    tag: "Female - warm story",
    description: "Soft and trustworthy for wellness, finance, and reassurance.",
  },
  {
    id: "matilda",
    label: "Matilda",
    voiceId: "XrExE9yKIg1WjnnlVkGX",
    tag: "Female - educated UK",
    description: "Clear and knowledgeable for tutorials and explainers.",
  },
  {
    id: "morgan",
    label: "Morgan",
    voiceId: "EXAVITQu4vr4xnSDxMaL",
    tag: "Female - calm UK",
    description: "Premium lifestyle voice with soft confidence for trust-led UGC.",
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
  {
    id: "george",
    label: "George",
    voiceId: "JBFqnCBsd6RMkjVDRZzb",
    tag: "Male - storyteller",
    description: "Warm, rounded voice for friendly explainers and social proof.",
  },
  {
    id: "river",
    label: "River",
    voiceId: "SAz9YHcvj6GT2YYXdXww",
    tag: "Neutral - relaxed UGC",
    description: "Laid-back creator delivery for casual reviews and soft CTAs.",
  },
  {
    id: "callum",
    label: "Callum",
    voiceId: "N2lVS1w4EtoT3dr4eOWO",
    tag: "Male - steady UK",
    description: "Even, tutorial-friendly pacing for walkthroughs and explainers.",
  },
];

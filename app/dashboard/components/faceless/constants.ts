export type VideoTypeId = "moving" | "full_ai" | "stock";

export const VIDEO_TYPES: {
  id: VideoTypeId;
  label: string;
  description: string;
}[] = [
  {
    id: "moving",
    label: "Moving Image",
    description: "Bring still images to life with smooth cinematic motion.",
  },
  {
    id: "full_ai",
    label: "Animated AI Scenes",
    description: "Generate rich AI-made scenes with dynamic visuals and motion.",
  },
  {
    id: "stock",
    label: "Stock",
    description: "Create clean videos using curated stock footage matched to your topic.",
  },
];

export type ImageQualityId = "low" | "high" | "ultra_high";
export type FullAiQualityId = "high" | "ultra_high";
export type TransitionPresetId =
  | "off"
  | "whip_slide"
  | "flash_zoom"
  | "cinematic_wipe"
  | "dreamy_zoom"
  | "film_burn"
  | "cross_zoom"
  | "ripple_warp";
export type TransformPresetId =
  | "cinematic_drift"
  | "slow_push"
  | "parallax_float"
  | "orbit_tilt"
  | "punch_zoom"
  | "handheld_sway";

export const IMAGE_QUALITY_OPTIONS: {
  id: ImageQualityId;
  label: string;
  description: string;
  modelLabel: string;
  credits: number;
}[] = [
  {
    id: "low",
    label: "Low",
    description: "Fast Preview. Quick Draft.",
    modelLabel: "Flux Schnell",
    credits: 0,
  },
  {
    id: "high",
    label: "High",
    description: "Sharp Detail. Balanced Quality",
    modelLabel: "Flux 2 Pro",
    credits: 6,
  },
  {
    id: "ultra_high",
    label: "Ultra High",
    description: "Premium Realism. Premium Realism",
    modelLabel: "Flux 2 Max",
    credits: 12,
  },
];

export const FULL_AI_QUALITY_OPTIONS: {
  id: FullAiQualityId;
  label: string;
  description: string;
  imageModelLabel: string;
  videoModelLabel: string;
  resolutionLabel: string;
  /** Pipeline v2 (Pruna P-Video 2 Pro) copy. */
  v2: { description: string; videoModelLabel: string; resolutionLabel: string };
}[] = [
  {
    id: "high",
    label: "High",
    description: "Balanced animated AI scenes.",
    imageModelLabel: "Flux 2 Pro",
    videoModelLabel: "Pruna P-Video",
    resolutionLabel: "720p",
    v2: { description: "Sharp HD AI clips with natural scene sound.", videoModelLabel: "Pruna P-Video 2 Pro", resolutionLabel: "768p HD" },
  },
  {
    id: "ultra_high",
    label: "Ultra High",
    description: "Sharper Premium Quality.",
    imageModelLabel: "Flux 2 Max",
    videoModelLabel: "Pruna P-Video",
    resolutionLabel: "1080p",
    v2: { description: "Premium frames, every clip upscaled to Full HD.", videoModelLabel: "Pruna P-Video 2 Pro + Upscale", resolutionLabel: "1080p" },
  },
];

export {
  VISUAL_TRANSITION_PRESETS as TRANSITION_PRESETS,
  getVisualTransitionPreset,
  isVisualTransitionPresetId,
  normalizeVisualTransitionPreset,
} from "@/lib/remotion/transitions";
export {
  DEFAULT_VISUAL_TRANSFORM_PRESET,
  VISUAL_TRANSFORM_PRESETS as TRANSFORM_PRESETS,
  getVisualTransformPreset,
  isVisualTransformPresetId,
  normalizeVisualTransformPreset,
} from "@/lib/remotion/transforms";

export {
  VIDEO_STYLE_OPTIONS as VIDEO_STYLES,
  buildImageStylePrompt,
  buildVideoStylePrompt,
  getVideoStyleLabel,
  normalizeVideoStyleId,
  resolveVideoStyle,
} from "@/lib/video-styles/catalog";
export type { VideoStyleOption } from "@/lib/video-styles/catalog";

export type AspectRatioId = "9:16" | "16:9" | "1:1";

export const ASPECT_RATIOS: {
  id: AspectRatioId;
  label: string;
  hint: string;
}[] = [
  { id: "9:16", label: "Portrait (9:16)", hint: "Shorts · Reels · TikTok" },
  { id: "16:9", label: "Landscape (16:9)", hint: "YouTube · Web" },
  { id: "1:1", label: "Square (1:1)", hint: "Feed · Ads" },
];

export type DurationSecondsId = 30 | 60 | 90;

export const DURATION_OPTIONS: {
  id: DurationSecondsId;
  label: string;
  hint: string;
  credits: number;
}[] = [
  { id: 30, label: "30s", hint: "Short hooks & teasers", credits: 2 },
  { id: 60, label: "60s", hint: "Standard social spot", credits: 4 },
  { id: 90, label: "90s", hint: "Deeper story beats", credits: 6 },
];

export type VoiceOption = {
  id: string;
  label: string;
  tag: string;
  credits: number;
  /**
   * ElevenLabs premade voice id ([voice library](https://elevenlabs.io/app/voice-library)).
   * Must be returned by voices.search on the production account, or
   * validateGenerationVoice rejects it at submit. Verify after any change:
   * `node --env-file=.env.prod scripts/check-voice-catalog.mjs --premade`.
   */
  elevenLabsVoiceId: string;
  description: string;
};

export const VOICE_OPTIONS: VoiceOption[] = [
  {
    id: "v1",
    label: "Avery - Neutral US",
    tag: "Female",
    credits: 2,
    elevenLabsVoiceId: "hpp4J3VqNfWAUOO0d1Us",
    description: "Warm, conversational American - great for explainers and hooks.",
  },
  {
    id: "v2",
    label: "Jordan - Warm US",
    tag: "Male",
    credits: 2,
    elevenLabsVoiceId: "pNInz6obpgDQGcFmaJgB",
    description: "Deep, steady male tone suited to authority and product walkthroughs.",
  },
  {
    id: "v3",
    label: "Riley - Upbeat US",
    tag: "Male",
    credits: 2,
    elevenLabsVoiceId: "TX3LPaxmHKxFdv7VOQHJ",
    description: "Youthful American energy; strong for fast-paced Shorts pacing.",
  },
  {
    id: "v4",
    label: "Morgan - Calm UK",
    tag: "Female",
    credits: 3,
    elevenLabsVoiceId: "EXAVITQu4vr4xnSDxMaL",
    description: "British clarity with a soft presence - ideal for premium or lifestyle topics.",
  },
  {
    id: "v5",
    label: "Casey - Deep US",
    tag: "Male",
    credits: 3,
    elevenLabsVoiceId: "nPczCjzI2devNBz1zQrb",
    description: "Bold, cinematic male read; works for dramatic beats and trailers.",
  },
  {
    id: "v6",
    label: "Sky - Young US",
    tag: "Female",
    credits: 2,
    elevenLabsVoiceId: "FGY2WhTYpPnrIDTdsKH5",
    description: "Bright, expressive female voice for playful or trend-led content.",
  },
  {
    id: "v7",
    label: "Alex - Narration US",
    tag: "Male",
    credits: 2,
    elevenLabsVoiceId: "cjVigY5qzO86Huf0OWal",
    description: "Clear documentary-style narration with natural emphasis.",
  },
  {
    id: "v8",
    label: "Sam - Friendly AU",
    tag: "Male",
    credits: 3,
    elevenLabsVoiceId: "IKne3meq5aSn9XLyUdCD",
    description: "Confident, upbeat Australian read - strong for travel, lifestyle, and casual explainers.",
  },
  {
    id: "v9",
    label: "George - Storyteller US",
    tag: "Male",
    credits: 2,
    elevenLabsVoiceId: "JBFqnCBsd6RMkjVDRZzb",
    description: "Warm, rounded American storyteller - great for hooks and friendly explainers.",
  },
  {
    id: "v10",
    label: "Charlotte - Expressive UK",
    tag: "Female",
    credits: 2,
    elevenLabsVoiceId: "Xb7hH8MSUJpSbSDYk0k2",
    description: "British clarity with lively inflection; strong for lifestyle and product demos.",
  },
  {
    id: "v11",
    label: "Matilda - Knowledgeable UK",
    tag: "Female",
    credits: 2,
    elevenLabsVoiceId: "XrExE9yKIg1WjnnlVkGX",
    description: "Confident, articulate British tone for education and list-style Shorts.",
  },
  {
    id: "v12",
    label: "Will - Casual US",
    tag: "Male",
    credits: 2,
    elevenLabsVoiceId: "bIHbv24MWmeRgasZH58o",
    description: "Relaxed American guy-next-door; ideal for memes, reactions, and casual reviews.",
  },
  {
    id: "v13",
    label: "Jessica - Newsroom US",
    tag: "Female",
    credits: 2,
    elevenLabsVoiceId: "cgSgspJ2msm6clMCkdW9",
    description: "Bright, broadcast-ready American read - good for headlines and fast updates.",
  },
  {
    id: "v14",
    label: "Lily - Warm Story US",
    tag: "Female",
    credits: 2,
    elevenLabsVoiceId: "pFZP5JQG7iQjIQuC4Bku",
    description: "Soft, empathetic American voice for wellness, finance explainers, and reassurance.",
  },
  {
    id: "v15",
    label: "Callum - Steady UK",
    tag: "Male",
    credits: 2,
    elevenLabsVoiceId: "N2lVS1w4EtoT3dr4eOWO",
    description: "Transatlantic-leaning British male; even pacing for tutorials and walkthroughs.",
  },
  {
    id: "v16",
    label: "River - Relaxed US",
    tag: "Neutral",
    credits: 2,
    elevenLabsVoiceId: "SAz9YHcvj6GT2YYXdXww",
    description: "Laid-back American delivery with modern cadence - fits trends and soft CTAs.",
  },
];

const VOICE_FORM_IDS = new Set(VOICE_OPTIONS.map((v) => v.id));

export function isValidVoiceFormId(id: string): boolean {
  return VOICE_FORM_IDS.has(id);
}

export function getVoiceOptionByFormId(id: string): VoiceOption | undefined {
  return VOICE_OPTIONS.find((v) => v.id === id);
}

export function isAllowedElevenLabsVoiceId(voiceId: string): boolean {
  return VOICE_OPTIONS.some((v) => v.elevenLabsVoiceId === voiceId);
}

export {
  MUSIC_LIBRARY,
  MUSIC_MOODS,
  MUSIC_NONE_ID,
  getMusicTrackById,
  musicPreviewUrl,
  MUSIC_PREVIEW_SECONDS,
} from "@/lib/music/catalog";
export {
  DEFAULT_MUSIC_SETTINGS,
  normalizeMusicSettings,
} from "@/lib/music/catalog";
export type { MusicTrack, MusicMood, MusicIntensity, MusicSettings } from "@/lib/music/catalog";

export {
  CAPTION_STYLES as CAPTION_OPTIONS,
  CAPTION_OFF_ID,
  DEFAULT_CAPTION_SETTINGS,
  applyCaptionSettings,
  getCaptionStyleById,
  isValidCaptionStyleId,
  normalizeCaptionSettings,
} from "@/lib/captions/styles";
export type {
  CaptionPlacement,
  CaptionSettings,
  CaptionStyle as CaptionOption,
  CaptionStyleId,
} from "@/lib/captions/styles";

export function estimateCredits(params: {
  videoType: VideoTypeId;
  styleId: string | null;
  aspect: AspectRatioId;
  durationSeconds: DurationSecondsId;
  voiceCredits: number;
  musicCredits: number;
  captionCredits: number;
  imageQualityCredits?: number;
  scriptMode: boolean;
}): { total: number; lines: { label: string; value: number }[] } {
  const lines: { label: string; value: number }[] = [];

  lines.push({ label: "Base render", value: 8 });

  const durationRow = DURATION_OPTIONS.find((d) => d.id === params.durationSeconds);
  const durationCredits = durationRow?.credits ?? 4;
  lines.push({
    label: `Target length (${params.durationSeconds}s)`,
    value: durationCredits,
  });

  const typeAdd =
    params.videoType === "full_ai" ? 12 : params.videoType === "moving" ? 4 : 2;
  lines.push({
    label:
      params.videoType === "full_ai"
        ? "Animated AI Scenes"
        : params.videoType === "moving"
          ? "Moving image"
          : "Stock assembly",
    value: typeAdd,
  });

  if (params.videoType !== "stock" && params.styleId) {
    lines.push({ label: "Style treatment", value: 2 });
  }

  if (params.aspect === "9:16") {
    lines.push({ label: "Portrait mastering", value: 1 });
  }

  if (params.scriptMode) {
    lines.push({ label: "Script alignment", value: 2 });
  }

  if (params.voiceCredits > 0) {
    lines.push({ label: "Voice", value: params.voiceCredits });
  }
  if (params.musicCredits > 0) {
    lines.push({ label: "Music", value: params.musicCredits });
  }
  if (params.captionCredits > 0) {
    lines.push({ label: "Captions", value: params.captionCredits });
  }
  if ((params.imageQualityCredits ?? 0) > 0) {
    lines.push({ label: "Image quality", value: params.imageQualityCredits ?? 0 });
  }

  const total = lines.reduce((sum, row) => sum + row.value, 0);
  return { total, lines };
}

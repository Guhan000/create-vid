export type VideoStyleCategory =
  | "cinematic"
  | "illustrated"
  | "commercial"
  | "retro"
  | "social";

export type VideoStyleOption = {
  id: string;
  label: string;
  category: VideoStyleCategory;
  description: string;
  visualPrompt: string;
  continuityPrompt: string;
  replicatePrompt: string;
  aliases?: string[];
};

export const VIDEO_STYLE_OPTIONS: VideoStyleOption[] = [
  {
    id: "cinematic-editorial",
    label: "Cinematic Editorial",
    category: "cinematic",
    description: "Premium film stills with rich lighting, depth, and story-forward framing.",
    visualPrompt:
      "cinematic editorial film still, natural but dramatic lighting, premium lensing, shallow depth of field, intentional composition, high dynamic range, realistic texture",
    continuityPrompt:
      "Keep one film language across all scenes: same lens family, color grade, lighting contrast, camera height, and recurring environment motifs.",
    replicatePrompt:
      "cinematic editorial film still, consistent film color grade, realistic detail, cohesive lens language, no poster design",
    aliases: ["cinematic"],
  },
  {
    id: "warm-documentary",
    label: "Warm Documentary",
    category: "cinematic",
    description: "Human, grounded, observational visuals with natural light and believable spaces.",
    visualPrompt:
      "warm documentary photography, natural window light, handheld observational feel, realistic people and locations, gentle contrast, authentic atmosphere",
    continuityPrompt:
      "Maintain documentary realism across scenes: consistent time of day, believable wardrobe, recurring props, and natural camera coverage.",
    replicatePrompt:
      "warm documentary still, natural light, authentic location, realistic camera coverage, cohesive color palette",
    aliases: ["documentary", "warm documentary"],
  },
  {
    id: "anime-cel",
    label: "Anime Cel",
    category: "illustrated",
    description: "Expressive anime-inspired scenes with crisp linework and cinematic backgrounds.",
    visualPrompt:
      "anime cel animation frame, crisp clean linework, expressive character design, cinematic background painting, controlled color palette, dynamic composition",
    continuityPrompt:
      "Keep character designs, hair, outfit, proportions, background palette, and line thickness consistent like frames from the same anime episode.",
    replicatePrompt:
      "anime cel animation frame, consistent character model sheet look, crisp linework, cinematic background, cohesive palette",
    aliases: ["anime-inspired", "anime", "manga"],
  },
  {
    id: "retro-vhs",
    label: "Retro VHS",
    category: "retro",
    description: "Analog 80s/90s texture with scanlines, tape glow, and nostalgic color.",
    visualPrompt:
      "retro VHS frame, 1980s analog video look, subtle scanlines, tape grain, soft bloom, nostalgic color cast, practical lighting",
    continuityPrompt:
      "Preserve the same analog tape grade, era-specific props, wardrobe, signage style, grain strength, and color cast across every scene.",
    replicatePrompt:
      "retro VHS video frame, subtle scanlines, analog tape grain, consistent 1980s color cast, no text overlay",
    aliases: ["retro", "vhs", "retro vhs"],
  },
  {
    id: "neon-cyberpunk",
    label: "Neon Cyberpunk",
    category: "cinematic",
    description: "High-energy neon worlds with rainy reflections and futuristic atmosphere.",
    visualPrompt:
      "neon cyberpunk cinematic frame, rainy reflective surfaces, luminous signs without readable text, magenta cyan lighting, futuristic city atmosphere",
    continuityPrompt:
      "Keep the same neon palette, wet street reflections, futuristic materials, wardrobe silhouettes, and night-time lighting language throughout.",
    replicatePrompt:
      "neon cyberpunk cinematic frame, magenta cyan grade, rain reflections, futuristic atmosphere, cohesive world design",
    aliases: ["cyberpunk", "tech futuristic"],
  },
  {
    id: "clean-saas",
    label: "Clean SaaS",
    category: "commercial",
    description: "Bright polished product/explainer visuals with modern workspace energy.",
    visualPrompt:
      "clean SaaS explainer visual style, bright modern workspace, soft gradients, polished product photography feel, simple shapes, clear subject focus",
    continuityPrompt:
      "Use a consistent bright palette, modern workspace cues, simple geometric backgrounds, and uncluttered subject framing across scenes.",
    replicatePrompt:
      "clean SaaS visual, bright modern workspace, soft gradients, polished commercial lighting, minimal clutter",
    aliases: ["corporate bright", "minimal clean", "flat illustration"],
  },
  {
    id: "luxury-product",
    label: "Luxury Product",
    category: "commercial",
    description: "Elegant premium visuals with controlled contrast, refined materials, and gold accents.",
    visualPrompt:
      "luxury product cinematic frame, refined materials, controlled highlights, deep shadows, elegant gold accents, premium editorial composition",
    continuityPrompt:
      "Keep the same premium material palette, gold accent language, low-key lighting, clean surfaces, and elegant camera movement cues.",
    replicatePrompt:
      "luxury product film still, refined material detail, gold accents, premium low-key lighting, cohesive editorial grade",
    aliases: ["luxury gold"],
  },
  {
    id: "dark-noir",
    label: "Dark Noir",
    category: "cinematic",
    description: "Moody mystery visuals with strong shadows, smoke, rain, and dramatic silhouettes.",
    visualPrompt:
      "dark noir cinematic frame, strong chiaroscuro lighting, moody shadows, smoke or rain atmosphere, dramatic silhouettes, suspenseful composition",
    continuityPrompt:
      "Maintain noir contrast, shadow direction, restrained palette, recurring silhouettes, and mystery atmosphere from scene to scene.",
    replicatePrompt:
      "dark noir film still, chiaroscuro lighting, moody shadows, restrained color palette, cohesive mystery tone",
    aliases: ["dark moody", "noir mystery", "high contrast b&w"],
  },
  {
    id: "pastel-3d",
    label: "Pastel 3D",
    category: "illustrated",
    description: "Soft tactile 3D scenes with friendly shapes and polished social-video appeal.",
    visualPrompt:
      "pastel 3D illustration frame, soft rounded forms, tactile materials, friendly lighting, shallow depth, playful but polished composition",
    continuityPrompt:
      "Keep the same pastel palette, rounded material system, soft studio lighting, and simplified character/object proportions.",
    replicatePrompt:
      "pastel 3D illustration frame, rounded tactile forms, soft studio lighting, cohesive color palette",
    aliases: ["pastel soft", "3d glossy"],
  },
  {
    id: "watercolor-storybook",
    label: "Watercolor Storybook",
    category: "illustrated",
    description: "Handmade watercolor frames for calm stories, wellness, and gentle explainers.",
    visualPrompt:
      "watercolor storybook illustration, soft paper texture, gentle washes, hand-painted edges, calm composition, organic imperfections",
    continuityPrompt:
      "Repeat the same paper texture, brush style, color wash strength, character proportions, and soft composition rules.",
    replicatePrompt:
      "watercolor storybook frame, paper texture, gentle wash, hand-painted look, cohesive illustration style",
    aliases: ["watercolor art", "nature organic"],
  },
  {
    id: "gritty-street",
    label: "Gritty Street",
    category: "social",
    description: "Raw urban realism with handheld energy, texture, and contrast.",
    visualPrompt:
      "gritty street photography frame, urban texture, handheld energy, concrete, practical lighting, realistic motion, high contrast but natural",
    continuityPrompt:
      "Keep urban location cues, wardrobe realism, rough textures, practical lights, and handheld framing consistent.",
    replicatePrompt:
      "gritty street photography frame, urban texture, realistic motion, practical lighting, cohesive location language",
    aliases: ["street gritty"],
  },
  {
    id: "sports-hype",
    label: "Sports Hype",
    category: "social",
    description: "Fast, energetic athletic visuals with punchy contrast and motion-ready frames.",
    visualPrompt:
      "sports hype cinematic frame, dynamic action composition, sweat and motion cues, stadium or training atmosphere, punchy contrast, heroic lighting",
    continuityPrompt:
      "Maintain athletic energy, team/color accents, motion direction, lighting contrast, and recurring training or arena motifs.",
    replicatePrompt:
      "sports hype frame, dynamic action composition, motion cues, punchy contrast, consistent athletic color accents",
    aliases: ["sports energetic"],
  },
  {
    id: "lofi-cozy",
    label: "Lo-fi Cozy",
    category: "social",
    description: "Soft cozy interiors, warm lamps, relaxed pacing, and gentle lifestyle texture.",
    visualPrompt:
      "lo-fi cozy frame, warm lamp light, soft interior atmosphere, relaxed lifestyle composition, gentle grain, muted warm palette",
    continuityPrompt:
      "Keep warm lamp lighting, cozy props, muted palette, gentle grain, and relaxed camera framing across all scenes.",
    replicatePrompt:
      "lo-fi cozy video frame, warm lamp light, muted palette, gentle grain, relaxed interior atmosphere",
    aliases: ["lo-fi cozy"],
  },
];

const STYLE_BY_ID = new Map(VIDEO_STYLE_OPTIONS.map((style) => [style.id, style]));

function normalizeStyleKey(value: string): string {
  return value.trim().toLowerCase().replace(/[_\s]+/g, "-");
}

const STYLE_ALIAS_TO_ID = new Map<string, string>();

for (const style of VIDEO_STYLE_OPTIONS) {
  STYLE_ALIAS_TO_ID.set(normalizeStyleKey(style.id), style.id);
  STYLE_ALIAS_TO_ID.set(normalizeStyleKey(style.label), style.id);
  for (const alias of style.aliases ?? []) {
    STYLE_ALIAS_TO_ID.set(normalizeStyleKey(alias), style.id);
  }
}

export function resolveVideoStyle(value: string | null | undefined): VideoStyleOption | null {
  const raw = value?.trim();
  if (!raw) {
    return null;
  }

  const id = STYLE_ALIAS_TO_ID.get(normalizeStyleKey(raw));
  return id ? STYLE_BY_ID.get(id) ?? null : null;
}

export function normalizeVideoStyleId(value: string | null | undefined): string | null {
  return resolveVideoStyle(value)?.id ?? null;
}

export function getVideoStyleLabel(value: string | null | undefined): string | null {
  const style = resolveVideoStyle(value);
  return style?.label ?? null;
}

export function buildVideoStylePrompt(value: string | null | undefined): string | null {
  const style = resolveVideoStyle(value);
  if (!style) {
    return null;
  }

  return [
    `Selected visual style: ${style.label}.`,
    `Style definition: ${style.visualPrompt}.`,
    `Continuity rule: ${style.continuityPrompt}`,
  ].join(" ");
}

export function buildImageStylePrompt(value: string | null | undefined): string | null {
  const style = resolveVideoStyle(value);
  if (!style) {
    return null;
  }

  return [
    `Apply visual style: ${style.label}.`,
    style.replicatePrompt,
    style.continuityPrompt,
  ].join(" ");
}

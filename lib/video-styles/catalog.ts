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
    id: "cinematic",
    label: "Cinematic",
    category: "cinematic",
    description: "Film-grade lighting, composed frames, rich depth, and dramatic story focus.",
    visualPrompt:
      "cinematic film still, dramatic motivated lighting, premium lensing, shallow depth of field, intentional composition, high dynamic range, atmospheric depth, story-forward framing",
    continuityPrompt:
      "Keep one cinematic language across all scenes: same lens family, color grade, lighting contrast, camera height, atmosphere, and recurring environment motifs.",
    replicatePrompt:
      "cinematic film still, consistent film color grade, realistic detail, cohesive lens language, dramatic lighting, no poster design",
    aliases: ["cinematic-editorial", "cinematic editorial"],
  },
  {
    id: "realistic",
    label: "Realistic",
    category: "cinematic",
    description: "Natural, believable scenes with grounded people, places, and lighting.",
    visualPrompt:
      "realistic contemporary video frame, natural human proportions, believable locations, practical lighting, accurate materials, grounded atmosphere, authentic everyday detail",
    continuityPrompt:
      "Maintain realism across scenes: consistent time of day, believable wardrobe, recurring props, accurate scale, natural camera coverage, and coherent location geography.",
    replicatePrompt:
      "realistic video frame, natural light, believable location, accurate materials, authentic human detail, cohesive color palette",
    aliases: [
      "gritty-street",
      "gritty street",
      "street gritty",
      "photographic",
      "documentary",
      "warm-documentary",
      "warm documentary",
      "luxury-product",
      "luxury product",
      "luxury gold",
    ],
  },
  {
    id: "digital-art",
    label: "Digital Art",
    category: "illustrated",
    description: "Polished concept-art frames with painterly texture, bold shape language, and rich color.",
    visualPrompt:
      "polished digital art frame, painterly brush texture, stylized shapes, vibrant controlled palette, designed lighting, crisp focal silhouettes, illustrative depth, concept-art composition",
    continuityPrompt:
      "Keep digital art continuity across scenes: same brush finish, edge softness, color palette, character design, shape language, lighting direction, and environmental motifs.",
    replicatePrompt:
      "polished digital art illustration, painterly texture, stylized shapes, designed lighting, crisp silhouettes, cohesive concept art palette, no text",
    aliases: ["digital", "digital illustration", "concept-art", "concept art", "painterly"],
  },
  {
    id: "claymotion",
    label: "Claymotion",
    category: "illustrated",
    description: "Handmade clay animation scenes with tactile models, miniature sets, and stop-motion charm.",
    visualPrompt:
      "claymotion stop-motion animation frame, handmade clay characters and props, tactile fingerprints, miniature set design, soft studio lighting, rounded sculpted forms, charming handcrafted imperfections",
    continuityPrompt:
      "Keep claymotion continuity across scenes: same clay material texture, sculpted character proportions, handmade prop scale, miniature set style, soft studio lighting, and stop-motion framing.",
    replicatePrompt:
      "claymotion stop-motion animation frame, handmade clay models, tactile fingerprints, miniature set, soft studio lighting, rounded sculpted forms, handcrafted look, no text",
    aliases: ["claymation", "clay animation", "stop motion", "stop-motion"],
  },
  {
    id: "anime",
    label: "Anime",
    category: "illustrated",
    description: "Expressive anime-inspired scenes with crisp linework and cinematic backgrounds.",
    visualPrompt:
      "anime cel animation frame, crisp clean linework, expressive character design, cinematic background painting, controlled color palette, dynamic composition",
    continuityPrompt:
      "Keep character designs, hair, outfit, proportions, background palette, and line thickness consistent like frames from the same anime episode.",
    replicatePrompt:
      "anime cel animation frame, consistent character model sheet look, crisp linework, cinematic background, cohesive palette",
    aliases: ["anime-cel", "anime cel", "anime-inspired", "manga"],
  },
  {
    id: "cyberpunk",
    label: "Cyberpunk",
    category: "cinematic",
    description: "High-energy neon worlds with rainy reflections and futuristic atmosphere.",
    visualPrompt:
      "neon cyberpunk cinematic frame, rainy reflective surfaces, luminous signs without readable text, magenta cyan lighting, futuristic city atmosphere",
    continuityPrompt:
      "Keep the same neon palette, wet street reflections, futuristic materials, wardrobe silhouettes, and night-time lighting language throughout.",
    replicatePrompt:
      "neon cyberpunk cinematic frame, magenta cyan grade, rain reflections, futuristic atmosphere, cohesive world design",
    aliases: ["neon-cyberpunk", "neon cyberpunk", "tech futuristic"],
  },
  {
    id: "surreal",
    label: "Surreal",
    category: "illustrated",
    description: "Dreamlike, unexpected imagery with coherent impossible-world logic.",
    visualPrompt:
      "surreal cinematic frame, dreamlike atmosphere, impossible but coherent environment, symbolic objects, unusual scale relationships, soft uncanny lighting, refined composition",
    continuityPrompt:
      "Maintain one surreal logic across scenes: recurring symbols, coherent impossible physics, consistent dream palette, repeated spatial motifs, and stable subject identity.",
    replicatePrompt:
      "surreal cinematic image, dreamlike atmosphere, coherent impossible environment, symbolic objects, refined composition, consistent palette",
    aliases: ["watercolor-storybook", "watercolor storybook", "watercolor art", "nature organic"],
  },
  {
    id: "vintage-film",
    label: "Vintage Film",
    category: "retro",
    description: "Analog film texture, nostalgic color, grain, bloom, and era-specific mood.",
    visualPrompt:
      "vintage film frame, analog film grain, soft halation, nostalgic color cast, practical lighting, period-aware styling, subtle lens imperfections, cinematic archival mood",
    continuityPrompt:
      "Preserve vintage film continuity: same film stock look, grain strength, halation, color cast, era-specific props, wardrobe logic, and practical lighting.",
    replicatePrompt:
      "vintage film still, analog grain, soft halation, nostalgic color cast, practical lighting, cohesive film stock look, no text overlay",
    aliases: ["retro-vhs", "retro vhs", "retro", "vhs"],
  },
  {
    id: "minimalist",
    label: "Minimalist",
    category: "commercial",
    description: "Clean, restrained frames with simple geometry, negative space, and clarity.",
    visualPrompt:
      "minimalist visual frame, clean composition, restrained palette, strong negative space, simple geometry, clear subject silhouette, soft controlled lighting, uncluttered background",
    continuityPrompt:
      "Maintain minimalism across scenes: consistent limited palette, simple geometry, restrained props, uncluttered backgrounds, repeated spacing rules, and clear subject hierarchy.",
    replicatePrompt:
      "minimalist clean visual frame, restrained palette, negative space, simple geometry, soft controlled lighting, uncluttered composition",
    aliases: ["clean-saas", "clean saas", "corporate bright", "minimal clean", "flat illustration"],
  },
  {
    id: "pixel-art",
    label: "Pixel Art",
    category: "illustrated",
    description: "Retro pixel scenes with blocky detail, limited palettes, and game-like clarity.",
    visualPrompt:
      "high-quality pixel art scene, crisp pixel grid, limited color palette, retro game-inspired composition, readable silhouettes, atmospheric pixel lighting, detailed sprite-like environment",
    continuityPrompt:
      "Keep pixel art continuity: same pixel density, palette, sprite proportions, camera angle, tile scale, lighting style, and recurring environment motifs.",
    replicatePrompt:
      "high-quality pixel art frame, crisp pixel grid, limited palette, readable silhouettes, retro game scene, consistent pixel density",
    aliases: ["retro-game", "retro game", "minecraft", "lofi-cozy", "lo-fi cozy", "pastel-3d", "pastel 3d", "3d glossy", "pastel soft", "sports-hype", "sports hype"],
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

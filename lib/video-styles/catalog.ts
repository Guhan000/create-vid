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
    aliases: ["nature organic"],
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
    aliases: ["retro"],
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
  // Added with the pipeline v2 genre presets (2026-11). Thumbnails:
  // scripts/generate-style-thumbnails.mjs (owner-run).
  {
    id: "3d-animated",
    label: "3D Animated",
    category: "illustrated",
    description: "Polished feature-animation look: rounded forms, expressive characters, soft light.",
    visualPrompt:
      "high-end 3D animated film frame, stylized appealing characters, rounded forms, expressive faces, soft global illumination, subsurface skin, vibrant but balanced palette, clean shapes",
    continuityPrompt:
      "Keep one 3D animation language: same character proportions, shading model, materials, palette and soft lighting setup in every scene.",
    replicatePrompt:
      "stylized 3D animated movie still, appealing character design, soft global illumination, subsurface scattering, vibrant palette, clean render",
    aliases: ["3d-cartoon", "3d cartoon", "animated"],
  },
  {
    id: "watercolor",
    label: "Watercolor",
    category: "illustrated",
    description: "Soft hand-painted washes, paper texture and gentle storybook color.",
    visualPrompt:
      "watercolor illustration, soft translucent washes, visible paper texture, gentle bleeding edges, delicate linework, airy storybook palette",
    continuityPrompt:
      "Maintain one watercolor treatment: same paper texture, wash density, edge softness, line weight and pastel palette across scenes.",
    replicatePrompt:
      "watercolor painting, soft washes, paper texture, delicate ink lines, storybook illustration, gentle palette",
    aliases: ["watercolor-storybook", "watercolor storybook", "watercolor art"],
  },
  {
    id: "comic-book",
    label: "Comic Book",
    category: "illustrated",
    description: "Bold ink lines, halftone shading and punchy panel energy.",
    visualPrompt:
      "comic book panel art, bold black ink outlines, halftone dot shading, flat saturated colors, dynamic poses, dramatic angles, graphic novel energy",
    continuityPrompt:
      "Keep one comic language: same ink weight, halftone pattern, flat color palette and character model sheet across scenes.",
    replicatePrompt:
      "comic book illustration, bold ink lines, halftone shading, flat vivid colors, dynamic composition, no speech bubbles, no text",
    aliases: ["comic", "graphic novel"],
  },
  {
    id: "dark-fantasy",
    label: "Dark Fantasy",
    category: "illustrated",
    description: "Moody mythic worlds, fog, candlelight and ancient mystery.",
    visualPrompt:
      "dark fantasy concept art, moody atmosphere, drifting fog, candlelight and moonlight, ancient architecture, mythic creatures, desaturated palette with warm accents, painterly detail",
    continuityPrompt:
      "Preserve one dark fantasy world: same fog density, light sources, architecture motifs, creature design and muted palette in every scene.",
    replicatePrompt:
      "dark fantasy art, moody fog, candlelight, ancient ruins, mythic atmosphere, painterly detail, muted palette",
    aliases: ["gothic", "dark-fantasy-art"],
  },
  {
    id: "documentary",
    label: "Documentary",
    category: "cinematic",
    description: "Natural photojournalism: real places, honest light, observational framing.",
    visualPrompt:
      "documentary photojournalism frame, natural available light, real locations, candid observational composition, authentic textures, subtle film grain, honest color",
    continuityPrompt:
      "Keep a documentary look: consistent available-light quality, lens length, color honesty and location geography across scenes.",
    replicatePrompt:
      "documentary photo, natural light, candid composition, real location, authentic detail, subtle grain",
    aliases: ["photojournalism"],
  },
  {
    id: "film-noir",
    label: "Film Noir",
    category: "retro",
    description: "High-contrast black and white, hard shadows and smoky intrigue.",
    visualPrompt:
      "film noir frame, high-contrast black and white, hard low-key lighting, venetian blind shadows, wet streets, smoke, 1940s mood, dramatic silhouettes",
    continuityPrompt:
      "Hold one noir look: black and white only, same hard key light direction, shadow patterns, era props and wardrobe in every scene.",
    replicatePrompt:
      "film noir still, black and white, hard shadows, low-key lighting, smoky 1940s atmosphere, dramatic silhouettes",
    aliases: ["noir", "black and white"],
  },
  {
    id: "paper-cutout",
    label: "Paper Cutout",
    category: "illustrated",
    description: "Layered craft paper, soft shadows and handmade charm.",
    visualPrompt:
      "layered paper cutout diorama, craft paper textures, visible cut edges, soft drop shadows between layers, handmade charm, warm studio light",
    continuityPrompt:
      "Keep one paper craft style: same paper stocks, layer depth, edge cuts, shadow softness and palette across scenes.",
    replicatePrompt:
      "paper cutout art, layered craft paper diorama, soft shadows, handmade texture, warm light",
    aliases: ["papercraft", "paper craft"],
  },
  {
    id: "oil-painting",
    label: "Oil Painting",
    category: "illustrated",
    description: "Classical brushwork, rich pigments and museum-grade light.",
    visualPrompt:
      "classical oil painting, visible impasto brushstrokes, rich pigments, chiaroscuro lighting, canvas texture, old masters composition",
    continuityPrompt:
      "Maintain one painterly treatment: same brushwork scale, canvas texture, pigment palette and directional light in every scene.",
    replicatePrompt:
      "oil painting, visible brushstrokes, rich pigments, chiaroscuro, canvas texture, classical composition",
    aliases: ["oil painting", "classical painting"],
  },
  {
    id: "pencil-sketch",
    label: "Pencil Sketch",
    category: "illustrated",
    description: "Graphite lines, cross-hatching and sketchbook texture.",
    visualPrompt:
      "graphite pencil sketch, expressive linework, cross-hatching, smudged shading, sketchbook paper texture, monochrome with subtle warmth",
    continuityPrompt:
      "Keep one sketch style: same line weight, hatching density, paper texture and monochrome tone in every scene.",
    replicatePrompt:
      "pencil sketch, graphite lines, cross-hatching, sketchbook paper, monochrome drawing",
    aliases: ["sketch", "pencil drawing"],
  },
  {
    id: "retro-vhs",
    label: "Retro VHS",
    category: "retro",
    description: "80s/90s camcorder look: tape noise, bloom and nostalgic color.",
    visualPrompt:
      "retro VHS camcorder frame, analog tape noise, chromatic bleed, soft bloom, scan lines, saturated 80s-90s colors, home-video nostalgia",
    continuityPrompt:
      "Preserve one VHS look: same tape noise level, color bleed, bloom, aspect framing and era props across scenes.",
    replicatePrompt:
      "retro VHS footage still, tape noise, color bleed, scan lines, soft bloom, 90s home video look, no text",
    aliases: ["retro vhs", "vhs", "camcorder"],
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

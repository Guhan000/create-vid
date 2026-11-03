import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";

// Sample renders shown across the landing. Videos and their first-frame
// posters both live in R2 under assets/landing-sample/ (the folder the
// dashboard mode cards use): <name>.mp4 + <name>.webp. Only the small poster
// loads up front; the video streams once a visitor hovers or taps.

export type Sample = { video: string; poster: string; label: string };

function sample(file: string, label: string): Sample {
  return {
    video: dashboardAssetUrl(`landing-sample/${file}.mp4`),
    poster: dashboardAssetUrl(`landing-sample/${file}.webp`),
    label,
  };
}

export const SAMPLES = {
  facelessAi: sample("full-ai-1", "Faceless Animated AI Scenes sample"),
  facelessAi2: sample("full-ai-3", "Faceless Animated AI Scenes sample"),
  stock: sample("stock-sample", "Faceless stock sample"),
  avatar: sample("avatar", "UGC video sample: an AI creator talking to camera"),
  gameplay: sample("gameplay-sample", "Gameplay sample"),
  talking: sample("talking-character", "3D talking character sample"),
  talking2: sample("talking-character1", "3D talking character sample"),
} as const;

/**
 * AI Film / AI Clip renders: the dashboard sample videos (assets/sample-video/)
 * with first-frame posters in R2 under assets/landing-sample/. Kept out of
 * SAMPLES so the landing CTA backdrop mix stays as it was.
 */
export const AI_SAMPLES = {
  film: {
    video: dashboardAssetUrl("sample-video/ai-film.mp4"),
    poster: dashboardAssetUrl("landing-sample/ai-film.webp"),
    label: "AI Film sample: a skeleton marching band parade with its own music and sound",
  },
  clip: {
    video: dashboardAssetUrl("sample-video/ai-clip.mp4"),
    poster: dashboardAssetUrl("landing-sample/ai-clip.webp"),
    label: "AI Clip sample: a man reading a newspaper in a neon alley in the rain",
  },
} as const satisfies Record<string, Sample>;

// Mirrors lib/video-styles/catalog.ts ids; same R2 thumbnails the dashboard
// style picker shows (assets/video-style/<id>.webp).
export const STYLE_IMAGES = [
  { id: "cinematic", name: "Cinematic", hint: "Film-grade light and lenses" },
  { id: "realistic", name: "Realistic", hint: "Grounded, true to life" },
  { id: "anime", name: "Anime", hint: "Cel-shaded, expressive" },
  { id: "cyberpunk", name: "Cyberpunk", hint: "Neon, rain, chrome" },
  { id: "claymotion", name: "Claymotion", hint: "Hand-made stop-motion" },
  { id: "digital-art", name: "Digital Art", hint: "Painterly concept art" },
  { id: "surreal", name: "Surreal", hint: "Dreamlike, impossible" },
  { id: "vintage-film", name: "Vintage Film", hint: "Grain, warmth, 16mm" },
  { id: "minimalist", name: "Minimalist", hint: "Clean shapes, calm color" },
  { id: "pixel-art", name: "Pixel Art", hint: "Retro 8-bit worlds" },
  { id: "3d-animated", name: "3D Animated", hint: "Feature-animation polish" },
  { id: "watercolor", name: "Watercolor", hint: "Soft storybook washes" },
  { id: "comic-book", name: "Comic Book", hint: "Ink lines, halftone punch" },
  { id: "dark-fantasy", name: "Dark Fantasy", hint: "Fog, candlelight, myth" },
  { id: "documentary", name: "Documentary", hint: "Real places, honest light" },
  { id: "film-noir", name: "Film Noir", hint: "Black and white, hard shadows" },
  { id: "paper-cutout", name: "Paper Cutout", hint: "Layered craft paper" },
  { id: "oil-painting", name: "Oil Painting", hint: "Classical brushwork" },
  { id: "pencil-sketch", name: "Pencil Sketch", hint: "Graphite and cross-hatching" },
  { id: "retro-vhs", name: "Retro VHS", hint: "80s camcorder nostalgia" },
].map((s) => ({ ...s, src: dashboardAssetUrl(`video-style/${s.id}.webp`) }));

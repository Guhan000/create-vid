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
].map((s) => ({ ...s, src: dashboardAssetUrl(`video-style/${s.id}.webp`) }));

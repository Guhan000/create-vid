/**
 * Curated background music library for short-form video generation.
 *
 * Metadata-only. Selected tracks guide ElevenLabs Music generation, then the
 * generated MP3 is persisted to R2 per generation before Remotion render. The
 * picker UI resolves real MP3 previews through a same-origin route.
 */
import { parseMusicPalette } from "./composition-plan";

export type MusicMood =
  | "Cinematic"
  | "Lofi"
  | "Hype"
  | "Inspirational"
  | "Dramatic"
  | "Corporate"
  | "Trending"
  | "Cozy"
  | "Action"
  | "Quirky"
  | "Suspense";

export type MusicIntensity = "low" | "mid" | "high";

export type MusicSettings = {
  volume: number;
  /** Optional per-video direction; absent preserves the original preset behavior. */
  palette?: import("./composition-plan").MusicPalette;
  /**
   * Pipeline v2: "library" plays the catalog track as-is (free); "ai" composes
   * music for this video (charged). Absent = legacy behavior (composed).
   */
  source?: "library" | "ai";
};

export const DEFAULT_MUSIC_SETTINGS: MusicSettings = {
  volume: 0.2,
};

export function normalizeMusicSettings(
  settings: Partial<MusicSettings> | null | undefined,
): MusicSettings {
  const volume = Number(settings?.volume ?? DEFAULT_MUSIC_SETTINGS.volume);
  const palette = settings?.palette === undefined
    ? undefined
    : parseMusicPalette(settings.palette);
  const source = settings?.source === "library" || settings?.source === "ai" ? settings.source : undefined;
  return {
    volume: Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0.2,
    ...(palette && Object.keys(palette).length ? { palette } : {}),
    ...(source ? { source } : {}),
  };
}

export type MusicTrack = {
  id: string;
  title: string;
  mood: MusicMood;
  /** Beats per minute - surfaces in the picker UI and helps fallback synth preview. */
  bpm: number;
  /** Seconds of master audio (the render step will loop or tail-fade to fit). */
  durationSeconds: number;
  intensity: MusicIntensity;
  description: string;
  tags: string[];
  /** Credits added to the estimate when this track is selected. */
  creditCost: number;
  /** Object key in the music bucket (e.g. `music/cinematic-rise.mp3`). */
  assetKey: string;
};

export const MUSIC_NONE_ID = "none" as const;
export type MusicSelectionId = string | typeof MUSIC_NONE_ID;

export const MUSIC_MOODS: MusicMood[] = [
  "Cinematic",
  "Hype",
  "Trending",
  "Inspirational",
  "Corporate",
  "Lofi",
  "Cozy",
  "Dramatic",
  "Suspense",
  "Action",
  "Quirky",
];

/**
 * Curated tracks tuned for vertical short-form (TikTok, Reels, Shorts).
 * Tags are searchable in the picker.
 */
export const MUSIC_LIBRARY: MusicTrack[] = [
  {
    id: "cin-rise",
    title: "Cinematic Rise",
    mood: "Cinematic",
    bpm: 88,
    durationSeconds: 42,
    intensity: "mid",
    description: "Slow-build orchestral swell - strong cold-open for serious hooks.",
    tags: ["build", "orchestral", "trailer", "epic"],
    creditCost: 0,
    assetKey: "music/cinematic-rise.mp3",
  },
  { id: "cin-noir", title: "Noir Strings", mood: "Cinematic", bpm: 78, durationSeconds: 42, intensity: "low", description: "Sparse cello and piano for reflective mysteries.", tags: ["noir", "cello", "mystery"], creditCost: 0, assetKey: "music/noir-strings.mp3" },
  { id: "hype-sprint", title: "Sprint Signal", mood: "Hype", bpm: 148, durationSeconds: 32, intensity: "high", description: "Fast electronic percussion and sharp synth stabs for energetic cuts.", tags: ["sports", "electronic", "fast"], creditCost: 0, assetKey: "music/sprint-signal.mp3" },
  { id: "trend-glow", title: "Neon Glow", mood: "Trending", bpm: 116, durationSeconds: 30, intensity: "mid", description: "Clean modern pop groove with bright synth hooks.", tags: ["pop", "neon", "social"], creditCost: 0, assetKey: "music/neon-glow.mp3" },
  { id: "insp-dawn", title: "First Light", mood: "Inspirational", bpm: 90, durationSeconds: 44, intensity: "low", description: "Gentle piano and rising strings for hopeful stories.", tags: ["hope", "piano", "strings"], creditCost: 0, assetKey: "music/first-light.mp3" },
  { id: "corp-spark", title: "Clear Spark", mood: "Corporate", bpm: 106, durationSeconds: 38, intensity: "mid", description: "Light mallets and restrained electronic pulse for product explainers.", tags: ["product", "clean", "mallets"], creditCost: 0, assetKey: "music/clear-spark.mp3" },
  { id: "lofi-rain", title: "Rain Notes", mood: "Lofi", bpm: 74, durationSeconds: 50, intensity: "low", description: "Mellow keys, soft vinyl texture, and brushed beats.", tags: ["rain", "chill", "keys"], creditCost: 0, assetKey: "music/rain-notes.mp3" },
  { id: "cozy-cafe", title: "Corner Café", mood: "Cozy", bpm: 88, durationSeconds: 45, intensity: "low", description: "Intimate acoustic guitar and light hand percussion.", tags: ["acoustic", "cafe", "lifestyle"], creditCost: 0, assetKey: "music/corner-cafe.mp3" },
  { id: "drama-reveal", title: "Hidden Reveal", mood: "Dramatic", bpm: 82, durationSeconds: 40, intensity: "mid", description: "Low brass and tense strings resolving into a clean reveal.", tags: ["reveal", "brass", "tension"], creditCost: 0, assetKey: "music/hidden-reveal.mp3" },
  { id: "susp-whisper", title: "Quiet Clue", mood: "Suspense", bpm: 70, durationSeconds: 42, intensity: "low", description: "Minimal plucks and distant pulse for investigative narration.", tags: ["investigation", "minimal", "pulse"], creditCost: 0, assetKey: "music/quiet-clue.mp3" },
  { id: "action-chase", title: "Chase Line", mood: "Action", bpm: 134, durationSeconds: 32, intensity: "high", description: "Driving drums and rhythmic bass for chase or gameplay edits.", tags: ["chase", "gameplay", "drums"], creditCost: 0, assetKey: "music/chase-line.mp3" },
  { id: "quirky-tap", title: "Tap Dance", mood: "Quirky", bpm: 120, durationSeconds: 30, intensity: "mid", description: "Pizzicato strings and playful percussion for comic beats.", tags: ["comedy", "pizzicato", "playful"], creditCost: 0, assetKey: "music/tap-dance.mp3" },
  { id: "cin-heritage", title: "Heritage Frame", mood: "Cinematic", bpm: 92, durationSeconds: 45, intensity: "mid", description: "Organic percussion and warm strings for documentary storytelling.", tags: ["documentary", "organic", "heritage"], creditCost: 0, assetKey: "music/heritage-frame.mp3" },
  {
    id: "cin-impact",
    title: "Quiet Impact",
    mood: "Cinematic",
    bpm: 72,
    durationSeconds: 38,
    intensity: "low",
    description: "Held strings under a single piano line; thoughtful and weighty.",
    tags: ["piano", "strings", "reflective"],
    creditCost: 0,
    assetKey: "music/quiet-impact.mp3",
  },
  {
    id: "hype-drop",
    title: "Hype Drop",
    mood: "Hype",
    bpm: 140,
    durationSeconds: 32,
    intensity: "high",
    description: "Punchy 808s with a clean drop - perfect for product reveals.",
    tags: ["edm", "drop", "808", "reveal"],
    creditCost: 0,
    assetKey: "music/hype-drop.mp3",
  },
  {
    id: "hype-trap",
    title: "Trap Energy",
    mood: "Hype",
    bpm: 150,
    durationSeconds: 30,
    intensity: "high",
    description: "Trap kit with hi-hat rolls; dense, modern, viral-leaning.",
    tags: ["trap", "hi-hat", "modern"],
    creditCost: 0,
    assetKey: "music/trap-energy.mp3",
  },
  {
    id: "trend-pop",
    title: "Pop Pulse",
    mood: "Trending",
    bpm: 124,
    durationSeconds: 30,
    intensity: "mid",
    description: "Bright synth pluck on a four-on-the-floor - feels like the FYP.",
    tags: ["fyp", "tiktok", "synth", "pop"],
    creditCost: 0,
    assetKey: "music/pop-pulse.mp3",
  },
  {
    id: "trend-hook",
    title: "Hook Loop",
    mood: "Trending",
    bpm: 110,
    durationSeconds: 28,
    intensity: "mid",
    description: "Short repeating motif tailored for a 3-second hook.",
    tags: ["hook", "loop", "reels"],
    creditCost: 0,
    assetKey: "music/hook-loop.mp3",
  },
  {
    id: "insp-piano",
    title: "Soft Horizon",
    mood: "Inspirational",
    bpm: 96,
    durationSeconds: 45,
    intensity: "low",
    description: "Soft piano arpeggios with warm pads - wellness, finance, story.",
    tags: ["piano", "warm", "wellness"],
    creditCost: 0,
    assetKey: "music/soft-horizon.mp3",
  },
  {
    id: "insp-uplift",
    title: "Bright Future",
    mood: "Inspirational",
    bpm: 118,
    durationSeconds: 40,
    intensity: "mid",
    description: "Uplifting synth lead with claps - motivational montage.",
    tags: ["uplifting", "claps", "motivation"],
    creditCost: 0,
    assetKey: "music/bright-future.mp3",
  },
  {
    id: "corp-pulse",
    title: "Corporate Pulse",
    mood: "Corporate",
    bpm: 112,
    durationSeconds: 36,
    intensity: "mid",
    description: "Clean pluck pattern, polished low end - explainers and SaaS.",
    tags: ["explainer", "saas", "clean"],
    creditCost: 0,
    assetKey: "music/corporate-pulse.mp3",
  },
  {
    id: "corp-bright",
    title: "Sunday Office",
    mood: "Corporate",
    bpm: 102,
    durationSeconds: 38,
    intensity: "low",
    description: "Marimba-led light groove for friendly product walkthroughs.",
    tags: ["marimba", "friendly", "tutorial"],
    creditCost: 0,
    assetKey: "music/sunday-office.mp3",
  },
  {
    id: "lofi-study",
    title: "Lo-fi Study",
    mood: "Lofi",
    bpm: 80,
    durationSeconds: 50,
    intensity: "low",
    description: "Vinyl-warmed beats - study tips, journaling, productivity.",
    tags: ["chill", "study", "vinyl"],
    creditCost: 0,
    assetKey: "music/lofi-study.mp3",
  },
  {
    id: "cozy-acoustic",
    title: "Window Light",
    mood: "Cozy",
    bpm: 84,
    durationSeconds: 42,
    intensity: "low",
    description: "Fingerpicked acoustic with brushed drums - soft lifestyle.",
    tags: ["acoustic", "warm", "lifestyle"],
    creditCost: 0,
    assetKey: "music/window-light.mp3",
  },
  {
    id: "drama-tension",
    title: "Slow Tension",
    mood: "Dramatic",
    bpm: 76,
    durationSeconds: 40,
    intensity: "mid",
    description: "Dissonant pad with low strings - true-crime, reveals.",
    tags: ["tension", "true-crime", "reveal"],
    creditCost: 0,
    assetKey: "music/slow-tension.mp3",
  },
  {
    id: "susp-pulse",
    title: "Pulse In The Dark",
    mood: "Suspense",
    bpm: 92,
    durationSeconds: 38,
    intensity: "mid",
    description: "Heartbeat sub with sparse percussion - psychology, mystery.",
    tags: ["mystery", "heartbeat", "sparse"],
    creditCost: 0,
    assetKey: "music/pulse-in-the-dark.mp3",
  },
  {
    id: "action-drive",
    title: "Drive",
    mood: "Action",
    bpm: 132,
    durationSeconds: 34,
    intensity: "high",
    description: "Driving rock drums plus synth bass - sports, gaming clips.",
    tags: ["drums", "sports", "gaming"],
    creditCost: 0,
    assetKey: "music/drive.mp3",
  },
  {
    id: "action-rush",
    title: "Rush Hour",
    mood: "Action",
    bpm: 144,
    durationSeconds: 32,
    intensity: "high",
    description: "Fast arpeggios and tight kick - montages and challenges.",
    tags: ["fast", "challenge", "edit"],
    creditCost: 0,
    assetKey: "music/rush-hour.mp3",
  },
  {
    id: "quirky-bounce",
    title: "Tiny Bounce",
    mood: "Quirky",
    bpm: 118,
    durationSeconds: 28,
    intensity: "mid",
    description: "Bouncy bass and whistle melody - comedy beats and skits.",
    tags: ["comedy", "whistle", "playful"],
    creditCost: 0,
    assetKey: "music/tiny-bounce.mp3",
  },
  {
    id: "quirky-quirk",
    title: "Pizzicato Goof",
    mood: "Quirky",
    bpm: 108,
    durationSeconds: 30,
    intensity: "low",
    description: "Plucked strings with light claps - DIY, reaction, blooper.",
    tags: ["reaction", "blooper", "plucked"],
    creditCost: 0,
    assetKey: "music/pizzicato-goof.mp3",
  },
  {
    id: "ambient-glass",
    title: "Glass Atmosphere",
    mood: "Cinematic",
    bpm: 68,
    durationSeconds: 48,
    intensity: "low",
    description: "Airy pads and glassy accents for calm explainers and premium story intros.",
    tags: ["ambient", "premium", "calm", "pads"],
    creditCost: 0,
    assetKey: "music/glass-atmosphere.mp3",
  },
  {
    id: "news-pulse",
    title: "News Pulse",
    mood: "Corporate",
    bpm: 126,
    durationSeconds: 36,
    intensity: "mid",
    description: "Tight newsroom pulse for facts, finance, tech updates, and list videos.",
    tags: ["news", "finance", "tech", "pulse"],
    creditCost: 0,
    assetKey: "music/news-pulse.mp3",
  },
  {
    id: "viral-stomp",
    title: "Viral Stomp",
    mood: "Trending",
    bpm: 132,
    durationSeconds: 30,
    intensity: "high",
    description: "Punchy stomps and claps for hooks, countdowns, and fast edits.",
    tags: ["viral", "stomp", "clap", "countdown"],
    creditCost: 0,
    assetKey: "music/viral-stomp.mp3",
  },
  {
    id: "retro-synth",
    title: "Retro Synth Drive",
    mood: "Action",
    bpm: 118,
    durationSeconds: 40,
    intensity: "mid",
    description: "Analog synth bass and steady drums for gaming, tech, and retro visuals.",
    tags: ["retro", "synthwave", "gaming", "drive"],
    creditCost: 0,
    assetKey: "music/retro-synth-drive.mp3",
  },
  {
    id: "soft-documentary",
    title: "Soft Documentary",
    mood: "Inspirational",
    bpm: 86,
    durationSeconds: 52,
    intensity: "low",
    description: "Gentle documentary bed with warm movement for narration-led videos.",
    tags: ["documentary", "warm", "story", "narration"],
    creditCost: 0,
    assetKey: "music/soft-documentary.mp3",
  },
  {
    id: "meme-bounce",
    title: "Meme Bounce",
    mood: "Quirky",
    bpm: 122,
    durationSeconds: 28,
    intensity: "mid",
    description: "Playful plucks and bouncy rhythm for fake text, Reddit, and comedy videos.",
    tags: ["meme", "reddit", "funny", "bounce"],
    creditCost: 0,
    assetKey: "music/meme-bounce.mp3",
  },
];

const MUSIC_BY_ID = new Map(MUSIC_LIBRARY.map((t) => [t.id, t]));

export function getMusicTrackById(id: string | null | undefined): MusicTrack | undefined {
  if (!id) return undefined;
  return MUSIC_BY_ID.get(id);
}

/**
 * `null` and the explicit "none" id both mean "skip music". Any other id must
 * resolve to a track in the catalog.
 */
export function isValidMusicSelection(id: string | null | undefined): boolean {
  if (id === null || id === undefined || id === MUSIC_NONE_ID) {
    return true;
  }
  return MUSIC_BY_ID.has(id);
}

const DEFAULT_MUSIC_PREVIEW_BASE_URL = "https://media.creatvid.com";

/**
 * Cache version for every library track URL. R2 serves these files as
 * `immutable` for a year, so the CDN and browsers never refetch a replaced
 * file at the same URL. Bump this after replacing tracks in R2
 * (scripts/prewarm-music-previews.mjs) so previews and renders get the new
 * audio at once. v2 = the full-length tracks of 2026-11-02 (were 10s clips).
 */
export const MUSIC_LIBRARY_VERSION = "2";

/** Picker previews stop here; videos still use the full-length track. */
export const MUSIC_PREVIEW_SECONDS = 10;

function encodeAssetPath(assetKey: string): string {
  return assetKey
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Public R2 URL the picker's <audio> plays for a library track, the same file
 * "library" background music uses. Played directly (like voice previews): no
 * API route, no server buffering, and never an ElevenLabs call. Override the
 * host with NEXT_PUBLIC_MUSIC_LIBRARY_BASE_URL when it differs from the
 * server's MUSIC_LIBRARY_BASE_URL.
 */
export function musicPreviewUrl(track: Pick<MusicTrack, "assetKey">): string {
  const base = (process.env.NEXT_PUBLIC_MUSIC_LIBRARY_BASE_URL?.trim() || DEFAULT_MUSIC_PREVIEW_BASE_URL)
    .replace(/\/+$/, "");
  return `${base}/${encodeAssetPath(track.assetKey)}?v=${MUSIC_LIBRARY_VERSION}`;
}

/**
 * Resolve a track's playable HTTPS URL using `MUSIC_LIBRARY_BASE_URL` (preferred)
 * or `R2_PUBLIC_BASE_URL` as fallback. Returns null when neither env is set.
 * Server-side (pipeline and scripts); the picker uses {@link musicPreviewUrl}.
 */

export function resolveMusicAssetUrl(assetKey: string): string | null {
  const base =
    process.env.MUSIC_LIBRARY_BASE_URL?.trim() ||
    process.env.R2_PUBLIC_BASE_URL?.trim() ||
    "";
  if (!base) {
    return null;
  }
  const cleanBase = base.replace(/\/$/, "");
  return `${cleanBase}/${encodeAssetPath(assetKey)}?v=${MUSIC_LIBRARY_VERSION}`;
}

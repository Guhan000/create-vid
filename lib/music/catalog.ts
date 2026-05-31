/**
 * Curated background music library for short-form video generation.
 *
 * Metadata-only. Audio files are expected to live on the same R2 bucket as
 * voiceover output and are resolved at render-time from MUSIC_LIBRARY_BASE_URL
 * (falls back to R2_PUBLIC_BASE_URL). The picker UI falls back to a synthesized
 * preview when a track has no playable `previewUrl` yet.
 */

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

export type MusicTrack = {
  id: string;
  title: string;
  mood: MusicMood;
  /** Beats per minute — surfaces in the picker UI and helps fallback synth preview. */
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
    description: "Slow-build orchestral swell — strong cold-open for serious hooks.",
    tags: ["build", "orchestral", "trailer", "epic"],
    creditCost: 1,
    assetKey: "music/cinematic-rise.mp3",
  },
  {
    id: "cin-impact",
    title: "Quiet Impact",
    mood: "Cinematic",
    bpm: 72,
    durationSeconds: 38,
    intensity: "low",
    description: "Held strings under a single piano line; thoughtful and weighty.",
    tags: ["piano", "strings", "reflective"],
    creditCost: 1,
    assetKey: "music/quiet-impact.mp3",
  },
  {
    id: "hype-drop",
    title: "Hype Drop",
    mood: "Hype",
    bpm: 140,
    durationSeconds: 32,
    intensity: "high",
    description: "Punchy 808s with a clean drop — perfect for product reveals.",
    tags: ["edm", "drop", "808", "reveal"],
    creditCost: 2,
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
    creditCost: 2,
    assetKey: "music/trap-energy.mp3",
  },
  {
    id: "trend-pop",
    title: "Pop Pulse",
    mood: "Trending",
    bpm: 124,
    durationSeconds: 30,
    intensity: "mid",
    description: "Bright synth pluck on a four-on-the-floor — feels like the FYP.",
    tags: ["fyp", "tiktok", "synth", "pop"],
    creditCost: 1,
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
    creditCost: 1,
    assetKey: "music/hook-loop.mp3",
  },
  {
    id: "insp-piano",
    title: "Soft Horizon",
    mood: "Inspirational",
    bpm: 96,
    durationSeconds: 45,
    intensity: "low",
    description: "Soft piano arpeggios with warm pads — wellness, finance, story.",
    tags: ["piano", "warm", "wellness"],
    creditCost: 1,
    assetKey: "music/soft-horizon.mp3",
  },
  {
    id: "insp-uplift",
    title: "Bright Future",
    mood: "Inspirational",
    bpm: 118,
    durationSeconds: 40,
    intensity: "mid",
    description: "Uplifting synth lead with claps — motivational montage.",
    tags: ["uplifting", "claps", "motivation"],
    creditCost: 1,
    assetKey: "music/bright-future.mp3",
  },
  {
    id: "corp-pulse",
    title: "Corporate Pulse",
    mood: "Corporate",
    bpm: 112,
    durationSeconds: 36,
    intensity: "mid",
    description: "Clean pluck pattern, polished low end — explainers and SaaS.",
    tags: ["explainer", "saas", "clean"],
    creditCost: 1,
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
    creditCost: 1,
    assetKey: "music/sunday-office.mp3",
  },
  {
    id: "lofi-study",
    title: "Lo-fi Study",
    mood: "Lofi",
    bpm: 80,
    durationSeconds: 50,
    intensity: "low",
    description: "Vinyl-warmed beats — study tips, journaling, productivity.",
    tags: ["chill", "study", "vinyl"],
    creditCost: 1,
    assetKey: "music/lofi-study.mp3",
  },
  {
    id: "cozy-acoustic",
    title: "Window Light",
    mood: "Cozy",
    bpm: 84,
    durationSeconds: 42,
    intensity: "low",
    description: "Fingerpicked acoustic with brushed drums — soft lifestyle.",
    tags: ["acoustic", "warm", "lifestyle"],
    creditCost: 1,
    assetKey: "music/window-light.mp3",
  },
  {
    id: "drama-tension",
    title: "Slow Tension",
    mood: "Dramatic",
    bpm: 76,
    durationSeconds: 40,
    intensity: "mid",
    description: "Dissonant pad with low strings — true-crime, reveals.",
    tags: ["tension", "true-crime", "reveal"],
    creditCost: 2,
    assetKey: "music/slow-tension.mp3",
  },
  {
    id: "susp-pulse",
    title: "Pulse In The Dark",
    mood: "Suspense",
    bpm: 92,
    durationSeconds: 38,
    intensity: "mid",
    description: "Heartbeat sub with sparse percussion — psychology, mystery.",
    tags: ["mystery", "heartbeat", "sparse"],
    creditCost: 2,
    assetKey: "music/pulse-in-the-dark.mp3",
  },
  {
    id: "action-drive",
    title: "Drive",
    mood: "Action",
    bpm: 132,
    durationSeconds: 34,
    intensity: "high",
    description: "Driving rock drums plus synth bass — sports, gaming clips.",
    tags: ["drums", "sports", "gaming"],
    creditCost: 2,
    assetKey: "music/drive.mp3",
  },
  {
    id: "action-rush",
    title: "Rush Hour",
    mood: "Action",
    bpm: 144,
    durationSeconds: 32,
    intensity: "high",
    description: "Fast arpeggios and tight kick — montages and challenges.",
    tags: ["fast", "challenge", "edit"],
    creditCost: 2,
    assetKey: "music/rush-hour.mp3",
  },
  {
    id: "quirky-bounce",
    title: "Tiny Bounce",
    mood: "Quirky",
    bpm: 118,
    durationSeconds: 28,
    intensity: "mid",
    description: "Bouncy bass and whistle melody — comedy beats and skits.",
    tags: ["comedy", "whistle", "playful"],
    creditCost: 1,
    assetKey: "music/tiny-bounce.mp3",
  },
  {
    id: "quirky-quirk",
    title: "Pizzicato Goof",
    mood: "Quirky",
    bpm: 108,
    durationSeconds: 30,
    intensity: "low",
    description: "Plucked strings with light claps — DIY, reaction, blooper.",
    tags: ["reaction", "blooper", "plucked"],
    creditCost: 1,
    assetKey: "music/pizzicato-goof.mp3",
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

/**
 * Resolve a track's playable HTTPS URL using `MUSIC_LIBRARY_BASE_URL` (preferred)
 * or `R2_PUBLIC_BASE_URL` as fallback. Returns null when neither env is set.
 *
 * Pure helper — safe to call on the server. The browser does not need this:
 * the picker UI hits {@link buildMusicPreviewPath} which routes through a
 * server-rendered URL.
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
  const path = assetKey
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${cleanBase}/${path}`;
}

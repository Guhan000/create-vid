/**
 * AI Film quality v2 (A2): a background score under the film (owner decision:
 * on by default). The planner names the film's mood. A free library track of
 * that mood is picked once at planning time and stored on the plan, so retries
 * and both orchestrators render the same track. It plays quietly and ducks
 * under every line. AI Film only; the narrated modes' music is untouched.
 */
import { MUSIC_LIBRARY, resolveMusicAssetUrl, type MusicMood, type MusicTrack } from "@/lib/music/catalog";

/** Moods the planner may choose for a film's score. */
export const AI_FILM_MUSIC_MOODS = [
  "Cinematic", "Suspense", "Dramatic", "Inspirational", "Cozy", "Quirky", "Action", "Lofi",
] as const satisfies readonly MusicMood[];
export type AiFilmMusicMood = (typeof AI_FILM_MUSIC_MOODS)[number];
export const AI_FILM_DEFAULT_MOOD: AiFilmMusicMood = "Cinematic";

/** Score level between lines (narrated modes default to 0.2). */
export const AI_FILM_MUSIC_VOLUME = 0.18;
/** Share of that level kept while someone speaks. */
export const AI_FILM_MUSIC_SPEECH_GAIN = 0.35;

export type AiFilmMusic = { trackId: string; url: string; volume: number };

export function normalizeAiFilmMood(value: unknown): AiFilmMusicMood {
  const text = typeof value === "string" ? value.trim().toLowerCase() : "";
  return AI_FILM_MUSIC_MOODS.find((mood) => mood.toLowerCase() === text) ?? AI_FILM_DEFAULT_MOOD;
}

/** Small stable hash, so the same film always picks the same track. */
function stableIndex(key: string, size: number): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % size;
}

/**
 * A free library track for the mood. Calmer tracks come first, because the
 * score sits under dialogue. Falls back to Cinematic when the mood has none.
 */
export function pickAiFilmTrack(mood: unknown, seedKey: string): MusicTrack | null {
  const wanted = normalizeAiFilmMood(mood);
  const free = (candidate: MusicTrack) => candidate.creditCost === 0 && Boolean(candidate.assetKey);
  const forMood = (name: MusicMood) => MUSIC_LIBRARY.filter((track) => track.mood === name && free(track));
  const pool = forMood(wanted).length ? forMood(wanted) : forMood(AI_FILM_DEFAULT_MOOD);
  if (!pool.length) return null;
  const calm = pool.filter((track) => track.intensity !== "high");
  const choices = calm.length ? calm : pool;
  return choices[stableIndex(seedKey, choices.length)];
}

/**
 * The film's score, or null for no music. That covers: music switched off,
 * Expressive voice (the model may add its own music there), no free track, or
 * no public music URL configured. A missing score never fails a film.
 */
export function aiFilmMusicFor(params: {
  mood: unknown;
  seedKey: string;
  musicOn: boolean;
  voiceStyle: "natural" | "expressive";
}): AiFilmMusic | null {
  if (!params.musicOn || params.voiceStyle === "expressive") return null;
  const track = pickAiFilmTrack(params.mood, params.seedKey);
  const url = track ? resolveMusicAssetUrl(track.assetKey) : null;
  return track && url ? { trackId: track.id, url, volume: AI_FILM_MUSIC_VOLUME } : null;
}

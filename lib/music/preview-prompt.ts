import type { MusicTrack } from "./catalog";

/**
 * Prompt for a library track's MP3 in R2. The same file is the picker preview
 * and the "Library track" background music, which the renderer loops under
 * the whole video, so it must be a full-length, steady, loopable bed.
 */
export function buildMusicPreviewPrompt(track: MusicTrack): string {
  return [
    "Instrumental background music track for short-form videos, played under spoken narration.",
    "No vocals, no lyrics, no spoken words.",
    `Mood: ${track.mood}. Intensity: ${track.intensity}. Tempo around ${track.bpm} BPM.`,
    `Creative direction: ${track.description}`,
    `Style tags: ${track.tags.join(", ")}.`,
    "Recognizable within the first few seconds, steady energy from start to end with no long silences, cleanly mixed, and an ending that loops smoothly back to the start.",
  ].join(" ").slice(0, 1000);
}

import type { MusicTrack } from "./catalog";

export function buildMusicPreviewPrompt(track: MusicTrack): string {
  return [
    "Short instrumental preview for a background music picker in an AI video generator.",
    "No vocals, no lyrics, no spoken words.",
    `Mood: ${track.mood}. Intensity: ${track.intensity}. Tempo around ${track.bpm} BPM.`,
    `Creative direction: ${track.description}`,
    `Style tags: ${track.tags.join(", ")}.`,
    "Make it immediately recognizable in a few seconds, cleanly mixed, and suitable under narration.",
  ].join(" ").slice(0, 1000);
}

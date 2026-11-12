import { getMusicTrackById, type MusicMood, type MusicSettings, type MusicTrack } from "./catalog";

/**
 * Styles offered for AI-composed music, one per mood. The composer has always
 * taken a catalog track as its recipe (mood, tempo, intensity, description,
 * tags), so each style simply names the track it composes from: picking a
 * style stores that track id, exactly what the pipeline already reads.
 */
export type AiMusicStyle = {
  mood: MusicMood;
  label: string;
  description: string;
  /** Catalog track whose recipe the composer uses for this style. */
  trackId: string;
};

export const AI_MUSIC_STYLES: readonly AiMusicStyle[] = [
  { mood: "Cinematic", label: "Cinematic", description: "Orchestral build for big stories", trackId: "cin-rise" },
  { mood: "Hype", label: "Hype", description: "Punchy beats with a drop", trackId: "hype-drop" },
  { mood: "Trending", label: "Trending", description: "Bright, modern pop groove", trackId: "trend-glow" },
  { mood: "Inspirational", label: "Inspirational", description: "Hopeful piano and strings", trackId: "insp-dawn" },
  { mood: "Corporate", label: "Corporate", description: "Clean pulse for explainers", trackId: "corp-spark" },
  { mood: "Lofi", label: "Lo-fi", description: "Mellow keys and soft beats", trackId: "lofi-rain" },
  { mood: "Cozy", label: "Cozy", description: "Warm acoustic guitar", trackId: "cozy-cafe" },
  { mood: "Dramatic", label: "Dramatic", description: "Tension that builds to a reveal", trackId: "drama-reveal" },
  { mood: "Suspense", label: "Suspense", description: "Quiet pulse for mysteries", trackId: "susp-whisper" },
  { mood: "Action", label: "Action", description: "Driving drums for fast edits", trackId: "action-drive" },
  { mood: "Quirky", label: "Quirky", description: "Playful plucks for comedy", trackId: "quirky-tap" },
];

/** Display name of a mood ("Lofi" reads as "Lo-fi"). */
export function musicMoodLabel(mood: MusicMood): string {
  return mood === "Lofi" ? "Lo-fi" : mood;
}

/** The style a composed track belongs to (matched by mood). */
export function aiMusicStyleFor(track: Pick<MusicTrack, "mood"> | null | undefined): AiMusicStyle | null {
  if (!track) return null;
  return AI_MUSIC_STYLES.find((style) => style.mood === track.mood) ?? null;
}

export type MusicMode = "none" | "library" | "ai";

/**
 * How the selection will play. Pipeline v1 always composes; v2 composes unless
 * the source is "library" (same rule as generateAndPersistBackgroundMusic).
 */
export function musicModeOf(
  musicId: string | null | undefined,
  settings: Pick<MusicSettings, "source">,
  libraryAvailable: boolean,
): MusicMode {
  if (!getMusicTrackById(musicId)) return "none";
  return libraryAvailable && settings.source === "library" ? "library" : "ai";
}

/** Label and detail for the Music setting card on the create forms. */
export function musicSelectionSummary(
  musicId: string | null | undefined,
  settings: Pick<MusicSettings, "source">,
  libraryAvailable: boolean,
): { mode: MusicMode; value: string; detail: string } {
  const track = getMusicTrackById(musicId);
  const mode = musicModeOf(musicId, settings, libraryAvailable);
  if (!track || mode === "none") return { mode: "none", value: "None", detail: "No background music" };
  if (mode === "library") {
    return { mode, value: track.title, detail: `Library track · ${musicMoodLabel(track.mood)} · ${track.bpm} BPM` };
  }
  const style = aiMusicStyleFor(track);
  return {
    mode,
    value: `${style?.label ?? musicMoodLabel(track.mood)} style`,
    detail: "AI-composed for this video",
  };
}

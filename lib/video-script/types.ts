export type VideoScriptScene = {
  index: number;
  voiceover: string;
  imagePrompt: string;
  /** Short stock-library search phrase for providers like Pexels/Pixabay. */
  stockSearchQuery?: string | null;
};

/**
 * Structured script output from step 1 — JSON-only, safe to pass to later steps (TTS, visuals).
 */
export type VideoScriptPack = {
  title: string;
  fullVoiceoverScript: string;
  scenes: VideoScriptScene[];
};

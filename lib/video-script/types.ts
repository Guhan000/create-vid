export type VideoScriptScene = {
  index: number;
  voiceover: string;
  imagePrompt: string;
  /** Motion-only direction for image-to-video generation, when a shot plan exists. */
  videoPrompt?: string;
  /** Short stock-library search phrase for providers like Pexels/Pixabay. */
  stockSearchQuery?: string | null;
  localizedStockSearchQuery?: string | null;
  /** Measured edit span including incoming transition handle; absent on legacy scenes. */
  editDurationSeconds?: number;
  /** UGC product videos only: where a 3D product shot cuts in (lib/ugc-product/script.ts). */
  productBeat?: "hero" | "detail" | "in_use" | "lifestyle" | null;
};

/**
 * Structured script output from step 1 — JSON-only, safe to pass to later steps (TTS, visuals).
 */
export type VideoScriptPack = {
  editDecisionList?: import("../remotion/edit-decisions").EditDecisionList;
  narrationLocale?: string;
  scriptModel?: string;
  productionPlan?: import("./production-plan").ProductionPlan | null;
  planningStatus?: "completed" | "failed";
  title: string;
  fullVoiceoverScript: string;
  scenes: VideoScriptScene[];
  /** Pipeline v2: genre the script was written for. */
  genre?: import("../video-genres/catalog").ResolvedVideoGenre;
  /** Pipeline v2: subject recurring across the story (drives the continuity sheet). */
  recurringSubject?: string | null;
};

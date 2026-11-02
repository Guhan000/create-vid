import type { VideoGenerationDuration, VideoGenerationStoredDuration } from "@/lib/types/database";

export function isNarratedDuration(value: unknown): value is VideoGenerationDuration {
  return value === 30 || value === 60 || value === 90;
}

/**
 * The 30/60/90 target of a narrated (non-clip) generation. Only AI Clip rows
 * store 1-15s; reaching a narrated code path with one is a bug, so fail loudly.
 */
export function narratedDuration(value: VideoGenerationStoredDuration): VideoGenerationDuration {
  if (!isNarratedDuration(value)) throw new Error(`Expected a 30/60/90s target, got ${value}s.`);
  return value;
}

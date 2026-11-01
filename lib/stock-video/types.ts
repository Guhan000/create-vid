import type { VideoGenerationAspectId } from "@/lib/types/database";

export type StockVideoProviderId = "pexels" | "pixabay";

export type StockSearchSettings = {
  primaryProvider: StockVideoProviderId;
  fallbackProvider: StockVideoProviderId;
  searchStrategy: "scene_keywords";
};

export const DEFAULT_STOCK_SETTINGS: StockSearchSettings = {
  primaryProvider: "pexels",
  fallbackProvider: "pixabay",
  searchStrategy: "scene_keywords",
};

export type StockVideoCandidate = {
  provider: StockVideoProviderId;
  sourceId: string;
  sourceUrl: string;
  downloadUrl: string;
  thumbnailUrl: string | null;
  durationSeconds: number;
  width: number;
  height: number;
  fps: number | null;
  authorName: string | null;
  authorUrl: string | null;
  searchQuery: string;
};

export type StockVideoSearchInput = {
  query: string;
  aspect: VideoGenerationAspectId;
  targetDurationSeconds: number;
  /** Clips shorter than this cannot cover the scene and are never picked. */
  minimumDurationSeconds?: number;
  excludeSourceIds?: Set<string>;
};

export type PersistedStockVideo = {
  sceneIndex: number;
  /** Pipeline v2: 0-based clip within the scene (a second clip covers a short first one). */
  partIndex?: number;
  videoUrl: string;
  objectKey: string;
  predictionId: string;
  modelId: string;
  contentType: "video/mp4";
  durationSeconds: number;
  resolution: "720p" | "1080p";
  provider: StockVideoProviderId;
  sourceId: string;
  sourceUrl: string;
  thumbnailUrl: string | null;
  sourceDurationSeconds: number;
  width: number;
  height: number;
  fps: number | null;
  authorName: string | null;
  authorUrl: string | null;
  searchQuery: string;
};

export function aspectToOrientation(
  aspect: VideoGenerationAspectId,
): "portrait" | "landscape" | "square" {
  if (aspect === "16:9") return "landscape";
  if (aspect === "1:1") return "square";
  return "portrait";
}

export function targetAspectRatio(aspect: VideoGenerationAspectId): number {
  if (aspect === "16:9") return 16 / 9;
  if (aspect === "1:1") return 1;
  return 9 / 16;
}

/** Larger provider files are slow to download and decode in every render chunk. */
export const MAX_STOCK_VIDEO_BYTES = 150 * 1024 * 1024;

/**
 * Local-dev bandwidth cap: STOCK_VIDEO_MAX_LONG_EDGE=1280 makes the picker
 * prefer files whose long edge fits (720p, ~3x smaller), so clips stream
 * through a slow home uplink. Unset in prod (1080p as before).
 */
export function stockOversizePenalty(longEdge: number, env: Record<string, string | undefined> = process.env): number {
  const cap = Number(env.STOCK_VIDEO_MAX_LONG_EDGE);
  return Number.isFinite(cap) && cap > 0 && longEdge > cap ? 100 : 0;
}

export function stockResolutionLabel(candidate: {
  width: number;
  height: number;
}): "720p" | "1080p" {
  return Math.max(candidate.width, candidate.height) >= 1080 ? "1080p" : "720p";
}

import { permanentStepError, providerHttpError, timeoutSignal } from "@/lib/video-workflow/errors";
import { pickBestStockCandidate } from "./scoring";
import {
  aspectToOrientation,
  type StockVideoCandidate,
  type StockVideoSearchInput,
  stockOversizePenalty,
} from "./types";

const STOCK_SEARCH_TIMEOUT_MS = 15_000;

type PexelsVideoFile = {
  id: number;
  quality: "hd" | "sd" | "hls" | string;
  file_type: string;
  width: number | null;
  height: number | null;
  fps?: number | null;
  link: string;
};

type PexelsVideo = {
  id: number;
  width: number;
  height: number;
  url: string;
  image: string | null;
  duration: number;
  user?: {
    id: number;
    name: string;
    url: string;
  };
  video_files: PexelsVideoFile[];
};

type PexelsSearchResponse = {
  videos?: PexelsVideo[];
};

function fileScore(file: PexelsVideoFile, input: StockVideoSearchInput): number {
  if (file.file_type !== "video/mp4" || !file.width || !file.height) {
    return -Infinity;
  }
  const orientation = aspectToOrientation(input.aspect);
  const isPortrait = file.height > file.width;
  const isLandscape = file.width > file.height;
  const isSquare = Math.abs(file.width - file.height) <= Math.max(file.width, file.height) * 0.15;
  const orientationScore =
    orientation === "portrait" && isPortrait
      ? 40
      : orientation === "landscape" && isLandscape
        ? 40
        : orientation === "square" && isSquare
          ? 40
          : -20;
  const longEdge = Math.max(file.width, file.height);
  const resolutionScore =
    longEdge >= 1920
      ? 20
      : longEdge >= 1280
        ? 18
        : longEdge >= 854
          ? 8
          : -12;
  const oversizePenalty = longEdge > 2200 ? 16 : 0;
  const qualityScore = file.quality === "hd" ? 10 : 0;
  return orientationScore + resolutionScore + qualityScore - oversizePenalty - stockOversizePenalty(longEdge);
}

function bestFileForVideo(
  video: PexelsVideo,
  input: StockVideoSearchInput,
): PexelsVideoFile | null {
  const sorted = [...video.video_files].sort(
    (a, b) => fileScore(b, input) - fileScore(a, input),
  );
  const best = sorted[0];
  return best && fileScore(best, input) > -Infinity ? best : null;
}

export async function searchPexelsStockVideo(
  input: StockVideoSearchInput,
): Promise<StockVideoCandidate | null> {
  const apiKey = process.env.PEXELS_API_KEY?.trim();
  if (!apiKey) {
    throw permanentStepError("Missing PEXELS_API_KEY for stock video search.");
  }

  const url = new URL("https://api.pexels.com/v1/videos/search");
  url.searchParams.set("query", input.query);
  url.searchParams.set("orientation", aspectToOrientation(input.aspect));
  url.searchParams.set("size", "medium");
  url.searchParams.set("locale", "en-US");
  url.searchParams.set("per_page", "30");

  const res = await fetch(url, {
    headers: { Authorization: apiKey },
    signal: timeoutSignal(STOCK_SEARCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw providerHttpError({
      provider: "pexels",
      status: res.status,
      headers: res.headers,
      message: `Pexels video search failed: ${res.status} ${res.statusText}`,
    });
  }

  const data = (await res.json()) as PexelsSearchResponse;
  const candidates: StockVideoCandidate[] = [];
  for (const video of data.videos ?? []) {
    const file = bestFileForVideo(video, input);
    if (!file?.width || !file.height) continue;
    candidates.push({
      provider: "pexels",
      sourceId: String(video.id),
      sourceUrl: video.url,
      downloadUrl: file.link,
      thumbnailUrl: video.image,
      durationSeconds: video.duration,
      width: file.width,
      height: file.height,
      fps: file.fps ?? null,
      authorName: video.user?.name ?? null,
      authorUrl: video.user?.url ?? null,
      searchQuery: input.query,
    });
  }

  return pickBestStockCandidate(candidates, input);
}

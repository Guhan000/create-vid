import { permanentStepError, providerHttpError, timeoutSignal } from "@/lib/video-workflow/errors";
import { pickBestStockCandidate } from "./scoring";
import {
  MAX_STOCK_VIDEO_BYTES,
  type StockVideoCandidate,
  type StockVideoSearchInput,
  stockOversizePenalty,
} from "./types";

const STOCK_SEARCH_TIMEOUT_MS = 15_000;

type PixabayVideoFile = {
  url: string;
  width: number;
  height: number;
  size?: number;
  thumbnail?: string;
};

type PixabayVideo = {
  id: number;
  pageURL: string;
  duration: number;
  videos: {
    large?: PixabayVideoFile;
    medium?: PixabayVideoFile;
    small?: PixabayVideoFile;
    tiny?: PixabayVideoFile;
  };
  user_id: number;
  user: string;
};

type PixabaySearchResponse = {
  hits?: PixabayVideo[];
};

function minimumDimensions(aspect: StockVideoSearchInput["aspect"]): {
  minWidth: number;
  minHeight: number;
} {
  if (aspect === "16:9") {
    return { minWidth: 1280, minHeight: 720 };
  }
  if (aspect === "1:1") {
    return { minWidth: 720, minHeight: 720 };
  }
  return { minWidth: 720, minHeight: 720 };
}

function filesForVideo(video: PixabayVideo): PixabayVideoFile[] {
  return [
    video.videos.large,
    video.videos.medium,
    video.videos.small,
    video.videos.tiny,
  ].filter((file): file is PixabayVideoFile =>
    Boolean(file?.url) && !(file!.size && file!.size > MAX_STOCK_VIDEO_BYTES));
}

function fileScore(
  file: PixabayVideoFile,
  input: StockVideoSearchInput,
): number {
  const orientation = input.aspect === "16:9"
    ? "landscape"
    : input.aspect === "1:1"
      ? "square"
      : "portrait";
  const isPortrait = file.height > file.width;
  const isLandscape = file.width > file.height;
  const isSquare =
    Math.abs(file.width - file.height) <= Math.max(file.width, file.height) * 0.15;
  const orientationScore =
    orientation === "portrait" && isPortrait
      ? 40
      : orientation === "landscape" && isLandscape
        ? 40
        : orientation === "square" && isSquare
          ? 40
          : -20;
  const longEdge = Math.max(file.width, file.height);
  const shortEdge = Math.min(file.width, file.height);
  const resolutionScore =
    shortEdge >= 1080 || longEdge >= 1920
      ? 24
      : shortEdge >= 720 || longEdge >= 1280
        ? 22
        : shortEdge >= 480 || longEdge >= 854
          ? 10
          : -20;
  const oversizePenalty = longEdge > 2200 ? 18 : 0;
  const bytePenalty = file.size && file.size > 120 * 1024 * 1024 ? 16 : 0;
  return orientationScore + resolutionScore - oversizePenalty - bytePenalty - stockOversizePenalty(longEdge);
}

function bestFileForVideo(
  video: PixabayVideo,
  input: StockVideoSearchInput,
): PixabayVideoFile | null {
  const sorted = filesForVideo(video).sort(
    (a, b) => fileScore(b, input) - fileScore(a, input),
  );
  return sorted[0] ?? null;
}

export async function searchPixabayStockVideo(
  input: StockVideoSearchInput,
): Promise<StockVideoCandidate | null> {
  const apiKey = process.env.PIXABAY_API_KEY?.trim();
  if (!apiKey) {
    throw permanentStepError("Missing PIXABAY_API_KEY for stock video fallback.");
  }

  const { minWidth, minHeight } = minimumDimensions(input.aspect);
  const url = new URL("https://pixabay.com/api/videos/");
  url.searchParams.set("key", apiKey);
  url.searchParams.set("q", input.query.slice(0, 100));
  url.searchParams.set("video_type", "film");
  url.searchParams.set("min_width", String(minWidth));
  url.searchParams.set("min_height", String(minHeight));
  url.searchParams.set("safesearch", "true");
  url.searchParams.set("order", "popular");
  url.searchParams.set("per_page", "30");

  const res = await fetch(url, { signal: timeoutSignal(STOCK_SEARCH_TIMEOUT_MS) });
  if (!res.ok) {
    throw providerHttpError({
      provider: "pixabay",
      status: res.status,
      headers: res.headers,
      message: `Pixabay video search failed: ${res.status} ${res.statusText}`,
    });
  }

  const data = (await res.json()) as PixabaySearchResponse;
  const candidates: StockVideoCandidate[] = [];
  for (const video of data.hits ?? []) {
    const file = bestFileForVideo(video, input);
    if (!file) continue;
    candidates.push({
      provider: "pixabay",
      sourceId: String(video.id),
      sourceUrl: video.pageURL,
      downloadUrl: file.url,
      thumbnailUrl: file.thumbnail ?? null,
      durationSeconds: video.duration,
      width: file.width,
      height: file.height,
      fps: null,
      authorName: video.user || null,
      authorUrl: video.user
        ? `https://pixabay.com/users/${encodeURIComponent(video.user)}-${video.user_id}/`
        : null,
      searchQuery: input.query,
    });
  }

  return pickBestStockCandidate(candidates, input);
}

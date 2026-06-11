import { pickBestStockCandidate } from "./scoring";
import type { StockVideoCandidate, StockVideoSearchInput } from "./types";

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
  ].filter((file): file is PixabayVideoFile => Boolean(file?.url));
}

function bestFileForVideo(video: PixabayVideo): PixabayVideoFile | null {
  const sorted = filesForVideo(video).sort((a, b) => {
    const aPixels = a.width * a.height;
    const bPixels = b.width * b.height;
    return bPixels - aPixels;
  });
  return sorted[0] ?? null;
}

export async function searchPixabayStockVideo(
  input: StockVideoSearchInput,
): Promise<StockVideoCandidate | null> {
  const apiKey = process.env.PIXABAY_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Missing PIXABAY_API_KEY for stock video fallback.");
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

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Pixabay video search failed: ${res.status} ${res.statusText}`);
  }

  const data = (await res.json()) as PixabaySearchResponse;
  const candidates: StockVideoCandidate[] = [];
  for (const video of data.hits ?? []) {
    const file = bestFileForVideo(video);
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

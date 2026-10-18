import { buildGenerationAssetKey } from "@/lib/r2/object-keys";
import { uploadPublicVideo } from "@/lib/r2/upload-public-video";
import type { VideoGenerationAspectId } from "@/lib/types/database";
import type { VideoScriptScene } from "@/lib/video-script/types";
import { buildStockSearchQueries } from "./query";
import { searchPexelsStockVideo } from "./pexels";
import { searchPixabayStockVideo } from "./pixabay";
import {
  stockResolutionLabel,
  type PersistedStockVideo,
  type StockVideoCandidate,
  type StockVideoProviderId,
  type StockVideoSearchInput,
} from "./types";

async function searchProvider(
  provider: "pexels" | "pixabay",
  input: StockVideoSearchInput,
): Promise<StockVideoCandidate | null> {
  if (provider === "pexels") {
    return searchPexelsStockVideo(input);
  }
  return searchPixabayStockVideo(input);
}

async function findStockVideoForScene(params: {
  minimumDurationSeconds?: number;
  queries: string[];
  aspect: VideoGenerationAspectId;
  targetDurationSeconds: number;
  excludeSourceIds: Set<string>;
  providerOrder: StockVideoProviderId[];
}): Promise<StockVideoCandidate> {
  const providerErrors: string[] = [];

  for (const query of params.queries) {
    for (const provider of params.providerOrder) {
      try {
        const candidate = await searchProvider(provider, {
          query,
          aspect: params.aspect,
          targetDurationSeconds: params.targetDurationSeconds,
          excludeSourceIds: params.excludeSourceIds,
        });
        if (candidate && (params.minimumDurationSeconds === undefined || candidate.durationSeconds >= params.minimumDurationSeconds)) {
          return candidate;
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        providerErrors.push(`${provider}: ${message}`);
      }
    }
  }

  throw new Error(
    providerErrors.length > 0
      ? `No stock video match found. Provider errors: ${providerErrors.join(" | ")}`
      : "No stock video match found for this scene.",
  );
}

export async function generateAndPersistStockSceneVideo(params: {
  userId: string;
  generationId: string;
  scene: VideoScriptScene;
  title: string;
  originalPrompt: string;
  aspect: VideoGenerationAspectId;
  targetDurationSeconds: number;
  excludeSourceIds: Set<string>;
  providerOrder: StockVideoProviderId[];
}): Promise<PersistedStockVideo> {
  const queries = buildStockSearchQueries({
    scene: params.scene,
    title: params.title,
    originalPrompt: params.originalPrompt,
  });
  const candidate = await findStockVideoForScene({
    minimumDurationSeconds: params.scene.editDurationSeconds,
    queries,
    aspect: params.aspect,
    targetDurationSeconds: params.targetDurationSeconds,
    excludeSourceIds: params.excludeSourceIds,
    providerOrder: params.providerOrder,
  });

  const downloadRes = await fetch(candidate.downloadUrl);
  if (!downloadRes.ok) {
    throw new Error(
      `Failed to download ${candidate.provider} stock video (${downloadRes.status} ${downloadRes.statusText}).`,
    );
  }
  const arrayBuffer = await downloadRes.arrayBuffer();
  if (arrayBuffer.byteLength === 0) {
    throw new Error(`${candidate.provider} returned an empty stock video body.`);
  }

  const sceneIdPadded = String(params.scene.index).padStart(2, "0");
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: `scene-${sceneIdPadded}-stock-${candidate.provider}-${candidate.sourceId}.mp4`,
  });
  const videoUrl = await uploadPublicVideo({
    objectKey,
    body: Buffer.from(arrayBuffer),
    contentType: "video/mp4",
  });

  params.excludeSourceIds.add(candidate.sourceId);

  return {
    sceneIndex: params.scene.index,
    videoUrl,
    objectKey,
    predictionId: `stock:${candidate.provider}:${candidate.sourceId}`,
    modelId: `${candidate.provider}:stock-video`,
    contentType: "video/mp4",
    durationSeconds: params.targetDurationSeconds,
    resolution: stockResolutionLabel(candidate),
    provider: candidate.provider,
    sourceId: candidate.sourceId,
    sourceUrl: candidate.sourceUrl,
    thumbnailUrl: candidate.thumbnailUrl,
    sourceDurationSeconds: candidate.durationSeconds,
    width: candidate.width,
    height: candidate.height,
    fps: candidate.fps,
    authorName: candidate.authorName,
    authorUrl: candidate.authorUrl,
    searchQuery: candidate.searchQuery,
  };
}

import { buildGenerationAssetKey } from "@/lib/r2/object-keys";
import { withTransferWatchdog } from "@/lib/video-workflow/transfer-watchdog";
import { uploadPublicVideoStream } from "@/lib/r2/upload-public-video";
import { StreamingMp4Duration } from "@/lib/video-quality/mp4-duration";
import {
  permanentStepError,
  providerHttpError,
  retriableStepError,
  stepErrorKind,
} from "@/lib/video-workflow/errors";
import type { VideoGenerationAspectId } from "@/lib/types/database";
import type { VideoScriptScene } from "@/lib/video-script/types";
import { buildStockSearchQueries } from "./query";
import { searchPexelsStockVideo } from "./pexels";
import { searchPixabayStockVideo } from "./pixabay";
import { stockAspectFits } from "./scoring";
import {
  MAX_STOCK_VIDEO_BYTES,
  stockResolutionLabel,
  type PersistedStockVideo,
  type StockVideoCandidate,
  type StockVideoProviderId,
  type StockVideoSearchInput,
} from "./types";

/**
 * A transfer fails only if no bytes move for 90s (one 5MB R2 part on a ~0.5
 * Mbps uplink), with a 7 min hard cap (the step limit is 10).
 */
const STOCK_DOWNLOAD_IDLE_MS = 90_000;
const STOCK_DOWNLOAD_MAX_MS = 420_000;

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
  // A rate-limited or misconfigured provider will not recover within this
  // scene, so stop spending its quota and let the other provider carry on.
  const unavailableProviders = new Set<StockVideoProviderId>();
  let hasRetriableError = false;
  let croppedFallback: StockVideoCandidate | null = null;

  for (const query of params.queries) {
    for (const provider of params.providerOrder) {
      if (unavailableProviders.has(provider)) continue;
      const input = {
        query,
        aspect: params.aspect,
        targetDurationSeconds: params.targetDurationSeconds,
        minimumDurationSeconds: params.minimumDurationSeconds,
        excludeSourceIds: params.excludeSourceIds,
      };
      try {
        const candidate = await searchProvider(provider, input);
        if (!candidate) continue;
        if (stockAspectFits(candidate, input)) return candidate;
        croppedFallback ??= candidate;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        providerErrors.push(`${provider}: ${message}`);
        const kind = stepErrorKind(error);
        const status = (error as { status?: number }).status;
        if (kind !== "permanent") hasRetriableError = true;
        if (kind === "permanent" || status === 429) unavailableProviders.add(provider);
      }
    }
  }

  // A cropped clip is a better outcome than failing the whole video.
  if (croppedFallback) return croppedFallback;

  if (hasRetriableError) {
    throw retriableStepError(
      `Stock video search was interrupted. Provider errors: ${providerErrors.join(" | ")}`,
    );
  }
  throw permanentStepError(
    providerErrors.length > 0
      ? `No stock video match found. Provider errors: ${providerErrors.join(" | ")}`
      : "No stock video match found for this scene. Try a more concrete prompt or AI visuals.",
  );
}

/** Stream the provider file to R2 and measure its real duration on the way. */
async function persistStockFile(params: {
  candidate: StockVideoCandidate;
  objectKey: string;
}): Promise<{ videoUrl: string; measuredDurationSeconds: number | null }> {
  return withTransferWatchdog(
    { label: `${params.candidate.provider} stock video download`, idleMs: STOCK_DOWNLOAD_IDLE_MS, maxMs: STOCK_DOWNLOAD_MAX_MS },
    (watchdog) => persistStockFileWithin(params, watchdog),
  );
}

async function persistStockFileWithin(
  params: { candidate: StockVideoCandidate; objectKey: string },
  watchdog: { signal: AbortSignal; touch: () => void },
): Promise<{ videoUrl: string; measuredDurationSeconds: number | null }> {
  const { candidate } = params;
  const downloadRes = await fetch(candidate.downloadUrl, { signal: watchdog.signal });
  watchdog.touch();
  if (!downloadRes.ok) {
    throw providerHttpError({
      provider: candidate.provider,
      status: downloadRes.status,
      headers: downloadRes.headers,
      message: `Failed to download ${candidate.provider} stock video (${downloadRes.status} ${downloadRes.statusText}).`,
    });
  }
  if (!downloadRes.body) {
    throw retriableStepError(`${candidate.provider} returned an empty stock video body.`);
  }
  const declaredBytes = Number(downloadRes.headers.get("content-length") ?? 0);
  if (declaredBytes > MAX_STOCK_VIDEO_BYTES) {
    await downloadRes.body.cancel().catch(() => undefined);
    throw retriableStepError(`${candidate.provider} stock video is too large to render (${declaredBytes} bytes).`);
  }

  const durationProbe = new StreamingMp4Duration();
  let probeFailed = false;
  let receivedBytes = 0;
  const videoUrl = await uploadPublicVideoStream({
    objectKey: params.objectKey,
    body: downloadRes.body,
    onChunk: (chunk) => {
      watchdog.touch();
      receivedBytes += chunk.byteLength;
      if (receivedBytes > MAX_STOCK_VIDEO_BYTES) {
        throw retriableStepError(`${candidate.provider} stock video exceeded the download size limit.`);
      }
      if (probeFailed) return;
      try {
        durationProbe.push(chunk);
      } catch {
        // Duration is a refinement; provider metadata remains the fallback.
        probeFailed = true;
      }
    },
  });

  let measuredDurationSeconds: number | null = null;
  if (!probeFailed) {
    try {
      measuredDurationSeconds = durationProbe.finish();
    } catch {
      measuredDurationSeconds = null;
    }
  }
  return { videoUrl, measuredDurationSeconds };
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
  /** Pipeline v2: clip position inside the scene; parts after the first skip the edit minimum. */
  partIndex?: number;
}): Promise<PersistedStockVideo> {
  const queries = buildStockSearchQueries({
    scene: params.scene,
    title: params.title,
    originalPrompt: params.originalPrompt,
  });
  const candidate = await findStockVideoForScene({
    minimumDurationSeconds: params.partIndex ? undefined : params.scene.editDurationSeconds,
    queries,
    aspect: params.aspect,
    targetDurationSeconds: params.targetDurationSeconds,
    excludeSourceIds: params.excludeSourceIds,
    providerOrder: params.providerOrder,
  });

  const sceneIdPadded = String(params.scene.index).padStart(2, "0");
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: `scene-${sceneIdPadded}-stock-${candidate.provider}-${candidate.sourceId}.mp4`,
  });
  const { videoUrl, measuredDurationSeconds } = await persistStockFile({
    candidate,
    objectKey,
  });

  params.excludeSourceIds.add(candidate.sourceId);

  return {
    sceneIndex: params.scene.index,
    ...(params.partIndex ? { partIndex: params.partIndex } : {}),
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
    sourceDurationSeconds: measuredDurationSeconds ?? candidate.durationSeconds,
    width: candidate.width,
    height: candidate.height,
    fps: candidate.fps,
    authorName: candidate.authorName,
    authorUrl: candidate.authorUrl,
    searchQuery: candidate.searchQuery,
  };
}

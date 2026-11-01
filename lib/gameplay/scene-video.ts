import type { SceneVideoResult } from "@/lib/scene-videos/persist-scene-video";
import { getGameplayGameById, resolveGameplayClipUrl, type GameplayClip } from "./catalog";
import { gameplayClipChain } from "@/lib/video-workflow/natural-timing";

/** Scene clip for one catalog gameplay video (shared by both orchestrators). */
export function gameplaySceneVideo(
  clip: GameplayClip,
  durationSeconds: number,
  partIndex = 0,
): SceneVideoResult {
  const url = resolveGameplayClipUrl(clip);
  return {
    sceneIndex: 1,
    ...(partIndex ? { partIndex } : {}),
    videoUrl: url,
    objectKey: clip.objectKey,
    predictionId: clip.id,
    modelId: "r2:gameplay",
    contentType: "video/mp4",
    durationSeconds,
    resolution: "1080p",
    sourceId: clip.id,
    sourceUrl: url,
    sourceDurationSeconds: clip.durationSeconds,
    muted: true,
    searchQuery: clip.gameId,
  };
}

/**
 * Pipeline v2: the chosen clip followed by the next clips of the same game,
 * enough to cover the narration without looping one clip.
 */
export function gameplayClipChainFor(clip: GameplayClip, neededSeconds: number): GameplayClip[] {
  const game = getGameplayGameById(clip.gameId);
  if (!game) return [clip];
  return gameplayClipChain({ clips: game.clips, startClipId: clip.id, neededSeconds });
}

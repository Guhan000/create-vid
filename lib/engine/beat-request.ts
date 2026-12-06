/**
 * The video request for one beat (pure, light): used by the engine and by
 * the app's estimates, which must not load the render pipeline.
 */
import type { VideoRequest } from "@/lib/providers/types";
import { mediaUrl } from "./media";
import { tierModel, type EpisodePlan, type PlanBeat } from "./plan";

export function beatRequest(plan: EpisodePlan, beat: PlanBeat, mediaBaseUrl: string): VideoRequest {
  const model = tierModel(plan);
  const url = (ref: string) => mediaUrl(mediaBaseUrl, ref);
  const refs = beat.refs ?? {};
  const mode = beat.mode ?? "text";
  return {
    kind: "video",
    model: model.id,
    mode,
    prompt: beat.prompt,
    seconds: beat.seconds,
    resolution: model.resolution,
    aspect: plan.aspect,
    // A model call takes frames or references, not both (provider-apis.md §1.3).
    ...(mode === "frame" && refs.firstFrame ? { firstFrameUrl: url(refs.firstFrame) } : {}),
    ...(mode === "frame" && refs.lastFrame ? { lastFrameUrl: url(refs.lastFrame) } : {}),
    ...(mode === "refs" && refs.images?.length ? { refImages: refs.images.map(url) } : {}),
    ...(mode === "refs" && refs.videos?.length ? { refVideos: refs.videos.map(url) } : {}),
    ...(mode === "refs" && refs.audios?.length ? { refAudios: refs.audios.map(url) } : {}),
    audio: true,
    ...(beat.sensitive ? { sensitive: true } : {}),
    seedKey: beat.id,
  };
}

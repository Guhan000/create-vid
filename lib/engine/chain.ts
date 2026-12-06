/**
 * Frame chaining (Q Lab 1, fix 4): a clip that continues the one before it
 * in the same place and moment starts from that clip's last frame, so the
 * picture carries straight on (no second entrance, same positions, light
 * and props).
 *
 * The last frame is cut from the finished clip by Cloudflare Media
 * Transformations on the media host (`/cdn-cgi/media/mode=frame,...`), so
 * no ffmpeg runs in the Worker. Chaining is off unless CHAIN_FRAMES=on.
 * Anything missing (the previous clip failed, the grab failed, the model
 * has no first-frame mode) falls back to the clip as planned.
 */
import type { EngineDeps } from "./episode-jobs";
import { tierModel, type EpisodePlan, type PlanBeat } from "./plan";
import { composeVideoPrompt } from "./prompting";
import { VIDEO_MODELS } from "@/lib/providers/catalog";

/** Media Transformations URL for one frame of a video on the media host. */
export function mediaFrameUrl(mediaBaseUrl: string, videoKey: string, atSeconds: number): string {
  const base = mediaBaseUrl.replace(/\/$/, "");
  const path = videoKey.replace(/^https?:\/\/[^/]+\//, "").replace(/^\//, "");
  return `${base}/cdn-cgi/media/mode=frame,time=${Math.max(0, atSeconds).toFixed(2)}s,format=jpg/${path}`;
}

/** Whether beat `index` may start from the previous clip's last frame. */
export function chainable(plan: EpisodePlan, index: number): boolean {
  const beat = plan.beats[index];
  const prev = plan.beats[index - 1];
  if (!beat || !prev || !beat.continuity?.chain) return false;
  if (beat.source !== "ai_video" || prev.source !== "ai_video") return false;
  // A first frame the user picked wins.
  if (beat.refs?.firstFrame && !/\/(frame|chain)-[^/]+$/.test(beat.refs.firstFrame)) return false;
  return VIDEO_MODELS[tierModel(plan).id].modes.includes("frame");
}

/** The beat re-written to start from `frameKey` (first-frame mode; references give way to the frame). */
export function chainedBeat(plan: EpisodePlan, beat: PlanBeat, frameKey: string): PlanBeat {
  const next: PlanBeat = { ...beat, mode: "frame", refs: { firstFrame: frameKey } };
  const withBeat: EpisodePlan = { ...plan, beats: plan.beats.map((b) => (b.id === beat.id ? next : b)) };
  return beat.shots?.length ? { ...next, prompt: composeVideoPrompt(tierModel(plan).id, withBeat, next) } : next;
}

/**
 * Saves the last frame of `prevBeatId`'s selected clip to R2 for `beatId`.
 * Returns the R2 key, or null when chaining is off or anything is missing.
 */
export async function grabChainFrame(
  deps: EngineDeps,
  input: { episodeId: string; userId: string; runId: string },
  prev: PlanBeat,
  beatId: string,
): Promise<string | null> {
  if (!deps.frameGrab) return null;
  const clip = await deps.d1
    .prepare(
      `SELECT v.r2_key FROM studio_shots s JOIN studio_shot_versions v ON v.shot_id = s.id AND v.selected = 1
       WHERE s.episode_id = ? AND s.user_id = ? AND s.beat_id = ? AND s.status = 'ready' AND v.r2_key IS NOT NULL`,
    )
    .bind(input.episodeId, input.userId, prev.id)
    .first<{ r2_key: string }>();
  if (!clip) return null;
  const key = `studio/${input.userId}/episodes/${input.episodeId}/${beatId}/chain-${input.runId}.jpg`;
  try {
    await deps.copy({ url: deps.frameGrab(clip.r2_key, Math.max(0, prev.seconds - 0.1)), key, contentType: "image/jpeg" });
    return key;
  } catch {
    return null;
  }
}

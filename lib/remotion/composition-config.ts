// Relative import — this module is pulled into the Remotion bundle, whose
// webpack reserves the "@" alias for Remotion internals.
import type { VideoGenerationAspectId } from "../types/database";

/**
 * Composition id rendered on Lambda. Must match the id registered in
 * `remotion/Root.tsx` AND the id baked into the deployed serve URL. After
 * changing this you MUST redeploy the site:
 *   npm run remotion:lambda:deploy-site
 */
export const MAIN_COMPOSITION_ID = "VideoFromScenes";
export const VIDEO_FPS = 30;

/** Locked-in pixel dimensions per aspect — long edge 1920. */
export function aspectToDimensions(aspect: VideoGenerationAspectId): {
  width: number;
  height: number;
} {
  switch (aspect) {
    case "9:16":
      return { width: 1080, height: 1920 };
    case "16:9":
      return { width: 1920, height: 1080 };
    case "1:1":
      return { width: 1080, height: 1080 };
  }
}

export function secondsToFrames(seconds: number, fps: number = VIDEO_FPS): number {
  return Math.max(0, Math.round(seconds * fps));
}

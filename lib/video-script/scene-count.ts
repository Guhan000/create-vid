/** Same values as the faceless duration picker (seconds). */
export type ScriptPackDuration = 30 | 60 | 90;

/** Target scene count for image prompts / beats (5 / 6 / 9 by duration tier). Presenter
 * clips cap at 10s, so 60s and 90s presenter videos split into exactly 10s scenes. */
export function requiredSceneCount(durationSeconds: ScriptPackDuration): number {
  switch (durationSeconds) {
    case 30:
      return 5;
    case 60:
      return 6;
    case 90:
      return 9;
    default:
      return 5;
  }
}

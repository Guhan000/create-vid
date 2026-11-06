/**
 * Prompt-quality upgrade: richer wording for scene images and
 * motion, learned from the landing showcase clips (one bold, readable
 * subject; bright, vivid frames; clearly visible motion).
 *
 * Text only. Nothing here changes durations, word budgets, scene/shot
 * counts, response formats, models, resolutions or cost. On by default (owner
 * decision, 2026-11-07). Kill switch: VIDEO_PROMPT_QUALITY_ENABLED=false on
 * the pipeline workers restores every prompt exactly as it was before.
 */
export function promptQualityEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.VIDEO_PROMPT_QUALITY_ENABLED !== "false";
}

/** Script writer: how to write each scene's imagePrompt (cinematic frames). */
export const QUALITY_IMAGE_PROMPT_RULE =
  "- imagePrompt quality: write it like a cinematographer's shot description. Name one hero subject doing one specific action, a concrete setting, the light source and time of day, the lens and framing, and the mood. Make the frame striking and premium (bright, well exposed, vivid, highly detailed) with the subject large and instantly readable, never generic stock imagery or a dark, murky frame. Convey dramatic or tragic events through atmosphere and tension, not injury, gore or harm.";

/** Script writer: presenter modes (UGC / 3D character). */
export const QUALITY_PRESENTER_PROMPT_RULE =
  "- imagePrompt quality: make the presenter's expression, gesture and energy vivid and specific to the beat, in a bright, clean, premium-looking setting with flattering light.";

/** Shot planner (pipeline v2): how to write each shot's videoPrompt. */
export const QUALITY_SHOT_MOTION_RULE =
  "Make each videoPrompt vivid and concrete: name the main visible action with strong verbs, plus the environmental motion that brings the frame to life (wind, water, smoke, light, crowds, particles). The motion must be clearly visible from the first second yet physically plausible; never a near-static frame.";

/** Appended to every scene image prompt. */
export const QUALITY_IMAGE_SUFFIX =
  "Image quality: ultra-detailed and razor sharp, bright and well exposed, rich vivid yet natural color with strong contrast, high-end cinematic production value; the main subject is large and instantly readable, never small or lost in a dark frame.";

/** Replaces the "only subtle motion" line of the image-to-video prompt. */
export const QUALITY_VIDEO_ENVIRONMENT =
  "Lighting/environment: retain the source lighting and palette; bring the world alive with visible, physically plausible environmental motion (wind, water, smoke, light, crowds, particles) that supports the main action.";

/** Added to the image-to-video prompt. */
export const QUALITY_VIDEO_MOTION =
  "Motion quality: one clear, readable main action that is visible from the first second, smooth and cinematic at natural speed with rich detail; never a near-static frame.";

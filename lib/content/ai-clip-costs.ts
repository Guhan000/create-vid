import { estimateAiClipCredits } from "@/lib/ai-clip/credits";
import { getAiClipModel } from "@/lib/ai-clip/models";

// AI Clip credit costs quoted on niche pages, from the live rate card
// (lib/ai-clip/credits.ts), so the copy can't drift when rates change.
// Not imported by the Remotion blog bundle (it uses the "@/" alias).

/** Credits for one clip of `seconds` on a model at a resolution (billed at the model's minimum length). */
export function clipCredits(modelId: string, resolution: string, seconds: number): number {
  const model = getAiClipModel(modelId);
  if (!model) throw new Error(`Unknown AI Clip model ${modelId}`);
  return estimateAiClipCredits({ modelId, modelLabel: model.label, resolution, billedSeconds: Math.max(model.minSeconds, seconds), pickedSeconds: seconds }).total;
}

export const CLIP_COST = {
  /** P-Video 2, the cheapest model, 5 s at 720p: for testing ideas. */
  pvideo5: clipCredits("prunaai/p-video-2", "720p", 5),
  seedance5: clipCredits("bytedance/seedance-2.0", "720p", 5),
  seedance8: clipCredits("bytedance/seedance-2.0", "720p", 8),
  kling5: clipCredits("kwaivgi/kling-v4.0", "720p", 5),
  kling8: clipCredits("kwaivgi/kling-v4.0", "720p", 8),
  kling8hd: clipCredits("kwaivgi/kling-v4.0", "1080p", 8),
  grok6: clipCredits("xai/grok-imagine-video", "720p", 6),
};

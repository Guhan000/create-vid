/**
 * Prefill for the AI Clip form from one of the user's own clips: "next" (make
 * another clip with the same model, prompt and images) or "retry" (a failed
 * clip, every setting). Both start from every stored setting.
 */
import type { AiImageRef } from "@/lib/ai-media/images";
import { createAdminClient } from "@/lib/supabase/admin";
import type { VideoGenerationAspectId } from "@/lib/types/database";
import { getAiClipModel } from "./models";
import type { AiClipModelId, AiClipResolution } from "./settings";

export type AiClipPrefill = {
  mode: "next" | "retry";
  sourceId: string;
  prompt: string;
  modelId: AiClipModelId;
  durationSeconds: number;
  resolution: AiClipResolution;
  aspect: VideoGenerationAspectId;
  startFrame: AiImageRef | null;
  endFrame: AiImageRef | null;
  references: AiImageRef[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function loadAiClipPrefill(userId: string, sourceId: string | undefined, as: string | undefined): Promise<AiClipPrefill | null> {
  if (!sourceId || !UUID.test(sourceId)) return null;
  const { data } = await createAdminClient().from("video_generations")
    .select("id, prompt, aspect, ai_clip_settings")
    .eq("id", sourceId).eq("user_id", userId).eq("generator_family", "ai_clip").maybeSingle();
  const settings = data?.ai_clip_settings;
  if (!data || !settings || !getAiClipModel(settings.modelId)) return null;
  return {
    mode: as === "retry" ? "retry" : "next",
    sourceId: data.id,
    prompt: data.prompt,
    modelId: settings.modelId,
    durationSeconds: settings.durationSeconds,
    resolution: settings.resolution,
    aspect: data.aspect,
    startFrame: settings.startFrame,
    endFrame: settings.endFrame,
    references: settings.references,
  };
}

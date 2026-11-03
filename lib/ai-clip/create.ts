/**
 * Create one AI Clip generation (server only): validate against the model
 * registry, verify every image is the caller's own stored upload, charge
 * credits and insert the row in one transaction, then start the workflow.
 * Shared by the create action and history retry.
 */
import { normalizeAiImageRef, type AiImageRef } from "@/lib/ai-media/images";
import { VIDEO_PRICE_PER_SECOND } from "@/lib/billing/provider-prices";
import { createGenerationWithCredits } from "@/lib/billing/server";
import { DEFAULT_CAPTION_SETTINGS } from "@/lib/captions/styles";
import { DEFAULT_MUSIC_SETTINGS } from "@/lib/music/catalog";
import { resolveUserImages } from "@/lib/references/validate";
import { DEFAULT_STOCK_SETTINGS } from "@/lib/stock-video/types";
import type { VideoGenerationAspectId } from "@/lib/types/database";
import { markGenerationFailed } from "@/lib/video-generations/persist";
import { aiModesEnabledFor } from "@/lib/video-workflow/ai-modes";
import { dispatchVideoGenerationWorkflow } from "@/lib/video-workflow/dispatch";
import { estimateAiClipCredits } from "./credits";
import {
  AI_CLIP_ASPECTS,
  AI_CLIP_PROMPT_MAX,
  aiClipGeneratedSeconds,
  aiClipImageProblem,
  getAiClipModel,
} from "./models";
import { isAiClipDurationSeconds, isAiClipResolution, type AiClipSettings } from "./settings";

export type AiClipRequest = {
  prompt: string;
  modelId: string;
  durationSeconds: number;
  resolution: string;
  aspect: string;
  startFrame: { objectKey: string; url: string } | null;
  endFrame: { objectKey: string; url: string } | null;
  references: Array<{ objectKey: string; url: string }>;
};

export type AiClipCreateResult = { ok: true; generationId: string } | { ok: false; error: string };

const UNVERIFIED = "One of your images couldn't be verified. Remove it and upload it again.";

export async function createAiClipGeneration(userId: string, input: AiClipRequest): Promise<AiClipCreateResult> {
  if (!aiModesEnabledFor(userId)) return { ok: false, error: "AI Clip isn't available on your account yet." };
  const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  if (prompt.length < 3) return { ok: false, error: "Describe your clip to continue." };
  if (prompt.length > AI_CLIP_PROMPT_MAX) return { ok: false, error: `Keep your prompt under ${AI_CLIP_PROMPT_MAX.toLocaleString()} characters.` };
  const model = getAiClipModel(input.modelId);
  if (!model) return { ok: false, error: "Choose a video model." };
  if (!isAiClipDurationSeconds(input.durationSeconds)) return { ok: false, error: "Choose a length from 1 to 15 seconds." };
  if (!isAiClipResolution(input.resolution) || !model.resolutions.includes(input.resolution)) {
    return { ok: false, error: `${model.label} offers ${model.resolutions.join(", ")}.` };
  }
  if (!AI_CLIP_ASPECTS.includes(input.aspect as VideoGenerationAspectId)) return { ok: false, error: "Choose a valid aspect ratio." };
  const aspect = input.aspect as VideoGenerationAspectId;

  // Images: well-formed, allowed for this model, then verified as the user's own uploads.
  const parse = (value: unknown): AiImageRef | null | "bad" => (value ? normalizeAiImageRef(value) ?? "bad" : null);
  const start = parse(input.startFrame);
  const end = parse(input.endFrame);
  const rawRefs = Array.isArray(input.references) ? input.references : [];
  const refs = rawRefs.map((ref) => normalizeAiImageRef(ref));
  if (start === "bad" || end === "bad" || refs.some((ref) => !ref)) return { ok: false, error: UNVERIFIED };
  const references = refs as AiImageRef[];
  if (new Set(references.map((ref) => ref.objectKey)).size !== references.length) return { ok: false, error: "Each reference image can be used once." };
  const problem = aiClipImageProblem(model, { start: Boolean(start), end: Boolean(end), references: references.length });
  if (problem) return { ok: false, error: problem };
  const verified = await resolveUserImages(userId, [...(start ? [start] : []), ...(end ? [end] : []), ...references]);
  if (!verified.ok) return verified;
  // Same order as sent: start, end, then references.
  let cursor = 0;
  const startFrame = start ? verified.images[cursor++] : null;
  const endFrame = end ? verified.images[cursor++] : null;
  const verifiedRefs = verified.images.slice(cursor);

  const generatedSeconds = aiClipGeneratedSeconds(model, input.durationSeconds);
  const usdPerSecond = VIDEO_PRICE_PER_SECOND[model.id]?.[input.resolution];
  if (typeof usdPerSecond !== "number") return { ok: false, error: `${model.label} isn't available at ${input.resolution}.` };
  const estimate = estimateAiClipCredits({
    modelId: model.id, modelLabel: model.label, resolution: input.resolution,
    billedSeconds: generatedSeconds, pickedSeconds: input.durationSeconds,
  });
  const settings: AiClipSettings = {
    version: 1,
    modelId: model.id,
    durationSeconds: input.durationSeconds,
    generatedSeconds,
    resolution: input.resolution,
    aspect,
    startFrame,
    endFrame,
    references: verifiedRefs,
    usdPerSecond,
  };

  const generationId = crypto.randomUUID();
  const charge = await createGenerationWithCredits({
    userId,
    generationId,
    amount: estimate.total,
    lines: estimate.lines,
    rateVersion: estimate.rateVersion,
    generation: {
      status: "running",
      current_step: "scripting",
      prompt,
      script_mode: false,
      duration_seconds: input.durationSeconds,
      aspect,
      generator_family: "ai_clip",
      video_type: null,
      video_style: null,
      image_quality: null,
      full_ai_quality: null,
      stock_settings: DEFAULT_STOCK_SETTINGS,
      voice_id: null,
      music_track_id: null,
      music_settings: DEFAULT_MUSIC_SETTINGS,
      caption_style_id: "off",
      caption_settings: DEFAULT_CAPTION_SETTINGS,
      transition_preset: "off",
      transition_sound: false,
      hook_overlay: false,
      scene_sound: true,
      pipeline_version: 2,
      duration_mode: "fixed",
      ai_clip_settings: settings,
    },
  });
  if (!charge.ok) return { ok: false, error: charge.error };

  try {
    await dispatchVideoGenerationWorkflow({
      generationId,
      userId,
      generationMode: "ai_clip",
      prompt,
      aspect,
      pipelineVersion: 2,
      aiClip: settings,
    });
    return { ok: true, generationId };
  } catch (error) {
    // Marking it failed refunds the credits (database trigger).
    await markGenerationFailed(generationId,
      error instanceof Error ? `Could not start pipeline: ${error.message}` : "Could not start pipeline.");
    return { ok: false, error: "Could not start your clip. Your credits were refunded; try again in a moment." };
  }
}

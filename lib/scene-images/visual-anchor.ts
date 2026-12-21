import { createAdminClient } from "@/lib/supabase/admin";
import { getVideoGenerationFields, updateOwnedVideoGenerationIfUnset } from "@/lib/db/video-generations";
import { fluxReferenceParam } from "@/lib/replicate/flux-schnell";
import { composeStyledImagePrompt, generateAndPersistSceneImage, type SceneImageResult } from "./persist-scene-image";
import { recurringVisualSubject } from "./continuity";

export type VisualAnchor = {
  version: 1;
  image: SceneImageResult;
  visualBible: string;
  referenceSubject?: string | null;
  reuseAsFirstScene?: boolean;
  /** Model reference conditioning is not proof of perceptual identity consistency. */
  reviewStatus: "pending" | "approved";
};

/**
 * Common pre-imaging barrier: both orchestrators already await music persistence.
 * Pipeline v2 faceless (Moving image / AI Scenes) only: prepares the FLUX 2 Max
 * character sheet when the story has a recurring subject. Moving image at a
 * tier whose model takes no reference images (Low = FLUX Schnell) skips it, as
 * its scene images could not use it.
 */
export async function prepareVisualAnchor(generationId: string): Promise<void> {
  const db = createAdminClient();
  const { data, error } = await getVideoGenerationFields(db, generationId, ["user_id", "generator_family", "video_type", "image_quality", "scenes", "production_plan", "visual_anchor", "video_style", "aspect", "pipeline_version", "recurring_subject"]);
  if (error || !data) throw new Error("Could not read visual continuity settings.");
  if (data.pipeline_version !== 2) return;
  if (data.generator_family !== "faceless" || !["moving", "full_ai"].includes(data.video_type ?? "")) return;
  // Moving image Low = FLUX Schnell (no reference input); FLUX 2 with references off can't use it either.
  if (data.video_type === "moving" && ((data.image_quality ?? "low") === "low" || !fluxReferenceParam("black-forest-labs/flux-2-pro"))) return;
  return prepareCharacterSheet(generationId, data);
}

/** Pipeline v2 character sheet: a clean identity reference, never a story frame. */
export function characterSheetPrompt(subject: string, visualBible: string): string {
  return [
    `Character reference sheet of the recurring subject: ${subject}.`,
    "Show the same subject twice side by side: a front view and a three-quarter view, full figure, neutral pose.",
    "Plain light-grey studio background, even soft lighting, sharp detail on face, hair, clothing, colors and materials.",
    "No text, labels, captions, logos, extra characters or story action.",
    `Continuity bible: ${visualBible}`,
  ].join(" ");
}

type AnchorRow = {
  user_id: string;
  scenes: { index: number; imagePrompt: string }[] | null;
  production_plan: { story: { visualBible: string }; shots: Parameters<typeof recurringVisualSubject>[0] } | null;
  video_style: string | null;
  aspect: "9:16" | "16:9" | "1:1";
  recurring_subject: string | null;
  visual_anchor: VisualAnchor | null;
};

/**
 * Pipeline v2 continuity: when the story has a recurring subject, generate
 * one character sheet (FLUX 2 Max) that every scene image and every Pro
 * reference clip of that subject is conditioned on. No recurring subject, no
 * anchor (and no extra cost).
 */
async function prepareCharacterSheet(generationId: string, data: AnchorRow): Promise<void> {
  if (data.visual_anchor) return;
  const subject = data.recurring_subject?.trim() || recurringVisualSubject(data.production_plan?.shots) || null;
  if (!subject) return;
  const first = data.scenes?.find((scene) => scene.index === 1);
  const visualBible = data.production_plan?.story.visualBible ?? first?.imagePrompt ?? subject;
  const image = await generateAndPersistSceneImage({
    userId: data.user_id, generationId, sceneIndex: 1,
    prompt: composeStyledImagePrompt(characterSheetPrompt(subject, visualBible), data.video_style),
    aspectRatio: data.aspect, imageModelId: "black-forest-labs/flux-2-max",
    assetRole: "continuity_anchor",
  });
  const anchor: VisualAnchor = { version: 1, image, visualBible, referenceSubject: subject, reuseAsFirstScene: false,
    reviewStatus: image.qualityReview?.status === "approved" ? "approved" : "pending" };
  const { error } = await updateOwnedVideoGenerationIfUnset(createAdminClient(), generationId, data.user_id, "visual_anchor", { visual_anchor: anchor });
  if (error) throw new Error("Could not persist the visual continuity anchor.");
}

import { createAdminClient } from "@/lib/supabase/admin";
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

/** Common pre-imaging barrier: both orchestrators already await music persistence. */
export async function prepareVisualAnchor(generationId: string): Promise<void> {
  const flag = process.env.VIDEO_FLUX3_CONTINUITY_ENABLED === "true";
  const db = createAdminClient();
  const { data, error } = await db.from("video_generations")
    .select("user_id, generator_family, video_type, scenes, production_plan, edit_decision_list, visual_anchor, video_style, aspect, pipeline_version, recurring_subject")
    .eq("id", generationId).single();
  if (error || !data) throw new Error("Could not read visual continuity settings.");
  if (!flag && data.pipeline_version !== 2) return;
  if (data.generator_family !== "faceless" || !["moving", "full_ai"].includes(data.video_type ?? "")) return;
  if (data.pipeline_version === 2 && !flag) return prepareCharacterSheet(generationId, data);
  if (data.visual_anchor) {
    if (process.env.VIDEO_VISUAL_QA_ENABLED === "true" && data.visual_anchor.reviewStatus !== "approved") throw new Error("Existing anchor is pending review; start a new generation with visual QA enabled.");
    return;
  }
  const first = data.scenes?.find((scene) => scene.index === 1);
  if (!first) throw new Error("Visual continuity needs a first-scene anchor.");
  const visualBible = data.production_plan?.story.visualBible ?? first.imagePrompt;
  const referenceSubject = data.edit_decision_list ? recurringVisualSubject(data.production_plan?.shots) : null;
  const firstSubject = data.production_plan?.shots.find((shot) => shot.index === 1)?.subject.trim().toLocaleLowerCase("en");
  const reuseAsFirstScene = !referenceSubject || firstSubject === referenceSubject.toLocaleLowerCase("en");
  const anchorPrompt = reuseAsFirstScene ? first.imagePrompt :
    `Clean identity reference of the recurring subject: ${referenceSubject}. Continuity bible: ${visualBible}. Show the canonical character/object appearance without introducing a new story event, text, or unrelated subjects.`;
  const image = await generateAndPersistSceneImage({
    userId: data.user_id, generationId, sceneIndex: 1,
    prompt: composeStyledImagePrompt(`${anchorPrompt}\nContinuity bible: ${visualBible}`, data.video_style),
    aspectRatio: data.aspect, imageModelId: "black-forest-labs/flux-3-image",
    assetRole: "continuity_anchor",
  });
  const anchor: VisualAnchor = { version: 1, image, visualBible, referenceSubject, reuseAsFirstScene,
    reviewStatus: image.qualityReview?.status === "approved" ? "approved" : "pending" };
  const { error: writeError } = await db.from("video_generations").update({ visual_anchor: anchor })
    .eq("id", generationId).eq("user_id", data.user_id).is("visual_anchor", null);
  if (writeError) throw new Error("Could not persist the visual continuity anchor.");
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
  const { error } = await createAdminClient().from("video_generations").update({ visual_anchor: anchor })
    .eq("id", generationId).eq("user_id", data.user_id).is("visual_anchor", null);
  if (error) throw new Error("Could not persist the visual continuity anchor.");
}

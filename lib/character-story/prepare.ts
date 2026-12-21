import { createAdminClient } from "@/lib/supabase/admin";
import { getVideoGenerationFields, updateVideoGeneration, updateVideoGenerationIfUnset } from "@/lib/db/video-generations";
import { characterSheetPrompt } from "@/lib/scene-images/visual-anchor";
import {
  composeStyledImagePrompt,
  generateAndPersistSceneImage,
  type SceneImageResult,
} from "@/lib/scene-images/persist-scene-image";
import { getVideoStyleLabel } from "@/lib/video-styles/catalog";
import type { VideoScriptPack } from "@/lib/video-script/types";
import { planStoryShots, type StoryShotPlan } from "./plan-shots";
import { DEFAULT_STORY_VISUAL_STYLE, normalizeStorySettings } from "./settings";

/** The Story's shot plan plus one character sheet per cast member (by id). */
export type PersistedStoryPlan = StoryShotPlan & {
  version: 1;
  sheets: Record<string, Pick<SceneImageResult, "imageUrl" | "objectKey" | "predictionId" | "modelId" | "contentType">>;
};

/**
 * Story pre-imaging step (both orchestrators): plan the shots once, persist
 * the plan, then generate a FLUX 2 Max character sheet per character. Each
 * sheet is persisted as soon as it exists, and each has its own job key, so a
 * retried step resumes instead of paying twice.
 */
export async function prepareStoryPlan(params: {
  generationId: string;
  script: Pick<VideoScriptPack, "title" | "scenes">;
}): Promise<PersistedStoryPlan> {
  const db = createAdminClient();
  const { data, error } = await getVideoGenerationFields(db, params.generationId, ["user_id", "story_settings", "story_plan", "video_style", "aspect"]);
  if (error || !data) throw new Error("Could not load the story settings.");
  const settings = normalizeStorySettings(data.story_settings);
  const videoStyle = data.video_style ?? DEFAULT_STORY_VISUAL_STYLE;
  const styleLabel = getVideoStyleLabel(videoStyle) ?? "3D Animated";

  let plan = data.story_plan;
  if (!plan?.shots?.length) {
    const shots = await planStoryShots({
      script: params.script, settings, visualStyleLabel: styleLabel, aspect: data.aspect,
    });
    const fresh: PersistedStoryPlan = { version: 1, ...shots, sheets: {} };
    const { error: writeError } = await updateVideoGenerationIfUnset(db, params.generationId, "story_plan", { story_plan: fresh });
    if (writeError) throw new Error("Could not save the story plan.");
    // A concurrent retry may have won the write; continue with the stored plan.
    const { data: stored, error: readError } = await getVideoGenerationFields(db, params.generationId, ["story_plan"]);
    if (readError || !stored?.story_plan) throw new Error("Could not confirm the story plan.");
    plan = stored.story_plan;
  }

  const visualBible = [settings.setting, `${styleLabel} style`].filter(Boolean).join(". ");
  for (const character of plan.characters) {
    if (plan.sheets[character.id]?.imageUrl) continue;
    const label = character.name || (character.role === "main" ? "the main character" : "a supporting character");
    const sheet = await generateAndPersistSceneImage({
      userId: data.user_id,
      generationId: params.generationId,
      sceneIndex: 1,
      prompt: composeStyledImagePrompt(characterSheetPrompt(`${label}: ${character.appearance}`, visualBible), videoStyle),
      // Two side-by-side views read best in a wide frame, whatever the video's aspect.
      aspectRatio: "16:9",
      imageModelId: "black-forest-labs/flux-2-max",
      assetRole: "continuity_anchor",
      jobLabel: `story-sheet-${character.id}`,
    });
    plan = {
      ...plan,
      sheets: { ...plan.sheets, [character.id]: {
        imageUrl: sheet.imageUrl, objectKey: sheet.objectKey, predictionId: sheet.predictionId,
        modelId: sheet.modelId, contentType: sheet.contentType,
      } },
    };
    const { error: sheetError } = await updateVideoGeneration(db, params.generationId, { story_plan: plan });
    if (sheetError) throw new Error("Could not save a character sheet.");
  }
  return plan;
}

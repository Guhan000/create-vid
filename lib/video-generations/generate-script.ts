import { createAdminClient } from "@/lib/supabase/admin";
import { generateVideoScriptPack } from "@/lib/video-script/generate-script-pack";
import { scriptRollout, type ScriptRollout } from "@/lib/video-script/rollout";
import type { ScriptModelObservation } from "@/lib/video-script/telemetry";
import { permanentStepError } from "@/lib/video-workflow/errors";
import { normalizeStorySettings, storyScriptBrief } from "@/lib/character-story/settings";
import { scriptProductBrief } from "@/lib/ugc-product/script";

/** Both orchestrators read the persisted locale, including legacy queued payloads. */
export async function generateVideoScriptForGeneration(
  params: Parameters<typeof generateVideoScriptPack>[0] & { generationId: string },
) {
  const db = createAdminClient();
  const { data, error } = await db
    .from("video_generations")
    .select("narration_locale, generator_family, video_type, aspect, script_rollout, pipeline_version, genre, character_format, story_settings")
    .eq("id", params.generationId)
    .single();
  if (error || !data) throw new Error("Could not load narration settings for this generation.");
  // v2 UGC only: the attached product, read separately so every other video
  // keeps the exact query it had (and works even before the product migration).
  let productReference: import("@/lib/ugc-product/types").GenerationProductReference | null = null;
  if (data.pipeline_version === 2 && data.generator_family === "avatar") {
    const { data: productRow, error: productError } = await db.from("video_generations")
      .select("product_reference").eq("id", params.generationId).single();
    if (productError && productError.code !== "42703") throw new Error("Could not load the product for this generation.");
    productReference = productRow?.product_reference ?? null;
  }
  // Faceless narration goes through the voice director and speaks slower.
  const input = { ...params, narrationLocale: data.narration_locale,
    narrationPace: data.generator_family === "faceless" ? "directed" as const : "standard" as const,
    planningEligible: data.generator_family === "faceless", mediaMode: data.video_type ?? undefined, aspect: data.aspect,
    // Pipeline v2: the narration sets the length (target ± 7s), genre presets,
    // reasoning and the hook check.
    naturalDuration: data.pipeline_version === 2,
    pipelineVersion: data.pipeline_version === 2 ? 2 as const : 1 as const,
    genre: data.pipeline_version === 2 ? data.genre ?? "auto" : null,
    // v2 UGC with a product: ad structure, product beats, claims guard.
    ...(productReference ? { product: scriptProductBrief(productReference) } : {}) };
  // v2 3D Story: scenes are written like a Full AI story (vivid visual beats
  // narrated by the main character); the cast joins a written brief only.
  if (data.pipeline_version === 2 && data.generator_family === "talking_character" && data.character_format === "story") {
    const settings = normalizeStorySettings(data.story_settings);
    Object.assign(input, {
      visualMode: "generated" as const,
      mediaMode: "full_ai" as const,
      narrationPace: "directed" as const,
      prompt: params.scriptMode ? params.prompt : storyScriptBrief(params.prompt, settings),
    });
  }
  if (input.planningEligible && process.env.VIDEO_SHOT_EDITING_ENABLED === "true" && process.env.VIDEO_SCRIPT_PLANNING_ENABLED !== "true") {
    // Configuration errors fail identically on every retry.
    throw permanentStepError("Shot editing requires VIDEO_SCRIPT_PLANNING_ENABLED before generation starts.");
  }
  if (!data.script_rollout && process.env.VIDEO_SCRIPT_ROLLOUT_ENABLED !== "true") return generateVideoScriptPack(input);
  if (process.env.VIDEO_SHOT_EDITING_ENABLED === "true") throw permanentStepError("Parity rollout and shot editing are separate stages; disable parity rollout before enabling shot editing.");
  let assignment: ScriptRollout | null = data.script_rollout;
  if (!assignment) {
    const { error: saveError } = await db.from("video_generations").update({ script_rollout: scriptRollout(params.generationId) })
      .eq("id", params.generationId).is("script_rollout", null);
    if (saveError) throw new Error("Could not persist script rollout assignment.");
    const { data: saved, error: readError } = await db.from("video_generations").select("script_rollout").eq("id", params.generationId).single();
    if (readError || !saved?.script_rollout) throw new Error("Could not confirm script rollout assignment.");
    assignment = saved.script_rollout;
  }
  const primaryObservations: ScriptModelObservation[] = [];
  // Parity cohorts use identical legacy prompts: no outline/shot redesign during migration comparison.
  let primary;
  try {
    primary = await generateVideoScriptPack({ ...input, planningEligible: false, modelOverride: assignment.primaryModel,
      observe: (event) => { primaryObservations.push(event); params.observe?.(event); } });
  } catch (error) {
    assignment.primary = { valid: false, observations: primaryObservations };
    const { error: saveError } = await db.from("video_generations").update({ script_rollout: assignment }).eq("id", params.generationId);
    if (saveError) throw new Error("Script failed and evaluation persistence was unavailable.");
    throw error;
  }
  assignment.primary = { valid: true, observations: primaryObservations };
  if (assignment.shadowModel && !assignment.shadow) {
    const observations: ScriptModelObservation[] = [];
    try {
      const shadow = await generateVideoScriptPack({ ...input, planningEligible: false, modelOverride: assignment.shadowModel,
        observe: (event) => observations.push(event) });
      assignment.shadow = { valid: true, observations, script: { title: shadow.title, fullVoiceoverScript: shadow.fullVoiceoverScript } };
    } catch {
      assignment.shadow = { valid: false, observations };
    }
  }
  const { error: saveError } = await db.from("video_generations").update({ script_rollout: assignment }).eq("id", params.generationId);
  if (saveError) throw new Error("Could not persist script evaluation.");
  return primary;
}

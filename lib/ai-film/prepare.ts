/**
 * AI Film pre-imaging step (both orchestrators): plan the film once, persist
 * the plan (first writer wins, so a retried step never re-plans), then draw
 * the recurring-subject sheet for reference-free films. Each paid image has
 * its own job key, so a retry resumes instead of paying twice.
 */
import { characterSheetPrompt } from "@/lib/scene-images/visual-anchor";
import { composeStyledImagePrompt, generateAndPersistSceneImage } from "@/lib/scene-images/persist-scene-image";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVideoStyleLabel } from "@/lib/video-styles/catalog";
import { narratedDuration } from "@/lib/video-generations/duration";
import { planAiFilm } from "./plan";
import type { AiFilmPlan } from "./plan-types";
import { normalizeAiFilmSettings } from "./settings";

export async function prepareAiFilmPlan(params: { generationId: string }): Promise<AiFilmPlan> {
  const db = createAdminClient();
  const { data, error } = await db.from("video_generations")
    .select("user_id, prompt, duration_seconds, aspect, video_style, generator_family, ai_film_settings, ai_film_plan")
    .eq("id", params.generationId).single();
  if (error || !data) throw new Error("Could not load the AI Film settings.");
  if (data.generator_family !== "ai_film") throw new Error("Invalid AI Film generation.");
  const settings = normalizeAiFilmSettings(data.ai_film_settings);
  const styleLabel = getVideoStyleLabel(data.video_style) ?? null;

  let plan = data.ai_film_plan;
  if (!plan?.shots?.length) {
    // "Make next episode": continue the user's own completed film.
    let previous: { title: string; synopsis: string } | null = null;
    if (settings.seriesFromId) {
      const { data: parent } = await db.from("video_generations")
        .select("title, ai_film_plan, prompt")
        .eq("id", settings.seriesFromId).eq("user_id", data.user_id).eq("generator_family", "ai_film").maybeSingle();
      if (parent) {
        previous = {
          title: parent.ai_film_plan?.title ?? parent.title ?? "the previous episode",
          synopsis: parent.ai_film_plan?.synopsis ?? parent.prompt.slice(0, 600),
        };
      }
    }
    const fresh = await planAiFilm({
      prompt: data.prompt,
      durationSeconds: narratedDuration(data.duration_seconds),
      aspect: data.aspect,
      settings,
      styleLabel,
      previous,
    });
    const { error: writeError } = await db.from("video_generations")
      .update({ ai_film_plan: fresh, title: fresh.title, current_step: "imaging" })
      .eq("id", params.generationId).is("ai_film_plan", null);
    if (writeError) throw new Error("Could not save the AI Film plan.");
    // A concurrent retry may have won the write; continue with the stored plan.
    const { data: stored, error: readError } = await db.from("video_generations")
      .select("ai_film_plan").eq("id", params.generationId).single();
    if (readError || !stored?.ai_film_plan) throw new Error("Could not confirm the AI Film plan.");
    plan = stored.ai_film_plan;
  }

  if (plan.recurringSubject && !plan.sheet?.imageUrl && !settings.references.length) {
    // The sheet only improves consistency: if it can't be drawn (e.g. the
    // image model flags it), the film continues without it instead of failing.
    try {
      const sheet = await generateAndPersistSceneImage({
        userId: data.user_id,
        generationId: params.generationId,
        sceneIndex: 1,
        prompt: composeStyledImagePrompt(characterSheetPrompt(plan.recurringSubject, styleLabel ? `${styleLabel} style` : ""), data.video_style),
        // Two side-by-side views read best in a wide frame, whatever the film's aspect.
        aspectRatio: "16:9",
        imageModelId: "black-forest-labs/flux-2-max",
        assetRole: "continuity_anchor",
        jobLabel: "ai-film-sheet",
      });
      plan = {
        ...plan,
        sheet: { imageUrl: sheet.imageUrl, objectKey: sheet.objectKey, predictionId: sheet.predictionId,
          modelId: sheet.modelId, contentType: sheet.contentType },
      };
      const { error: sheetError } = await db.from("video_generations").update({ ai_film_plan: plan }).eq("id", params.generationId);
      if (sheetError) throw new Error("Could not save the AI Film subject sheet.");
    } catch (error) {
      console.warn("AI Film subject sheet skipped; keyframes continue without it", {
        generationId: params.generationId,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return plan;
}

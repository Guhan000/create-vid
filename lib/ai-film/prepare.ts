/**
 * AI Film pre-imaging step (both orchestrators): plan the film once, persist
 * the plan (first writer wins, so a retried step never re-plans), then draw
 * the recurring-subject sheet for reference-free films. Each paid image has
 * its own job key, so a retry resumes instead of paying twice.
 */
import { characterSheetPrompt } from "@/lib/scene-images/visual-anchor";
import { composeStyledImagePrompt, generateAndPersistSceneImage } from "@/lib/scene-images/persist-scene-image";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildImageStylePrompt, getVideoStyleLabel } from "@/lib/video-styles/catalog";
import { narratedDuration } from "@/lib/video-generations/duration";
import { planAiFilm, type AiFilmPreviousEpisode } from "./plan";
import type { AiFilmAnchor, AiFilmPlan, AiFilmSheet } from "./plan-types";
import { aiFilmAnchorCandidates } from "./continuity";
import { aiFilmKeyframeModel } from "./plan-helpers";
import { aiFilmMusicFor } from "./music";
import { isQualityV3Plan, plannedQualityVersion, stampQualityVersion } from "./quality";
import { planAiFilmV3 } from "./v3-plan";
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
    // "Make next episode": continue the user's own completed film with the same cast.
    const series = settings.seriesFromId ? await loadSeriesCast(db, settings.seriesFromId, data.user_id) : null;
    // The quality version is decided once, here, for the whole life of this film.
    const version = plannedQualityVersion();
    const qualityV2 = version === 2;
    const planInput = {
      prompt: data.prompt,
      durationSeconds: narratedDuration(data.duration_seconds),
      aspect: data.aspect,
      settings,
      styleLabel,
      previous: series?.previous ?? null,
    };
    // v3: story engine + exact length + rich keyframes (lib/ai-film/v3-plan.ts).
    let fresh = version === 3
      ? await planAiFilmV3(planInput)
      : await planAiFilm({ ...planInput, ...(qualityV2 ? { qualityV2: true } : {}) });
    if (series && settings.seriesFromId) fresh = withSeriesContinuity(fresh, series, settings.seriesFromId, settings.references.length > 0);
    // Quality v2 opt-in: only a brand-new plan is stamped (first writer wins below).
    // v3 plans come stamped from their planner, with no library score: v3 uses the model's own music.
    if (version === 3) {
      const styleDirection = buildImageStylePrompt(data.video_style);
      if (styleDirection) fresh = { ...fresh, styleDirection };
    } else {
      fresh = stampQualityVersion(fresh, qualityV2);
    }
    // v2 score: a free library track for the film's mood (null = no music).
    if (qualityV2) {
      fresh = { ...fresh, music: aiFilmMusicFor({ mood: fresh.mood, seedKey: params.generationId,
        musicOn: settings.music !== false, voiceStyle: settings.voiceStyle }) };
    }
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

  // Quality v2 (A5): reference images for the recurring cast, places and objects.
  const anchorCandidates = aiFilmAnchorCandidates(plan, settings, data.aspect);
  // v2 cast sheets replace the single subject sheet (no paying twice for one character).
  const castSheets = anchorCandidates.some((candidate) => candidate.kind === "cast");

  if (plan.recurringSubject && !plan.sheet?.imageUrl && !settings.references.length && !castSheets) {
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

  if (anchorCandidates.length && plan.anchors === undefined) {
    // One at a time (the step's capacity lease is a few images). Each has its own
    // job key, so a retried step resumes paid images instead of paying again;
    // like the sheet, an anchor that can't be drawn is skipped, never fatal.
    const anchors: AiFilmAnchor[] = [];
    // v3 draws up to 8 anchors on FLUX 2 Max, two at a time to stay inside the step's time.
    const v3Anchors = isQualityV3Plan(plan);
    const batchSize = v3Anchors ? 2 : 1;
    const anchorModel = aiFilmKeyframeModel(plan, settings.quality);
    const anchorStyle = plan.look ?? plan.styleDirection ?? (styleLabel ? `${styleLabel} style.` : "");
    for (let start = 0; start < anchorCandidates.length; start += batchSize) {
      const batch = anchorCandidates.slice(start, start + batchSize);
      const results = await Promise.allSettled(batch.map((candidate) => generateAndPersistSceneImage({
        userId: data.user_id,
        generationId: params.generationId,
        sceneIndex: 1,
        // v3: the clean reference prompt + the style's direction (no generic video-frame wrapper).
        prompt: v3Anchors
          ? [candidate.prompt, anchorStyle].filter(Boolean).join(" ")
          : composeStyledImagePrompt(styleLabel ? `${candidate.prompt} ${styleLabel} style.` : candidate.prompt, data.video_style),
        aspectRatio: candidate.aspect,
        imageModelId: anchorModel,
        assetRole: "continuity_anchor",
        jobLabel: candidate.jobLabel,
      })));
      results.forEach((result, k) => {
        const candidate = batch[k];
        if (result.status === "fulfilled") {
          const image = result.value;
          anchors.push({ kind: candidate.kind, id: candidate.id, imageUrl: image.imageUrl, objectKey: image.objectKey,
            predictionId: image.predictionId, modelId: image.modelId, contentType: image.contentType });
        } else {
          console.warn("AI Film continuity image skipped; keyframes continue without it", {
            generationId: params.generationId, kind: candidate.kind, id: candidate.id,
            message: result.reason instanceof Error ? result.reason.message : String(result.reason),
          });
        }
      });
    }
    plan = { ...plan, anchors };
    const { error: anchorError } = await db.from("video_generations").update({ ai_film_plan: plan }).eq("id", params.generationId);
    if (anchorError) throw new Error("Could not save the AI Film continuity images.");
  }
  return plan;
}

type SeriesSource = {
  previous: AiFilmPreviousEpisode;
  sheet: AiFilmSheet | null;
  recurringSubject: string | null;
  /** Previous keyframes that show the cast (dialogue shots first). */
  castImages: string[];
};

/** The previous episode's cast: voices, look descriptions, sheet and frames. */
async function loadSeriesCast(db: ReturnType<typeof createAdminClient>, parentId: string, userId: string): Promise<SeriesSource | null> {
  const { data: parent } = await db.from("video_generations")
    .select("title, ai_film_plan, prompt, scenes")
    .eq("id", parentId).eq("user_id", userId).eq("generator_family", "ai_film").maybeSingle();
  if (!parent) return null;
  const parentPlan = parent.ai_film_plan;
  // Shots where someone speaks show the cast clearly (face to camera); then the rest.
  const ordered = [...(parentPlan?.shots ?? [])].sort((a, b) => Number(Boolean(b.dialogue)) - Number(Boolean(a.dialogue)) || a.index - b.index);
  const imageFor = new Map((parent.scenes ?? []).map((scene) => [scene.index, scene.image?.url ?? null]));
  const castImages = [...new Set(ordered.map((shot) => imageFor.get(shot.index))
    .filter((url): url is string => typeof url === "string" && url.startsWith("https://")))].slice(0, 2);
  return {
    previous: {
      title: parentPlan?.title ?? parent.title ?? "the previous episode",
      synopsis: parentPlan?.synopsis ?? parent.prompt.slice(0, 600),
      voiceCards: parentPlan?.voiceCards ?? {},
      recurringSubject: parentPlan?.recurringSubject ?? null,
      castShots: ordered.slice(0, 4).map((shot) => shot.keyframePrompt.slice(0, 400)),
    },
    sheet: parentPlan?.sheet?.imageUrl ? parentPlan.sheet : null,
    recurringSubject: parentPlan?.recurringSubject?.trim() || null,
    castImages,
  };
}

/**
 * Next episode: reuse the previous subject sheet (same subject, no new
 * drawing) and record the previous frames that condition every keyframe.
 */
export function withSeriesContinuity(plan: AiFilmPlan, series: Pick<SeriesSource, "sheet" | "recurringSubject" | "castImages">,
  fromId: string, hasReferences: boolean): AiFilmPlan {
  const sameSubject = !hasReferences && series.sheet && series.recurringSubject
    && plan.recurringSubject?.trim() === series.recurringSubject;
  return {
    ...plan,
    sheet: sameSubject ? series.sheet : plan.sheet,
    series: { fromId, images: series.castImages },
  };
}

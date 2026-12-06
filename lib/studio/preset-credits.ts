/**
 * "From N credits" on a preset's card (R2b · B4): the preset's defaults run
 * through the same estimate the Plan screen shows (`planCredits`), on the
 * plan the planner makes without the model, at the default length. The
 * real plan can differ a little (the model picks the clips), so the card
 * says "from". Server only (it runs the planner's code).
 */
import { planCredits } from "@/lib/engine/plan-episode";
import { planEpisode, settleMusic } from "@/lib/engine/planner";
import type { EngineTier } from "@/lib/engine/plan";
import type { Aspect } from "@/lib/providers/types";
import { lengthSeconds, tierUnlocked } from "./catalog";
import { castPhotos } from "./make";
import { presetById, presetChoices, presetMood, presetRecipe, type StudioPreset } from "./presets";

const MEDIA = "https://media.invalid";
const cache = new Map<string, number>();

/** The tier a preset starts on for this plan (Best drops to Better below Pro). */
export const presetTier = (preset: StudioPreset, planId: string | null, lab = false): EngineTier => (lab || tierUnlocked(preset.defaults.tier, planId) ? preset.defaults.tier : "better");

export async function presetCredits(preset: StudioPreset, tier: EngineTier = preset.defaults.tier): Promise<number> {
  const key = `${preset.id}:${tier}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const d = preset.defaults;
  const choices = presetChoices(preset, {});
  const text = preset.inputs.find((i) => i.kind === "text");
  const { plan } = await planEpisode(
    {
      mode: "idea",
      text: (text?.kind === "text" ? text.example : "") || preset.fallbackText?.(choices) || preset.name,
      targetSeconds: lengthSeconds(d.length),
      format: d.format,
      look: d.look,
      aspect: d.aspect as Aspect,
      language: "en",
      tier,
      captionStyle: d.captionStyle,
      visuals: d.visuals,
      recipe: presetRecipe(preset, choices),
      musicMood: presetMood(preset, choices),
      ...(d.voice ? { voice: d.voice } : {}),
    },
    null,
  );
  // A preset that needs a photo is priced with one (the photo is a reference for the clips).
  const needsPhoto = preset.inputs.some((i) => i.kind === "photo" && i.required);
  const priced = needsPhoto ? castPhotos(plan, ["studio/estimate/uploads/photo.png"]) : plan;
  const credits = planCredits(settleMusic(priced, true), MEDIA);
  cache.set(key, credits);
  return credits;
}

/** "From N credits" for each preset id, at the tier this user would get. */
export async function presetCreditsFor(ids: string[], planId: string | null, lab = false): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const id of ids) {
    const p = presetById(id);
    if (p) out[id] = await presetCredits(p, presetTier(p, planId, lab)).catch(() => 0);
  }
  for (const id of Object.keys(out)) if (!out[id]) delete out[id];
  return out;
}

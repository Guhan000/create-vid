/**
 * Pure AI Film helpers shared by both orchestrators. Worker-safe: no
 * database, provider or Node-only imports.
 */
import type { VideoScriptPack } from "@/lib/video-script/types";
import type { AiFilmPlan, AiFilmShot } from "./plan-types";
import type { AiFilmSettings } from "./settings";

/** The plan as a script pack, so the shared scene persistence can store it. */
export function aiFilmScriptPack(plan: AiFilmPlan): VideoScriptPack {
  return {
    title: plan.title,
    fullVoiceoverScript: plan.shots.flatMap((shot) => (shot.dialogue ? [shot.dialogue.line] : [])).join(" "),
    scenes: plan.shots.map((shot) => ({
      index: shot.index,
      voiceover: shot.dialogue?.line ?? "",
      imagePrompt: shot.keyframePrompt,
      videoPrompt: shot.motionPrompt,
    })),
  };
}

/** Reference image URLs shown in a shot (in reference order). */
export function aiFilmShotReferenceUrls(shot: AiFilmShot, settings: AiFilmSettings): string[] {
  return settings.references.filter((ref) => shot.refIds.includes(ref.id)).map((ref) => ref.url);
}

/** Images that condition a shot's keyframe: its references, else the recurring-subject sheet. */
export function aiFilmKeyframeReferences(shot: AiFilmShot, plan: AiFilmPlan, settings: AiFilmSettings): string[] {
  const refs = aiFilmShotReferenceUrls(shot, settings);
  if (refs.length) return refs;
  return plan.sheet?.imageUrl ? [plan.sheet.imageUrl] : [];
}

/** Keyframe image prompt: the planned frame plus who the reference images are. */
export function aiFilmKeyframePrompt(shot: AiFilmShot, plan: AiFilmPlan, settings: AiFilmSettings): string {
  const refs = settings.references.filter((ref) => shot.refIds.includes(ref.id));
  const lines = [shot.keyframePrompt];
  if (refs.length) {
    lines.push(`Reference images, in order: ${refs.map((ref, i) =>
      `image ${i + 1} is ${ref.name || `the ${ref.role}`} (${ref.role})`).join("; ")}. Keep each one's exact look: shape, face, colors, clothing, materials and props. Use them for identity, not pose or composition.`);
  } else if (plan.sheet?.imageUrl && plan.recurringSubject) {
    lines.push(`The reference image shows the recurring subject (${plan.recurringSubject}); keep its exact look wherever it appears, not its pose.`);
  }
  if (shot.dialogue) lines.push("The speaker is clearly visible, face toward the camera or the listener, mouth closed and about to speak.");
  return lines.join("\n");
}

/** Image model for keyframes and the sheet by quality. */
export function aiFilmImageModel(quality: AiFilmSettings["quality"]): "black-forest-labs/flux-2-pro" | "black-forest-labs/flux-2-max" {
  return quality === "ultra_high" ? "black-forest-labs/flux-2-max" : "black-forest-labs/flux-2-pro";
}

/** An empty transcript (the film has no narration; captions come from the clips). */
export const EMPTY_TRANSCRIPT = { text: "", languageCode: "und", modelId: "none", words: [], audioDurationSecs: null };

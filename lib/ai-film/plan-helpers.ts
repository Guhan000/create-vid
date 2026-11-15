/**
 * Pure AI Film helpers shared by both orchestrators. Worker-safe: no
 * database, provider or Node-only imports.
 */
import type { VideoScriptPack } from "@/lib/video-script/types";
import { isEnglish } from "./language";
import type { AiFilmPlan, AiFilmShot } from "./plan-types";
import type { AiFilmSettings } from "./settings";
import { isQualityV2Plan } from "./quality";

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

/** Previous-episode frames carried into this plan (next episode only), at most two. */
function seriesImages(plan: AiFilmPlan): string[] {
  return (plan.series?.images ?? []).filter((url) => typeof url === "string" && url.startsWith("https://")).slice(0, 2);
}

/**
 * Images that condition a shot's keyframe: its references; else the
 * recurring-subject sheet, then (next episode) frames of the returning cast.
 */
export function aiFilmKeyframeReferences(shot: AiFilmShot, plan: AiFilmPlan, settings: AiFilmSettings): string[] {
  const refs = aiFilmShotReferenceUrls(shot, settings);
  if (refs.length) return refs;
  return [...new Set([...(plan.sheet?.imageUrl ? [plan.sheet.imageUrl] : []), ...seriesImages(plan)])];
}

/** Keyframe image prompt: the planned frame plus who the reference images are. */
export function aiFilmKeyframePrompt(shot: AiFilmShot, plan: AiFilmPlan, settings: AiFilmSettings): string {
  const refs = settings.references.filter((ref) => shot.refIds.includes(ref.id));
  const lines = [shot.keyframePrompt];
  if (refs.length) {
    lines.push(`Reference images, in order: ${refs.map((ref, i) =>
      `image ${i + 1} is ${ref.name || `the ${ref.role}`} (${ref.role})`).join("; ")}. Keep each one's exact look: shape, face, colors, clothing, materials and props. Use them for identity, not pose or composition.`);
  } else {
    const sheet = Boolean(plan.sheet?.imageUrl && plan.recurringSubject);
    const frames = seriesImages(plan).length;
    if (sheet && !frames) {
      lines.push(`The reference image shows the recurring subject (${plan.recurringSubject}); keep its exact look wherever it appears, not its pose.`);
    } else if (frames) {
      const framesFrom = sheet ? 2 : 1;
      const frameList = frames > 1 ? `images ${framesFrom}-${framesFrom + frames - 1} are frames` : `image ${framesFrom} is a frame`;
      lines.push([
        sheet ? `Reference image 1 shows the recurring subject (${plan.recurringSubject}).` : "",
        `Reference ${frameList} from the previous episode of this series.`,
        "Every returning character in this shot must look exactly as in the reference images: same face, body, colors, clothing and props.",
        "Take identity only: not their pose, background, location or composition, and don't add characters this shot doesn't describe.",
      ].filter(Boolean).join(" "));
    }
  }
  if (shot.dialogue) lines.push("The speaker is clearly visible, face toward the camera or the listener, mouth closed and about to speak.");
  return lines.join("\n");
}

/**
 * Caption / transcription locale for a film: its dialogue language, or
 * undefined for English (and for films started before language support), so
 * English films keep auto-detected transcripts exactly as before.
 */
export function aiFilmCaptionLocale(language: string | null | undefined): string | undefined {
  if (!language || isEnglish(language)) return undefined;
  return language;
}

/** Image model for keyframes and the sheet by quality. */
export function aiFilmImageModel(quality: AiFilmSettings["quality"]): "black-forest-labs/flux-2-pro" | "black-forest-labs/flux-2-max" {
  return quality === "ultra_high" ? "black-forest-labs/flux-2-max" : "black-forest-labs/flux-2-pro";
}

/**
 * Quality v2 render inputs: natural length plus the plan's score. Older plans
 * get nothing, so their render input stays exactly as before. Spread it after
 * the base fields in both orchestrators.
 */
export function aiFilmRenderExtras(plan: Pick<AiFilmPlan, "quality" | "music">): {
  aiFilmNatural?: true;
  musicTrackId?: string;
  musicAudioUrl?: string;
  musicSettings?: { volume: number; source: "library" };
} {
  if (!isQualityV2Plan(plan)) return {};
  const music = plan.music;
  return {
    aiFilmNatural: true,
    ...(music?.trackId && music.url?.startsWith("https://")
      ? { musicTrackId: music.trackId, musicAudioUrl: music.url, musicSettings: { volume: music.volume, source: "library" as const } }
      : {}),
  };
}

/** An empty transcript (the film has no narration; captions come from the clips). */
export const EMPTY_TRANSCRIPT = { text: "", languageCode: "und", modelId: "none", words: [], audioDurationSecs: null };

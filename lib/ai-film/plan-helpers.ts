/**
 * Pure AI Film helpers shared by both orchestrators. Worker-safe: no
 * database, provider or Node-only imports.
 */
import type { VideoScriptPack } from "@/lib/video-script/types";
import type { VideoGenerationScene } from "@/lib/types/database";
import { isEnglish } from "./language";
import type { AiFilmDialogue, AiFilmPlan, AiFilmShot } from "./plan-types";
import type { AiFilmSettings } from "./settings";
import { isQualityV2Plan, isQualityV3Plan } from "./quality";
import { aiFilmV2ContinuityText, aiFilmV2KeyframeImages, aiFilmV3KeyframeImages, type AiFilmKeyframeChain } from "./continuity";

/** Every line spoken in a shot, in order: a v3 scene clip's exchange, else its one line (older plans). */
export function aiFilmShotLines(shot: Pick<AiFilmShot, "lines" | "dialogue">): AiFilmDialogue[] {
  if (shot.lines?.length) return shot.lines;
  return shot.dialogue ? [shot.dialogue] : [];
}

/** The plan as a script pack, so the shared scene persistence can store it. */
export function aiFilmScriptPack(plan: AiFilmPlan): VideoScriptPack {
  return {
    title: plan.title,
    fullVoiceoverScript: plan.shots.flatMap((shot) => aiFilmShotLines(shot).map((line) => line.line)).join(" "),
    scenes: plan.shots.map((shot) => ({
      index: shot.index,
      voiceover: aiFilmShotLines(shot).map((line) => line.line).join(" "),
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
export function aiFilmKeyframeReferences(shot: AiFilmShot, plan: AiFilmPlan, settings: AiFilmSettings, chain?: AiFilmKeyframeChain): string[] {
  // Quality v3: the previous frame (D2 chain) + references + cast/place/object images (at most 4).
  if (isQualityV3Plan(plan)) return aiFilmV3KeyframeImages(shot, plan, settings, chain).map((image) => image.url);
  // Quality v2: references + the shot's cast/place/object anchors (null = original logic).
  const v2Images = aiFilmV2KeyframeImages(shot, plan, settings);
  if (v2Images) return v2Images.map((image) => image.url);
  const refs = aiFilmShotReferenceUrls(shot, settings);
  if (refs.length) return refs;
  return [...new Set([...(plan.sheet?.imageUrl ? [plan.sheet.imageUrl] : []), ...seriesImages(plan)])];
}

/** Keyframe image prompt: the planned frame plus who the reference images are. */
export function aiFilmKeyframePrompt(shot: AiFilmShot, plan: AiFilmPlan, settings: AiFilmSettings, chain?: AiFilmKeyframeChain): string {
  if (isQualityV3Plan(plan)) return aiFilmV3KeyframePrompt(shot, plan, settings, chain);
  const refs = settings.references.filter((ref) => shot.refIds.includes(ref.id));
  const lines = [shot.keyframePrompt];
  const v2Images = aiFilmV2KeyframeImages(shot, plan, settings);
  if (v2Images) {
    lines.push(`Reference images, in order: ${v2Images.map((image, i) => `image ${i + 1} is ${image.label}`).join("; ")}. Keep each one's exact look: faces, outfits, materials, layout and colors. Use them for identity and setting, not pose or composition.`);
  } else if (refs.length) {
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
  // Quality v2: the fixed looks of who/where/what is in this shot ("" for older plans).
  const continuity = aiFilmV2ContinuityText(shot, plan);
  if (continuity) lines.push(continuity);
  if (shot.dialogue) lines.push("The speaker is clearly visible, face toward the camera or the listener, mouth closed and about to speak.");
  return lines.join("\n");
}

// ---------- quality v3 (C2): rich structured keyframes ----------
/** D6: the quality line every v3 first frame carries (from the parrot showcase still). */
export const AI_FILM_V3_IMAGE_QUALITY = "ultra-detailed and razor sharp, well exposed, one clear subject in focus, cinematic depth";

/** FLUX 2 output size for v3 keyframes (Pruna's example first frames are ~2.4 MP). */
export const AI_FILM_V3_KEYFRAME_RESOLUTION = "2 MP";

/** Image model for a film's first frames and anchors: FLUX 2 Max for v3 (owner 2026-11-16), else by quality as before. */
export function aiFilmKeyframeModel(plan: Pick<AiFilmPlan, "quality">, quality: AiFilmSettings["quality"]): "black-forest-labs/flux-2-pro" | "black-forest-labs/flux-2-max" {
  return isQualityV3Plan(plan) ? "black-forest-labs/flux-2-max" : aiFilmImageModel(quality);
}

/**
 * The v3 keyframe prompt: the planner's structured still as FLUX.2 JSON
 * (scene, subjects, background, lighting, palette, mood, style, composition,
 * camera), plus the reference images in order and the style's direction.
 * It's sent as-is: the generic wrapper (minimal frames, caption room,
 * "bright, vivid") is not added for v3.
 */
export function aiFilmV3KeyframePrompt(shot: AiFilmShot, plan: AiFilmPlan, settings: AiFilmSettings, chain: AiFilmKeyframeChain = {}): string {
  const body: Record<string, unknown> = shot.keyframe ? { ...shot.keyframe } : { scene: shot.keyframePrompt };
  // D2: one film look, word for word, in every frame.
  if (plan.look) body.style = plan.look;
  // D6: the parrot frame's quality line: sharp, well exposed, one clear focus.
  body.image_quality = AI_FILM_V3_IMAGE_QUALITY;
  const images = aiFilmV3KeyframeImages(shot, plan, settings, chain);
  if (chain.previousKeyframeUrl) {
    body.edit_from_image_1 = "Image 1 is the previous shot of this same scene. Keep the exact place, set dressing, lighting, every person's face, hair, body and clothing, and the art style. Change only the camera framing, poses, expressions and action to match this description.";
  }
  if (images.length) {
    body.reference_images = `${images.map((image, i) => `image ${i + 1} is ${image.label}`).join("; ")}. Keep each one's exact look (face, hair, outfit, materials, layout and colors); take pose, action and composition from this description.`;
  }
  if (plan.styleDirection) body.style_direction = plan.styleDirection;
  body.text_in_image = "none: no captions, subtitles, labels, logos or watermarks";
  return JSON.stringify(body, null, 2);
}

/** The dialogue language a film speaks: the plan's own (v3) or the settings' (older plans). */
export function aiFilmPlanLanguage(plan: Pick<AiFilmPlan, "language">, settings: Pick<AiFilmSettings, "language">): string {
  return plan.language || settings.language;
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
export function aiFilmRenderExtras(plan: Pick<AiFilmPlan, "quality" | "music" | "shots" | "hookText" | "endCardText">): {
  aiFilmNatural?: true;
  musicTrackId?: string;
  musicAudioUrl?: string;
  musicSettings?: { volume: number; source: "library" };
  hookText?: string;
  aiFilmText?: { endCard: string | null; messages: Array<{ shotIndex: number; text: string }> };
  aiFilmFullClips?: true;
} {
  if (isQualityV3Plan(plan)) {
    // v3 (C3): full clips, no library score (the clips carry the model's own music), the plan's texts.
    const messages = (plan.shots ?? []).flatMap((shot) => (shot.onScreenText?.trim() ? [{ shotIndex: shot.index, text: shot.onScreenText.trim() }] : []));
    const endCard = plan.endCardText?.trim() || null;
    return {
      aiFilmFullClips: true,
      ...(plan.hookText?.trim() ? { hookText: plan.hookText.trim() } : {}),
      ...(messages.length || endCard ? { aiFilmText: { endCard, messages } } : {}),
    };
  }
  if (!isQualityV2Plan(plan)) return {};
  const music = plan.music;
  const messages = (plan.shots ?? []).flatMap((shot) => (shot.onScreenText?.trim() ? [{ shotIndex: shot.index, text: shot.onScreenText.trim() }] : []));
  const endCard = plan.endCardText?.trim() || null;
  return {
    aiFilmNatural: true,
    ...(music?.trackId && music.url?.startsWith("https://")
      ? { musicTrackId: music.trackId, musicAudioUrl: music.url, musicSettings: { volume: music.volume, source: "library" as const } }
      : {}),
    // A4: the opening card (the existing v2 hook card) and the message / end cards.
    ...(plan.hookText?.trim() ? { hookText: plan.hookText.trim() } : {}),
    ...(messages.length || endCard ? { aiFilmText: { endCard, messages } } : {}),
  };
}

export type AiFilmQualityProperties = Record<string, string | number | boolean | null>;

/**
 * A7: how a finished quality-v2 film came out, for the `ai_film_quality`
 * PostHog event. Pure; it reads only the plan, settings and stored scenes.
 * Timeline maths match the natural render: trimmed windows back to back,
 * then the end-card hold.
 */
export function aiFilmQualityMetrics(params: {
  generationId: string;
  plan: AiFilmPlan;
  settings: Pick<AiFilmSettings, "voiceStyle" | "language" | "references" | "sound">;
  scenes: ReadonlyArray<Pick<VideoGenerationScene, "index" | "video" | "stillSeconds">>;
  filmSeconds: number;
  targetSeconds: number;
}): AiFilmQualityProperties {
  const { plan, scenes } = params;
  const round1 = (value: number) => Math.round(value * 10) / 10;
  let cursor = 0;
  let lastSpeechEnd = 0;
  let longestQuiet = 0;
  let speech = 0;
  let leadInCut = 0;
  let trimmed = 0;
  for (const scene of [...scenes].sort((a, b) => a.index - b.index)) {
    const video = scene.video;
    const window = video?.playWindow;
    // A blocked shot shown as a still plays its planned seconds.
    const planned = video?.durationSeconds ?? scene.stillSeconds ?? 0;
    const source = video?.sourceDurationSeconds;
    const plays = window && window.endSec > window.startSec
      ? window.endSec - window.startSec
      : source && source > 0 && planned > 0 ? Math.min(planned, source) : planned || 5;
    if (window) {
      trimmed += 1;
      leadInCut += window.startSec;
      const start = cursor + Math.max(0, window.speechStartSec - window.startSec);
      const end = cursor + Math.max(0, window.speechEndSec - window.startSec);
      longestQuiet = Math.max(longestQuiet, start - lastSpeechEnd);
      lastSpeechEnd = Math.max(lastSpeechEnd, end);
      speech += Math.max(0, end - start);
    }
    cursor += plays;
  }
  const film = Math.max(0.1, params.filmSeconds);
  longestQuiet = Math.max(longestQuiet, film - lastSpeechEnd);
  return {
    generation_id: params.generationId,
    quality_version: plan.quality ?? null,
    target_seconds: params.targetSeconds,
    film_seconds: round1(film),
    shots: plan.shots.length,
    dialogue_shots: plan.shots.filter((shot) => shot.dialogue).length,
    trimmed_shots: trimmed,
    lead_in_cut_seconds: round1(leadInCut),
    speech_seconds: round1(speech),
    speech_coverage_pct: Math.round((speech / film) * 100),
    longest_quiet_seconds: round1(longestQuiet),
    music: Boolean(plan.music),
    mood: plan.mood ?? null,
    hook_text: Boolean(plan.hookText),
    end_card: Boolean(plan.endCardText),
    message_cards: plan.shots.filter((shot) => shot.onScreenText).length,
    anchors: plan.anchors?.length ?? 0,
    cast: plan.cast?.length ?? 0,
    locations: plan.locations?.length ?? 0,
    props: plan.props?.length ?? 0,
    sound: params.settings.sound,
    voice_style: params.settings.voiceStyle,
    language: params.settings.language,
    references: params.settings.references.length,
  };
}

/** An empty transcript (the film has no narration; captions come from the clips). */
export const EMPTY_TRANSCRIPT = { text: "", languageCode: "und", modelId: "none", words: [], audioDurationSecs: null };

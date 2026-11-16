/**
 * UGC product reference, Phase 6 (pure, tested): which 3D product shots to
 * make and how to prompt them.
 *
 * One shot per product beat the script marked (2/3/4 for 30/60/90s), in a
 * kind that matches the pose (a held product stays in a hand). Each shot is a FLUX 2 Max
 * hero still (product photos as references) animated by
 * p-video-2-pro-reference for 5s. Prompts follow Pruna's reference style:
 * shot type first, "the X from the first image", precise framing, an explicit
 * audio line. Orbits only when the product's back is known (an angle photo) or
 * it has little printed text; otherwise the model would invent the back.
 */
import type { VideoScriptScene } from "@/lib/video-script/types";
import { cleanBriefText, materialLine, productLabel, sizePhrase, type ProductAspect, type ProductBrief, type ProductInteraction } from "./composite-prompt";
import { productShotCount, type ProductBeat } from "./script";

export const PRODUCT_SHOT_KINDS = ["orbit", "push_in", "macro", "in_use", "lifestyle", "in_hand"] as const;
export type ProductShotKind = (typeof PRODUCT_SHOT_KINDS)[number];

export const PRODUCT_SHOT_SECONDS = 5;
export const MAX_PRODUCT_SHOTS = 5;

export type PlannedProductShot = {
  sceneIndex: number;
  beat: ProductBeat;
  kind: ProductShotKind;
  /** The scene's spoken line: the renderer finds its time window in the take's transcript. */
  voiceover: string;
  /**
   * Where the line sits in the whole script, in characters (language-neutral):
   * the renderer maps it proportionally onto the take's transcript.
   */
  textStart: number;
  textLength: number;
  textTotal: number;
};

/** Little printed text (or none): a generated back side won't contradict anything. */
export function orbitAllowed(params: { angleCount: number; printedText: string }): boolean {
  return params.angleCount > 0 || params.printedText.replace(/\s+/g, "").length <= 24;
}

/**
 * Shot kind per beat, matched to the pose so the edit stays consistent:
 * a held product is shown in a hand (never standing on a surface); a table
 * product on its table; a big product in its setting.
 */
function kindFor(beat: ProductBeat, orbit: boolean, interaction: ProductInteraction): ProductShotKind {
  if (interaction === "hold" || interaction === "hold_two_hands") {
    return beat === "detail" ? "macro" : beat === "in_use" ? "in_use" : "in_hand";
  }
  switch (beat) {
    case "hero": return orbit ? "orbit" : "push_in";
    case "detail": return "macro";
    case "in_use": return "in_use";
    case "lifestyle": return "lifestyle";
  }
}

const ALTERNATE: Record<ProductShotKind, ProductShotKind[]> = {
  orbit: ["push_in", "lifestyle"],
  push_in: ["macro", "lifestyle"],
  macro: ["push_in", "lifestyle"],
  in_use: ["push_in", "macro"],
  lifestyle: ["push_in", "macro"],
  in_hand: ["macro", "in_use"],
};

/** Kinds that place the product on a surface: never used for a held product. */
const SURFACE_KINDS = new Set<ProductShotKind>(["orbit", "push_in", "lifestyle"]);

/**
 * Shots from the script's product beats (never the first or last scene).
 * Missing beats are filled from evenly spaced middle scenes; consecutive
 * shots never repeat a kind.
 */
export function planProductShots(params: {
  scenes: Pick<VideoScriptScene, "index" | "voiceover" | "productBeat">[];
  durationSeconds: number;
  interaction: ProductInteraction;
  angleCount: number;
  printedText: string;
}): PlannedProductShot[] {
  const sorted = [...params.scenes].sort((a, b) => a.index - b.index);
  const offsets = new Map<number, number>();
  let total = 0;
  for (const scene of sorted) {
    offsets.set(scene.index, total);
    total += scene.voiceover.trim().length + 1;
  }
  const middle = sorted.slice(1, -1);
  if (!middle.length) return [];
  const want = Math.min(MAX_PRODUCT_SHOTS, middle.length, productShotCount(params.durationSeconds));
  const picked = middle.filter((s) => s.productBeat).slice(0, want);
  const free = middle.filter((s) => !s.productBeat);
  const need = want - picked.length;
  const fill: ProductBeat[] = ["hero", "detail", "lifestyle", "in_use"];
  for (let k = 0; k < need && free.length; k++) {
    const scene = free[Math.floor(((k + 0.5) * free.length) / need)];
    if (scene && !picked.includes(scene)) picked.push({ ...scene, productBeat: fill[k % fill.length] });
  }
  picked.sort((a, b) => a.index - b.index);
  const orbit = orbitAllowed({ angleCount: params.angleCount, printedText: params.printedText });
  const shots: PlannedProductShot[] = [];
  for (const scene of picked) {
    const beat = scene.productBeat as ProductBeat;
    const held = params.interaction === "hold" || params.interaction === "hold_two_hands";
    let kind = kindFor(beat, orbit, params.interaction);
    const previous = shots.at(-1)?.kind;
    if (kind === previous) {
      kind = ALTERNATE[kind].find((k) => k !== previous && (k !== "orbit" || orbit) && !(held && SURFACE_KINDS.has(k))) ?? kind;
    }
    shots.push({ sceneIndex: scene.index, beat, kind, voiceover: scene.voiceover,
      textStart: offsets.get(scene.index) ?? 0, textLength: scene.voiceover.trim().length, textTotal: Math.max(1, total - 1) });
  }
  return shots;
}

const STILL_FRAMING: Record<ProductShotKind, string> = {
  orbit: "standing upright alone in the centre of the frame on a clean surface, three-quarter hero angle at product height, generous space around it",
  push_in: "standing upright, front and label facing the camera, centred, eye-level hero angle, with room to move closer",
  macro: "in an extreme close-up of one real detail (texture, cap, finish or part of the printed label), shallow depth of field",
  in_use: "being used naturally by a pair of hands (hands and forearms only, no face or body), the product clearly visible",
  lifestyle: "in its natural setting as part of everyday life, the product sharp in the foreground third of the frame",
  in_hand: "held in one hand close to the camera (hand and forearm only, no face), front and label facing the lens, with the background softly out of focus",
};

/** FLUX 2 Max still for one shot; the product photos are images 1..n. */
export function buildShotStillPrompt(params: { kind: ProductShotKind; brief: ProductBrief; aspect: ProductAspect }): string {
  const label = productLabel(params.brief);
  const look = cleanBriefText(params.brief.look, 160);
  const setting = cleanBriefText(params.brief.setting, 120) || "a clean, softly lit setting that suits the product";
  const angles = Math.max(0, Math.min(2, Math.round(params.brief.angleCount ?? 0)));
  const size = sizePhrase(params.brief.sizeCm);
  const orientation = params.aspect === "9:16" ? "vertical 9:16" : params.aspect === "16:9" ? "horizontal 16:9" : "square 1:1";
  return [
    `Image 1 is the product${angles ? `; image${angles > 1 ? "s 2–3 show" : " 2 shows"} it from other angles` : ""}.`,
    `A photorealistic ${orientation} premium product photograph of ${label} from image 1 ${STILL_FRAMING[params.kind]}, in ${setting}.`,
    `Reproduce ${label} exactly as in image 1${look ? ` (${look})` : ""}: identical shape, proportions, colours, materials, logo and every printed word; nothing redrawn, simplified, mirrored or invented.`,
    size ? `True real-world size: ${size}.` : null,
    materialLine(params.brief.material) || null,
    "Soft key light with a gentle rim light, natural contact shadow, rich true-to-life colour, crisp focus on the product, cinematic depth.",
    params.kind === "in_use" || params.kind === "in_hand"
      ? "Only hands and forearms appear; no face or full body. Each hand is complete and natural with five fingers, attached to its forearm; no extra, missing or merged fingers or hands."
      : "No people.",
    "No added text, captions, stickers, price tags, logos or watermarks that are not on the real product.",
  ].filter(Boolean).join(" ");
}

const MOTION: Record<ProductShotKind, (label: string) => string> = {
  orbit: (label) => `Smooth slow orbit shot: the camera arcs about 90 degrees around ${label} from the first image at product height while ${label} stays perfectly still and centred.`,
  push_in: (label) => `Locked-off start, then a slow dolly push-in toward the front of ${label} from the first image, ending on its label in sharp focus.`,
  macro: (label) => `Macro shot: a slow lateral slide across the surface of ${label} from the first image with gentle focus breathing; light glides across its finish.`,
  in_use: (label) => `Hands-only shot: two hands use ${label} from the first image naturally and calmly, framed from the forearms down; no face or full body enters the frame.`,
  lifestyle: (label) => `Slow handheld drift past ${label} from the first image in its everyday setting, soft parallax between foreground and background.`,
  in_hand: (label) => `Handheld close-up: the hand from the first image slowly turns ${label} a little toward the lens, then holds it steady with the label facing the camera; only the hand and forearm appear.`,
};

/** p-video-2-pro-reference direction for one 5s shot. */
export function buildShotMotionPrompt(params: { kind: ProductShotKind; brief: ProductBrief }): string {
  const label = productLabel(params.brief);
  return [
    MOTION[params.kind](label),
    `${label.charAt(0).toUpperCase()}${label.slice(1)} keeps exactly the same shape, colours, logo and printed text as in the reference images for the whole shot.`,
    params.kind === "in_use" || params.kind === "in_hand"
      ? "Only hands appear, each complete with five natural fingers and attached to its forearm for the whole shot; no hand or finger appears, disappears, merges or multiplies."
      : "No people appear.",
    "One continuous shot with no cuts, no text overlays and no extra products.",
    "No music, just soft room ambience.",
  ].join(" ");
}

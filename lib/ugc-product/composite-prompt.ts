/**
 * UGC product reference: prompt builders (pure, unit-tested; no I/O).
 *
 * Lever A — the composite first frame: FLUX 2 Max receives the
 * creator preset as image 1 and the product packshot as image 2 (optional
 * extra angles as images 3+), and returns the same creator presenting the
 * product. The Pro avatar model animates exactly this frame, so frame 0 is the
 * quality ceiling of the whole take.
 *
 * Lever B — the take direction: one sentence group appended to the presenter
 * take prompt so the product moves naturally (that motion is what reads as
 * 3D) without being opened, applied or consumed while the creator talks.
 *
 * The composite model is FLUX 2 Max (references via `input_images`, "image 1 /
 * image 2" naming). Plan: docs/ugc-product-reference-plan.md.
 */

export type ProductInteraction = "hold" | "hold_two_hands" | "table" | "beside";
export const PRODUCT_INTERACTIONS: readonly ProductInteraction[] = ["hold", "hold_two_hands", "table", "beside"];

export type ProductAspect = "9:16" | "16:9" | "1:1";

export type ProductBrief = {
  /** What the creator calls it, e.g. "Glow Daily body lotion". Falls back to "the product". */
  name?: string | null;
  /** Short visual description from the analysis, e.g. "white pump bottle with a mint label". */
  look?: string | null;
  /** Longest real-world side in centimetres (analysis estimate), for scale. */
  sizeCm?: number | null;
  /** Finish the edit model should render faithfully. */
  material?: "glossy" | "matte" | "transparent" | "metallic" | "fabric" | null;
  /** Number of extra angle images after the main packshot (images 3+). */
  angleCount?: number;
  /** `beside` only: where the big product stands, e.g. "a sunny suburban driveway". */
  setting?: string | null;
};

export function isProductInteraction(value: unknown): value is ProductInteraction {
  return typeof value === "string" && (PRODUCT_INTERACTIONS as readonly string[]).includes(value);
}

const MAX_NAME = 60;
const MAX_LOOK = 160;
const MAX_SETTING = 120;

/** Collapse whitespace, strip prompt-breaking characters, cap length. */
export function cleanBriefText(value: string | null | undefined, max: number): string {
  return (value ?? "")
    .replace(/[\u0000-\u001f\u007f<>{}\[\]`"]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

export function productLabel(brief: Pick<ProductBrief, "name">): string {
  const name = cleanBriefText(brief.name, MAX_NAME);
  return name ? `the ${name}` : "the product";
}

/** "about 18 cm on its longest side", rounded sensibly; empty when unknown or implausible. */
export function sizePhrase(sizeCm: number | null | undefined): string {
  if (typeof sizeCm !== "number" || !Number.isFinite(sizeCm) || sizeCm <= 0 || sizeCm > 3000) return "";
  if (sizeCm >= 150) return `about ${(Math.round(sizeCm / 10) / 10).toFixed(1).replace(/\.0$/, "")} m long`;
  return `about ${Math.max(1, Math.round(sizeCm))} cm on its longest side`;
}

const MATERIAL_LINE: Record<NonNullable<ProductBrief["material"]>, string> = {
  glossy: "Render its glossy surface with soft, true-to-scene highlights.",
  matte: "Keep its matte finish without added shine.",
  transparent: "It is transparent: show true refraction and the background through the material, never an opaque copy.",
  metallic: "Render its metal finish with accurate reflections of the surroundings.",
  fabric: "Keep its fabric texture, weave and folds natural.",
};

/** One sentence on rendering the product's finish ("" when unknown). */
export function materialLine(material: ProductBrief["material"]): string {
  return material ? MATERIAL_LINE[material] : "";
}

function imageRoles(brief: ProductBrief): string {
  const angles = Math.max(0, Math.min(3, Math.round(brief.angleCount ?? 0)));
  const extra = angles === 0
    ? ""
    : angles === 1
      ? " Image 3 shows the same product from another angle."
      : ` Images 3–${2 + angles} show the same product from other angles.`;
  return `Image 1 is the creator. Image 2 is the product.${extra}`;
}

const KEEP_CREATOR =
  "Keep the creator from image 1 exactly: the same face and facial features, skin tone, hair, makeup, expression, outfit, body shape and age.";

/**
 * Size relative to the creator's own body: image models ignore "12 cm" but
 * follow "about as tall as the hand" (the judge saw oversized cans).
 */
export function handScaleAnchor(sizeCm: number | null | undefined): string {
  if (typeof sizeCm !== "number" || !Number.isFinite(sizeCm) || sizeCm <= 0) return "";
  if (sizeCm <= 9) return "small enough to sit inside the creator's palm";
  if (sizeCm <= 16) return "about as tall as the creator's hand and clearly smaller than their face";
  if (sizeCm <= 26) return "a little longer than the creator's hand and clearly smaller than their head";
  if (sizeCm <= 45) return "about as long as the creator's forearm";
  return "";
}

function productFidelity(label: string, brief: ProductBrief): string {
  const size = sizePhrase(brief.sizeCm);
  const anchor = handScaleAnchor(brief.sizeCm);
  const look = cleanBriefText(brief.look, MAX_LOOK);
  return [
    `${label.charAt(0).toUpperCase()}${label.slice(1)} looks exactly like image 2${look ? ` (${look})` : ""}: same shape, proportions, colours, materials, logo and label design; nothing redrawn, mirrored or invented.`,
    size ? `Real-world size: ${size}${anchor ? `, ${anchor}` : ""}.` : "Show it at its true real-world size in proportion to the creator.",
    brief.material ? MATERIAL_LINE[brief.material] : null,
  ].filter(Boolean).join(" ");
}

const PHOTO_STYLE =
  "Photorealistic smartphone UGC photo with natural contact shadows and light that matches the scene. Sharp focus on the face and the product.";
/** The video model animates frame 0: a missing arm there becomes a hand that pops in and out. */
export const COMPLETE_BODY =
  "The body stays complete and anatomically correct: exactly two arms and two hands, both attached at the shoulders and fully visible in the frame, five natural fingers on each hand; the free arm rests relaxed in a natural position with its whole hand visible. No missing, hidden, cropped-off, merged, blurred or extra arms, hands or fingers.";

const NO_EXTRAS =
  "No extra objects, second product, packaging, stickers, captions, text overlays, logos or watermarks that are not on the real product.";

/**
 * Image-edit prompt for the composite first frame. The mouth and chin must
 * stay fully visible: the avatar model lip-syncs that face for the whole take.
 */
export function buildCompositePrompt(params: {
  interaction: ProductInteraction;
  brief: ProductBrief;
  aspect: ProductAspect;
}): string {
  const { interaction, brief } = params;
  const label = productLabel(brief);
  const orientation = params.aspect === "9:16" ? "vertical 9:16" : params.aspect === "16:9" ? "horizontal 16:9" : "square 1:1";

  if (interaction === "beside") {
    const setting = cleanBriefText(brief.setting, MAX_SETTING) || "a clean, well-lit real location that suits the product";
    return [
      imageRoles(brief),
      `Create a new ${orientation} photo of the same person from image 1 standing next to ${label} from image 2 in ${setting}.`,
      KEEP_CREATOR,
      "The creator is in the foreground, framed from the waist up, body turned three-quarters toward the camera, looking into the lens, one open hand gesturing toward the product. The face stays large, sharp and well lit, and the mouth and chin are fully visible.",
      `${label.charAt(0).toUpperCase()}${label.slice(1)} stands beside and slightly behind the creator, mostly in frame, at eye-level camera height.`,
      COMPLETE_BODY,
      productFidelity(label, brief),
      PHOTO_STYLE,
      NO_EXTRAS,
    ].join(" ");
  }

  // Edit-style and short: FLUX keeps more of image 1 when it is told to copy
  // it and change one region, instead of re-describing the whole scene.
  const pose: Record<Exclude<ProductInteraction, "beside">, string> = {
    hold: `Change only one arm and hand: the creator now holds ${label} in that hand at chest height, its front facing the camera, with a relaxed natural grip (five fingers, thumb in front). The other arm and hand stay in the picture.`,
    hold_two_hands: `Change only the arms and hands: the creator now holds ${label} with both hands at chest height, front facing the camera, with relaxed natural hands.`,
    table: `Change only the lower part of the frame: ${label} stands on a table in front of the creator, front facing the camera, one of the creator's hands resting lightly beside it. Widen the framing only as much as needed to show the table.`,
  };
  return [
    `Edit image 1 and add the product from image 2. ${imageRoles(brief)}`,
    "Copy the person in image 1 exactly: the identical face, eyes, nose, mouth, skin tone, hair, makeup, expression, outfit and body, with the same background, lighting, colour grade and camera framing. Do not redraw, beautify, age, slim or re-pose the person.",
    pose[interaction],
    COMPLETE_BODY,
    "The product never covers the mouth, chin or face.",
    productFidelity(label, brief),
    `${orientation.charAt(0).toUpperCase()}${orientation.slice(1)} frame. Photorealistic smartphone photo with natural contact shadows and light matching image 1.`,
    NO_EXTRAS,
  ].join(" ");
}

/**
 * Lever B: product direction appended to the presenter take prompt. Natural
 * hand motion makes the product read as a real 3D object; anything that would
 * fight the lip sync or reshape the product (opening, applying, eating,
 * drinking, fast spins) is ruled out — those demos belong in product shots.
 */
export function buildTakeProductClause(params: { interaction: ProductInteraction; brief: ProductBrief }): string {
  const label = productLabel(params.brief);
  const keep = `${label.charAt(0).toUpperCase()}${label.slice(1)} keeps exactly the same shape, colours, logo and label for the whole take.`;
  const never = "Never open, apply, eat, drink or spin it, and never cover the mouth.";
  const body = "Both arms and hands stay attached, complete and visible for the whole take, with five natural fingers each; the free hand moves naturally and never disappears, merges, blurs out or grows extra fingers.";
  switch (params.interaction) {
    case "hold":
      return `The creator holds ${label} from the first frame steadily in the same hand at chest height, its front toward the camera, tilting it slightly toward the lens on key lines while the free hand gestures naturally. ${keep} ${body} ${never}`;
    case "hold_two_hands":
      return `The creator presents ${label} from the first frame with both hands at chest height, lifting it gently toward the camera on key lines and keeping it steady otherwise. ${keep} ${body} ${never}`;
    case "table":
      return `${label.charAt(0).toUpperCase()}${label.slice(1)} from the first frame stays still on the table; the creator gestures toward it and lightly touches it on key lines, then looks back to camera. ${keep} ${body} ${never}`;
    case "beside":
      return `The creator stands beside ${label} from the first frame, gestures toward it with an open hand on key lines, glances at it once, then looks back to camera. ${label.charAt(0).toUpperCase()}${label.slice(1)} stays completely still and unchanged in shape, colour and details. ${body} Never cover the mouth.`;
  }
}

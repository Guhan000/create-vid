/**
 * UGC product reference: photo rules (pure, unit-tested).
 *
 * v1 adds no background remover or upscaler, so quality comes from strict
 * rules at upload: hard size floor, and analysis findings that either block
 * the photo (it must be replaced) or warn. Also maps the analysis to a pose.
 * Plan: docs/ugc-product-reference-plan.md §3–§4.
 */
import type { ProductInteraction } from "./composite-prompt";
import type { ProductAnalysis, ProductIssue, ProductIssueCode } from "./types";

/** Shortest side below this is rejected: labels turn to mush. */
export const PRODUCT_MIN_SIDE = 512;
/** Shortest side below this gets a "labels may look soft" warning. */
export const PRODUCT_SHARP_SIDE = 1024;
/** Extra angle photos (back, side) per product. */
export const PRODUCT_MAX_ANGLES = 2;
export const PRODUCT_NAME_MAX = 60;

const MESSAGES: Record<ProductIssueCode, string> = {
  not_product: "This doesn't look like a product photo. Upload a photo of the product itself.",
  multiple_products: "We see more than one product. Upload a photo with just the one you're promoting.",
  face_in_photo: "There's a person's face in this photo. Use a photo of only the product so it doesn't change your creator's face.",
  collage: "This looks like a collage. Upload a single photo of the product.",
  angles_mismatch: "An extra angle photo shows a different product. Remove it or upload the same product.",
  blocked_category: "This product type can't be promoted in UGC videos.",
  too_small: `This photo is too small. Use one that's at least ${PRODUCT_MIN_SIDE} px on each side.`,
  low_resolution: "This photo is a bit small, so small label text may look soft.",
  blurry: "The photo looks blurry, so the label may not come out sharp.",
  dark: "The photo is quite dark. A brighter photo gives truer colours.",
  cluttered: "The background is busy. A plain background gives the cleanest result.",
  cut_off: "Part of the product is cut off at the edge of the photo.",
  watermark: "The photo has a watermark or overlay text, which may show up in the video.",
  screenshot: "This looks like a screenshot. A real product photo works best.",
  small_in_frame: "The product is small in this photo. A closer photo keeps the label readable.",
  sensitive_category: "This product type has advertising rules, so the script will avoid health, result and price claims.",
  not_checked: "We couldn't check this photo right now. It will be checked again when you generate.",
};

const BLOCKING = new Set<ProductIssueCode>([
  "not_product", "multiple_products", "face_in_photo", "collage", "angles_mismatch", "blocked_category", "too_small",
]);

export function productIssue(code: ProductIssueCode): ProductIssue {
  return { code, severity: BLOCKING.has(code) ? "blocking" : "warning", message: MESSAGES[code] };
}

/** Pixel-size rules for one photo (main or angle). */
export function photoSizeIssues(size: { width: number; height: number }): ProductIssue[] {
  const shortest = Math.min(size.width, size.height);
  if (shortest < PRODUCT_MIN_SIDE) return [productIssue("too_small")];
  if (shortest < PRODUCT_SHARP_SIDE) return [productIssue("low_resolution")];
  return [];
}

/** Findings from the analysis, blocking first. Null analysis = not checked yet. */
export function analysisIssues(analysis: ProductAnalysis | null): ProductIssue[] {
  if (!analysis) return [productIssue("not_checked")];
  const codes: ProductIssueCode[] = [];
  if (analysis.policy.level === "blocked") codes.push("blocked_category");
  if (!analysis.isProduct) codes.push("not_product");
  if (analysis.isProduct && analysis.quality.collage) codes.push("collage");
  else if (analysis.isProduct && analysis.productCount > 1) codes.push("multiple_products");
  if (analysis.faceInPhoto) codes.push("face_in_photo");
  if (!analysis.anglesMatch) codes.push("angles_mismatch");
  if (analysis.policy.level === "sensitive") codes.push("sensitive_category");
  const q = analysis.quality;
  if (q.blurry) codes.push("blurry");
  if (q.dark) codes.push("dark");
  if (q.cutOff) codes.push("cut_off");
  if (q.watermark) codes.push("watermark");
  if (q.screenshot) codes.push("screenshot");
  if (q.smallInFrame) codes.push("small_in_frame");
  if (q.cluttered) codes.push("cluttered");
  return codes.map(productIssue);
}

/** Dedupe by code, blocking before warnings, stable otherwise. */
export function mergeIssues(...lists: ProductIssue[][]): ProductIssue[] {
  const seen = new Set<ProductIssueCode>();
  const all = lists.flat().filter((issue) => (seen.has(issue.code) ? false : (seen.add(issue.code), true)));
  return [...all.filter((i) => i.severity === "blocking"), ...all.filter((i) => i.severity === "warning")];
}

export const hasBlockingIssue = (issues: ProductIssue[]) => issues.some((issue) => issue.severity === "blocking");

const ALWAYS_BESIDE = new Set(["vehicle", "furniture"]);

/**
 * Pose from the analysis. Size wins over the class label when they disagree
 * (a "handheld" 80 cm guitar case is not handheld). Defaults to `hold`.
 */
export function suggestInteraction(analysis: Pick<ProductAnalysis, "sizeClass" | "sizeCm" | "category"> | null): ProductInteraction {
  if (!analysis) return "hold";
  const cm = Number.isFinite(analysis.sizeCm) && analysis.sizeCm > 0 ? analysis.sizeCm : null;
  if (ALWAYS_BESIDE.has(analysis.category) || (cm !== null && cm > 120) || analysis.sizeClass === "large") return "beside";
  if (analysis.sizeClass === "tabletop" || (cm !== null && cm > 60)) return "table";
  if (analysis.sizeClass === "two_hands" || (cm !== null && cm > 35)) return "hold_two_hands";
  return "hold";
}

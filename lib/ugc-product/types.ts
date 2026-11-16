/**
 * UGC product reference: shared types (no runtime code). Stored shapes:
 * `product_references.analysis` (ProductAnalysis) and
 * `video_generations.product_reference` (GenerationProductReference).
 * Plan: docs/ugc-product-reference-plan.md §5.
 */
import type { ProductInteraction } from "./composite-prompt";
import type { CompositeVerdict, NormalizedBox } from "./judge";

export type { ProductInteraction } from "./composite-prompt";

export const PRODUCT_CATEGORIES = [
  "skincare", "cosmetics", "haircare", "fragrance", "supplement", "food_drink",
  "phone_electronics", "computer", "audio", "camera", "home_appliance", "kitchen",
  "furniture", "home_decor", "apparel", "footwear", "bag_accessory", "jewelry_watch",
  "eyewear", "toy", "fitness", "vehicle", "tool", "pet", "baby", "book_media",
  "software_screen", "other",
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const PRODUCT_SIZE_CLASSES = ["handheld", "two_hands", "tabletop", "large"] as const;
export type ProductSizeClass = (typeof PRODUCT_SIZE_CLASSES)[number];

export const PRODUCT_MATERIALS = ["glossy", "matte", "transparent", "metallic", "fabric", "mixed"] as const;
export type ProductMaterial = (typeof PRODUCT_MATERIALS)[number];

export const PRODUCT_POLICY_LEVELS = ["ok", "sensitive", "blocked"] as const;
export type ProductPolicyLevel = (typeof PRODUCT_POLICY_LEVELS)[number];

export const PRODUCT_POLICY_REASONS = [
  "none", "weapon", "drug", "tobacco_vape", "adult", "prescription_medicine",
  "alcohol", "supplement_health", "skincare_claims", "financial", "gambling", "other",
] as const;
export type ProductPolicyReason = (typeof PRODUCT_POLICY_REASONS)[number];

export const PRODUCT_QUALITY_FLAGS = [
  "blurry", "dark", "cluttered", "cutOff", "watermark", "screenshot", "collage", "smallInFrame",
] as const;
export type ProductQualityFlag = (typeof PRODUCT_QUALITY_FLAGS)[number];

/** What the vision model saw in the product photo(s). Strings are sanitized. */
export type ProductAnalysis = {
  version: 1;
  isProduct: boolean;
  /** Distinct products in the main photo (a set sold in one package counts as 1). */
  productCount: number;
  /** A human face is visible (hands are fine). */
  faceInPhoto: boolean;
  /** Extra angle photos show the same product (true when there are none). */
  anglesMatch: boolean;
  category: ProductCategory;
  /** Short generic type, e.g. "pump bottle body lotion". */
  productType: string;
  /** Brand + product when legible, else a generic name. */
  suggestedName: string;
  /** Visual description for prompts, e.g. "white pump bottle with a mint label". */
  look: string;
  /** Printed text exactly as visible ("" when none). */
  visibleText: string;
  /** Longest real-world side in cm (estimate). */
  sizeCm: number;
  sizeClass: ProductSizeClass;
  material: ProductMaterial;
  /** Where it naturally belongs (big-product shots and product B-roll). */
  suggestedSetting: string;
  mainProductBox: NormalizedBox;
  quality: Record<ProductQualityFlag, boolean>;
  policy: { level: ProductPolicyLevel; reason: ProductPolicyReason };
};

export type ProductIssueCode =
  // blocking: the photo has to be replaced
  | "not_product" | "multiple_products" | "face_in_photo" | "collage" | "angles_mismatch"
  | "blocked_category" | "too_small"
  // warnings: allowed, quality may suffer
  | "low_resolution" | "blurry" | "dark" | "cluttered" | "cut_off" | "watermark"
  | "screenshot" | "small_in_frame" | "sensitive_category" | "not_checked";

export type ProductIssue = { code: ProductIssueCode; severity: "blocking" | "warning"; message: string };

export type ProductReferenceStatus = "pending" | "ready" | "blocked";

/** Safe-to-send view of a product reference for the create form. */
export type ProductReferenceView = {
  id: string;
  name: string;
  /** The owner's own upload keys (re-verified server-side on every use). */
  objectKey: string;
  angleObjectKeys: string[];
  imageUrl: string;
  angleUrls: string[];
  status: ProductReferenceStatus;
  interaction: ProductInteraction;
  suggestedInteraction: ProductInteraction;
  category: ProductCategory | null;
  productType: string | null;
  sizeCm: number | null;
  issues: ProductIssue[];
  /** True when any issue is blocking: Generate must refuse this product. */
  blocked: boolean;
};

/** One 3D product shot (or its 2.5D card fallback) for one product beat. */
export type GenerationProductShot = {
  sceneIndex: number;
  beat: string;
  kind: string;
  /** The scene's spoken line: the renderer finds its window in the take's transcript. */
  voiceover: string;
  /** Character position of the line in the whole script (see PlannedProductShot). */
  textStart: number;
  textLength: number;
  textTotal: number;
  stillUrl: string | null;
  videoUrl: string | null;
  predictionId: string | null;
  /** Seconds of usable clip (5s generated). */
  durationSeconds: number | null;
  resolution: "768p" | "1080p" | null;
  attempt: number;
  qa: { minConsistency: number; warped: number[] } | null;
  fallback: "card" | null;
};

/** Per-video product state (video_generations.product_reference). Filled across phases. */
export type GenerationProductReference = {
  version: 1;
  productId: string;
  name: string;
  interaction: ProductInteraction;
  imageUrl: string;
  angleUrls: string[];
  analysis: ProductAnalysis | null;
  endCard: boolean;
  /** 3D product shots on (default) or off (absent on early rows = on). */
  shotsEnabled?: boolean;
  composite: null | {
    url: string;
    objectKey: string;
    predictionId: string;
    seed: number;
    attempt: number;
    interaction: ProductInteraction;
    verdict: CompositeVerdict | null;
    faceBox: NormalizedBox | null;
    productBox: NormalizedBox | null;
  };
  takeCheck: null | { frames: number; warped: number[]; badHands: number[]; minConsistency: number };
  shots: GenerationProductShot[];
  fallbacks: Array<{ stage: "analysis" | "composite" | "shot" | "judge"; reason: string; at: string }>;
};

/** What the workflow carries for a product video (the analysis stays in the DB row). */
export type WorkflowProductPayload = {
  productId: string;
  name: string;
  interaction: ProductInteraction;
  imageUrl: string;
  angleUrls: string[];
  endCard: boolean;
  /** 3D product shots; false = the creator-with-product take only. */
  shots: boolean;
};

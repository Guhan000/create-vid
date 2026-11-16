import type {
  VideoGenerationAspectId,
  VideoGenerationAvatarQualityId,
  VideoGenerationDuration,
  VideoGenerationFullAiQualityId,
  VideoGenerationImageQualityId,
  VideoGenerationVideoTypeId,
} from "@/lib/types/database";

export type BillingPlanId =
  | "starter"
  | "creator"
  | "standard"
  | "pro"
  | "ultra_pro"
  | "ultra_meter_1";

export type BillingInterval = "monthly" | "yearly";

// Credit enforcement is always active; only verified payments grant paid terms.

export const CREDIT_RATE_VERSION = "2026-09-27";
/** Pipeline v2 rates (Pruna Pro models, library music option). Saved on each charge. */
export const CREDIT_RATE_VERSION_V2 = "2026-11-01-v2";
/** AI Film / AI Clip rates (no voiceover; native model audio). Saved on each charge. */
export const CREDIT_RATE_VERSION_AI = "2026-11-02-ai";
export const MIN_GENERATION_CREDITS: Record<VideoGenerationDuration, number> = {
  30: 100, 60: 180, 90: 260,
};

export type CreditLine = {
  key: string;
  label: string;
  detail: string;
  credits: number;
};

export type CreditEstimate = {
  total: number;
  lines: CreditLine[];
  /** Rate card the total was priced with (stored on the charge). */
  rateVersion: string;
};

/** Options shared by every family (pipeline v2 pricing). */
export type CreditEstimateOptions = {
  /** 2 = quality pipeline rate card. */
  pipelineVersion?: 1 | 2;
  /** "library" uses a catalog track as-is (free); "ai" composes music (charged). */
  musicSource?: "library" | "ai";
};

export type CreditEstimateInput = CreditEstimateOptions & (
  | {
      family: "faceless";
      videoType: VideoGenerationVideoTypeId;
      durationSeconds: VideoGenerationDuration;
      aspect: VideoGenerationAspectId;
      imageQuality?: VideoGenerationImageQualityId | null;
      fullAiQuality?: VideoGenerationFullAiQualityId | null;
      hasVoiceover: boolean;
      hasMusic: boolean;
      hasCaptions: boolean;
    }
  | {
      family: "gameplay";
      durationSeconds: VideoGenerationDuration;
      aspect: "9:16";
      hasVoiceover: boolean;
      hasMusic: boolean;
      hasCaptions: boolean;
    }
  | {
      family: "avatar";
      durationSeconds: VideoGenerationDuration;
      aspect: VideoGenerationAspectId;
      avatarQuality: VideoGenerationAvatarQualityId;
      hasVoiceover: boolean;
      hasMusic: boolean;
      hasCaptions: boolean;
      /** v2 only: the creator presents the user's product (+ 3D product shots). */
      hasProduct?: boolean;
      /** With hasProduct: 3D product shots (default on); off = the product frame only. */
      productShots?: boolean;
    }
  | {
      family: "talking_character";
      durationSeconds: VideoGenerationDuration;
      aspect: VideoGenerationAspectId;
      talkingCharacterQuality: VideoGenerationAvatarQualityId;
      hasVoiceover: boolean;
      hasMusic: boolean;
      hasCaptions: boolean;
      /** v2: Story is priced like the single take (same tier totals). */
      characterFormat?: "talking" | "story";
    }
  | {
      /** No voiceover or music: the film's dialogue and sound come from the video model. */
      family: "ai_film";
      durationSeconds: VideoGenerationDuration;
      aspect: VideoGenerationAspectId;
      aiFilmQuality: "high" | "ultra_high";
      hasCaptions: boolean;
    });

export const BILLING_PLANS: {
  id: BillingPlanId;
  name: string;
  annualMonthlyPrice: number;
  monthlyPrice: number;
  /** Display only: the struck-through anchor shown beside `monthlyPrice` on pricing cards. Never charged. */
  compareAtMonthlyPrice?: number;
  credits: number;
  featured?: boolean;
  /** Kept only so existing subscribers keep renewing; never sold or shown as a tier. */
  legacy?: boolean;
  description: string;
}[] = [
  {
    id: "starter",
    name: "Starter",
    annualMonthlyPrice: 24,
    monthlyPrice: 29,
    compareAtMonthlyPrice: 39,
    credits: 2900,
    description: "For creators posting a few videos a week.",
  },
  {
    id: "creator",
    name: "Creator",
    annualMonthlyPrice: 42,
    monthlyPrice: 49,
    compareAtMonthlyPrice: 59,
    credits: 4900,
    description: "For creators posting most days of the week.",
  },
  {
    id: "pro",
    name: "Pro",
    annualMonthlyPrice: 82,
    monthlyPrice: 89,
    compareAtMonthlyPrice: 99,
    credits: 8900,
    featured: true,
    description: "For channels publishing several videos every week.",
  },
  {
    id: "ultra_pro",
    name: "Ultra Pro",
    annualMonthlyPrice: 192,
    monthlyPrice: 199,
    compareAtMonthlyPrice: 249,
    credits: 19900,
    description: "For heavy creators using premium AI video modes.",
  },
  {
    id: "ultra_meter_1",
    name: "Ultra Meter 1",
    annualMonthlyPrice: 282,
    monthlyPrice: 299,
    compareAtMonthlyPrice: 399,
    credits: 29900,
    description: "Metered scale for agencies and multi-channel teams.",
  },
  {
    // The pre-2026-10-21 $39 entry plan. Its Dodo products, prices and credits
    // must stay exactly as they were: renewals are validated against them.
    id: "standard",
    name: "Standard",
    annualMonthlyPrice: 32,
    monthlyPrice: 39,
    credits: 3900,
    legacy: true,
    description: "For creators posting weekly short-form ideas.",
  },
];

/** Plans a new customer can buy or upgrade into, cheapest first. */
export const PUBLIC_BILLING_PLANS = BILLING_PLANS.filter((plan) => !plan.legacy);

const COMMON_CREDITS: Record<
  VideoGenerationDuration,
  {
    script: number;
    render: number;
    voiceover: number;
    music: number;
    captions: number;
  }
> = {
  30: { script: 10, render: 20, voiceover: 45, music: 25, captions: 25 },
  60: { script: 15, render: 35, voiceover: 90, music: 50, captions: 35 },
  90: { script: 20, render: 50, voiceover: 135, music: 75, captions: 45 },
};

/** The "Background music" line for AI-composed music (shown in the music picker). */
export function aiMusicCredits(durationSeconds: VideoGenerationDuration): number {
  return COMMON_CREDITS[durationSeconds].music;
}

const VISUAL_CREDITS = {
  moving: {
    low: { 30: 0, 60: 0, 90: 25 },
    high: { 30: 100, 60: 225, 90: 350 },
    ultra_high: { 30: 225, 60: 475, 90: 700 },
  },
  full_ai: {
    high: { 30: 300, 60: 600, 90: 900 },
    ultra_high: { 30: 600, 60: 1200, 90: 1800 },
  },
  avatar: {
    high: { 30: 375, 60: 750, 90: 1125 },
    ultra_high: { 30: 675, 60: 1350, 90: 2025 },
  },
  talking_character: {
    high: { 30: 400, 60: 825, 90: 1250 },
    ultra_high: { 30: 700, 60: 1425, 90: 2150 },
  },
} as const;

/**
 * Pipeline v2 visual credits ("middle" option, 2026-11-01). With every common
 * option on, 30s totals are Full AI 550/950, UGC 600/900, 3D 650/975, and
 * 60s/90s totals are 2×/3× the 30s totals (visual = total − common lines).
 * Moving, stock and gameplay keep the v1 rates.
 */
const VISUAL_CREDITS_V2 = {
  full_ai: {
    high: { 30: 425, 60: 875, 90: 1325 },
    ultra_high: { 30: 825, 60: 1675, 90: 2525 },
  },
  avatar: {
    high: { 30: 475, 60: 975, 90: 1475 },
    ultra_high: { 30: 775, 60: 1575, 90: 2375 },
  },
  talking_character: {
    high: { 30: 525, 60: 1075, 90: 1625 },
    ultra_high: { 30: 850, 60: 1725, 90: 2600 },
  },
} as const;

/**
 * UGC product add-on (v2, 2026-11-16): two FLUX 2 Max composite candidates +
 * vision judge, and 2/3/4 product shots (FLUX 2 Max still + 5s P-Video 2 Pro
 * Reference clip; Ultra upscales them to 1080p). Provider cost ≈ $0.73 / $0.98
 * / $1.23 (High) and $0.93 / $1.28 / $1.63 (Ultra) → ~56–63% margin at
 * $0.0083 per credit. docs/ugc-product-reference-plan.md §9.
 */
export const UGC_PRODUCT_CREDITS: Record<VideoGenerationAvatarQualityId, Record<VideoGenerationDuration, number>> = {
  high: { 30: 200, 60: 300, 90: 400 },
  ultra_high: { 30: 275, 60: 400, 90: 525 },
};

/**
 * Product shots off: only the creator-with-product frame (≤ 3 FLUX 2 Max
 * images + judge, ≈ $0.30 worst case; the length doesn't change it) → flat,
 * ~64% margin at $0.0083 per credit.
 */
export const UGC_PRODUCT_FRAME_ONLY_CREDITS = 100;

/**
 * AI Film totals before captions (2026-11-02). 30s High ≈ $1.2 provider cost
 * (P-Video 2 Pro / Pro Reference 768p at $0.025/s, $0.005 per reference image,
 * FLUX keyframes, one dialogue re-roll allowance); Ultra adds FLUX 2 Max
 * frames and the 1080p upscale. Same totals as Animated AI Scenes v2.
 */
const AI_FILM_TOTALS: Record<"high" | "ultra_high", Record<VideoGenerationDuration, number>> = {
  high: { 30: 550, 60: 1100, 90: 1650 },
  ultra_high: { 30: 950, 60: 1900, 90: 2850 },
};

export function getBillingPlan(planId: string | null | undefined) {
  return BILLING_PLANS.find((plan) => plan.id === planId) ?? null;
}

/** Credits granted per paid term: one month, or all twelve months up front for
 * yearly. Mirrors record_paid_credit_term (credits x months) in SQL. */
export function planTermCredits(plan: { credits: number }, interval: BillingInterval): number {
  return plan.credits * (interval === "yearly" ? 12 : 1);
}

export function isPurchasablePlan(planId: string | null | undefined): planId is BillingPlanId {
  return PUBLIC_BILLING_PLANS.some((plan) => plan.id === planId);
}

export function getPlanCheckoutPath(
  planId: BillingPlanId,
  interval: BillingInterval,
): string {
  return `/dashboard/billing?plan=${planId}&interval=${interval}`;
}

function pushCommonLines(
  lines: CreditLine[],
  input: {
    durationSeconds: VideoGenerationDuration;
    aspect: VideoGenerationAspectId;
    hasVoiceover: boolean;
    hasMusic: boolean;
    hasCaptions: boolean;
    musicSource?: "library" | "ai";
  },
): void {
  const common = COMMON_CREDITS[input.durationSeconds];
  lines.push({
    key: "script",
    label: "Script generation",
    detail: "OpenAI prompt/script planning and scene timing.",
    credits: common.script,
  });
  lines.push({
    key: "render",
    label: "Render, storage, queue",
    detail: `${input.durationSeconds}s ${input.aspect} Remotion render, R2 storage, and job infra.`,
    credits: common.render,
  });
  if (input.hasVoiceover) {
    lines.push({
      key: "voiceover",
      label: "Voiceover",
      detail: "ElevenLabs TTS narration.",
      credits: common.voiceover,
    });
  }
  // A library track is used as-is: no composition cost, no credit line.
  if (input.hasMusic && input.musicSource !== "library") {
    lines.push({
      key: "music",
      label: "Background music",
      detail: input.musicSource === "ai"
        ? "AI-composed music scored to your video."
        : "Licensed/generated background music mix.",
      credits: common.music,
    });
  }
  if (input.hasCaptions) {
    lines.push({
      key: "captions",
      label: "Captions",
      detail: "Speech-to-text timing plus caption render overlay.",
      credits: common.captions,
    });
  }
}

/** AI Film: shot planning + render + the film visual line (+ captions when on). */
function estimateAiFilmCredits(input: Extract<CreditEstimateInput, { family: "ai_film" }>): CreditEstimate {
  const common = COMMON_CREDITS[input.durationSeconds];
  const lines: CreditLine[] = [
    { key: "script", label: "Shot planning", detail: "Story, shots, dialogue lines and voice direction.", credits: common.script },
    { key: "render", label: "Render, storage, queue", detail: `${input.durationSeconds}s ${input.aspect} final cut, R2 storage, and job infra.`, credits: common.render },
  ];
  addVisualLine(
    lines,
    "AI film model",
    input.aiFilmQuality === "high"
      ? "FLUX 2 Pro keyframes plus Pruna P-Video 2 Pro shots at 768p with their own dialogue and sound."
      : "FLUX 2 Max keyframes plus Pruna P-Video 2 Pro shots upscaled to 1080p with their own dialogue and sound.",
    AI_FILM_TOTALS[input.aiFilmQuality][input.durationSeconds] - common.script - common.render,
  );
  if (input.hasCaptions) {
    lines.push({ key: "captions", label: "Captions", detail: "Speech-to-text on the film's own dialogue plus caption overlay.", credits: common.captions });
  }
  return { total: lines.reduce((sum, line) => sum + line.credits, 0), lines, rateVersion: CREDIT_RATE_VERSION_AI };
}

function addVisualLine(lines: CreditLine[], label: string, detail: string, credits: number): void {
  if (credits <= 0) return;
  lines.push({ key: "visual_ai", label, detail, credits });
}

export function estimateVideoCredits(input: CreditEstimateInput): CreditEstimate {
  const lines: CreditLine[] = [];
  const v2 = input.pipelineVersion === 2;
  if (input.family === "ai_film") return estimateAiFilmCredits(input);
  pushCommonLines(lines, input);

  if (input.family === "faceless") {
    if (input.videoType === "moving") {
      const quality = input.imageQuality ?? "low";
      addVisualLine(
        lines,
        "Moving AI image model",
        quality === "low"
          ? "FLUX schnell scene images."
          : quality === "high"
            ? "FLUX 2 Pro scene images."
            : "FLUX 2 Max scene images.",
        VISUAL_CREDITS.moving[quality][input.durationSeconds],
      );
    } else if (input.videoType === "full_ai") {
      const quality = input.fullAiQuality ?? "high";
      addVisualLine(
        lines,
        "Animated AI Scenes model",
        v2
          ? quality === "high"
            ? "FLUX 2 Pro frames plus Pruna P-Video 2 Pro 768p clips with scene sound."
            : "FLUX 2 Max frames plus Pruna P-Video 2 Pro clips upscaled to 1080p."
          : quality === "high"
            ? "FLUX 2 Pro frames plus Pruna P-Video 720p clips."
            : "FLUX 2 Max frames plus Pruna P-Video 1080p clips.",
        (v2 ? VISUAL_CREDITS_V2 : VISUAL_CREDITS).full_ai[quality][input.durationSeconds],
      );
    } else {
      addVisualLine(lines, "Stock footage", "Pexels/Pixabay stock assembly.", 0);
    }
  }

  if (input.family === "avatar") {
    addVisualLine(
      lines,
      "UGC video model",
      v2
        ? input.avatarQuality === "high"
          ? "Pruna P-Video 2 Pro Avatar 768p, one continuous take."
          : "Pruna P-Video 2 Pro Avatar 1080p, one continuous take."
        : input.avatarQuality === "high"
          ? "Pruna P-Video Avatar 720p."
          : "Pruna P-Video Avatar 1080p.",
      (v2 ? VISUAL_CREDITS_V2 : VISUAL_CREDITS).avatar[input.avatarQuality][input.durationSeconds],
    );
    if (v2 && input.hasProduct) {
      const shots = input.productShots !== false;
      lines.push({
        key: "ugc_product",
        label: shots ? "Product placement + 3D product shots" : "Product placement",
        detail: !shots
          ? "FLUX 2 Max creator-with-product frame."
          : input.avatarQuality === "high"
            ? "FLUX 2 Max creator-with-product frame and Pruna P-Video 2 Pro Reference product shots at 768p."
            : "FLUX 2 Max creator-with-product frame and Pruna P-Video 2 Pro Reference product shots upscaled to 1080p.",
        credits: shots ? UGC_PRODUCT_CREDITS[input.avatarQuality][input.durationSeconds] : UGC_PRODUCT_FRAME_ONLY_CREDITS,
      });
    }
  }

  if (input.family === "talking_character") {
    addVisualLine(
      lines,
      "3D character video model",
      v2 && input.characterFormat === "story"
        ? input.talkingCharacterQuality === "high"
          ? "FLUX 2 Max character sheets, scene keyframes and Pruna P-Video 2 Pro Reference story shots at 768p, lip-synced."
          : "FLUX 2 Max character sheets, scene keyframes and Pruna P-Video 2 Pro Reference story shots upscaled to 1080p, lip-synced."
      : v2
        ? input.talkingCharacterQuality === "high"
          ? "FLUX 2 Max character image plus Pruna P-Video 2 Pro Avatar 768p, one take."
          : "FLUX 2 Max character image plus Pruna P-Video 2 Pro Avatar 1080p, one take."
        : input.talkingCharacterQuality === "high"
          ? "FLUX 2 Max character images plus Pruna P-Video Avatar 720p."
          : "FLUX 2 Max character images plus Pruna P-Video Avatar 1080p.",
      (v2 ? VISUAL_CREDITS_V2 : VISUAL_CREDITS).talking_character[input.talkingCharacterQuality][
        input.durationSeconds
      ],
    );
  }

  const subtotal = lines.reduce((sum, line) => sum + line.credits, 0);
  const minimum = MIN_GENERATION_CREDITS[input.durationSeconds];
  if (subtotal < minimum) {
    lines.push({
      key: "processing_minimum",
      label: "Minimum processing charge",
      detail: `${input.durationSeconds}s generation minimum, including rendering and job processing.`,
      credits: minimum - subtotal,
    });
  }
  return { total: Math.max(subtotal, minimum), lines, rateVersion: v2 ? CREDIT_RATE_VERSION_V2 : CREDIT_RATE_VERSION };
}

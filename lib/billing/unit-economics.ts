import type { CreditEstimateInput } from "./credits";

/** Planning assumptions, NOT measured costs or live provider quotes.
 * Sources and limitations are recorded in docs/billing.md. No network calls. */
export const COST_SCENARIOS = {
  baseline: {
    imageMegapixels: 1,
    narrationCharactersPerMinute: 1000,
    scriptAndDirectionPerMinute: 0.02,
    renderStorageQueuePerMinute: 0.12,
    extraPaidWorkFraction: 0.20,
    paymentFeeFraction: 0.045,
    paymentFeeFixed: 0.40,
    presenterDurationMultiplier: 1,
  },
  stress: {
    imageMegapixels: 2,
    narrationCharactersPerMinute: 1600,
    scriptAndDirectionPerMinute: 0.04,
    renderStorageQueuePerMinute: 0.30,
    extraPaidWorkFraction: 0.50,
    paymentFeeFraction: 0.06,
    paymentFeeFixed: 0.50,
    presenterDurationMultiplier: 1.2,
  },
} as const;

export type CostScenario = keyof typeof COST_SCENARIOS;

export function estimateServiceCost(input: CreditEstimateInput, sceneCount: number, scenario: CostScenario) {
  const assumptions = COST_SCENARIOS[scenario];
  const minutes = input.durationSeconds / 60;
  const proImage = 0.03 + (assumptions.imageMegapixels - 1) * 0.015;
  const maxImage = 0.07 + (assumptions.imageMegapixels - 1) * 0.03;
  let visuals = 0;
  if (input.family === "ai_film") {
    visuals = aiFilmVisuals(input, sceneCount, proImage, maxImage);
  } else if (input.pipelineVersion === 2) {
    visuals = v2Visuals(input, sceneCount, assumptions, proImage, maxImage);
  } else if (input.family === "faceless") {
    if (input.videoType === "moving") {
      visuals = sceneCount * (input.imageQuality === "ultra_high" ? maxImage : input.imageQuality === "high" ? proImage : 0.003);
    } else if (input.videoType === "full_ai") {
      const ultra = input.fullAiQuality === "ultra_high";
      const generatedSeconds = sceneCount * Math.max(1, Math.min(10, Math.round(input.durationSeconds / sceneCount)));
      visuals = sceneCount * (ultra ? maxImage : proImage) + generatedSeconds * (ultra ? 0.04 : 0.02);
    }
  } else if (input.family === "avatar" || input.family === "talking_character") {
    const ultra = input.family === "avatar" ? input.avatarQuality === "ultra_high" : input.talkingCharacterQuality === "ultra_high";
    visuals = input.durationSeconds * assumptions.presenterDurationMultiplier * (ultra ? 0.045 : 0.025);
    // Conservative common allowance: native character speech uses per-scene
    // images; manual speech uses one image but can synthesize speech twice.
    if (input.family === "talking_character") visuals += sceneCount * maxImage;
  }
  // v1 3D synthesizes speech per scene and again for manual voice; v2 is one take.
  const voiceMultiplier = input.family === "talking_character" && input.pipelineVersion !== 2 ? 2 : 1;
  // $0.10/1K chars budgets for expressive v3, even when Turbo is cheaper.
  // AI Film has no narration or music: its sound comes from the video model.
  const narrated = input.family !== "ai_film";
  const voice = narrated && input.hasVoiceover ? minutes * assumptions.narrationCharactersPerMinute / 1000 * 0.10 * voiceMultiplier : 0;
  // The pipeline transcribes narration even when captions are disabled.
  const transcription = (narrated && input.hasVoiceover) || (!narrated && input.hasCaptions) ? minutes * 0.22 / 60 : 0;
  // A v2 library track is played as-is: no composition cost.
  const music = narrated && input.hasMusic && !(input.pipelineVersion === 2 && input.musicSource === "library") ? minutes * 0.15 : 0;
  const script = minutes * assumptions.scriptAndDirectionPerMinute;
  const infrastructure = minutes * assumptions.renderStorageQueuePerMinute;
  const renderLicense = 0.01; // Monthly minimum is a separate fixed-overhead floor.
  const direct = visuals + voice + transcription + music + script + infrastructure + renderLicense;
  return { visuals, voice, transcription, music, script, infrastructure, renderLicense,
    direct, budgeted: direct * (1 + assumptions.extraPaidWorkFraction) };
}

/** Pruna v2 rates (docs.api.pruna.ai, cost mode), USD per returned second. */
const V2_RATES = {
  proClip: { high: 0.025, ultra_high: 0.045 },
  proAvatar: { high: 0.04, ultra_high: 0.06 },
  referenceImage: 0.005,
  /** Pro clips are whole seconds, at least 5s, sized to the window + 0.75s. */
  clipMarginSeconds: 1.25,
  /** Natural duration may run up to 7s past the selected tier. */
  overrunSeconds: 7,
} as const;

function v2Visuals(
  input: CreditEstimateInput,
  sceneCount: number,
  assumptions: (typeof COST_SCENARIOS)[CostScenario],
  proImage: number,
  maxImage: number,
): number {
  const seconds = input.durationSeconds + V2_RATES.overrunSeconds;
  if (input.family === "faceless") {
    if (input.videoType === "moving") {
      return sceneCount * (input.imageQuality === "ultra_high" ? maxImage : input.imageQuality === "high" ? proImage : 0.003);
    }
    if (input.videoType === "full_ai") {
      const ultra = input.fullAiQuality === "ultra_high";
      const clipSeconds = seconds + sceneCount * V2_RATES.clipMarginSeconds;
      // Scene images + one character sheet + up to 3 reference images per clip.
      return (sceneCount + 1) * (ultra ? maxImage : proImage)
        + clipSeconds * (ultra ? V2_RATES.proClip.ultra_high : V2_RATES.proClip.high)
        + sceneCount * 3 * V2_RATES.referenceImage;
    }
    return 0;
  }
  if (input.family === "avatar" || input.family === "talking_character") {
    const ultra = input.family === "avatar" ? input.avatarQuality === "ultra_high" : input.talkingCharacterQuality === "ultra_high";
    // One continuous take; 3D adds one character image.
    return seconds * assumptions.presenterDurationMultiplier * (ultra ? V2_RATES.proAvatar.ultra_high : V2_RATES.proAvatar.high)
      + (input.family === "talking_character" ? maxImage : 0);
  }
  return 0;
}

/**
 * AI Film: one keyframe per shot, whole-second Pro clips (~0.3s longer than
 * planned), up to 3 references + the first frame per shot, and a 20% dialogue
 * re-roll allowance. Ultra = FLUX 2 Max frames + 1080p upscale.
 */
function aiFilmVisuals(
  input: Extract<CreditEstimateInput, { family: "ai_film" }>,
  shotCount: number,
  proImage: number,
  maxImage: number,
): number {
  const ultra = input.aiFilmQuality === "ultra_high";
  const clipSeconds = input.durationSeconds + shotCount * 0.3;
  const clips = clipSeconds * (ultra ? V2_RATES.proClip.ultra_high : V2_RATES.proClip.high) * 1.2;
  return shotCount * (ultra ? maxImage : proImage) + clips + shotCount * 4 * V2_RATES.referenceImage;
}

export function estimateContribution(input: {
  credits: number;
  monthlyAllowance: number;
  monthlyPrice: number;
  annualMonthlyPrice: number;
  interval: "monthly" | "yearly";
  serviceCost: number;
  scenario: CostScenario;
}) {
  const a = COST_SCENARIOS[input.scenario];
  const monthlyRevenue = input.interval === "monthly" ? input.monthlyPrice : input.annualMonthlyPrice;
  const monthlyFees = monthlyRevenue * a.paymentFeeFraction + a.paymentFeeFixed / (input.interval === "yearly" ? 12 : 1);
  const revenue = monthlyRevenue * input.credits / input.monthlyAllowance;
  const fees = monthlyFees * input.credits / input.monthlyAllowance;
  const contribution = revenue - fees - input.serviceCost;
  const netRevenuePerCredit = (monthlyRevenue - monthlyFees) / input.monthlyAllowance;
  return { revenue, fees, contribution, margin: contribution / revenue,
    // Target is margin on gross revenue after modeled fees and service costs.
    creditsFor70Percent: Math.ceil(input.serviceCost / ((monthlyRevenue * 0.30 - monthlyFees) / input.monthlyAllowance)),
    breakEvenCredits: Math.ceil(input.serviceCost / netRevenuePerCredit) };
}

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
  if (input.family === "faceless") {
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
  const voiceMultiplier = input.family === "talking_character" ? 2 : 1;
  // $0.10/1K chars budgets for expressive v3, even when Turbo is cheaper.
  const voice = input.hasVoiceover ? minutes * assumptions.narrationCharactersPerMinute / 1000 * 0.10 * voiceMultiplier : 0;
  // The pipeline transcribes narration even when captions are disabled.
  const transcription = input.hasVoiceover ? minutes * 0.22 / 60 : 0;
  const music = input.hasMusic ? minutes * 0.15 : 0;
  const script = minutes * assumptions.scriptAndDirectionPerMinute;
  const infrastructure = minutes * assumptions.renderStorageQueuePerMinute;
  const renderLicense = 0.01; // Monthly minimum is a separate fixed-overhead floor.
  const direct = visuals + voice + transcription + music + script + infrastructure + renderLicense;
  return { visuals, voice, transcription, music, script, infrastructure, renderLicense,
    direct, budgeted: direct * (1 + assumptions.extraPaidWorkFraction) };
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

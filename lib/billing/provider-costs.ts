import {
  ELEVENLABS_PRICE,
  PRO_REFERENCE_IMAGE_PRICE,
  PRO_REFERENCE_IMAGE_PRICE_SPEED,
  IMAGE_PRICE,
  PROVIDER_PRICE_VERSION,
  RENDER_ALLOWANCE,
  ttsPricePer1k,
  VIDEO_PRICE_PER_SECOND,
} from "./provider-prices";

export type ProviderCostLine = {
  key: "video" | "image" | "reference_images" | "voice" | "transcription" | "music" | "render";
  model: string;
  quantity: number;
  unit: "second" | "image" | "1k_chars" | "minute" | "render";
  unitPrice: number;
  costUsd: number;
  /** True when the price is an allowance or proxy, not a published rate. */
  estimated: boolean;
};

export type ProviderCostReport = {
  rateVersion: string;
  totalUsd: number;
  lines: ProviderCostLine[];
  /** Models seen with no price on file (cost counted as 0). */
  unpricedModels: string[];
};

export type ProviderCostInput = {
  /** One entry per generated (paid) clip; stock clips are free and omitted. */
  videoClips: Array<{ modelId: string; resolution: string; billedSeconds: number }>;
  /** One entry per paid image prediction. */
  images: Array<{ modelId: string; megapixels?: number }>;
  voice: { characters: number; modelId: string | null } | null;
  transcribedSeconds: number;
  musicSeconds: number;
  outputSeconds: number;
  /** Pipeline v2 continuity: total billed reference images across clips (cost mode). */
  referenceImages?: number;
  /** Reference images on clips that ran in speed mode (billed at the speed rate). */
  referenceImagesSpeed?: number;
};

function money(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

/**
 * Measured provider cost of one finished generation. Pure: the caller loads
 * the persisted row (returned clip lengths, image predictions, characters).
 */
export function computeProviderCost(input: ProviderCostInput): ProviderCostReport {
  const lines: ProviderCostLine[] = [];
  const unpriced = new Set<string>();

  const videoGroups = new Map<string, { modelId: string; resolution: string; seconds: number }>();
  for (const clip of input.videoClips) {
    const key = `${clip.modelId}|${clip.resolution}`;
    const group = videoGroups.get(key) ?? { modelId: clip.modelId, resolution: clip.resolution, seconds: 0 };
    // Pruna bills whole returned seconds.
    group.seconds += Math.max(0, Math.ceil(clip.billedSeconds - 1e-6));
    videoGroups.set(key, group);
  }
  for (const group of videoGroups.values()) {
    const unitPrice = VIDEO_PRICE_PER_SECOND[group.modelId]?.[group.resolution];
    if (unitPrice === undefined) unpriced.add(`${group.modelId}@${group.resolution}`);
    lines.push({
      key: "video", model: `${group.modelId}@${group.resolution}`, quantity: group.seconds,
      unit: "second", unitPrice: unitPrice ?? 0, costUsd: money(group.seconds * (unitPrice ?? 0)),
      estimated: unitPrice === undefined,
    });
  }

  const imageGroups = new Map<string, { count: number; cost: number; unitPrice: number }>();
  for (const image of input.images) {
    const price = IMAGE_PRICE[image.modelId];
    if (!price) unpriced.add(image.modelId);
    const unitPrice = price
      ? price.base + Math.max(0, (image.megapixels ?? 1) - 1) * price.perExtraMegapixel
      : 0;
    const group = imageGroups.get(image.modelId) ?? { count: 0, cost: 0, unitPrice };
    group.count += 1;
    group.cost += unitPrice;
    imageGroups.set(image.modelId, group);
  }
  for (const [model, group] of imageGroups) {
    lines.push({
      key: "image", model, quantity: group.count, unit: "image",
      unitPrice: money(group.cost / group.count), costUsd: money(group.cost),
      // FLUX 3 (older videos only) never had a confirmed public price.
      estimated: model === "black-forest-labs/flux-3-image" || !IMAGE_PRICE[model],
    });
  }

  // One line for all reference images, each billed at its clip's mode rate (cost $0.005, speed $0.01).
  const costImages = input.referenceImages ?? 0;
  const speedImages = input.referenceImagesSpeed ?? 0;
  if (costImages + speedImages > 0) {
    const costUsd = costImages * PRO_REFERENCE_IMAGE_PRICE + speedImages * PRO_REFERENCE_IMAGE_PRICE_SPEED;
    lines.push({
      key: "reference_images", model: "prunaai/p-video-2-pro-reference", quantity: costImages + speedImages,
      unit: "image", unitPrice: speedImages ? money(costUsd / (costImages + speedImages)) : PRO_REFERENCE_IMAGE_PRICE,
      costUsd: money(costUsd), estimated: false,
    });
  }

  if (input.voice && input.voice.characters > 0) {
    const unitPrice = ttsPricePer1k(input.voice.modelId);
    const quantity = input.voice.characters / 1000;
    lines.push({
      key: "voice", model: input.voice.modelId ?? "elevenlabs", quantity: money(quantity),
      unit: "1k_chars", unitPrice, costUsd: money(quantity * unitPrice), estimated: false,
    });
  }
  if (input.transcribedSeconds > 0) {
    const minutes = input.transcribedSeconds / 60;
    lines.push({
      key: "transcription", model: "elevenlabs-scribe", quantity: money(minutes), unit: "minute",
      unitPrice: money(ELEVENLABS_PRICE.sttPerHour / 60),
      costUsd: money((input.transcribedSeconds / 3600) * ELEVENLABS_PRICE.sttPerHour), estimated: false,
    });
  }
  if (input.musicSeconds > 0) {
    const minutes = input.musicSeconds / 60;
    lines.push({
      key: "music", model: "elevenlabs-music", quantity: money(minutes), unit: "minute",
      unitPrice: ELEVENLABS_PRICE.musicPerMinute,
      costUsd: money(minutes * ELEVENLABS_PRICE.musicPerMinute), estimated: false,
    });
  }
  if (input.outputSeconds > 0) {
    const minutes = input.outputSeconds / 60;
    lines.push({
      key: "render", model: "lambda+r2+queue", quantity: money(minutes), unit: "minute",
      unitPrice: RENDER_ALLOWANCE.perOutputMinute,
      costUsd: money(minutes * RENDER_ALLOWANCE.perOutputMinute + RENDER_ALLOWANCE.remotionLicensePerRender),
      estimated: true,
    });
  }

  return {
    rateVersion: PROVIDER_PRICE_VERSION,
    totalUsd: money(lines.reduce((sum, line) => sum + line.costUsd, 0)),
    lines,
    unpricedModels: [...unpriced].sort(),
  };
}

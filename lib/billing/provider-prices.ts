/**
 * Provider list prices used to MEASURE what a finished generation cost us.
 * Separate from customer credits (lib/billing/credits.ts) and from the
 * planning scenarios (lib/billing/unit-economics.ts).
 *
 * Sources (checked 2026-10-31; AI Clip models 2026-11-02 from Replicate model pages): Pruna API docs (docs.api.pruna.ai, per second
 * of returned video, whole seconds), Replicate FLUX pricing, ElevenLabs API
 * pricing. Update this table when a provider changes prices; the `rateVersion`
 * is stored with every measurement.
 */
export const PROVIDER_PRICE_VERSION = "2026-11-02";

/** USD per second of returned video, keyed by model then resolution. */
export const VIDEO_PRICE_PER_SECOND: Record<string, Record<string, number>> = {
  "prunaai/p-video": { "720p": 0.02, "1080p": 0.04 },
  "prunaai/p-video-2": { "720p": 0.025, "1080p": 0.05 },
  "prunaai/p-video-avatar": { "720p": 0.025, "1080p": 0.045 },
  // Pipeline v2 models (phases 3-5). mode=cost prices for Pro/reference.
  // "-speed" keys: the schema-fallback mode (Pruna docs: 768p $0.035, +upscale for 1080p).
  // "-quality" keys: AI Film v3 Ultra (Pruna docs: 768p $0.075; 1080p = + upscale $0.02).
  "prunaai/p-video-2-pro": { "480p": 0.01, "768p": 0.025, "1080p": 0.045, "768p-speed": 0.035, "1080p-speed": 0.055, "768p-quality": 0.075, "1080p-quality": 0.095 },
  "prunaai/p-video-2-pro-reference": { "480p": 0.015, "768p": 0.025, "1080p": 0.045, "768p-speed": 0.035, "1080p-speed": 0.055 },
  "prunaai/p-video-2-pro-avatar": { "480p": 0.02, "768p": 0.04, "1080p": 0.06, "2k": 0.08 },
  "prunaai/p-video-upscale": { "720p": 0.01, "1080p": 0.02, "2k": 0.04 },
  // AI Clip lineup (owner-confirmed Replicate prices, 2026-11-02). Text/image
  // input ("no video input" tier); images never change the per-second price.
  "bytedance/seedance-2.0": { "480p": 0.08, "720p": 0.18, "1080p": 0.45 },
  "bytedance/seedance-2.0-fast": { "480p": 0.07, "720p": 0.15 },
  "kwaivgi/kling-v4.0": { "720p": 0.157, "1080p": 0.235 },
  "alibaba/wan-3": { "480p": 0.025, "720p": 0.05, "1080p": 0.1 },
  "xai/grok-imagine-video": { "480p": 0.05, "720p": 0.05 },
};

/** p-video-2-pro-reference, cost mode: USD per reference image (first/last frames count). */
export const PRO_REFERENCE_IMAGE_PRICE = 0.005;
/** p-video-2-pro-reference, speed mode: USD per reference image (Pruna docs). */
export const PRO_REFERENCE_IMAGE_PRICE_SPEED = 0.01;

/** USD per image at ~1MP; `perExtraMegapixel` applies above 1MP. */
export const IMAGE_PRICE: Record<string, { base: number; perExtraMegapixel: number }> = {
  "black-forest-labs/flux-schnell": { base: 0.003, perExtraMegapixel: 0 },
  "black-forest-labs/flux-dev": { base: 0.025, perExtraMegapixel: 0 },
  "black-forest-labs/flux-2-pro": { base: 0.03, perExtraMegapixel: 0.015 },
  "black-forest-labs/flux-2-max": { base: 0.07, perExtraMegapixel: 0.03 },
  // No longer generated (removed 2026-11-22). Kept only so cost reports for
  // videos made before then still price their FLUX 3 images.
  "black-forest-labs/flux-3-image": { base: 0.1, perExtraMegapixel: 0 },
};

export const ELEVENLABS_PRICE = {
  /** USD per 1,000 characters. */
  expressiveTtsPer1k: 0.1,
  fastTtsPer1k: 0.05,
  /** USD per hour of transcribed audio (Scribe). */
  sttPerHour: 0.22,
  /** USD per minute of generated music. */
  musicPerMinute: 0.15,
} as const;

const FAST_TTS_MODELS = new Set(["eleven_turbo_v2_5", "eleven_flash_v2_5"]);

export function ttsPricePer1k(modelId: string | null | undefined): number {
  return modelId && FAST_TTS_MODELS.has(modelId)
    ? ELEVENLABS_PRICE.fastTtsPer1k
    : ELEVENLABS_PRICE.expressiveTtsPer1k;
}

/**
 * Render, storage and queue allowance per output minute (AWS Lambda +
 * Cloudflare R2/Workers + Inngest), plus the Remotion per-render licence.
 * An allowance, not a measured invoice.
 */
export const RENDER_ALLOWANCE = {
  perOutputMinute: 0.12,
  remotionLicensePerRender: 0.01,
} as const;

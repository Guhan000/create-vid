/**
 * Logical models and their routes, cheapest first (docs/studio/provider-apis.md).
 * Route order is the order the runner tries. Prices are USD and were pasted
 * or confirmed by the owner (2026-12-04/05). `estimateProvider` is the
 * route credits are priced from (Atlas, the primary; Loopling only adds margin).
 */
import {
  ProviderRequestError,
  type Aspect,
  type ImageModelId,
  type ImageRequest,
  type ProviderId,
  type Route,
  type VideoMode,
  type VideoModelId,
  type VideoRequest,
} from "./types";

export type VideoModel = {
  id: VideoModelId;
  label: string;
  minSeconds: number;
  maxSeconds: number;
  resolutions: string[];
  defaultResolution: string;
  modes: VideoMode[];
  refs: { images: number; videos: number; audios: number };
  /** Shapes the model generates; others are generated close and cropped by Remotion. */
  aspects: Aspect[];
  routes: Route[];
  estimateProvider: Route["provider"];
};

export type ImageModel = {
  id: ImageModelId;
  label: string;
  maxImages: number;
  /** Takes input images (edit) or only a prompt. */
  edit: boolean;
  routes: Route[];
  estimateProvider: Route["provider"];
};

const SEEDANCE_ASPECTS: Aspect[] = ["16:9", "4:3", "1:1", "3:4", "9:16", "21:9"];

export const VIDEO_MODELS: Record<VideoModelId, VideoModel> = {
  "seedance-2.5-flash": {
    id: "seedance-2.5-flash",
    label: "Seedance 2.5 Flash",
    minSeconds: 4,
    maxSeconds: 30,
    resolutions: ["480p", "720p"],
    defaultResolution: "720p",
    modes: ["text", "frame", "refs"],
    refs: { images: 10, videos: 5, audios: 5 },
    aspects: SEEDANCE_ASPECTS,
    routes: [
      {
        provider: "loopling",
        ids: { text: "seedance-2.5-flash", frame: "seedance-2.5-flash", refs: "seedance-2.5-flash" },
        price: { "480p": 0.0578, "720p": 0.13 },
      },
      {
        provider: "atlas",
        ids: {
          text: "bytedance/seedance-2.5-flash/text-to-video",
          frame: "bytedance/seedance-2.5-flash/image-to-video",
          refs: "bytedance/seedance-2.5-flash/reference-to-video",
        },
        price: { "480p": 0.0787, "720p": 0.1693 },
      },
    ],
    estimateProvider: "atlas",
  },
  "seedance-2.0-fast": {
    id: "seedance-2.0-fast",
    label: "Seedance 2.0 Fast",
    minSeconds: 4,
    maxSeconds: 15,
    resolutions: ["480p", "720p"],
    defaultResolution: "720p",
    modes: ["text", "frame", "refs"],
    refs: { images: 9, videos: 3, audios: 3 },
    aspects: SEEDANCE_ASPECTS,
    routes: [
      {
        provider: "loopling",
        ids: { text: "seedance-2.0-fast", frame: "seedance-2.0-fast", refs: "seedance-2.0-fast" },
        price: { "480p": 0.0483, "720p": 0.104 },
      },
      {
        provider: "atlas",
        ids: {
          text: "bytedance/seedance-2.0-fast/text-to-video",
          frame: "bytedance/seedance-2.0-fast/image-to-video",
          refs: "bytedance/seedance-2.0-fast/reference-to-video",
        },
        price: { "480p": 0.072, "720p": 0.1548 },
      },
    ],
    estimateProvider: "atlas",
  },
  "magi-2": {
    id: "magi-2",
    label: "MAGI-2",
    // Atlas takes 5–30 s (Loopling 4–30): the model range is what both take.
    minSeconds: 5,
    maxSeconds: 30,
    resolutions: ["1080p"],
    defaultResolution: "1080p",
    modes: ["text", "frame", "refs"],
    refs: { images: 10, videos: 5, audios: 5 },
    aspects: ["16:9", "9:16", "21:9", "4:3", "3:4", "1:1"],
    routes: [
      {
        provider: "loopling",
        ids: { text: "magi-2", frame: "magi-2", refs: "magi-2" },
        price: { "1080p": 0.0688 },
        // Loopling's MAGI-2 takes no reference clips.
        refLimits: { images: 10, videos: 0, audios: 5 },
      },
      {
        provider: "atlas",
        ids: {
          text: "sand-ai/magi-2/text-to-video",
          frame: "sand-ai/magi-2/image-to-video",
          refs: "sand-ai/magi-2/reference-to-video",
        },
        price: { "1080p": 0.08 },
      },
    ],
    estimateProvider: "atlas",
  },
  "pruna-p-video-2-pro": {
    id: "pruna-p-video-2-pro",
    label: "Pruna P-Video 2 Pro",
    minSeconds: 5,
    maxSeconds: 15,
    resolutions: ["768p"],
    defaultResolution: "768p",
    // Image-to-video only: the engine always draws a first frame for Good.
    modes: ["frame", "refs"],
    // The reference model takes 9 images, first/last frames included.
    refs: { images: 8, videos: 0, audios: 0 },
    aspects: ["9:16", "16:9", "1:1"],
    routes: [
      {
        provider: "replicate",
        ids: { frame: "prunaai/p-video-2-pro", refs: "prunaai/p-video-2-pro-reference" },
        price: { "768p": 0.025 },
        perRefImageUsd: 0.005,
      },
    ],
    estimateProvider: "replicate",
  },
};

/** Marks a model id the owner hasn't confirmed yet. */
export const CUTOUT_PLACEHOLDER = "to-confirm/";

export const IMAGE_MODELS: Record<ImageModelId, ImageModel> = {
  "nano-banana-2-edit": {
    id: "nano-banana-2-edit",
    label: "Nano Banana 2 Edit",
    maxImages: 14,
    edit: true,
    routes: [{ provider: "atlas", ids: { image: "google/nano-banana-2/edit" }, price: { image: 0.08 } }],
    estimateProvider: "atlas",
  },
  "flux-2-pro-edit": {
    id: "flux-2-pro-edit",
    label: "FLUX.2 Pro Edit",
    maxImages: 8,
    edit: true,
    routes: [{ provider: "atlas", ids: { image: "black-forest-labs/flux-2-pro/edit" }, price: { image: 0.03 } }],
    estimateProvider: "atlas",
  },
  "flux-2-pro": {
    id: "flux-2-pro",
    label: "FLUX.2 Pro",
    maxImages: 0,
    edit: false,
    routes: [{ provider: "atlas", ids: { image: "black-forest-labs/flux-2-pro/text-to-image" }, price: { image: 0.03 } }],
    estimateProvider: "atlas",
  },
  "seedream-4.7-edit": {
    id: "seedream-4.7-edit",
    label: "Seedream 4.7 Edit",
    maxImages: 10,
    edit: true,
    routes: [{ provider: "atlas", ids: { image: "bytedance/seedream-v4.7/edit" }, price: { image: 0.03 } }],
    estimateProvider: "atlas",
  },
  /**
   * Subject cut-out for parallax stills (R2a · A2, D4). The model id and price
   * are placeholders until the owner confirms them: `cutoutReady()` stays
   * false, so live runs draw parallax stills as a push-in and never call it.
   * Mock runs use it at $0.
   */
  "background-removal": {
    id: "background-removal",
    label: "Background removal",
    maxImages: 1,
    edit: true,
    routes: [{ provider: "replicate", ids: { image: `${CUTOUT_PLACEHOLDER}background-removal` }, price: { image: 0.005 } }],
    estimateProvider: "replicate",
  },
  "flux-schnell": {
    id: "flux-schnell",
    label: "FLUX Schnell",
    maxImages: 0,
    edit: false,
    routes: [{ provider: "atlas", ids: { image: "black-forest-labs/flux-schnell" }, price: { image: 0.003 } }],
    estimateProvider: "atlas",
  },
};

/** Owner picks (2026-12-05): which image model does which job. */
export const IMAGE_ROLES = {
  /** Cast references from a photo, and every full-body image (made from the headshot). */
  castSheet: "nano-banana-2-edit",
  /** A headshot with no photo to start from (Nano Banana 2 on Atlas only edits). */
  castText: "flux-2-pro",
  /** A first frame with cast references attached. */
  firstFrame: "flux-2-pro-edit",
  /** A first frame with no one from the cast in it. */
  frameText: "flux-2-pro",
  storyboard: "flux-schnell",
  /** The subject cut out of a still, for parallax (D4: mock-only until confirmed). */
  cutout: "background-removal",
} as const satisfies Record<string, ImageModelId>;

/** The cut-out model has a confirmed id (not the placeholder), so live runs may use it. */
export function cutoutReady(): boolean {
  return IMAGE_MODELS[IMAGE_ROLES.cutout].routes.every((r) => !r.ids.image?.startsWith(CUTOUT_PLACEHOLDER));
}

const ratio = (a: Aspect) => {
  const [w, h] = a.split(":").map(Number);
  return w / h;
};

/**
 * The shape to generate for a wanted output shape: the same one when the
 * model has it, otherwise the native shape that loses the least when
 * Remotion crops to fill (4:5 → 3:4 on Seedance).
 */
export function generationAspect(aspects: readonly Aspect[], wanted: Aspect): Aspect {
  if (aspects.includes(wanted)) return wanted;
  const want = ratio(wanted);
  let best = aspects[0];
  let bestKept = 0;
  for (const a of aspects) {
    const r = ratio(a);
    const kept = Math.min(r, want) / Math.max(r, want);
    if (kept > bestKept) [best, bestKept] = [a, kept];
  }
  return best;
}

/** Output pixel size for image models ("W*H"; FLUX caps each side at 2048). */
export function imageSize(aspect: Aspect, thumbnail = false): { width: number; height: number } {
  const sizes: Record<Aspect, [number, number]> = {
    "9:16": [1088, 1920],
    "16:9": [1920, 1088],
    "1:1": [1440, 1440],
    "4:5": [1536, 1920],
    "3:4": [1440, 1920],
    "4:3": [1920, 1440],
    "21:9": [2016, 864],
  };
  const [w, h] = sizes[aspect];
  // Thumbnails: half size, still a multiple of 16.
  return thumbnail ? { width: Math.round(w / 32) * 16, height: Math.round(h / 32) * 16 } : { width: w, height: h };
}

const isHttps = (url: string) => /^https:\/\/[^\s]+$/.test(url);

/** Refuses a request no provider could run, before any call. */
export function validateRequest(request: VideoRequest | ImageRequest): void {
  if (!request.prompt.trim() && request.kind === "image") throw new ProviderRequestError("An image needs a prompt.");
  if (request.kind === "image") {
    const model = IMAGE_MODELS[request.model];
    if (!model) throw new ProviderRequestError(`Unknown image model ${request.model}.`);
    const images = request.images ?? [];
    if (model.edit && images.length === 0) throw new ProviderRequestError(`${model.label} needs at least one input image.`);
    if (images.length > model.maxImages) throw new ProviderRequestError(`${model.label} takes at most ${model.maxImages} images.`);
    if (images.some((u) => !isHttps(u))) throw new ProviderRequestError("Input images must be public HTTPS URLs.");
    return;
  }
  const model = VIDEO_MODELS[request.model];
  if (!model) throw new ProviderRequestError(`Unknown video model ${request.model}.`);
  if (!model.modes.includes(request.mode)) throw new ProviderRequestError(`${model.label} has no ${request.mode} mode.`);
  if (!Number.isInteger(request.seconds) || request.seconds < model.minSeconds || request.seconds > model.maxSeconds) {
    throw new ProviderRequestError(`${model.label} takes ${model.minSeconds}–${model.maxSeconds} whole seconds.`);
  }
  if (!model.resolutions.includes(request.resolution)) {
    throw new ProviderRequestError(`${model.label} has no ${request.resolution} (has ${model.resolutions.join(", ")}).`);
  }
  if (request.mode === "text" && !request.prompt.trim()) throw new ProviderRequestError("Text to video needs a prompt.");
  if (request.mode === "frame" && !request.firstFrameUrl) throw new ProviderRequestError("Frame mode needs a first frame.");
  const images = request.refImages ?? [];
  const videos = request.refVideos ?? [];
  const audios = request.refAudios ?? [];
  if (request.mode === "refs" && images.length + videos.length === 0) {
    throw new ProviderRequestError("Reference mode needs at least one reference image or clip.");
  }
  if (images.length > model.refs.images || videos.length > model.refs.videos || audios.length > model.refs.audios) {
    throw new ProviderRequestError(
      `${model.label} takes at most ${model.refs.images} images, ${model.refs.videos} clips and ${model.refs.audios} audio references.`,
    );
  }
  const urls = [request.firstFrameUrl, request.lastFrameUrl, ...images, ...videos, ...audios].filter(Boolean) as string[];
  if (urls.some((u) => !isHttps(u))) throw new ProviderRequestError("Frames and references must be public HTTPS URLs.");
}

/** The route fits this request (mode exists, references within its limits). */
export function routeFits(route: Route, request: VideoRequest | ImageRequest): boolean {
  if (request.kind === "image") return Boolean(route.ids.image);
  if (!route.ids[request.mode]) return false;
  if (!(request.resolution in route.price)) return false;
  const limits = route.refLimits;
  if (!limits) return true;
  return (
    (request.refImages?.length ?? 0) <= limits.images &&
    (request.refVideos?.length ?? 0) <= limits.videos &&
    (request.refAudios?.length ?? 0) <= limits.audios
  );
}

export function routesFor(request: VideoRequest | ImageRequest): Route[] {
  const model = request.kind === "image" ? IMAGE_MODELS[request.model] : VIDEO_MODELS[request.model];
  return model.routes.filter((r) => routeFits(r, request));
}

/** USD for one finished job on a route. */
export function jobCostUsd(route: Route, request: VideoRequest | ImageRequest, billedSeconds?: number): number {
  if (request.kind === "image") return route.price.image ?? 0;
  const perSecond = route.price[request.resolution] ?? 0;
  const seconds = billedSeconds && billedSeconds > 0 ? billedSeconds : request.seconds;
  const refs =
    route.perRefImageUsd && request.mode === "refs"
      ? route.perRefImageUsd * ((request.refImages?.length ?? 0) + (request.firstFrameUrl ? 1 : 0) + (request.lastFrameUrl ? 1 : 0))
      : 0;
  return Math.round((perSecond * seconds + refs) * 10_000) / 10_000;
}

/** USD the credit estimate is based on (the primary route's price). */
export function estimateUsd(request: VideoRequest | ImageRequest): number {
  const model = request.kind === "image" ? IMAGE_MODELS[request.model] : VIDEO_MODELS[request.model];
  const route = model.routes.find((r) => r.provider === model.estimateProvider) ?? model.routes[0];
  return jobCostUsd(route, request);
}

export function routeModelId(route: Route, request: VideoRequest | ImageRequest): string {
  const id = request.kind === "image" ? route.ids.image : route.ids[request.mode];
  if (!id) throw new ProviderRequestError(`Route ${route.provider} has no model for this request.`);
  return id;
}

export function isProvider(value: string): value is ProviderId {
  return value === "loopling" || value === "atlas" || value === "replicate" || value === "mock";
}

/**
 * Studio provider layer (R1a · A1): one way to run a video or image model on
 * any provider. Plan: docs/studio/r1a-engine-plan.md §4; provider facts:
 * docs/studio/provider-apis.md. Pure and Worker-safe: no process.env, no
 * Node APIs; keys and fetch are passed in.
 */

export type ProviderId = "loopling" | "atlas" | "replicate" | "mock";

export type VideoModelId = "seedance-2.5-flash" | "seedance-2.0-fast" | "magi-2" | "pruna-p-video-2-pro";
export type ImageModelId = "nano-banana-2-edit" | "flux-2-pro-edit" | "flux-2-pro" | "seedream-4.7-edit" | "flux-schnell" | "background-removal";

/** text: prompt only · frame: first (and last) frame · refs: reference images/clips/audio. */
export type VideoMode = "text" | "frame" | "refs";

/** Output shapes Studio offers, plus the ones models generate natively. */
export type Aspect = "9:16" | "16:9" | "1:1" | "4:5" | "3:4" | "4:3" | "21:9";

export type VideoRequest = {
  kind: "video";
  model: VideoModelId;
  mode: VideoMode;
  /**
   * May cite references neutrally as {{image:1}}, {{video:1}}, {{audio:1}};
   * each adapter rewrites them to its provider's syntax.
   */
  prompt: string;
  /** Whole seconds. */
  seconds: number;
  resolution: string;
  /** The shape the user wants; the model may generate a close native shape (see generationAspect). */
  aspect: Aspect;
  firstFrameUrl?: string;
  lastFrameUrl?: string;
  refImages?: string[];
  refVideos?: string[];
  refAudios?: string[];
  /** Native audio (default true). MAGI-2 always has audio. */
  audio?: boolean;
  /** A real person or franchise character: never sent to a provider whose terms forbid it. */
  sensitive?: boolean;
  /** Stable key for a seed where the route takes one. */
  seedKey?: string;
};

export type ImageRequest = {
  kind: "image";
  model: ImageModelId;
  prompt: string;
  aspect: Aspect;
  /** Input images for edit models (cast sheets, references). */
  images?: string[];
  /** Smaller output (storyboard thumbnails). */
  thumbnail?: boolean;
  sensitive?: boolean;
  seedKey?: string;
};

export type MediaRequest = VideoRequest | ImageRequest;

/** One way to run a logical model on one provider. */
export type Route = {
  provider: ProviderId;
  /** Provider model id per mode (video) or under "image". */
  ids: Partial<Record<VideoMode | "image", string>>;
  /** USD per second by resolution (video), or per image under "image". */
  price: Record<string, number>;
  /** Most references this route takes, if fewer than the model's. */
  refLimits?: { images: number; videos: number; audios: number };
  /** Provider's own extra charge per reference image (Pruna reference model). */
  perRefImageUsd?: number;
};

/** Submit outcome. `not_accepted` = definitely nothing started, nothing billed. */
export type SubmitResult =
  | { kind: "accepted"; externalId: string }
  | {
      kind: "not_accepted";
      reason: "busy" | "unavailable" | "config" | "invalid" | "refused";
      message: string;
      retryAfterS?: number;
    }
  /** The request may or may not have started (network drop, 5xx after sending). */
  | { kind: "ambiguous"; message: string };

export type StatusResult =
  | { kind: "running"; progress?: number }
  | { kind: "succeeded"; url: string; billedSeconds?: number }
  | { kind: "failed"; reason: "refused" | "transient" | "unknown"; message: string };

export interface ProviderAdapter {
  readonly id: ProviderId;
  /** Re-sending an interrupted submit with the same key cannot start a second job. */
  readonly idempotent: boolean;
  /** A running job can be stopped, so a fallback can't bill twice. */
  readonly canCancel: boolean;
  /** How long the provider keeps the output file. */
  readonly outputTtlMs: number;
  /** A refusal here may pass on another provider (the provider's own rules are stricter than the model's). */
  readonly refusalFallback: boolean;
  /** Its terms allow real people and franchise characters. */
  readonly allowsSensitive: boolean;
  submit(route: Route, request: MediaRequest, opts: { idempotencyKey: string }): Promise<SubmitResult>;
  status(route: Route, request: MediaRequest, externalId: string): Promise<StatusResult>;
  cancel?(externalId: string): Promise<boolean>;
  /** A fresh download URL when the first one expired (Loopling's 15-minute links). */
  freshUrl?(externalId: string): Promise<string | null>;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** A request we refuse before calling anyone (our bug or bad input, not a provider problem). */
export class ProviderRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderRequestError";
  }
}

/**
 * Loopling adapter (docs/studio/provider-apis.md §3). Submits are idempotent
 * (Idempotency-Key), download links last 15 minutes (`/content` gives a fresh
 * one), clips are kept 7 days. Loopling documents no moderation code, and its
 * terms are stricter than the models' (real faces need consent), so a
 * refusal here falls back to Atlas, which reports moderation exactly.
 */
import { generationAspect, routeModelId, VIDEO_MODELS } from "../catalog";
import type { FetchLike, ProviderAdapter, Route, StatusResult, SubmitResult, VideoRequest } from "../types";
import { ProviderRequestError } from "../types";
import { citeRefs, obj, readJson, retryAfter, seedFrom, sendSubmit, str } from "./shared";

export const LOOPLING_BASE_URL = "https://loopling.ai/v1";

/** Loopling takes a seed except on Seedance 2.5 Flash and MAGI-2. */
const SEEDED = new Set(["seedance-2.0-fast"]);

export function looplingBody(route: Route, request: VideoRequest): Record<string, unknown> {
  const model = VIDEO_MODELS[request.model];
  const magi = request.model === "magi-2";
  const frame =
    request.mode !== "frame"
      ? {}
      : magi
        ? // MAGI-2 here has no first-frame field: the frame goes in as a reference.
          { reference_image_urls: [request.firstFrameUrl, request.lastFrameUrl].filter(Boolean) }
        : { first_frame_url: request.firstFrameUrl, ...(request.lastFrameUrl ? { last_frame_url: request.lastFrameUrl } : {}) };
  const refs =
    request.mode !== "refs"
      ? {}
      : {
          ...(request.refImages?.length ? { reference_image_urls: request.refImages } : {}),
          ...(request.refVideos?.length ? { reference_video_urls: request.refVideos } : {}),
          ...(request.refAudios?.length ? { reference_audio_urls: request.refAudios } : {}),
        };
  return {
    model: routeModelId(route, request),
    prompt: citeRefs(request.prompt, "plain"),
    aspect_ratio: request.mode === "frame" && !magi ? "adaptive" : generationAspect(model.aspects, request.aspect),
    resolution: request.resolution,
    duration: request.seconds,
    // MAGI-2 always has sound and refuses generate_audio:false.
    ...(magi ? {} : { generate_audio: request.audio ?? true }),
    ...(SEEDED.has(request.model) && request.seedKey ? { seed: seedFrom(request.seedKey) } : {}),
    ...frame,
    ...refs,
  };
}

export function looplingStatus(json: Record<string, unknown>): StatusResult {
  const status = String(json.status ?? "");
  if (status === "succeeded") {
    const video = obj(json.video);
    const url = str(video.url);
    const seconds = Number(video.duration_seconds);
    return url
      ? { kind: "succeeded", url, ...(Number.isFinite(seconds) && seconds > 0 ? { billedSeconds: seconds } : {}) }
      : { kind: "failed", reason: "unknown", message: "Loopling finished without a video URL." };
  }
  if (status === "failed" || status === "cancelled") {
    const error = obj(json.error);
    const code = str(error.code) ?? status;
    const message = `${code}: ${str(error.message) ?? "Loopling job ended without a video"}`;
    return { kind: "failed", reason: code === "provider_rejected" ? "refused" : "transient", message };
  }
  return { kind: "running", ...(typeof json.progress === "number" ? { progress: json.progress } : {}) };
}

export function looplingAdapter(config: { apiKey: string; fetch?: FetchLike; baseUrl?: string }): ProviderAdapter {
  const fetchImpl: FetchLike = config.fetch ?? ((input, init) => fetch(input, init));
  const base = (config.baseUrl ?? LOOPLING_BASE_URL).replace(/\/$/, "");
  const auth = { Authorization: `Bearer ${config.apiKey}` };

  return {
    id: "loopling",
    idempotent: true,
    canCancel: true,
    outputTtlMs: 7 * 24 * 3600_000,
    refusalFallback: true,
    // Terms: no real person's face without consent.
    allowsSensitive: false,

    async submit(route, request, { idempotencyKey }): Promise<SubmitResult> {
      if (request.kind !== "video") throw new ProviderRequestError("Loopling runs video only.");
      const sent = await sendSubmit(fetchImpl, `${base}/video/generations`, {
        method: "POST",
        headers: { ...auth, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
        body: JSON.stringify(looplingBody(route, request)),
      });
      if ("result" in sent) return sent.result;
      const { res } = sent;
      const json = await readJson(res);
      const error = obj(json.error);
      const code = str(error.code) ?? `http_${res.status}`;
      const message = `${code}: ${str(error.message) ?? `Loopling HTTP ${res.status}`}`;
      if (res.ok) {
        const id = str(json.id);
        return id ? { kind: "accepted", externalId: id } : { kind: "ambiguous", message: "Loopling accepted the request but returned no id." };
      }
      switch (res.status) {
        case 429:
          return { kind: "not_accepted", reason: "busy", message, retryAfterS: retryAfter(res.headers) };
        case 503:
          return { kind: "not_accepted", reason: "busy", message, retryAfterS: retryAfter(res.headers) };
        // "The provider refused the request. Not charged."
        case 502:
          return { kind: "not_accepted", reason: "refused", message };
        case 401:
        case 403:
        case 404:
          return { kind: "not_accepted", reason: "config", message };
        case 402:
          return { kind: "not_accepted", reason: "unavailable", message };
      }
      if (res.status >= 400 && res.status < 500) return { kind: "not_accepted", reason: "invalid", message };
      // 500: may have been created; the same Idempotency-Key replays it safely.
      return { kind: "ambiguous", message };
    },

    async status(_route, _request, externalId): Promise<StatusResult> {
      let res: Response;
      try {
        res = await fetchImpl(`${base}/video/generations/${encodeURIComponent(externalId)}`, { headers: auth });
      } catch {
        return { kind: "running" };
      }
      if (res.status === 404) return { kind: "failed", reason: "unknown", message: "Loopling does not know this job." };
      if (!res.ok) return { kind: "running" };
      return looplingStatus(await readJson(res));
    },

    async cancel(externalId): Promise<boolean> {
      try {
        const res = await fetchImpl(`${base}/video/generations/${encodeURIComponent(externalId)}/cancel`, { method: "POST", headers: auth });
        return res.ok;
      } catch {
        return false;
      }
    },

    async freshUrl(externalId): Promise<string | null> {
      try {
        const res = await fetchImpl(`${base}/video/generations/${encodeURIComponent(externalId)}/content`, { headers: auth, redirect: "manual" });
        return res.headers.get("location");
      } catch {
        return null;
      }
    },
  };
}

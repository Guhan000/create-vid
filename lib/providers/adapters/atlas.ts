/**
 * Atlas Cloud adapter (docs/studio/provider-apis.md §1). Atlas has no cancel
 * endpoint and no idempotency key, so an interrupted or 5xx submit is
 * "ambiguous" and is never re-sent; a refusal is error_code 1039.
 */
import { isContentModerationMessage } from "@/lib/video-workflow/errors";
import { generationAspect, imageSize, routeModelId, VIDEO_MODELS } from "../catalog";
import { ProviderRequestError, type FetchLike, type ImageRequest, type MediaRequest, type ProviderAdapter, type Route, type StatusResult, type SubmitResult, type VideoRequest } from "../types";
import { citeRefs, obj, readJson, retryAfter, seedFrom, sendSubmit, str } from "./shared";

export const ATLAS_BASE_URL = "https://api.atlascloud.ai";
/** Atlas: "input was rejected by content moderation". */
export const ATLAS_MODERATION_CODE = 1039;

export function atlasVideoBody(route: Route, request: VideoRequest): Record<string, unknown> {
  const model = VIDEO_MODELS[request.model];
  const id = routeModelId(route, request);
  const shape = generationAspect(model.aspects, request.aspect);
  const refs = {
    ...(request.refImages?.length ? { reference_images: request.refImages } : {}),
    ...(request.refVideos?.length ? { reference_videos: request.refVideos } : {}),
    ...(request.refAudios?.length ? { reference_audios: request.refAudios } : {}),
  };
  const frame = {
    image: request.firstFrameUrl,
    ...(request.lastFrameUrl ? { last_image: request.lastFrameUrl } : {}),
  };
  if (request.model === "magi-2") {
    return {
      model: id,
      prompt: citeRefs(request.prompt, "plain"),
      duration: request.seconds,
      ...(request.mode === "frame" ? frame : { aspect_ratio: shape }),
      ...(request.mode === "refs" ? refs : {}),
    };
  }
  // Seedance: 2.5 cites references as @Image1, 2.0 as "image 1". Frame mode
  // takes the first frame's own shape ("adaptive").
  return {
    model: id,
    prompt: citeRefs(request.prompt, request.model === "seedance-2.5-flash" ? "at" : "plain"),
    duration: request.seconds,
    resolution: request.resolution,
    ratio: request.mode === "frame" ? "adaptive" : shape,
    generate_audio: request.audio ?? true,
    watermark: false,
    ...(request.mode === "frame" ? frame : {}),
    ...(request.mode === "refs" ? refs : {}),
  };
}

export function atlasImageBody(route: Route, request: ImageRequest): Record<string, unknown> {
  const id = routeModelId(route, request);
  const { width, height } = imageSize(request.aspect, request.thumbnail);
  const seed = request.seedKey ? { seed: seedFrom(request.seedKey) } : {};
  switch (request.model) {
    case "nano-banana-2-edit":
      return { model: id, prompt: request.prompt, images: request.images, aspect_ratio: request.aspect, resolution: "1k", output_format: "png", ...seed };
    case "flux-2-pro-edit":
      return { model: id, prompt: request.prompt, images: request.images, size: `${width}*${height}`, output_format: "png", ...seed };
    case "flux-2-pro":
      return { model: id, prompt: request.prompt, size: `${width}*${height}`, output_format: "png", ...seed };
    case "seedream-4.7-edit":
      return { model: id, prompt: request.prompt, images: request.images, size: `${width}*${height}` };
    case "flux-schnell":
      return { model: id, prompt: request.prompt, size: `${width}*${height}`, num_images: 1, ...seed };
    case "background-removal":
      // Not an Atlas model (R2a · A2): its route is on Replicate and unconfirmed.
      throw new ProviderRequestError("Background removal has no Atlas route.");
  }
}

/** Atlas wraps results in `data` on some endpoints and not others: read both. */
function prediction(json: Record<string, unknown>): Record<string, unknown> {
  const data = obj(json.data);
  return "status" in data || "id" in data ? data : json;
}

function pickOutput(outputs: unknown, kind: MediaRequest["kind"]): string | undefined {
  const urls = Array.isArray(outputs) ? outputs.filter((u): u is string => typeof u === "string" && u.length > 0) : [];
  if (kind === "image") return urls[0];
  // Seedance may return the video plus a last frame image.
  return urls.find((u) => !/\.(png|jpe?g|webp)(\?|$)/i.test(u)) ?? urls[0];
}

export function atlasStatus(json: Record<string, unknown>, kind: MediaRequest["kind"]): StatusResult {
  const p = prediction(json);
  const status = String(p.status ?? "").toLowerCase();
  const code = Number(p.error_code ?? obj(p.payload).error_code);
  const message = str(p.error) ?? str(json.msg) ?? `Atlas job ${status || "failed"}`;
  if (status === "completed" || status === "succeeded") {
    const url = pickOutput(p.outputs ?? p.output, kind);
    return url ? { kind: "succeeded", url } : { kind: "failed", reason: "unknown", message: "Atlas finished without an output URL." };
  }
  if (status === "failed" || status === "timeout" || status === "error") {
    if (code === ATLAS_MODERATION_CODE || isContentModerationMessage(message)) return { kind: "failed", reason: "refused", message };
    return { kind: "failed", reason: "transient", message };
  }
  // created, queued, processing, unknown, or a shape we don't know yet: keep waiting.
  return { kind: "running" };
}

export function atlasAdapter(config: { apiKey: string; fetch?: FetchLike; baseUrl?: string }): ProviderAdapter {
  const fetchImpl: FetchLike = config.fetch ?? ((input, init) => fetch(input, init));
  const base = (config.baseUrl ?? ATLAS_BASE_URL).replace(/\/$/, "");
  const headers = { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" };

  return {
    id: "atlas",
    idempotent: false,
    canCancel: false,
    outputTtlMs: 14 * 24 * 3600_000,
    refusalFallback: false,
    allowsSensitive: true,

    async submit(route, request): Promise<SubmitResult> {
      const body = request.kind === "image" ? atlasImageBody(route, request) : atlasVideoBody(route, request);
      const path = request.kind === "image" ? "/api/v1/model/generateImage" : "/api/v1/model/generateVideo";
      const sent = await sendSubmit(fetchImpl, `${base}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
      if ("result" in sent) return sent.result;
      const { res } = sent;
      const json = await readJson(res);
      // Some errors come back as HTTP 200 with a non-200 `code`.
      const code = res.ok && typeof json.code === "number" && json.code !== 200 ? json.code : res.status;
      const message = str(json.msg) ?? str(obj(json.error).message) ?? `Atlas HTTP ${code}`;
      if (code >= 200 && code < 300) {
        const id = str(prediction(json).id);
        return id ? { kind: "accepted", externalId: id } : { kind: "ambiguous", message: "Atlas accepted the request but returned no id." };
      }
      if (code === 429) return { kind: "not_accepted", reason: "busy", message, retryAfterS: retryAfter(res.headers) };
      if (code === 502 || code === 503) return { kind: "not_accepted", reason: "busy", message };
      if (code === 401 || code === 403 || code === 451) return { kind: "not_accepted", reason: "config", message };
      if (code === 402) return { kind: "not_accepted", reason: "unavailable", message };
      if (code >= 400 && code < 500) return { kind: "not_accepted", reason: "invalid", message };
      // 500/504: the job may exist and bill. Never re-send blindly.
      return { kind: "ambiguous", message };
    },

    async status(_route, request, externalId): Promise<StatusResult> {
      let res: Response;
      try {
        res = await fetchImpl(`${base}/api/v1/model/prediction/${encodeURIComponent(externalId)}`, { headers });
      } catch {
        return { kind: "running" };
      }
      if (res.status === 404) return { kind: "failed", reason: "unknown", message: "Atlas does not know this job." };
      if (!res.ok) return { kind: "running" };
      return atlasStatus(await readJson(res), request.kind);
    },
  };
}


/**
 * Replicate adapter for the Good tier (Pruna P-Video 2 Pro). Inputs reuse the
 * Classic builders in lib/replicate/pruna-v2.ts unchanged. Replicate keeps
 * outputs about an hour and can cancel; it has no idempotency key.
 */
import { buildPVideo2ProInput, buildPVideo2ProReferenceInput } from "@/lib/replicate/pruna-v2";
import { isContentModerationMessage } from "@/lib/video-workflow/errors";
import type { VideoGenerationAspectId } from "@/lib/types/database";
import { generationAspect, routeModelId, VIDEO_MODELS } from "../catalog";
import type { FetchLike, ProviderAdapter, Route, StatusResult, SubmitResult, VideoRequest } from "../types";
import { ProviderRequestError } from "../types";
import { citeRefs, readJson, retryAfter, seedFrom, sendSubmit, str } from "./shared";

export const REPLICATE_BASE_URL = "https://api.replicate.com/v1";

export function replicateInput(route: Route, request: VideoRequest): Record<string, unknown> {
  if (request.model !== "pruna-p-video-2-pro") throw new ProviderRequestError(`No Replicate input for ${request.model}.`);
  if (!request.firstFrameUrl) throw new ProviderRequestError("Pruna needs a first frame.");
  const aspect = generationAspect(VIDEO_MODELS[request.model].aspects, request.aspect) as VideoGenerationAspectId;
  const common = {
    prompt: citeRefs(request.prompt, "plain"),
    durationSeconds: request.seconds,
    aspect,
    env: {},
    ...(request.seedKey ? { seed: seedFrom(request.seedKey) } : {}),
  };
  if (request.mode === "refs") {
    return buildPVideo2ProReferenceInput({
      ...common,
      firstFrameUrl: request.firstFrameUrl,
      lastFrameUrl: request.lastFrameUrl ?? null,
      referenceImageUrls: request.refImages ?? [],
    });
  }
  return buildPVideo2ProInput({ ...common, imageUrl: request.firstFrameUrl, lastFrameImageUrl: request.lastFrameUrl ?? null });
}

export function replicateStatus(json: Record<string, unknown>): StatusResult {
  const status = String(json.status ?? "");
  if (status === "succeeded") {
    const out = json.output;
    const url = typeof out === "string" ? out : Array.isArray(out) ? out.find((u): u is string => typeof u === "string") : undefined;
    return url ? { kind: "succeeded", url } : { kind: "failed", reason: "unknown", message: "Replicate finished without an output URL." };
  }
  if (status === "failed" || status === "canceled") {
    const message = str(json.error) ?? `Replicate prediction ${status}`;
    return { kind: "failed", reason: isContentModerationMessage(message) ? "refused" : "transient", message };
  }
  return { kind: "running" };
}

export function replicateAdapter(config: { apiToken: string; fetch?: FetchLike; baseUrl?: string }): ProviderAdapter {
  const fetchImpl: FetchLike = config.fetch ?? ((input, init) => fetch(input, init));
  const base = (config.baseUrl ?? REPLICATE_BASE_URL).replace(/\/$/, "");
  const auth = { Authorization: `Bearer ${config.apiToken}` };

  return {
    id: "replicate",
    idempotent: false,
    canCancel: true,
    outputTtlMs: 3600_000,
    refusalFallback: false,
    allowsSensitive: true,

    async submit(route, request): Promise<SubmitResult> {
      if (request.kind !== "video") throw new ProviderRequestError("Replicate route runs video only.");
      const model = routeModelId(route, request);
      const sent = await sendSubmit(fetchImpl, `${base}/models/${model}/predictions`, {
        method: "POST",
        headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({ input: replicateInput(route, request) }),
      });
      if ("result" in sent) return sent.result;
      const { res } = sent;
      const json = await readJson(res);
      const message = str(json.detail) ?? str(json.error) ?? `Replicate HTTP ${res.status}`;
      if (res.ok) {
        const id = str(json.id);
        return id ? { kind: "accepted", externalId: id } : { kind: "ambiguous", message: "Replicate accepted the request but returned no id." };
      }
      if (res.status === 429) return { kind: "not_accepted", reason: "busy", message, retryAfterS: retryAfter(res.headers) };
      if (res.status === 401 || res.status === 403 || res.status === 404) return { kind: "not_accepted", reason: "config", message };
      if (res.status === 402) return { kind: "not_accepted", reason: "unavailable", message };
      if (res.status >= 400 && res.status < 500) {
        return { kind: "not_accepted", reason: isContentModerationMessage(message) ? "refused" : "invalid", message };
      }
      return { kind: "ambiguous", message };
    },

    async status(_route, _request, externalId): Promise<StatusResult> {
      let res: Response;
      try {
        res = await fetchImpl(`${base}/predictions/${encodeURIComponent(externalId)}`, { headers: auth });
      } catch {
        return { kind: "running" };
      }
      if (res.status === 404) return { kind: "failed", reason: "unknown", message: "Replicate does not know this prediction." };
      if (!res.ok) return { kind: "running" };
      return replicateStatus(await readJson(res));
    },

    async cancel(externalId): Promise<boolean> {
      try {
        const res = await fetchImpl(`${base}/predictions/${encodeURIComponent(externalId)}/cancel`, { method: "POST", headers: auth });
        return res.ok;
      } catch {
        return false;
      }
    },
  };
}

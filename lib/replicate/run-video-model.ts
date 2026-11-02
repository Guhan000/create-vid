import { pollPrediction, predictionFailure, startOrResumePrediction, type PolledPrediction } from "./poll";
import type { WorkflowJobKey } from "@/lib/video-workflow/jobs";
import { providerHttpError } from "@/lib/video-workflow/errors";
import { relaxedInputFor422, type ValidationFallbackRule } from "./validation-fallback";

function isPrediction(value: unknown): value is PolledPrediction {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === "string" && typeof v.status === "string"
    && typeof v.urls === "object" && v.urls !== null;
}

function apiToken(): string {
  const token = process.env.REPLICATE_API_TOKEN?.trim();
  if (!token) throw new Error("Missing REPLICATE_API_TOKEN for video generation.");
  return token;
}

/**
 * One Replicate model run that returns a single video URL. Resumable and
 * retry-safe with a job key: a retried step picks up the prediction it
 * already paid for (see startOrResumePrediction).
 */
export async function runReplicateVideoModel(params: {
  modelId: string;
  label: string;
  input: Record<string, unknown>;
  maxWaitMs: number;
  intervalMs?: number;
  job?: WorkflowJobKey;
  resumeReserveMs?: number;
  signal?: AbortSignal;
  /** Fields to replace/drop once if Replicate's schema rejects them (HTTP 422). */
  validationFallback?: readonly ValidationFallbackRule[];
}): Promise<{ videoUrl: string; predictionId: string; modelId: string; input: Record<string, unknown> }> {
  const token = apiToken();
  let sentInput = params.input;
  const deadline = AbortSignal.timeout(params.maxWaitMs);
  const signal = params.signal ? AbortSignal.any([params.signal, deadline]) : deadline;
  const initial = await startOrResumePrediction({
    job: params.job,
    token,
    modelId: params.modelId,
    maxWaitMs: params.maxWaitMs,
    isPrediction,
    // Video takes cost dollars: never silently pay for the same output twice.
    failOnExpiredOutput: true,
    create: async () => {
      const post = (input: Record<string, unknown>) => fetch(`https://api.replicate.com/v1/models/${params.modelId}/predictions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          // Recorded jobs return at once so the id is saved before any waiting.
          ...(params.job ? {} : { Prefer: "wait=55" }),
        },
        body: JSON.stringify({ input }),
        signal,
      });
      let response = await post(sentInput);
      if (!response.ok && params.validationFallback) {
        const body = await response.text().catch(() => "");
        const relaxed = relaxedInputFor422(response.status, body, sentInput, params.validationFallback);
        if (!relaxed) {
          throw providerHttpError({ provider: "replicate", status: response.status, headers: response.headers,
            message: `${params.label} request failed: ${response.status} ${body}` });
        }
        console.warn(`${params.label}: schema rejected an input, retrying once`, { body: body.slice(0, 500) });
        sentInput = relaxed;
        response = await post(sentInput);
      }
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw providerHttpError({
          provider: "replicate",
          status: response.status,
          headers: response.headers,
          message: `${params.label} request failed: ${response.status} ${body}`,
        });
      }
      const created = (await response.json()) as unknown;
      if (!isPrediction(created)) throw new Error(`${params.label} returned an unexpected response shape.`);
      return created;
    },
  });
  const prediction = await pollPrediction({
    prediction: initial,
    token,
    label: params.label,
    maxWaitMs: params.maxWaitMs,
    // Video models take minutes; 3s keeps 100+ in-flight jobs under Replicate's 3000 req/min.
    intervalMs: params.intervalMs ?? 3000,
    signal,
    isPrediction,
    job: params.job,
    resumeReserveMs: params.resumeReserveMs,
  });
  if (prediction.status !== "succeeded") throw predictionFailure(params.label, prediction);
  const output = prediction.output;
  const videoUrl = Array.isArray(output) ? output[0] : output;
  if (typeof videoUrl !== "string" || !videoUrl.trim()) throw new Error(`${params.label} returned no video URL.`);
  return { videoUrl, predictionId: prediction.id, modelId: params.modelId, input: sentInput };
}

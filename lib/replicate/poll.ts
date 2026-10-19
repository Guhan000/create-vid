import {
  isContentModerationMessage,
  isPermanentHttpStatus,
  permanentStepError,
  retriableStepError,
  retryAfterSeconds,
} from "@/lib/video-workflow/errors";

export type PolledPrediction = {
  id: string;
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  output: unknown;
  error: string | null;
  urls: { get: string; cancel: string };
};

const MAX_CONSECUTIVE_POLL_ERRORS = 5;
const MAX_POLL_BACKOFF_MS = 15_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Best effort: stop billing for a prediction we are abandoning. */
export async function cancelPrediction(
  prediction: Pick<PolledPrediction, "urls">,
  token: string,
): Promise<void> {
  if (!prediction.urls?.cancel) return;
  await fetch(prediction.urls.cancel, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
}

/**
 * Poll a Replicate prediction until it settles. A single 429/5xx or network
 * blip while polling no longer throws away a running (and billing)
 * prediction, and giving up cancels it.
 */
export async function pollPrediction<T extends PolledPrediction>(params: {
  prediction: T;
  token: string;
  label: string;
  maxWaitMs: number;
  intervalMs: number;
  signal?: AbortSignal;
  isPrediction: (value: unknown) => value is T;
}): Promise<T> {
  let prediction = params.prediction;
  const startedAt = Date.now();
  let consecutiveErrors = 0;

  while (prediction.status === "starting" || prediction.status === "processing") {
    if (Date.now() - startedAt > params.maxWaitMs || params.signal?.aborted) {
      await cancelPrediction(prediction, params.token);
      throw retriableStepError(
        `${params.label} prediction timed out after ${Math.round(params.maxWaitMs / 1000)}s.`,
        { provider: "replicate" },
      );
    }
    await sleep(params.intervalMs);

    let pollRes: Response;
    try {
      pollRes = await fetch(prediction.urls.get, {
        headers: { Authorization: `Bearer ${params.token}` },
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      consecutiveErrors += 1;
      if (consecutiveErrors > MAX_CONSECUTIVE_POLL_ERRORS) {
        throw retriableStepError(
          `${params.label} poll transport failed: ${error instanceof Error ? error.message : String(error)}`,
          { provider: "replicate", cause: error },
        );
      }
      await sleep(Math.min(MAX_POLL_BACKOFF_MS, params.intervalMs * 2 ** consecutiveErrors));
      continue;
    }

    if (!pollRes.ok) {
      const body = await pollRes.text().catch(() => "");
      const message = `${params.label} poll failed: ${pollRes.status} ${body}`;
      if (isPermanentHttpStatus(pollRes.status)) {
        throw permanentStepError(message, { provider: "replicate", status: pollRes.status });
      }
      consecutiveErrors += 1;
      if (consecutiveErrors > MAX_CONSECUTIVE_POLL_ERRORS) {
        throw retriableStepError(message, { provider: "replicate", status: pollRes.status });
      }
      const retryAfterMs = (retryAfterSeconds(pollRes.headers) ?? 0) * 1000;
      await sleep(Math.min(
        MAX_POLL_BACKOFF_MS,
        Math.max(retryAfterMs, params.intervalMs * 2 ** consecutiveErrors),
      ));
      continue;
    }

    const nextBody = (await pollRes.json()) as unknown;
    if (!params.isPrediction(nextBody)) {
      throw new Error(`${params.label} returned an unexpected response shape on poll.`);
    }
    consecutiveErrors = 0;
    prediction = nextBody;
  }
  return prediction;
}

/** Turn a settled, unsuccessful prediction into the right step error. */
export function predictionFailure(label: string, prediction: PolledPrediction): Error {
  const detail = prediction.error ?? "unknown error";
  const message = `${label} prediction ${prediction.status}: ${detail}`;
  // Safety filters return the same verdict for the same prompt; retrying the
  // identical request only pays for more rejections.
  return isContentModerationMessage(detail)
    ? permanentStepError(
        `${message} The prompt was blocked by the provider's content filter; adjust the topic and try again.`,
        { provider: "replicate" },
      )
    : retriableStepError(message, { provider: "replicate" });
}

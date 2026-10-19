import { OpenAI } from "@posthog/ai/openai";
import { randomUUID } from "crypto";
import VendorOpenAI from "openai";
import { PostHog } from "posthog-node";

/**
 * PostHog LLM observability is strictly best-effort: missing keys, a slow or
 * unreachable PostHog, or an SDK bug must never change what the app does with
 * the model response.
 */
export type AiObservation = {
  sessionId: string;
  traceId: string;
  distinctId?: string;
};

/** Request fields only the PostHog wrapper understands; OpenAI rejects them. */
const POSTHOG_REQUEST_FIELDS = [
  "posthogTraceId",
  "posthogDistinctId",
  "posthogProperties",
  "posthogPrivacyMode",
  "posthogGroups",
  "posthogModelOverride",
  "posthogProviderOverride",
  "posthogCostOverride",
  "posthogCaptureImmediate",
] as const;

// Never let analytics hold up a video step or a tool response.
const FLUSH_TIMEOUT_MS = 2_000;

let sharedPostHog: PostHog | null | undefined;
let warnedMissingConfig = false;

/**
 * One client per isolate. Creating a client per call leaked memory: each one
 * registered permanent process-level error listeners. Server-side exception
 * autocapture stays off for the same reason, and so PostHog can never take
 * over uncaught-error handling from the runtime.
 */
function getPostHog(): PostHog | null {
  if (sharedPostHog !== undefined) return sharedPostHog;
  const projectToken = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();
  if (!projectToken || !host) {
    if (!warnedMissingConfig && process.env.NODE_ENV === "development") {
      warnedMissingConfig = true;
      console.warn("[posthog] NEXT_PUBLIC_POSTHOG_KEY/HOST missing; LLM analytics disabled.");
    }
    sharedPostHog = null;
    return null;
  }
  try {
    sharedPostHog = new PostHog(projectToken, {
      host,
      flushAt: 1,
      flushInterval: 0,
      // Keep failed sends from lingering as background retries in the Worker.
      fetchRetryCount: 1,
      enableExceptionAutocapture: false,
    });
  } catch (error) {
    console.warn("[posthog] Could not start LLM analytics; continuing without it.", {
      message: error instanceof Error ? error.message : String(error),
    });
    sharedPostHog = null;
  }
  return sharedPostHog;
}

export function createAiObservation(sessionId: string = randomUUID(), distinctId?: string): AiObservation {
  return { sessionId, traceId: randomUUID(), distinctId };
}

export function aiObservabilityProperties(observation: AiObservation) {
  return {
    posthogTraceId: observation.traceId,
    ...(observation.distinctId ? { posthogDistinctId: observation.distinctId } : {}),
    posthogProperties: { $ai_session_id: observation.sessionId },
  };
}

/** Drop PostHog-only fields so a plain OpenAI request stays valid. */
function withoutPostHogFields<T>(body: T): T {
  if (!body || typeof body !== "object") return body;
  const copy = { ...(body as Record<string, unknown>) };
  for (const field of POSTHOG_REQUEST_FIELDS) delete copy[field];
  return copy as T;
}

/** A vanilla OpenAI client that tolerates the observability fields. */
function plainOpenAI(apiKey: string | undefined, options: { timeout?: number; maxRetries?: number }): VendorOpenAI {
  const client = new VendorOpenAI({ apiKey, ...options });
  const create = client.chat.completions.create.bind(client.chat.completions);
  client.chat.completions.create = ((body: Parameters<typeof create>[0], requestOptions?: Parameters<typeof create>[1]) =>
    create(withoutPostHogFields(body), requestOptions)) as typeof client.chat.completions.create;
  return client;
}

/** Wait briefly for queued analytics; failures and slowness are ignored. */
async function safeFlush(posthog: PostHog): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      posthog.flush(),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, FLUSH_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    console.warn("[posthog] LLM analytics flush failed; ignoring.", {
      message: error instanceof Error ? error.message : String(error),
    });
  } finally {
    clearTimeout(timer);
  }
}

export function createObservedOpenAI(
  apiKey: string | undefined,
  // Kept for call-site symmetry; trace ids travel on each request.
  _observation: AiObservation,
  options: { timeout?: number; maxRetries?: number },
): { client: VendorOpenAI; flush: () => Promise<void> } {
  const posthog = getPostHog();
  if (!posthog) {
    return { client: plainOpenAI(apiKey, options), flush: async () => {} };
  }
  try {
    const client = new OpenAI({ apiKey: apiKey as string, ...options, posthog });
    return {
      client: client as unknown as VendorOpenAI,
      flush: () => safeFlush(posthog),
    };
  } catch (error) {
    console.warn("[posthog] Could not wrap OpenAI for analytics; using the plain client.", {
      message: error instanceof Error ? error.message : String(error),
    });
    return { client: plainOpenAI(apiKey, options), flush: async () => {} };
  }
}

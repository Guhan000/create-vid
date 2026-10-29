import { OpenAI as PostHogOpenAI } from "@posthog/ai/openai";
import OpenAI from "openai";
import { PostHog } from "posthog-node";

type OpenAIOptions = ConstructorParameters<typeof OpenAI>[0];

type AiObservabilityContext = {
  posthogProperties: { $ai_session_id: string };
  posthogTraceId: string;
  posthogDistinctId?: string;
};

type WaitUntilContext = { ctx?: { waitUntil?: (promise: Promise<unknown>) => void } };

/**
 * Keeps a background send alive after the response on the OpenNext Worker,
 * which exposes the current request's context under this symbol. Elsewhere
 * (the video executor Worker, tests, scripts) the send just runs.
 */
function keepAlive(promise: Promise<unknown>): void {
  try {
    const context = (globalThis as Record<symbol, WaitUntilContext | undefined>)[
      Symbol.for("__cloudflare-context__")
    ];
    context?.ctx?.waitUntil?.(promise);
  } catch {
    // Outside a request: nothing to keep alive.
  }
}

export function createAiObservabilityContext(input?: {
  sessionId?: string;
  distinctId?: string;
}): AiObservabilityContext {
  return {
    posthogProperties: { $ai_session_id: input?.sessionId ?? `process-${process.pid}` },
    posthogTraceId: crypto.randomUUID(),
    ...(input?.distinctId ? { posthogDistinctId: input.distinctId } : {}),
  };
}

/**
 * An OpenAI client that reports each completion to PostHog LLM analytics.
 * Telemetry never affects the call: without PostHog configuration this is a
 * plain OpenAI client, and events are sent in the background (errors
 * swallowed), so a slow or unreachable PostHog can't delay or fail it. Each
 * client gets its own PostHog instance because Workers can't share I/O across
 * requests.
 */
export function createObservedOpenAI(
  options: OpenAIOptions,
  context = createAiObservabilityContext(),
): OpenAI {
  const token = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  const apiKey = typeof options?.apiKey === "string" ? options.apiKey : process.env.OPENAI_API_KEY;
  if (!token || !host || !apiKey) {
    return new OpenAI(options);
  }

  try {
    const posthog = new PostHog(token, {
      host,
      // Prompts and outputs hold user content (briefs, scripts, and the
      // bedtime-story tool's child name and age), so only usage metadata is
      // sent: model, tokens, cost, latency and errors.
      privacyMode: true,
      flushAt: 1,
      flushInterval: 0,
      waitUntil: keepAlive,
    });
    const client = new PostHogOpenAI(
      { ...options, apiKey, posthog } as ConstructorParameters<typeof PostHogOpenAI>[0],
    ) as unknown as OpenAI;
    const completions = client.chat.completions;
    const create = completions.create.bind(completions);
    completions.create = ((params: object, requestOptions?: object) =>
      create({ ...params, ...context } as never, requestOptions as never)) as typeof completions.create;
    return client;
  } catch {
    return new OpenAI(options);
  }
}

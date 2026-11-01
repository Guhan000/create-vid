import { PostHog } from "posthog-node";
import { keepAlive } from "./keep-alive";

type Properties = Record<string, string | number | boolean | null>;

/**
 * Send one server-side product event to PostHog. Never throws and never
 * blocks longer than `timeoutMs`; without PostHog configuration it does
 * nothing. A fresh client per call because Workers can't share I/O across
 * requests.
 */
export async function captureServerEvent(params: {
  distinctId: string;
  event: string;
  properties: Properties;
  timeoutMs?: number;
}): Promise<void> {
  const token = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (!token || !host) return;
  try {
    const posthog = new PostHog(token, { host, flushAt: 1, flushInterval: 0, waitUntil: keepAlive });
    posthog.capture({ distinctId: params.distinctId, event: params.event, properties: params.properties });
    await Promise.race([
      posthog.shutdown(),
      new Promise((resolve) => setTimeout(resolve, params.timeoutMs ?? 3000)),
    ]);
  } catch {
    // Telemetry must never affect a generation.
  }
}

import { PostHog } from "posthog-node";
import { keepAlive } from "./keep-alive";

type Properties = Record<string, string | number | boolean | null>;

export type ServerEvent = {
  event: string;
  properties: Properties;
  /** Person properties to set with this event. */
  setPersonProperties?: Properties;
  /**
   * Makes repeat sends of the same fact collapse into one event in PostHog.
   * Needs `timestamp` too: PostHog merges events with the same id, timestamp,
   * name and person.
   */
  dedupeKey?: string;
  timestamp?: Date;
};

/** A stable UUID (v5 layout) from a key, so the same key always gives the same id. */
async function uuidFromKey(key: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`creatvid:${key}`)));
  const bytes = hash.slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Send server-side product events for one person to PostHog in one flush.
 * Never throws and never blocks longer than `timeoutMs`; without PostHog
 * configuration it does nothing. A fresh client per call because Workers
 * can't share I/O across requests.
 */
export async function captureServerEvents(params: {
  distinctId: string;
  events: ServerEvent[];
  timeoutMs?: number;
}): Promise<void> {
  const token = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (!token || !host || params.events.length === 0) return;
  try {
    const posthog = new PostHog(token, { host, flushAt: params.events.length, flushInterval: 0, waitUntil: keepAlive });
    for (const item of params.events) {
      posthog.capture({
        distinctId: params.distinctId,
        event: item.event,
        properties: item.setPersonProperties ? { ...item.properties, $set: item.setPersonProperties } : item.properties,
        ...(item.timestamp ? { timestamp: item.timestamp } : {}),
        ...(item.dedupeKey ? { uuid: await uuidFromKey(item.dedupeKey) } : {}),
      });
    }
    await Promise.race([
      posthog.shutdown(),
      new Promise((resolve) => setTimeout(resolve, params.timeoutMs ?? 3000)),
    ]);
  } catch {
    // Telemetry must never affect billing or a generation.
  }
}

/** Send one server-side product event. Same guarantees as captureServerEvents. */
export async function captureServerEvent(params: {
  distinctId: string;
  event: string;
  properties: Properties;
  timeoutMs?: number;
}): Promise<void> {
  await captureServerEvents({
    distinctId: params.distinctId,
    events: [{ event: params.event, properties: params.properties }],
    timeoutMs: params.timeoutMs,
  });
}

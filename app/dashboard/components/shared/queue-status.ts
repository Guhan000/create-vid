import { isVideoQueueGate, type VideoQueueGate } from "@/lib/video-workflow/queue";

/**
 * Capacity queue, as the dashboard shows it. A running video that waits for a
 * provider slot carries `queue_state` + `queued_at` on its row (written by the
 * workflow); everything here is display-only and pure (no clock reads: the
 * caller passes `now`, which keeps server and browser renders identical).
 */
export type VideoQueueInfo = {
  gate: VideoQueueGate;
  /** 1 = next in line. */
  position: number;
  /** Estimated wait when `updatedAt` was written; null until measured. */
  etaSeconds: number | null;
  updatedAt: string;
  queuedAt: string;
};

/** Validate the stored JSON; anything malformed is treated as "not waiting". */
export function queueInfoFromRow(state: unknown, queuedAt: string | null): VideoQueueInfo | null {
  if (!queuedAt || !state || typeof state !== "object" || Array.isArray(state)) return null;
  const raw = state as Record<string, unknown>;
  const position = Number(raw.position);
  if (!isVideoQueueGate(raw.gate) || !Number.isFinite(position) || position < 1) return null;
  const eta = Number(raw.etaSeconds);
  return {
    gate: raw.gate,
    position: Math.floor(position),
    etaSeconds: raw.etaSeconds === null || raw.etaSeconds === undefined || !Number.isFinite(eta) ? null : Math.max(0, eta),
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : queuedAt,
    queuedAt,
  };
}

/** What the video waits for, in creator words (no provider names). */
const WAITING_FOR: Record<VideoQueueGate, string> = {
  voice: "a voice slot",
  transcription: "a voice slot",
  media: "the visuals queue",
  render: "a render slot",
};

export function queueBadgeLabel(queue: Pick<VideoQueueInfo, "position">): string {
  return `Queued · #${queue.position}`;
}

/** The estimate counts down from when it was written. */
export function queueRemainingSeconds(queue: VideoQueueInfo, now: number): number | null {
  if (queue.etaSeconds === null) return null;
  const written = Date.parse(queue.updatedAt);
  const elapsed = Number.isFinite(written) ? Math.max(0, (now - written) / 1000) : 0;
  return Math.max(0, queue.etaSeconds - elapsed);
}

export function queueStartsIn(queue: VideoQueueInfo, now: number): string {
  const remaining = queueRemainingSeconds(queue, now);
  if (remaining === null) return queue.position === 1 ? "starts shortly" : "starts automatically";
  if (remaining <= 15) return "starting any moment";
  if (remaining < 60) return "starts in under a minute";
  return `starts in about ${Math.ceil(remaining / 60)} min`;
}

/** e.g. "#3 in line for a voice slot · starts in about 2 min" */
export function queueSummary(queue: VideoQueueInfo, now: number): string {
  return `#${queue.position} in line for ${WAITING_FOR[queue.gate]} · ${queueStartsIn(queue, now)}`;
}

/** Waiting videos change slowly; refresh them less often than working ones. */
export const QUEUED_POLL_INTERVAL_MS = 10_000;

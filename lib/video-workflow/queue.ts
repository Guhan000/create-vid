/**
 * Video capacity queue: shared contract. A running generation can wait at a
 * provider gate (e.g. ElevenLabs voice slots) instead of failing on a 429.
 * While it waits, `video_generations.queue_state` says where and `queued_at`
 * says since when; both are null while it works, and the database clears
 * them when the status leaves "running".
 *
 * Pure module: imported by the workflow, the executor, the credit scheduler
 * (timeout backstop) and the dashboard.
 */

/** Gates a generation can wait at. Order matches the pipeline. */
export const VIDEO_QUEUE_GATES = ["voice", "transcription", "media", "render"] as const;
export type VideoQueueGate = (typeof VIDEO_QUEUE_GATES)[number];

/** Owner decision (2026-11-02): the longest a generation may wait at a gate. */
export const QUEUE_MAX_WAIT_MINUTES = 60;

/**
 * The workflow fails a generation itself at QUEUE_MAX_WAIT_MINUTES. The
 * scheduler's backstop (every 15 min) only catches waits whose workflow died,
 * so it allows this much extra before stepping in.
 */
export const QUEUE_SWEEP_GRACE_MINUTES = 10;

export const QUEUE_TIMEOUT_CODE = "queue_timeout";

/** Plain reason, without the refund note and code that failure messages append. */
export const QUEUE_TIMEOUT_REASON =
  `CreatVid was very busy and your video waited more than ${QUEUE_MAX_WAIT_MINUTES} minutes in the queue, so it was cancelled. Please try again.`;

/** Full stored message, as userFacingFailureMessage would format it. */
export const QUEUE_TIMEOUT_MESSAGE =
  `${QUEUE_TIMEOUT_REASON} Your credits have been refunded. (code: ${QUEUE_TIMEOUT_CODE})`;

/** Raw error text the workflow uses when a wait passes the limit. */
export function queueTimeoutError(gate: VideoQueueGate, waitedMinutes: number): string {
  return `${QUEUE_TIMEOUT_CODE}: waited ${Math.round(waitedMinutes)} min at the ${gate} gate`;
}

export function isVideoQueueGate(value: unknown): value is VideoQueueGate {
  return typeof value === "string" && (VIDEO_QUEUE_GATES as readonly string[]).includes(value);
}

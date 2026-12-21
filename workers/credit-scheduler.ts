import { createClient } from "@supabase/supabase-js";
import type { CreditSchedulerEnv } from "./credit-scheduler-env";
import type { Database } from "../lib/types/database";
import { workerServiceDb, type DbWorkerBindings } from "../lib/db/worker";
import { maintenanceOn, type MaintenanceBindings } from "../lib/maintenance";
import { refreshDueCreditAccounts } from "../lib/db/credits";
import { failQueueTimedOutVideoGenerations, failStalledVideoGenerations } from "../lib/db/video-generations";
import { QUEUE_MAX_WAIT_MINUTES, QUEUE_SWEEP_GRACE_MINUTES, QUEUE_TIMEOUT_MESSAGE } from "../lib/video-workflow/queue";

const BATCH_SIZE = 500;
const MAX_BATCHES = 20;

/** Bounded catch-up. The database owns anniversaries, expiry, locking and grants.
 * A failed/ambiguous call is safe to retry on the next cron or account access. */
export async function refreshDueCredits(refreshBatch: (limit: number) => Promise<number>) {
  let processed = 0;
  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const count = await refreshBatch(BATCH_SIZE);
    if (!Number.isInteger(count) || count < 0 || count > BATCH_SIZE) {
      throw new Error("Invalid credit refresh batch result");
    }
    processed += count;
    if (count < BATCH_SIZE) return { processed, batches: batch + 1, capped: false };
  }
  return { processed, batches: MAX_BATCHES, capped: true };
}

/** No legitimate step leaves a running row untouched this long: the longest
 * provider waits (45 min render, 15 min avatar) update the row around them.
 * Rows waiting in the capacity queue (queued_at set) are skipped here; the
 * queue-timeout backstop below owns them. */
export const STALLED_GENERATION_MINUTES = 120;
const STALLED_GENERATION_MESSAGE =
  "This generation stopped responding and was cancelled. Your credits have been refunded. Please try again. (code: generation_stalled)";

/**
 * Fail generations whose workflow died without marking them (executor down
 * during mark_failed, platform eviction). The status change fires the
 * database refund trigger, so stuck rows stop holding reserved credits.
 */
export async function sweepStalledGenerations(
  failStalled: (cutoffIso: string, message: string) => Promise<string[]>,
  now = Date.now(),
): Promise<{ failed: number }> {
  const cutoff = new Date(now - STALLED_GENERATION_MINUTES * 60_000).toISOString();
  const ids = await failStalled(cutoff, STALLED_GENERATION_MESSAGE);
  if (!Array.isArray(ids)) throw new Error("Invalid stalled generation sweep result");
  return { failed: ids.length };
}

/** The workflow fails a wait itself at QUEUE_MAX_WAIT_MINUTES; this only
 * catches waits whose workflow died, after a grace period. */
export const QUEUE_TIMEOUT_SWEEP_MINUTES = QUEUE_MAX_WAIT_MINUTES + QUEUE_SWEEP_GRACE_MINUTES;

/**
 * Fail generations that have waited in the capacity queue past the limit.
 * The status change fires the refund trigger and clears the queue columns.
 */
export async function sweepQueueTimeouts(
  failTimedOut: (cutoffIso: string, message: string) => Promise<string[]>,
  now = Date.now(),
): Promise<{ failed: number }> {
  const cutoff = new Date(now - QUEUE_TIMEOUT_SWEEP_MINUTES * 60_000).toISOString();
  const ids = await failTimedOut(cutoff, QUEUE_TIMEOUT_MESSAGE);
  if (!Array.isArray(ids)) throw new Error("Invalid queue timeout sweep result");
  return { failed: ids.length };
}

export default {
  async scheduled(controller, env) {
    // Cutover maintenance: no refunds, refills or sweeps while the data is copied.
    if (maintenanceOn(env.MAINTENANCE_MODE)) {
      console.log(JSON.stringify({ event: "credit_scheduler_paused_for_maintenance", scheduledTime: controller.scheduledTime }));
      return;
    }
    // Supabase, or D1 when the Worker's DB_BACKEND var is "d1".
    const db = workerServiceDb(env, () => {
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
        throw new Error("Credit scheduler Supabase secrets are missing");
      }
      return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
    });
    // Independent of the credit refresh: a sweep failure must not block it.
    let sweepFailed = false;
    try {
      const sweep = await sweepStalledGenerations(async (cutoffIso, message) => {
        const { data, error } = await failStalledVideoGenerations(db, cutoffIso, message, { signal: AbortSignal.timeout(10_000) });
        if (error) throw new Error("Stalled generation sweep request failed");
        return (data ?? []).map((row) => row.id);
      });
      console.log(JSON.stringify({ event: "stalled_generation_sweep_completed", scheduledTime: controller.scheduledTime, ...sweep }));
    } catch {
      sweepFailed = true;
      console.error(JSON.stringify({ event: "stalled_generation_sweep_failed", scheduledTime: controller.scheduledTime }));
    }
    try {
      const sweep = await sweepQueueTimeouts(async (cutoffIso, message) => {
        const { data, error } = await failQueueTimedOutVideoGenerations(db, cutoffIso, message, { signal: AbortSignal.timeout(10_000) });
        if (error) throw new Error("Queue timeout sweep request failed");
        return (data ?? []).map((row) => row.id);
      });
      console.log(JSON.stringify({ event: "queue_timeout_sweep_completed", scheduledTime: controller.scheduledTime, ...sweep }));
    } catch {
      sweepFailed = true;
      console.error(JSON.stringify({ event: "queue_timeout_sweep_failed", scheduledTime: controller.scheduledTime }));
    }
    try {
      const result = await refreshDueCredits(async limit => {
        const { data, error } = await refreshDueCreditAccounts(db, { p_limit: limit }, { signal: AbortSignal.timeout(10_000) });
        if (error) throw new Error("Credit refresh database request failed");
        if (typeof data !== "number") throw new Error("Missing credit refresh count");
        return data;
      });
      console.log(JSON.stringify({ event: "credit_refresh_completed", scheduledTime: controller.scheduledTime, ...result }));
      if (result.capped) console.warn(JSON.stringify({ event: "credit_refresh_batch_cap", processed: result.processed }));
    } catch {
      console.error(JSON.stringify({ event: "credit_refresh_failed", scheduledTime: controller.scheduledTime }));
      // Surface failed invocations in Cloudflare monitoring. The next scheduled
      // run resumes from persisted DB state; account reads also refresh lazily.
      throw new Error("Scheduled credit refresh failed");
    }
    // Surface a failed sweep in Cloudflare monitoring; the next run retries it.
    if (sweepFailed) throw new Error("Stalled generation sweep failed");
  },
} satisfies ExportedHandler<CreditSchedulerEnv & DbWorkerBindings & MaintenanceBindings>;

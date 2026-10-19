import { createClient } from "@supabase/supabase-js";
import type { CreditSchedulerEnv } from "./credit-scheduler-env";
import type { Database } from "../lib/types/database";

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
 * provider waits (45 min render, 15 min avatar) update the row around them. */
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

export default {
  async scheduled(controller, env) {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Credit scheduler Supabase secrets are missing");
    }
    const db = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    // Independent of the credit refresh: a sweep failure must not block it.
    let sweepFailed = false;
    try {
      const sweep = await sweepStalledGenerations(async (cutoffIso, message) => {
        const { data, error } = await db.from("video_generations")
          .update({ status: "failed", current_step: null, error_message: message })
          .eq("status", "running")
          .lt("updated_at", cutoffIso)
          .select("id")
          .abortSignal(AbortSignal.timeout(10_000));
        if (error) throw new Error("Stalled generation sweep request failed");
        return (data ?? []).map((row) => row.id);
      });
      console.log(JSON.stringify({ event: "stalled_generation_sweep_completed", scheduledTime: controller.scheduledTime, ...sweep }));
    } catch {
      sweepFailed = true;
      console.error(JSON.stringify({ event: "stalled_generation_sweep_failed", scheduledTime: controller.scheduledTime }));
    }
    try {
      const result = await refreshDueCredits(async limit => {
        const { data, error } = await db.rpc("refresh_due_credit_accounts", { p_limit: limit })
          .abortSignal(AbortSignal.timeout(10_000));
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
} satisfies ExportedHandler<CreditSchedulerEnv>;

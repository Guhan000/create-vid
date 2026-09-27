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

export default {
  async scheduled(controller, env) {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Credit scheduler Supabase secrets are missing");
    }
    const db = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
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
  },
} satisfies ExportedHandler<CreditSchedulerEnv>;

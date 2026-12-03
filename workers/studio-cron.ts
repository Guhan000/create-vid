import { refreshDueAccounts } from "../lib/credits/ledger";

/**
 * Studio cron (D1). Today it does one job: credit refresh, the D1 twin of
 * the credit-scheduler Worker's refresh_due_credit_accounts loop. Monthly
 * grants and expiry also happen lazily whenever an account is read; this
 * catches the users who don't visit. The prod credit-scheduler (Supabase) is
 * untouched; the two merge at cutover (M4).
 */
type Env = { DB: D1Database };

const BATCH_SIZE = 500;
const MAX_BATCHES = 20;

export async function refreshDueStudioCredits(d1: D1Database, now = new Date()) {
  let processed = 0;
  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const count = await refreshDueAccounts(d1, BATCH_SIZE, { now });
    processed += count;
    if (count < BATCH_SIZE) return { processed, batches: batch + 1, capped: false };
  }
  return { processed, batches: MAX_BATCHES, capped: true };
}

export default {
  async scheduled(controller, env) {
    if (!env.DB) throw new Error("Studio cron: D1 binding DB is missing");
    try {
      const result = await refreshDueStudioCredits(env.DB);
      console.log(JSON.stringify({ event: "studio_credit_refresh_completed", scheduledTime: controller.scheduledTime, ...result }));
      if (result.capped) console.warn(JSON.stringify({ event: "studio_credit_refresh_batch_cap", processed: result.processed }));
    } catch (error) {
      console.error(JSON.stringify({ event: "studio_credit_refresh_failed", scheduledTime: controller.scheduledTime, error: error instanceof Error ? error.message : "unknown" }));
      // Surface in Cloudflare monitoring; the next run resumes from D1 state.
      throw new Error("Studio credit refresh failed");
    }
  },
} satisfies ExportedHandler<Env>;

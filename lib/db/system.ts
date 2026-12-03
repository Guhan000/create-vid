import { createDb, type Db } from "./client";

/**
 * Unscoped access for trusted server code with no signed-in user: billing
 * webhooks, cron, the CreditLedger DO, data import. The reason is required so
 * every use is easy to find in review. ESLint blocks this import in `app/`,
 * `components/` and `lib/studio/`.
 */
export function systemDb(d1: D1Database, reason: string): Db {
  if (!reason.trim()) throw new Error("systemDb: say why unscoped access is needed");
  return createDb(d1);
}

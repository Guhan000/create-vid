import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

/**
 * Raw Drizzle client over a D1 binding. Not for app code: use `forUser()` from
 * `@/lib/db` (owner-scoped) or `systemDb()` from `@/lib/db/system` (webhooks,
 * cron). ESLint blocks this import outside `lib/db`.
 */
export function createDb(d1: D1Database) {
  return drizzle(d1, { schema });
}

export type Db = ReturnType<typeof createDb>;

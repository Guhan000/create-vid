import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Fixed-window counters for rate limits (public free tools, uploads).
 * Port of Supabase tool_rate_limits; window_start is unix seconds.
 * Not user-owned: keys are hashed visitors or user ids, written only by
 * lib/tools/rate-limit-d1.ts.
 */
export const toolRateLimits = sqliteTable(
  "tool_rate_limits",
  {
    bucket: text("bucket").notNull(),
    windowStart: integer("window_start").notNull(),
    hits: integer("hits").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.bucket, t.windowStart] })],
);

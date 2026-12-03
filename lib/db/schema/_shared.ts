import { sql } from "drizzle-orm";
import { text } from "drizzle-orm/sqlite-core";

/**
 * Shared column helpers for the Studio D1 schema.
 *
 * Ids are text UUIDs so rows copied from Supabase keep their ids. Timestamps
 * are ISO-8601 text (what the Supabase code already reads), except in the
 * Better Auth tables, which use the adapter's own Date columns.
 */
export const uuidPk = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());

export const isoNow = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

export const createdAt = () => text("created_at").notNull().default(isoNow);
export const updatedAt = () => text("updated_at").notNull().default(isoNow);

export const PLATFORMS = ["youtube", "instagram", "facebook", "threads", "tiktok", "x"] as const;
export type Platform = (typeof PLATFORMS)[number];

/** SQL list for CHECK constraints: ('a', 'b'). Values are constants, never user input. */
export const sqlList = (values: readonly string[]) => sql.raw(`(${values.map((v) => `'${v}'`).join(", ")})`);

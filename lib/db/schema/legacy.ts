import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { createdAt, uuidPk } from "./_shared";
import { user } from "./auth";

/**
 * Finished Classic videos (faceless, UGC, 3D, gameplay, fake text), copied
 * read-only from `video_generations` so the Library keeps them playable and
 * downloadable after Classic is retired. Same id as the Supabase row.
 */
export const legacyVideos = sqliteTable(
  "legacy_videos",
  {
    id: uuidPk(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    generatorFamily: text("generator_family").notNull(),
    videoType: text("video_type"),
    title: text("title").notNull().default(""),
    prompt: text("prompt").notNull().default(""),
    aspect: text("aspect").notNull(),
    durationSeconds: integer("duration_seconds"),
    videoKey: text("video_key"),
    thumbnailKey: text("thumbnail_key"),
    metadata: text("metadata", { mode: "json" }).$type<Record<string, unknown>>().notNull().default(sql`'{}'`),
    createdAt: createdAt(),
  },
  (t) => [index("legacy_videos_user_idx").on(t.userId, t.createdAt)],
);

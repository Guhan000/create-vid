import { and, desc, eq, type SQL } from "drizzle-orm";
import type { SQLiteColumn, SQLiteTable, SQLiteUpdateSetSource } from "drizzle-orm/sqlite-core";
import type { Db } from "./client";
import * as s from "./schema";

/**
 * Owner-scoped access: replaces Supabase RLS. Every read, update and delete is
 * filtered by `user_id`, and every insert has `user_id` forced to the owner,
 * whatever the caller passes. Callers never see an unscoped query builder.
 */
type OwnedTable = SQLiteTable & { id: SQLiteColumn; userId: SQLiteColumn };
type Insert<T extends OwnedTable> = Omit<T["$inferInsert"], "userId">;
type Patch<T extends OwnedTable> = Partial<Omit<T["$inferInsert"], "userId" | "id">>;

const PROTECTED = new Set(["userId", "id"]);

function stripProtected<V extends object>(values: V): V {
  return Object.fromEntries(Object.entries(values).filter(([k]) => !PROTECTED.has(k))) as V;
}

function owned<T extends OwnedTable>(db: Db, table: T, userId: string) {
  const mine = (extra?: SQL) => and(eq(table.userId, userId), extra);
  const byId = (id: string) => mine(eq(table.id, id));
  const hasUpdatedAt = "updatedAt" in table;
  return {
    list(where?: SQL) {
      return db.select().from(table as SQLiteTable).where(mine(where)).all() as Promise<T["$inferSelect"][]>;
    },
    get(id: string) {
      return db.select().from(table as SQLiteTable).where(byId(id)).get() as Promise<T["$inferSelect"] | undefined>;
    },
    async create(values: Insert<T>): Promise<T["$inferSelect"]> {
      const row = { ...(values as object), userId } as T["$inferInsert"];
      const [created] = await db.insert(table).values(row).returning();
      return created as T["$inferSelect"];
    },
    async update(id: string, patch: Patch<T>): Promise<T["$inferSelect"] | undefined> {
      const set = stripProtected(patch as object) as Record<string, unknown>;
      if (hasUpdatedAt) set.updatedAt = new Date().toISOString();
      if (Object.keys(set).length === 0) return this.get(id);
      const [row] = await db.update(table).set(set as SQLiteUpdateSetSource<T>).where(byId(id)).returning();
      return row as T["$inferSelect"] | undefined;
    },
    async remove(id: string): Promise<boolean> {
      const rows = await db.delete(table).where(byId(id)).returning({ id: table.id });
      return rows.length > 0;
    },
  };
}

/** Everything a signed-in user may touch, scoped to them. */
export function forUser(db: Db, userId: string) {
  if (!userId) throw new Error("forUser: missing userId");
  return {
    userId,
    projects: owned(db, s.studioProjects, userId),
    seriesBible: owned(db, s.studioSeriesBible, userId),
    cast: owned(db, s.studioCast, userId),
    episodes: owned(db, s.studioEpisodes, userId),
    shots: owned(db, s.studioShots, userId),
    shotVersions: owned(db, s.studioShotVersions, userId),
    timelines: owned(db, s.studioTimeline, userId),
    releasePlans: owned(db, s.studioReleasePlan, userId),
    voices: owned(db, s.customVoices, userId),
    renders: owned(db, s.renders, userId),
    apiKeys: owned(db, s.apiKeys, userId),
    mcpClients: owned(db, s.mcpClients, userId),
    socialAccounts: owned(db, s.socialAccounts, userId),
    scheduledPosts: owned(db, s.scheduledPosts, userId),
    legacyVideos: {
      list: () => owned(db, s.legacyVideos, userId).list(),
      get: (id: string) => owned(db, s.legacyVideos, userId).get(id),
      /** Newest first, one page at a time (Library, Home); optionally one generator family. */
      latest: (limit: number, offset = 0, family?: string) =>
        db
          .select()
          .from(s.legacyVideos)
          .where(and(eq(s.legacyVideos.userId, userId), family ? eq(s.legacyVideos.generatorFamily, family) : undefined))
          .orderBy(desc(s.legacyVideos.createdAt))
          .limit(limit)
          .offset(offset)
          .all(),
      /** Generator families this user has videos in (Library filters). */
      families: async () =>
        (await db.selectDistinct({ f: s.legacyVideos.generatorFamily }).from(s.legacyVideos).where(eq(s.legacyVideos.userId, userId)).all()).map((r) => r.f),
      /** Removes it from the Library (its scheduled posts go with it); the stored file is untouched. */
      remove: (id: string) => owned(db, s.legacyVideos, userId).remove(id),
    },
    /** Read-only here: balances change only through the CreditLedger DO (M3). */
    credits: {
      account: () => db.select().from(s.creditAccounts).where(eq(s.creditAccounts.userId, userId)).get(),
      transactions: () => db.select().from(s.creditTransactions).where(eq(s.creditTransactions.userId, userId)).all(),
      /** Newest first (Billing → credit history). */
      history: (limit: number) =>
        db.select().from(s.creditTransactions).where(eq(s.creditTransactions.userId, userId)).orderBy(desc(s.creditTransactions.createdAt)).limit(limit).all(),
    },
  };
}

export type UserScope = ReturnType<typeof forUser>;

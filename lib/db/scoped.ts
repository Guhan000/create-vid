import { and, asc, desc, eq, inArray, isNull, type SQL } from "drizzle-orm";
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
    /** Auto-post: connected channels, scheduled posts and their per-platform targets. */
    social: socialScope(db, userId),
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

type SocialAccount = typeof s.socialAccounts.$inferSelect;
type SocialAccountValues = Omit<typeof s.socialAccounts.$inferInsert, "id" | "userId" | "createdAt" | "updatedAt">;
/** Target statuses that have not run yet (or failed and may run again): cancellable. */
const OPEN_TARGET = ["pending", "queued", "scheduled", "failed"];

function socialScope(db: Db, userId: string) {
  const A = s.socialAccounts;
  const P = s.scheduledPosts;
  const T = s.scheduledPostTargets;
  const now = () => new Date().toISOString();
  return {
    /** Newest first. */
    accounts: () => db.select().from(A).where(eq(A.userId, userId)).orderBy(desc(A.createdAt)).all(),
    account: (id: string, platform?: string) =>
      db.select().from(A).where(and(eq(A.userId, userId), eq(A.id, id), platform ? eq(A.platform, platform) : undefined)).get(),
    /** The row a reconnect should update: same platform and provider account id. */
    findAccount: (platform: string, platformAccountId: string | null) =>
      db
        .select()
        .from(A)
        .where(and(eq(A.userId, userId), eq(A.platform, platform), platformAccountId === null ? isNull(A.platformAccountId) : eq(A.platformAccountId, platformAccountId)))
        .get(),
    async saveAccount(existingId: string | null, values: SocialAccountValues): Promise<SocialAccount> {
      if (existingId) {
        const [row] = await db.update(A).set({ ...values, updatedAt: now() }).where(and(eq(A.userId, userId), eq(A.id, existingId))).returning();
        if (row) return row;
      }
      const [row] = await db.insert(A).values({ ...values, userId }).returning();
      return row;
    },
    /** Token refresh write-back (TikTok creator info). */
    updateAccount: (id: string, patch: Partial<SocialAccountValues>) =>
      db.update(A).set({ ...patch, updatedAt: now() }).where(and(eq(A.userId, userId), eq(A.id, id))).run(),
    countAccounts: async (platform: string) => (await db.select({ id: A.id }).from(A).where(and(eq(A.userId, userId), eq(A.platform, platform))).all()).length,
    /**
     * Disconnect: open targets on this account are cancelled, all its targets
     * lose the account link, then the account row goes. Returns the posts to re-roll.
     */
    async removeAccount(id: string): Promise<string[]> {
      const mine = and(eq(T.userId, userId), eq(T.socialAccountId, id));
      const affected = await db.selectDistinct({ postId: T.scheduledPostId }).from(T).where(mine).all();
      await db.update(T).set({ status: "cancelled", errorMessage: null, updatedAt: now() }).where(and(mine, inArray(T.status, OPEN_TARGET))).run();
      await db.update(T).set({ socialAccountId: null, externalPostId: null, externalUrl: null, metadata: {}, updatedAt: now() }).where(mine).run();
      await db.delete(A).where(and(eq(A.userId, userId), eq(A.id, id))).run();
      return affected.map((r) => r.postId);
    },
    /** Posts in time order, each with its targets. */
    async posts(limit = 200) {
      const posts = await db.select().from(P).where(eq(P.userId, userId)).orderBy(asc(P.scheduledAt)).limit(limit).all();
      if (!posts.length) return [];
      const targets = await db.select().from(T).where(and(eq(T.userId, userId), inArray(T.scheduledPostId, posts.map((p) => p.id)))).all();
      return posts.map((p) => ({ ...p, targets: targets.filter((t) => t.scheduledPostId === p.id) }));
    },
    /** Cancels every target that has not published. False when the post is not this user's. */
    async cancelPost(postId: string): Promise<boolean> {
      const post = await db.select({ id: P.id }).from(P).where(and(eq(P.userId, userId), eq(P.id, postId))).get();
      if (!post) return false;
      await db
        .update(T)
        .set({ status: "cancelled", errorMessage: null, updatedAt: now() })
        .where(and(eq(T.userId, userId), eq(T.scheduledPostId, postId), inArray(T.status, OPEN_TARGET)))
        .run();
      return true;
    },
    /** Puts one failed target back in line. Returns its post id, or null. */
    async retryTarget(targetId: string): Promise<string | null> {
      const [row] = await db
        .update(T)
        .set({ status: "pending", errorMessage: null, updatedAt: now() })
        .where(and(eq(T.userId, userId), eq(T.id, targetId), eq(T.status, "failed")))
        .returning({ postId: T.scheduledPostId });
      return row?.postId ?? null;
    },
  };
}

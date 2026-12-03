import { createDb } from "./client";
import { forUser as scope, type UserScope } from "./scoped";

/**
 * Studio data access (D1). App code gets an owner-scoped view only:
 *   const db = userDb(env.DB, session.user.id);
 *   await db.projects.list();
 */
export function userDb(d1: D1Database, userId: string): UserScope {
  return scope(createDb(d1), userId);
}

export type { UserScope } from "./scoped";
export * as tables from "./schema";

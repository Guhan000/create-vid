// Database clients for the standalone Workers (social-scheduler, credit-scheduler, video-executor).
import { parseDbBackend } from "./backend";
import type { DbClient } from "./client";
import { d1ServiceClient } from "./d1/clients";
import type { D1DatabaseLike } from "./d1/runtime";

/** What a Worker's env needs for D1: the switch (a wrangler var) and the binding. */
export interface DbWorkerBindings {
  DB_BACKEND?: string;
  DB?: D1DatabaseLike;
}

/**
 * The Worker's service client: D1 when its DB_BACKEND var is "d1", otherwise whatever
 * `supabase` makes (each Worker keeps its own Supabase setup, unchanged).
 */
export function workerServiceDb(env: DbWorkerBindings, supabase: () => DbClient): DbClient {
  if (parseDbBackend(env.DB_BACKEND) !== "d1") return supabase();
  if (!env.DB) throw new Error("DB_BACKEND=d1 but this Worker has no D1 binding `DB`.");
  return d1ServiceClient(env.DB);
}

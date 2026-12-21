// Where the D1 database (and the other Cloudflare bindings) come from when DB_BACKEND=d1.
//
// - Next.js on Cloudflare (OpenNext) and `next dev` with initOpenNextCloudflareForDev: the worker's
//   env is on the global Cloudflare context (what getCloudflareContext() reads). Read directly here, so
//   Workers that share this code don't bundle OpenNext.
// - Standalone Workers (video-executor, schedulers): the worker calls setCloudflareEnv(env) first.
import type { D1DatabaseLike } from "./runtime";

const CLOUDFLARE_CONTEXT = Symbol.for("__cloudflare-context__");

type CloudflareEnv = Record<string, unknown>;

let workerEnv: CloudflareEnv | null = null;

/** A standalone Worker's env (its bindings), for code that runs outside Next.js. */
export function setCloudflareEnv(env: object): void {
  workerEnv = env as CloudflareEnv;
}

export function cloudflareEnv(): CloudflareEnv | null {
  if (workerEnv) return workerEnv;
  const context = (globalThis as Record<symbol, unknown>)[CLOUDFLARE_CONTEXT] as { env?: CloudflareEnv } | undefined;
  return context?.env ?? null;
}

/** The app's D1 database (binding `DB`). */
export function getD1Binding(): D1DatabaseLike {
  const db = cloudflareEnv()?.DB as D1DatabaseLike | undefined;
  if (!db || typeof db.prepare !== "function") {
    throw new Error("DB_BACKEND=d1 but the D1 binding `DB` is missing (wrangler config, or next.config dev setup).");
  }
  return db;
}

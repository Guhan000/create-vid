/**
 * The Studio D1 binding for the current request (OpenNext on Workers; in
 * `next dev` it comes from wrangler.studio-dev.jsonc). Imported lazily so
 * modules that merely reference it stay loadable in Node tests.
 */
export async function getStudioD1(): Promise<D1Database> {
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = await getCloudflareContext({ async: true });
  const db = (env as unknown as { DB?: D1Database }).DB;
  if (!db) throw new Error("Studio D1 binding DB is missing");
  return db;
}

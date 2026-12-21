// Which database and login the app runs on: "supabase" (today) or "d1" (Cloudflare D1 + Better Auth,
// docs/cf-migration/plan.md). Unset means "supabase", so nothing changes until the switch is set.
//
// Next.js: next.config.ts inlines DB_BACKEND at build time, so the server and the browser always
// agree. Workers: a wrangler var (DB_BACKEND), passed in as `value`.
export type DbBackend = "supabase" | "d1";

export function parseDbBackend(value: string | undefined | null): DbBackend {
  const backend = (value ?? "supabase").trim().toLowerCase() || "supabase";
  if (backend === "supabase" || backend === "d1") return backend;
  throw new Error(`DB_BACKEND must be "supabase" or "d1", not "${value}"`);
}

/** The app's backend. `process.env.DB_BACKEND` is written out literally so Next.js can inline it. */
export function getDbBackend(): DbBackend {
  return parseDbBackend(process.env.DB_BACKEND);
}

export function isD1Backend(): boolean {
  return getDbBackend() === "d1";
}

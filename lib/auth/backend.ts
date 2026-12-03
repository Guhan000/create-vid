/**
 * Which login system the app uses. Read at build time (NEXT_PUBLIC_), so the
 * browser bundle and the server agree.
 *
 * - "supabase" (default, prod today): Supabase magic link + Google, unchanged.
 * - "studio": Better Auth on D1 (email code + Google). Dev only until cutover.
 */
export type AuthBackend = "supabase" | "studio";

export const AUTH_BACKEND: AuthBackend =
  process.env.NEXT_PUBLIC_AUTH_BACKEND === "studio" ? "studio" : "supabase";

export const isStudioAuth = AUTH_BACKEND === "studio";

/** Where people land after signing in. */
export const STUDIO_HOME = "/studio";

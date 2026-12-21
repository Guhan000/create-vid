// The app's Better Auth instance (DB_BACKEND=d1 only). Server code: route handler, middleware,
// lib/auth/session.ts. Settings live in better-auth-config.ts.
import { nextCookies } from "better-auth/next-js";
import { cloudflareEnv, getD1Binding } from "@/lib/db/d1/binding";
import type { D1DatabaseLike } from "@/lib/db/d1/runtime";
import { createAuth, type Auth } from "@/lib/auth/better-auth-config";
import { createProfileForNewUser } from "@/lib/auth/d1-profile";
import { sendMagicLinkEmail, type EmailBinding } from "@/lib/auth/magic-link-email";
import { supabaseSessionVerifier } from "@/lib/auth/supabase-bridge-verify";

const instances = new WeakMap<D1DatabaseLike, Auth>();

/** A secret or setting: process.env (next dev, OpenNext) or the Worker's env. */
function setting(name: string): string | undefined {
  const value = process.env[name] ?? cloudflareEnv()?.[name];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function required(name: string): string {
  const value = setting(name);
  if (!value) throw new Error(`${name} is not set (needed when DB_BACKEND=d1).`);
  return value;
}

/**
 * Phase 5b: end of the session-bridge window (SUPABASE_BRIDGE_UNTIL, an ISO date: cutover + 30 days).
 * Unset or invalid = no bridge.
 */
export function supabaseBridgeUntil(): Date | null {
  const value = setting("SUPABASE_BRIDGE_UNTIL");
  const until = value ? new Date(value) : null;
  return until && Number.isFinite(until.getTime()) ? until : null;
}

function supabaseBridgeOptions() {
  const until = supabaseBridgeUntil();
  // Literal reads, so Next.js inlines the public values at build time.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? setting("NEXT_PUBLIC_SUPABASE_URL");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? setting("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!until || !url || !key) return null;
  return { until, verify: supabaseSessionVerifier(url, key) };
}

export function getAuth(): Auth {
  const db = getD1Binding();
  const existing = instances.get(db);
  if (existing) return existing;

  const baseURL = setting("BETTER_AUTH_URL") ?? required("NEXT_PUBLIC_APP_URL");
  const googleId = setting("GOOGLE_CLIENT_ID");
  const googleSecret = setting("GOOGLE_CLIENT_SECRET");
  const auth = createAuth({
    database: db,
    baseURL,
    secret: required("BETTER_AUTH_SECRET"),
    google: googleId && googleSecret ? { clientId: googleId, clientSecret: googleSecret } : null,
    sendMagicLink: ({ email, url }) =>
      sendMagicLinkEmail(cloudflareEnv()?.EMAIL as EmailBinding | undefined, {
        email,
        url,
        from: setting("AUTH_EMAIL_FROM"),
      }),
    onUserCreated: (user) => createProfileForNewUser(db, user),
    supabaseBridge: supabaseBridgeOptions(),
    plugins: [nextCookies()],
  });
  instances.set(db, auth);
  return auth;
}

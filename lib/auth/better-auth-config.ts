// Better Auth settings for DB_BACKEND=d1 (Phase 4, docs/cf-migration/phase4-auth.md).
// No Next.js imports: the schema generator (scripts/cf-migration/generate-auth-schema.mjs) and the
// tests build Better Auth from this same file, so db/migrations/0003_auth.sql matches what runs.
import { betterAuth, type BetterAuthOptions, type BetterAuthPlugin } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { magicLink } from "better-auth/plugins/magic-link";
import { supabaseBridge, type SupabaseBridgeOptions } from "./supabase-bridge";

export const AUTH_BASE_PATH = "/api/auth";

/**
 * Readable by the browser (the session cookie is httpOnly): "probably signed in". Public pages use
 * it only to skip loading the auth client for signed-out visitors, as the Supabase cookie did.
 * Never grants anything.
 */
export const SESSION_HINT_COOKIE = "cv_signed_in";

/** Sessions last 60 days and renew once a day while used, so active users stay signed in. */
export const SESSION_MAX_AGE_SECONDS = 60 * 24 * 60 * 60;

/** Same as Supabase's magic links: valid for one hour. */
export const MAGIC_LINK_EXPIRES_SECONDS = 60 * 60;

export interface AuthUserRecord {
  id: string;
  email: string;
  name: string;
  image?: string | null;
  emailVerified: boolean;
  createdAt: Date;
  signupProvider?: string | null;
}

export interface AuthConfigInput {
  /** The D1 binding (or a node:sqlite database, for the schema generator). */
  database: unknown;
  baseURL: string;
  secret: string;
  google?: { clientId: string; clientSecret: string } | null;
  sendMagicLink: (data: { email: string; url: string }) => Promise<void>;
  /** After a new user row is written: create the profile (the Postgres on_auth_user_created trigger). */
  onUserCreated?: (user: AuthUserRecord) => Promise<void>;
  trustedOrigins?: string[];
  /** Phase 5b: sign in visitors who still hold a valid Supabase session. */
  supabaseBridge?: SupabaseBridgeOptions | null;
  plugins?: BetterAuthPlugin[];
}

/** Supabase's app_metadata.provider: the method the account was created with. */
function signupProviderOf(path: string | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("/callback/")) return path.slice("/callback/".length) || null;
  if (path.startsWith("/magic-link/verify")) return "email";
  return null;
}

export function authOptions(input: AuthConfigInput): BetterAuthOptions {
  const secure = input.baseURL.startsWith("https://");
  const hint = (value: boolean) => ({
    httpOnly: false,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: value ? SESSION_MAX_AGE_SECONDS : 0,
  });

  return {
    appName: "CreatVid",
    baseURL: input.baseURL,
    basePath: AUTH_BASE_PATH,
    secret: input.secret,
    database: input.database as BetterAuthOptions["database"],
    trustedOrigins: input.trustedOrigins,
    // Ids stay UUIDs: users imported from Supabase keep theirs, and every app table's user_id is a uuid.
    advanced: { database: { generateId: "uuid" } },
    session: {
      expiresIn: SESSION_MAX_AGE_SECONDS,
      updateAge: 24 * 60 * 60,
      // A signed copy of the session in a cookie for 5 minutes: most requests skip the database.
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    user: {
      additionalFields: {
        signupProvider: { type: "string", required: false, input: false },
      },
    },
    account: {
      // Google and email sign-ins with the same address are one account, as in Supabase.
      accountLinking: { enabled: true, trustedProviders: ["google"] },
    },
    socialProviders: input.google
      ? { google: { clientId: input.google.clientId, clientSecret: input.google.clientSecret } }
      : undefined,
    plugins: [
      magicLink({
        expiresIn: MAGIC_LINK_EXPIRES_SECONDS,
        sendMagicLink: ({ email, url }) => input.sendMagicLink({ email, url }),
      }),
      ...(input.supabaseBridge ? [supabaseBridge(input.supabaseBridge)] : []),
      ...(input.plugins ?? []),
    ],
    databaseHooks: {
      user: {
        create: {
          before: async (user, ctx) => ({
            data: { ...user, signupProvider: signupProviderOf(ctx?.path) },
          }),
          after: async (user) => {
            await input.onUserCreated?.(user as AuthUserRecord);
          },
        },
      },
    },
    hooks: {
      after: createAuthMiddleware(async (ctx) => {
        // Only on browser requests; server calls (auth.api.*) can't set cookies everywhere.
        if (!ctx.request) return;
        if (ctx.context.newSession) {
          ctx.setCookie(SESSION_HINT_COOKIE, "1", hint(true));
        } else if (ctx.path === "/sign-out") {
          ctx.setCookie(SESSION_HINT_COOKIE, "", hint(false));
        } else if (ctx.path === "/get-session") {
          const signedIn = Boolean((ctx.context.returned as { session?: unknown } | null)?.session);
          ctx.setCookie(SESSION_HINT_COOKIE, signedIn ? "1" : "", hint(signedIn));
        }
      }),
    },
  };
}

export function createAuth(input: AuthConfigInput) {
  return betterAuth(authOptions(input));
}

export type Auth = ReturnType<typeof createAuth>;

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP } from "better-auth/plugins/email-otp";
import { createDb } from "@/lib/db/client";
import { account, creditAccounts, session, user, verification } from "@/lib/db/schema";
import type { SendOtp } from "./email";

/**
 * Better Auth for CreatVid Studio: email code + Google, stored in D1.
 * Pure factory (no Next or Cloudflare imports) so tests can build it over an
 * in-memory D1.
 *
 * - Ids are UUIDs, so users imported from Supabase keep theirs.
 * - Google links to an existing user with the same verified email.
 * - A new user gets an empty credit account (no welcome credits: no free tier).
 */
export type StudioAuthOptions = {
  d1: D1Database;
  secret: string;
  baseURL: string;
  sendOtp: SendOtp;
  google?: { clientId: string; clientSecret: string };
  trustedOrigins?: string[];
  /** After a new user is stored (e.g. affiliate signup). Must not throw or block login. */
  onUserCreated?: (user: { id: string; email: string }, headers: Headers | null) => void;
};

export function createAuth(opts: StudioAuthOptions) {
  const db = createDb(opts.d1);
  return betterAuth({
    appName: "CreatVid",
    baseURL: opts.baseURL,
    basePath: "/api/auth",
    secret: opts.secret,
    trustedOrigins: opts.trustedOrigins,
    telemetry: { enabled: false },
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: { user, session, account, verification },
      // D1 has no interactive transactions.
      transaction: false,
    }),
    advanced: { database: { generateId: "uuid" } },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      // Signed session copy in a cookie: most requests skip the D1 lookup.
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    account: { accountLinking: { enabled: true, trustedProviders: ["google"] } },
    socialProviders: opts.google
      ? { google: { clientId: opts.google.clientId, clientSecret: opts.google.clientSecret, prompt: "select_account" } }
      : {},
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 10 * 60,
        allowedAttempts: 5,
        storeOTP: "hashed",
        sendVerificationOTP: ({ email, otp, type }) => opts.sendOtp({ email, otp, type }),
      }),
    ],
    databaseHooks: {
      user: {
        create: {
          after: async (created, context) => {
            await db.insert(creditAccounts).values({ userId: created.id }).onConflictDoNothing();
            try {
              opts.onUserCreated?.({ id: created.id, email: created.email }, context?.headers ?? context?.request?.headers ?? null);
            } catch {
              // Signup side effects never block login.
            }
          },
        },
      },
    },
  });
}

export type StudioAuth = ReturnType<typeof createAuth>;

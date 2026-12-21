// Phase 5b: the session bridge. For a set time after the cutover, a visitor who still has a valid
// Supabase session is signed into Better Auth silently, so nobody is logged out by the move.
//
// GET  /api/auth/supabase-bridge?next=/path   the middleware sends page requests here; redirects back
// POST /api/auth/supabase-bridge              the browser calls it on public pages; answers JSON
//
// The Supabase session is checked by Supabase Auth itself (verify, below; it stays online, read-only,
// for the window). The user must already exist in D1 under the same id (the import copied them).
// Supabase's cookies are always removed afterwards, so each browser is bridged at most once.
import { createAuthEndpoint, getSessionFromCtx } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import type { BetterAuthPlugin } from "better-auth";
import { safeRedirectPath } from "./safe-redirect";

export const SUPABASE_BRIDGE_PATH = "/supabase-bridge";
/** Set on every bridge attempt; the middleware won't redirect again while it lasts (no loops). */
export const BRIDGE_TRIED_COOKIE = "cv_bridge_tried";

/** Supabase's auth cookies: sb-<project>-auth-token, split into .0/.1 chunks, and the PKCE verifier. */
const SUPABASE_COOKIE = /^sb-[^=]+-auth-token(?:-code-verifier)?(?:\.\d+)?$/;

export interface VerifiedSupabaseUser {
  id: string;
  email: string | null;
}

export interface SupabaseBridgeOptions {
  /** End of the bridge window; null or past = the bridge is off (old cookies are still removed). */
  until: Date | null;
  /** Asks Supabase Auth who the request's Supabase cookies belong to; null when not valid. */
  verify: (request: Request) => Promise<VerifiedSupabaseUser | null>;
  /** The hint cookie the browser reads (set like any other new session). */
  onSignedIn?: (setCookie: (name: string, value: string, options: Record<string, unknown>) => void) => void;
  now?: () => Date;
}

export type BridgeResult = "bridged" | "already_signed_in" | "no_supabase_session" | "window_closed" | "invalid" | "unknown_user" | "email_mismatch";

export function supabaseCookieNames(cookieHeader: string | null): string[] {
  if (!cookieHeader) return [];
  return cookieHeader
    .split(";")
    .map((part) => part.trim().split("=")[0])
    .filter((name) => SUPABASE_COOKIE.test(name));
}

export function hasSupabaseCookies(cookieHeader: string | null): boolean {
  return supabaseCookieNames(cookieHeader).length > 0;
}

/** Old Supabase cookies, and no bridge attempt in the last 10 minutes. */
export function shouldTryBridge(cookieHeader: string | null): boolean {
  if (!hasSupabaseCookies(cookieHeader)) return false;
  return !(cookieHeader ?? "").split(";").some((part) => part.trim().startsWith(`${BRIDGE_TRIED_COOKIE}=`));
}

export function bridgeOpen(until: Date | null, now = new Date()): boolean {
  return Boolean(until && Number.isFinite(until.getTime()) && now < until);
}

export function supabaseBridge(options: SupabaseBridgeOptions): BetterAuthPlugin {
  return {
    id: "supabase-bridge",
    endpoints: {
      supabaseBridge: createAuthEndpoint(
        SUPABASE_BRIDGE_PATH,
        { method: ["GET", "POST"], requireRequest: true },
        async (ctx) => {
          const request = ctx.request as Request;
          const cookieHeader = request.headers.get("cookie");
          const names = supabaseCookieNames(cookieHeader);

          const finish = (result: BridgeResult) => {
            for (const name of names) ctx.setCookie(name, "", { path: "/", maxAge: 0 });
            if (names.length > 0) ctx.setCookie(BRIDGE_TRIED_COOKIE, "1", { path: "/", maxAge: 600, httpOnly: true, sameSite: "lax", secure: new URL(request.url).protocol === "https:" });
            if (request.method === "GET") {
              const next = safeRedirectPath(new URL(request.url).searchParams.get("next"), "/dashboard");
              throw ctx.redirect(next);
            }
            return ctx.json({ result });
          };

          if (names.length === 0) return finish("no_supabase_session");
          if (!bridgeOpen(options.until, options.now?.() ?? new Date())) return finish("window_closed");
          if (await getSessionFromCtx(ctx)) return finish("already_signed_in");

          let verified: VerifiedSupabaseUser | null = null;
          try {
            verified = await options.verify(request);
          } catch {
            verified = null;
          }
          if (!verified) return finish("invalid");

          const user = await ctx.context.internalAdapter.findUserById(verified.id);
          if (!user) {
            ctx.context.logger.error("Supabase bridge: user not found in D1", verified.id);
            return finish("unknown_user");
          }
          if (verified.email && user.email.toLowerCase() !== verified.email.toLowerCase()) {
            ctx.context.logger.error("Supabase bridge: email differs between Supabase and D1", verified.id);
            return finish("email_mismatch");
          }

          const session = await ctx.context.internalAdapter.createSession(user.id);
          await setSessionCookie(ctx, { session, user });
          options.onSignedIn?.((name, value, cookieOptions) => ctx.setCookie(name, value, cookieOptions));
          return finish("bridged");
        },
      ),
    },
  } satisfies BetterAuthPlugin;
}

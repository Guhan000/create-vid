import { createClient } from "@/lib/supabase/server";
import { ensureAuthProfile } from "@/lib/auth/profile";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { keepAlive } from "@/lib/analytics/keep-alive";
import { captureServerEvents } from "@/lib/analytics/server-capture";
import { AFFONSO_REFERRAL_COOKIE, parseReferralId, recordReferredSignup } from "@/lib/affiliate/affonso";
import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const DEFAULT_REDIRECT = "/dashboard";
const VERIFY_REDIRECT = "/auth/verify";

/**
 * Relative Location, so the browser stays on the host it signed in from. Behind
 * a proxy or tunnel request.url can carry the internal host (localhost:3000).
 * `path` is a constant or came through safeRedirectPath; it is sent verbatim,
 * never re-normalized ("/.//x" must not collapse into protocol-relative "//x").
 */
function buildRedirect(path: string, error?: string): NextResponse {
  const location = error ? `${path}?error=${encodeURIComponent(error)}` : path;
  return new NextResponse(null, { status: 307, headers: { Location: location } });
}

// A profile row is created by a database trigger, so it can't tell a first
// login apart. An account created within the last hour counts as a signup;
// an email link can arrive minutes after the account is created.
const NEW_ACCOUNT_WINDOW_MS = 60 * 60 * 1000;

function isNewAccount(createdAt: string | undefined): boolean {
  const created = createdAt ? Date.parse(createdAt) : Number.NaN;
  return Number.isFinite(created) && Date.now() - created < NEW_ACCOUNT_WINDOW_MS;
}

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = searchParams.get("next") ?? DEFAULT_REDIRECT;
  const errorParam = searchParams.get("error");

  if (errorParam) {
    return buildRedirect("/", errorParam);
  }

  const supabase = await createClient();
  let exchangeError: string | null = null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      exchangeError = error.message;
    }
  } else if (tokenHash && type) {
    const otpType = type as EmailOtpType;
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType,
    });
    if (error) {
      exchangeError = error.message;
    }
  } else {
    exchangeError = "missing_auth_params";
  }

  if (exchangeError) {
    return buildRedirect("/", exchangeError);
  }

  const safeNext = safeRedirectPath(next, DEFAULT_REDIRECT);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return buildRedirect("/", "auth_session_missing");
  }

  try {
    await ensureAuthProfile(user);
  } catch (error) {
    console.error(
      "Auth profile synchronization failed",
      error instanceof Error ? error.message : "Database request failed",
    );
    return buildRedirect("/", "profile_sync_failed");
  }

  const provider = user.app_metadata?.provider;
  const isVerified = Boolean(user.email_confirmed_at);
  if (provider === "email" && !isVerified) {
    return buildRedirect(VERIFY_REDIRECT);
  }

  if (isNewAccount(user.created_at)) {
    const referralId = parseReferralId((await cookies()).get(AFFONSO_REFERRAL_COOKIE)?.value);
    // Analytics only: not awaited and never throws, so login is unaffected.
    keepAlive(captureServerEvents({
      distinctId: user.id,
      events: [{
        event: "user_signed_up",
        properties: { method: typeof provider === "string" ? provider : "unknown", affiliate_referred: Boolean(referralId) },
        setPersonProperties: { affiliate_referred: Boolean(referralId) },
      }],
    }));
    // Affiliate attribution: not awaited and never throws, same as above.
    if (referralId) keepAlive(recordReferredSignup(user, referralId));
  }

  return buildRedirect(safeNext);
}

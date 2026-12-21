import { encryptSecret } from "@/lib/social/encryption";
import {
  exchangeYouTubeCode,
  fetchGoogleAccountProfile,
} from "@/lib/social/youtube";
import * as socialAccountsDb from "@/lib/db/social-accounts";
import { NextRequest, NextResponse } from "next/server";
import { getRequestAuth } from "@/lib/auth/session";

function scheduleUrl(path = "/dashboard/schedule-post"): URL {
  return new URL(path, process.env.NEXT_PUBLIC_APP_URL);
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  const expectedState = request.cookies.get("cv_youtube_oauth_state")?.value;

  if (error) {
    return NextResponse.redirect(
      scheduleUrl(`/dashboard/schedule-post?connect=failed&reason=${encodeURIComponent(error)}`),
    );
  }
  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(scheduleUrl("/dashboard/schedule-post?connect=failed"));
  }

  const { supabase, user } = await getRequestAuth();
  if (!user) {
    return NextResponse.redirect(scheduleUrl("/"));
  }

  try {
    const token = await exchangeYouTubeCode(code);
    const profile = await fetchGoogleAccountProfile(token.access_token);
    const expiresAt = token.expires_in
      ? new Date(Date.now() + token.expires_in * 1000).toISOString()
      : null;
    const existing = await socialAccountsDb.findYouTubeAccount(supabase, user.id, profile?.id || null);
    const refreshTokenEncrypted = token.refresh_token
      ? encryptSecret(token.refresh_token)
      : existing.data?.refresh_token_encrypted ?? null;

    const payload = {
      user_id: user.id,
      platform: "youtube" as const,
      platform_account_id: profile?.id ?? null,
      display_name: profile?.name ?? profile?.email ?? "YouTube account",
      access_token_encrypted: encryptSecret(token.access_token),
      refresh_token_encrypted: refreshTokenEncrypted,
      expires_at: expiresAt,
      scopes: token.scope?.split(/\s+/).filter(Boolean) ?? [],
      status: "connected" as const,
      last_verified_at: new Date().toISOString(),
      metadata: {
        tokenType: token.token_type,
        email: profile?.email ?? null,
        picture: profile?.picture ?? null,
      },
    };
    const result = existing.data?.id
      ? await socialAccountsDb.updateSocialAccount(supabase, existing.data.id, payload)
      : await socialAccountsDb.insertSocialAccount(supabase, payload);
    if (result.error) {
      throw new Error(result.error.message);
    }

    const response = NextResponse.redirect(scheduleUrl("/dashboard/schedule-post?connect=ok"));
    response.cookies.delete("cv_youtube_oauth_state");
    return response;
  } catch (err) {
    const reason = err instanceof Error ? err.message : "connect failed";
    return NextResponse.redirect(
      scheduleUrl(`/dashboard/schedule-post?connect=failed&reason=${encodeURIComponent(reason)}`),
    );
  }
}

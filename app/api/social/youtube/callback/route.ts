import { connectingUser, findSocialAccount, saveSocialAccount, scheduleReturnUrl, signInUrl } from "@/lib/social/account-store";
import { encryptSecret } from "@/lib/social/encryption";
import {
  exchangeYouTubeCode,
  fetchGoogleAccountProfile,
} from "@/lib/social/youtube";
import { NextRequest, NextResponse } from "next/server";

/** "?connect=…" back to the schedule screen; "/" means sign in. */
function scheduleUrl(path = ""): URL {
  if (path === "/") return signInUrl();
  return scheduleReturnUrl(path.replace(/^\/dashboard\/schedule-post/, ""));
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

  const user = await connectingUser();
  if (!user) {
    return NextResponse.redirect(scheduleUrl("/"));
  }

  try {
    const token = await exchangeYouTubeCode(code);
    const profile = await fetchGoogleAccountProfile(token.access_token);
    const expiresAt = token.expires_in
      ? new Date(Date.now() + token.expires_in * 1000).toISOString()
      : null;
    const existing = await findSocialAccount(user.id, "youtube", profile?.id ?? null);
    const refreshTokenEncrypted = token.refresh_token
      ? encryptSecret(token.refresh_token)
      : existing?.refresh_token_encrypted ?? null;

    const payload = {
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
    await saveSocialAccount(user.id, existing?.id ?? null, payload);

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

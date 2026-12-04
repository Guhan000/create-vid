import { connectingUser, findSocialAccount, saveSocialAccount, scheduleReturnUrl, signInUrl } from "@/lib/social/account-store";
import { encryptSecret } from "@/lib/social/encryption";
import { exchangeInstagramCode, fetchInstagramProfile } from "@/lib/social/instagram";
import { isSocialPlatformEnabled } from "@/lib/social/platforms";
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
  const providerError = url.searchParams.get("error") ?? url.searchParams.get("error_reason");
  const expectedState = request.cookies.get("cv_instagram_oauth_state")?.value;
  if (providerError) {
    return NextResponse.redirect(scheduleUrl(`?connect=failed&reason=${encodeURIComponent(providerError)}`));
  }
  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(scheduleUrl("?connect=failed&reason=invalid_state"));
  }

  const user = await connectingUser();
  if (!user) return NextResponse.redirect(scheduleUrl("/"));
  if (!isSocialPlatformEnabled("instagram", user.id)) {
    return NextResponse.redirect(scheduleUrl("?connect=disabled"));
  }

  try {
    const token = await exchangeInstagramCode(code);
    const profile = await fetchInstagramProfile(token.access_token);
    const existing = await findSocialAccount(user.id, "instagram", profile.id);
    const payload = {
      platform: "instagram" as const,
      platform_account_id: profile.id,
      display_name: `@${profile.username}`,
      access_token_encrypted: encryptSecret(token.access_token),
      refresh_token_encrypted: null,
      expires_at: token.expires_in
        ? new Date(Date.now() + token.expires_in * 1000).toISOString()
        : null,
      scopes: token.permissions ?? ["instagram_business_basic", "instagram_business_content_publish"],
      status: "connected" as const,
      last_verified_at: new Date().toISOString(),
      metadata: {
        username: profile.username,
        accountType: profile.accountType,
        picture: profile.picture,
      },
    };
    await saveSocialAccount(user.id, existing?.id ?? null, payload);

    const response = NextResponse.redirect(scheduleUrl("?connect=instagram_ok"));
    response.cookies.delete("cv_instagram_oauth_state");
    return response;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Instagram connection failed";
    return NextResponse.redirect(scheduleUrl(`?connect=failed&reason=${encodeURIComponent(reason)}`));
  }
}

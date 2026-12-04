import { connectingUser, findSocialAccount, saveSocialAccount, scheduleReturnUrl, signInUrl } from "@/lib/social/account-store";
import { encryptSecret } from "@/lib/social/encryption";
import { exchangeFacebookCode, fetchFacebookPages } from "@/lib/social/facebook";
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
  const expectedState = request.cookies.get("cv_facebook_oauth_state")?.value;
  if (providerError) return NextResponse.redirect(scheduleUrl(`?connect=failed&reason=${encodeURIComponent(providerError)}`));
  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(scheduleUrl("?connect=failed&reason=invalid_state"));
  }
  const user = await connectingUser();
  if (!user) return NextResponse.redirect(scheduleUrl("/"));
  if (!isSocialPlatformEnabled("facebook", user.id)) return NextResponse.redirect(scheduleUrl("?connect=disabled"));

  try {
    const token = await exchangeFacebookCode(code);
    const pages = await fetchFacebookPages(token.access_token);
    if (pages.length === 0) throw new Error("No Facebook Page with publishing access was found.");
    const expiresAt = token.expires_in ? new Date(Date.now() + token.expires_in * 1000).toISOString() : null;
    for (const page of pages) {
      const existing = await findSocialAccount(user.id, "facebook", page.id);
      const payload = {
        platform: "facebook" as const,
        platform_account_id: page.id,
        display_name: page.name,
        access_token_encrypted: encryptSecret(page.accessToken),
        refresh_token_encrypted: encryptSecret(token.access_token),
        expires_at: expiresAt,
        scopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
        status: "connected" as const,
        last_verified_at: new Date().toISOString(),
        metadata: { picture: page.picture, tasks: page.tasks },
      };
      await saveSocialAccount(user.id, existing?.id ?? null, payload);
    }
    const response = NextResponse.redirect(scheduleUrl("?connect=facebook_ok"));
    response.cookies.delete("cv_facebook_oauth_state");
    return response;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Facebook connection failed";
    return NextResponse.redirect(scheduleUrl(`?connect=failed&reason=${encodeURIComponent(reason)}`));
  }
}

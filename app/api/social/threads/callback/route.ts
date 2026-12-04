import { connectingUser, findSocialAccount, saveSocialAccount, scheduleReturnUrl, signInUrl } from "@/lib/social/account-store";
import { encryptSecret } from "@/lib/social/encryption";
import { isSocialPlatformEnabled } from "@/lib/social/platforms";
import { exchangeThreadsCode, fetchThreadsProfile } from "@/lib/social/threads";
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
  const expectedState = request.cookies.get("cv_threads_oauth_state")?.value;
  if (providerError) return NextResponse.redirect(scheduleUrl(`?connect=failed&reason=${encodeURIComponent(providerError)}`));
  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(scheduleUrl("?connect=failed&reason=invalid_state"));
  }
  const user = await connectingUser();
  if (!user) return NextResponse.redirect(scheduleUrl("/"));
  if (!isSocialPlatformEnabled("threads", user.id)) return NextResponse.redirect(scheduleUrl("?connect=disabled"));

  try {
    const token = await exchangeThreadsCode(code);
    const profile = await fetchThreadsProfile(token.access_token);
    const existing = await findSocialAccount(user.id, "threads", profile.id);
    const payload = {
      platform: "threads" as const,
      platform_account_id: profile.id,
      display_name: `@${profile.username}`,
      access_token_encrypted: encryptSecret(token.access_token),
      refresh_token_encrypted: null,
      expires_at: token.expires_in ? new Date(Date.now() + token.expires_in * 1000).toISOString() : null,
      scopes: ["threads_basic", "threads_content_publish"],
      status: "connected" as const,
      last_verified_at: new Date().toISOString(),
      metadata: { username: profile.username, picture: profile.picture },
    };
    await saveSocialAccount(user.id, existing?.id ?? null, payload);
    const response = NextResponse.redirect(scheduleUrl("?connect=threads_ok"));
    response.cookies.delete("cv_threads_oauth_state");
    return response;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Threads connection failed";
    return NextResponse.redirect(scheduleUrl(`?connect=failed&reason=${encodeURIComponent(reason)}`));
  }
}

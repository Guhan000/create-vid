import { encryptSecret } from "@/lib/social/encryption";
import { isSocialPlatformEnabled } from "@/lib/social/platforms";
import { assertXPublishingScopes, exchangeXCode, fetchXProfile, parseXScopes } from "@/lib/social/x";
import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

function scheduleUrl(path = "/dashboard/schedule-post"): URL {
  const resolvedPath = path.startsWith("?") ? `/dashboard/schedule-post${path}` : path;
  return new URL(resolvedPath, process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000");
}

function clearOAuthCookies(response: NextResponse): NextResponse {
  response.cookies.delete("cv_x_oauth_state");
  response.cookies.delete("cv_x_oauth_verifier");
  return response;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const providerError = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");
  const expectedState = request.cookies.get("cv_x_oauth_state")?.value;
  const verifier = request.cookies.get("cv_x_oauth_verifier")?.value;
  if (providerError) {
    return clearOAuthCookies(NextResponse.redirect(scheduleUrl(
      `?connect=failed&reason=${encodeURIComponent(errorDescription || providerError)}`,
    )));
  }
  if (!code || !state || !expectedState || !verifier || state !== expectedState) {
    return clearOAuthCookies(NextResponse.redirect(scheduleUrl("?connect=failed&reason=invalid_state")));
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return clearOAuthCookies(NextResponse.redirect(scheduleUrl("/")));
  if (!isSocialPlatformEnabled("x", user.id)) {
    return clearOAuthCookies(NextResponse.redirect(scheduleUrl("?connect=disabled")));
  }

  try {
    const token = await exchangeXCode(code, verifier);
    const scopes = parseXScopes(token.scope);
    assertXPublishingScopes(scopes);
    const profile = await fetchXProfile(token.access_token);
    const { data: existing } = await supabase.from("social_accounts").select("id")
      .eq("user_id", user.id).eq("platform", "x").eq("platform_account_id", profile.id).maybeSingle();
    const payload = {
      user_id: user.id,
      platform: "x" as const,
      platform_account_id: profile.id,
      display_name: `@${profile.username}`,
      access_token_encrypted: encryptSecret(token.access_token),
      refresh_token_encrypted: encryptSecret(token.refresh_token),
      expires_at: new Date(Date.now() + token.expires_in * 1000).toISOString(),
      scopes,
      status: "connected" as const,
      last_verified_at: new Date().toISOString(),
      metadata: { username: profile.username, name: profile.name, picture: profile.picture },
    };
    const result = existing?.id
      ? await supabase.from("social_accounts").update(payload).eq("id", existing.id)
      : await supabase.from("social_accounts").insert(payload);
    if (result.error) throw new Error(result.error.message);
    return clearOAuthCookies(NextResponse.redirect(scheduleUrl("?connect=x_ok")));
  } catch (error) {
    const reason = error instanceof Error ? error.message : "X connection failed";
    return clearOAuthCookies(NextResponse.redirect(
      scheduleUrl(`?connect=failed&reason=${encodeURIComponent(reason)}`),
    ));
  }
}

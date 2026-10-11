import { encryptSecret } from "@/lib/social/encryption";
import { isSocialPlatformEnabled } from "@/lib/social/platforms";
import { exchangeTikTokCode, fetchTikTokProfile } from "@/lib/social/tiktok";
import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

function scheduleUrl(path = "/dashboard/schedule-post"): URL {
  const resolvedPath = path.startsWith("?") ? `/dashboard/schedule-post${path}` : path;
  return new URL(resolvedPath, process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000");
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const providerError = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");
  const expectedState = request.cookies.get("cv_tiktok_oauth_state")?.value;
  if (providerError) {
    return NextResponse.redirect(scheduleUrl(`?connect=failed&reason=${encodeURIComponent(errorDescription || providerError)}`));
  }
  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(scheduleUrl("?connect=failed&reason=invalid_state"));
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(scheduleUrl("/"));
  if (!isSocialPlatformEnabled("tiktok", user.id)) {
    return NextResponse.redirect(scheduleUrl("?connect=disabled"));
  }

  try {
    const token = await exchangeTikTokCode(code);
    const scopes = token.scope.split(",").filter(Boolean);
    if (!scopes.includes("video.publish")) {
      throw new Error("TikTok did not grant the video.publish permission.");
    }
    const profile = await fetchTikTokProfile(token.access_token, token.open_id);
    const { data: existing } = await supabase
      .from("social_accounts")
      .select("id")
      .eq("user_id", user.id)
      .eq("platform", "tiktok")
      .eq("platform_account_id", profile.openId)
      .maybeSingle();
    const payload = {
      user_id: user.id,
      platform: "tiktok" as const,
      platform_account_id: profile.openId,
      display_name: profile.displayName,
      access_token_encrypted: encryptSecret(token.access_token),
      refresh_token_encrypted: encryptSecret(token.refresh_token),
      expires_at: new Date(Date.now() + token.expires_in * 1000).toISOString(),
      scopes,
      status: "connected" as const,
      last_verified_at: new Date().toISOString(),
      metadata: {
        picture: profile.avatarUrl,
        refreshExpiresAt: new Date(Date.now() + token.refresh_expires_in * 1000).toISOString(),
      },
    };
    const result = existing?.id
      ? await supabase.from("social_accounts").update(payload).eq("id", existing.id)
      : await supabase.from("social_accounts").insert(payload);
    if (result.error) throw new Error(result.error.message);

    const response = NextResponse.redirect(scheduleUrl("?connect=tiktok_ok"));
    response.cookies.delete("cv_tiktok_oauth_state");
    return response;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "TikTok connection failed";
    return NextResponse.redirect(scheduleUrl(`?connect=failed&reason=${encodeURIComponent(reason)}`));
  }
}

import { buildInstagramAuthUrl } from "@/lib/social/instagram";
import { isSocialPlatformEnabled } from "@/lib/social/platforms";
import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getRequestAuth } from "@/lib/auth/session";

export async function GET(): Promise<NextResponse> {
  const { user } = await getRequestAuth();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  if (!user) return NextResponse.redirect(new URL("/", appUrl));
  if (!isSocialPlatformEnabled("instagram", user.id)) {
    return NextResponse.redirect(new URL("/dashboard/schedule-post?connect=disabled", appUrl));
  }

  const state = randomBytes(24).toString("base64url");
  const response = NextResponse.redirect(buildInstagramAuthUrl(state));
  response.cookies.set("cv_instagram_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 10 * 60,
  });
  return response;
}

import { connectingUser, scheduleReturnUrl, signInUrl } from "@/lib/social/account-store";
import { isSocialPlatformEnabled } from "@/lib/social/platforms";
import { buildInstagramAuthUrl } from "@/lib/social/instagram";
import { randomBytes } from "crypto";
import { NextResponse } from "next/server";

export async function GET(): Promise<NextResponse> {
  const user = await connectingUser();
  if (!user) return NextResponse.redirect(signInUrl());
  if (!isSocialPlatformEnabled("instagram", user.id)) return NextResponse.redirect(scheduleReturnUrl("?connect=disabled"));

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

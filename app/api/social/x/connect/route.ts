import { isSocialPlatformEnabled } from "@/lib/social/platforms";
import { buildXAuthUrl, createXCodeChallenge } from "@/lib/social/x";
import { createClient } from "@/lib/supabase/server";
import { randomBytes } from "crypto";
import { NextResponse } from "next/server";

export async function GET(): Promise<NextResponse> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  if (!user) return NextResponse.redirect(new URL("/", appUrl));
  if (!isSocialPlatformEnabled("x", user.id)) {
    return NextResponse.redirect(new URL("/dashboard/schedule-post?connect=disabled", appUrl));
  }

  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const response = NextResponse.redirect(buildXAuthUrl(state, createXCodeChallenge(verifier)));
  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 10 * 60,
  };
  response.cookies.set("cv_x_oauth_state", state, cookieOptions);
  response.cookies.set("cv_x_oauth_verifier", verifier, cookieOptions);
  return response;
}

import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { isAppPath, STUDIO_HOME } from "@/lib/auth/backend";
import { isPrivatePagePath, isPublicPagePath, isPublicPath } from "@/lib/supabase/middleware";

/**
 * Studio-mode route guard. Same public/private rules as the Supabase guard;
 * it only checks that a session cookie exists (no D1 call). Pages and API
 * routes still validate the session themselves (getStudioUser).
 */
export function studioSession(request: NextRequest): NextResponse {
  const path = request.nextUrl.pathname;
  const response = NextResponse.next({ request });
  if (isPublicPagePath(path) || path === "/api/billing/webhook" || path.startsWith("/api/auth/")) {
    return response;
  }
  // The Classic dashboard reads Supabase and can't see Studio (D1) accounts:
  // send it to the app home, which checks the session itself.
  if (path === "/dashboard" || path.startsWith("/dashboard/")) {
    const url = request.nextUrl.clone();
    // Dodo's return URL is /dashboard/billing: land on the app billing screen.
    url.pathname = path.startsWith("/dashboard/billing") ? "/billing" : STUDIO_HOME;
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (getSessionCookie(request)) return response;

  if (isPublicPath(path)) return response;
  if (path.startsWith("/api/")) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isPrivatePagePath(path) && !isAppPath(path)) return response;
  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  url.searchParams.set("redirect", path);
  return NextResponse.redirect(url);
}

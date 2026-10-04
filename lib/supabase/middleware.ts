import { createServerClient } from "@supabase/ssr";
import type { CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/types/database";

type CookieSet = { name: string; value: string; options: CookieOptions };

const publicLegalPaths = new Set(["/privacy", "/terms", "/data-deletion"]);
// Public SEO marketing pages (app/components/seo/mode-pages.ts).
const publicMarketingPaths = new Set([
  "/faceless-videos",
  "/avatar-videos",
  "/talking-character-videos",
  "/gameplay-videos",
]);

function isPublicLegalPath(pathname: string): boolean {
  return publicLegalPaths.has(pathname.replace(/\/$/, "") || "/");
}

function isPublicPath(pathname: string): boolean {
  if (
    pathname === "/" ||
    isPublicLegalPath(pathname) ||
    publicMarketingPaths.has(pathname.replace(/\/$/, ""))
  ) {
    return true;
  }
  if (pathname === "/auth/callback" || pathname.startsWith("/auth/callback/")) {
    return true;
  }
  if (pathname === "/api/inngest" || pathname.startsWith("/api/inngest/")) {
    return true;
  }
  if (
    pathname === "/api/internal/video-workflow/step" ||
    pathname.startsWith("/api/internal/video-workflow/step/")
  ) {
    return true;
  }
  return false;
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const response = NextResponse.next({ request });
  // Legal pages need no session; Dodo authenticates its webhook with a signature.
  // Neither path should depend on Supabase authentication availability.
  if (isPublicLegalPath(request.nextUrl.pathname) || request.nextUrl.pathname === "/api/billing/webhook") {
    return response;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return response;
  }
  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieSet[]) {
        cookiesToSet.forEach(({ name, value, options }: CookieSet) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isDashboardRoute =
    path === "/dashboard" || path.startsWith("/dashboard/");
  const isVerifyRoute = path === "/auth/verify";

  if (!user) {
    if (isPublicPath(path)) {
      return response;
    }
    if (path.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/";
    redirectUrl.searchParams.set("redirect", path);
    return NextResponse.redirect(redirectUrl);
  }

  const provider = user.app_metadata?.provider;
  const isVerified = Boolean(user.email_confirmed_at);
  const needsVerification = provider === "email" && !isVerified;

  if (needsVerification && isDashboardRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/auth/verify";
    return NextResponse.redirect(redirectUrl);
  }

  if (!needsVerification && isVerifyRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/dashboard";
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

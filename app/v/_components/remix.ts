import { NextResponse, type NextRequest } from "next/server";
import { REMIX_COOKIE, REMIX_COOKIE_MAX_AGE, remixHome, remixSlug } from "@/lib/studio/share";

/**
 * "Make one like this" (R4 · W3, W-D3): `/v/<slug>/remix` and `/s/<slug>/remix`
 * go to the Create box on Home with the slug. The slug also goes in a short
 * cookie, because a visitor who isn't signed in passes through sign-up first
 * and the sign-in redirect keeps only the path. Home reads the seed itself
 * (shared rows only), so a bad or unshared slug just fills nothing.
 */
export function remixRedirect(request: NextRequest, raw: string): NextResponse {
  const slug = remixSlug(raw);
  const url = request.nextUrl.clone();
  url.search = "";
  if (!slug) {
    url.pathname = "/home";
    return NextResponse.redirect(url);
  }
  const [path, query] = remixHome(slug).split("?");
  url.pathname = path;
  url.search = `?${query}`;
  const res = NextResponse.redirect(url);
  // Not httpOnly: the Create box clears it once it has filled in.
  res.cookies.set(REMIX_COOKIE, slug, { path: "/", maxAge: REMIX_COOKIE_MAX_AGE, sameSite: "lax", secure: request.nextUrl.protocol === "https:" });
  return res;
}

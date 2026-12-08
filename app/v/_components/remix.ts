import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { isStudioAuth } from "@/lib/auth/backend";
import { remixTarget } from "@/lib/studio/remix";

/**
 * "Make one like this" (R4 · W3): `/v/<slug>/remix` and `/s/<slug>/remix`.
 * A signed-in visitor goes to `/home?from=<slug>`; anyone else signs up
 * first, with that address as where to land. The slug also rides in a
 * short-lived cookie in case a sign-in flow drops the address. Unshared → 404.
 */
export async function remixRedirect(request: NextRequest, slug: string): Promise<Response> {
  const notFound = () => new NextResponse("Not found", { status: 404, headers: { "x-robots-tag": "noindex" } });
  if (!isStudioAuth) return notFound();
  const [{ getStudioD1 }, { remixSeed, remixSlug, REMIX_COOKIE }] = await Promise.all([import("@/lib/db/runtime"), import("@/lib/studio/share")]);
  const clean = remixSlug(slug);
  if (!clean || !(await remixSeed(await getStudioD1(), clean))) return notFound();
  const url = new URL(remixTarget(clean, Boolean(getSessionCookie(request))), request.nextUrl.origin);
  const res = NextResponse.redirect(url, 303);
  res.cookies.set(REMIX_COOKIE, clean, { path: "/", maxAge: 3600, sameSite: "lax", secure: url.protocol === "https:" });
  res.headers.set("x-robots-tag", "noindex");
  return res;
}

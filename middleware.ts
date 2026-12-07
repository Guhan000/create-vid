import { NextResponse, type NextRequest } from "next/server";
import { isStudioAuth } from "@/lib/auth/backend";
import { studioSession } from "@/lib/auth/middleware";
import { isWatchPath } from "@/lib/studio/watch-path";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  // R4 watch pages (/v/<slug>, /s/<slug> and their remix links): public, no session.
  if (isWatchPath(request.nextUrl.pathname)) return NextResponse.next({ request });
  // NEXT_PUBLIC_AUTH_BACKEND=studio (dev only until cutover): Better Auth on D1.
  if (isStudioAuth) return studioSession(request);
  return await updateSession(request);
}

export const config = {
  matcher: [
    // .txt: robots.txt and the IndexNow key file (public/<key>.txt) are public and skip the session check.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|webm|txt)$).*)",
  ],
};

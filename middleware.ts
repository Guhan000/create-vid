import { NextResponse, type NextRequest } from "next/server";
import { cloudflareEnv } from "@/lib/db/d1/binding";
import {
  MAINTENANCE_BYPASS_COOKIE,
  MAINTENANCE_BYPASS_PARAM,
  MAINTENANCE_MESSAGE,
  MAINTENANCE_RETRY_AFTER_SECONDS,
  maintenanceDecision,
  maintenanceHtml,
} from "@/lib/maintenance";
import { updateSession } from "@/lib/supabase/middleware";

/** Runtime settings (Worker secrets/vars): read per request, never baked in at build time. */
function runtimeSetting(name: "MAINTENANCE_MODE" | "MAINTENANCE_BYPASS_TOKEN"): string | undefined {
  const fromEnv = cloudflareEnv() as Record<string, unknown> | null;
  const value = process.env[name] ?? fromEnv?.[name];
  return typeof value === "string" ? value : undefined;
}

/** The cutover maintenance switch (lib/maintenance.ts); null when the request goes on as normal. */
function maintenanceResponse(request: NextRequest): NextResponse | null {
  const mode = runtimeSetting("MAINTENANCE_MODE");
  if (!mode) return null;
  const decision = maintenanceDecision(
    {
      method: request.method,
      path: request.nextUrl.pathname,
      bypassCookie: request.cookies.get(MAINTENANCE_BYPASS_COOKIE)?.value,
      bypassParam: request.nextUrl.searchParams.get(MAINTENANCE_BYPASS_PARAM),
    },
    { mode, bypassToken: runtimeSetting("MAINTENANCE_BYPASS_TOKEN") },
  );
  if (decision.kind === "pass") return null;
  const headers = { "Retry-After": String(MAINTENANCE_RETRY_AFTER_SECONDS), "Cache-Control": "no-store" };
  if (decision.kind === "set-bypass") {
    const url = request.nextUrl.clone();
    url.searchParams.delete(MAINTENANCE_BYPASS_PARAM);
    const response = NextResponse.redirect(url);
    response.cookies.set(MAINTENANCE_BYPASS_COOKIE, request.nextUrl.searchParams.get(MAINTENANCE_BYPASS_PARAM) ?? "", {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 6 * 3600,
    });
    return response;
  }
  if (decision.kind === "page") {
    return new NextResponse(maintenanceHtml(), { status: 503, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
  }
  return NextResponse.json({ error: MAINTENANCE_MESSAGE, maintenance: true }, { status: 503, headers });
}

export async function middleware(request: NextRequest) {
  return maintenanceResponse(request) ?? (await updateSession(request));
}

export const config = {
  matcher: [
    // .txt: robots.txt and the IndexNow key file (public/<key>.txt) are public and skip the session check.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|webm|txt)$).*)",
  ],
};

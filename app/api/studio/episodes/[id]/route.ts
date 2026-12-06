import { NextResponse, type NextRequest } from "next/server";
import { isStudioAuth } from "@/lib/auth/backend";

/** The Make page's progress poll (R1a · A6): the same view the page renders, for the signed-in owner. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  if (!isStudioAuth) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [{ getStudioUser }, { getStudioD1 }, { makeView }, { isLabUser }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/studio/make-view"),
    import("@/lib/studio/lab"),
  ]);
  const user = await getStudioUser();
  if (!user) return NextResponse.json({ error: "Sign in again." }, { status: 401 });
  const view = await makeView(await getStudioD1(), user.id, id, { runHint: request.nextUrl.searchParams.get("run") ?? undefined, withTotals: isLabUser(user.email) });
  if (!view) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(view, { headers: { "Cache-Control": "private, no-store" } });
}

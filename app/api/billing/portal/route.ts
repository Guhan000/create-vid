import { NextResponse } from "next/server";
import { dodoConfig } from "@/lib/billing/dodo/config";
import { createDodoPortal } from "@/lib/billing/dodo/service";
import { getRequestAuth } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== dodoConfig().origin) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    const { user } = await getRequestAuth();
    if (!user) return NextResponse.json({ error: "Sign in to manage billing." }, { status: 401 });
    return NextResponse.json({ url: await createDodoPortal(user.id) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not open billing. Check that a subscription has been created and try again." }, { status: 503 });
  }
}

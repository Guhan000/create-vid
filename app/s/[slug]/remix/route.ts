import type { NextRequest } from "next/server";
import { remixRedirect } from "../../../v/_components/remix";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  return remixRedirect(request, (await params).slug);
}

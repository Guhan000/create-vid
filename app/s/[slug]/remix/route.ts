import type { NextRequest } from "next/server";
import { remixRedirect } from "../../../v/_components/remix";

export const dynamic = "force-dynamic";

/** "Make one like this" (R4 · W3): to the Create box on Home, behind sign-up when needed. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return remixRedirect(request, slug);
}

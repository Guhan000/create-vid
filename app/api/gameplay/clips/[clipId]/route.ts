import {
  getGameplayClipById,
  resolveGameplayClipUrl,
} from "@/lib/gameplay/catalog";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ clipId: string }> },
): Promise<NextResponse> {
  const { clipId } = await context.params;
  const clip = getGameplayClipById(clipId);
  if (!clip) {
    return NextResponse.json({ error: "Unknown gameplay clip." }, { status: 404 });
  }

  return NextResponse.redirect(resolveGameplayClipUrl(clip));
}

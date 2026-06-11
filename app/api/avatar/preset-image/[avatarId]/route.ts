import {
  avatarPresetPublicUrl,
  getAvatarPresetById,
} from "@/lib/avatar/presets";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ avatarId: string }> },
): Promise<NextResponse> {
  const { avatarId } = await context.params;
  const preset = getAvatarPresetById(avatarId);
  if (!preset) {
    return NextResponse.json({ error: "Avatar preset not found." }, { status: 404 });
  }
  return NextResponse.redirect(avatarPresetPublicUrl(preset), 302);
}

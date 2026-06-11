import { listAvatarPresetsFromR2 } from "@/lib/avatar/presets";
import { NextResponse } from "next/server";

export async function GET(): Promise<NextResponse> {
  try {
    const presets = await listAvatarPresetsFromR2();
    return NextResponse.json({
      avatars: presets.map((preset) => ({
        id: preset.id,
        label: preset.label,
        description: preset.description,
        tag: preset.tag,
        objectKey: preset.objectKey,
        imageUrl: preset.imageUrl,
      })),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not load avatar presets from R2.",
      },
      { status: 500 },
    );
  }
}

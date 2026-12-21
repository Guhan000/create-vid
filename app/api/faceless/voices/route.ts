import { listPickerVoices } from "@/lib/elevenlabs/voice-catalog";
import { generationNarrationModel, type NarrationFamily } from "@/lib/elevenlabs/model-routing";
import { isAvailableNarrationLocale } from "@/lib/video-script/locale";
import { startServerTimer } from "@/lib/perf/server-timing";
import { NextResponse, type NextRequest } from "next/server";
import { getRequestAuth } from "@/lib/auth/session";

function readQuery(req: NextRequest, key: string): string | undefined {
  const value = req.nextUrl.searchParams.get(key)?.trim();
  return value ? value : undefined;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const timer = startServerTimer("api/faceless/voices");
  const { user } = await timer.step("auth", getRequestAuth);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  timer.setUser(user.id);

  try {
    const language = readQuery(req, "language");
    const familyValue = readQuery(req, "family") ?? "faceless";
    const family: NarrationFamily = ["faceless", "gameplay", "avatar", "talking_character"].includes(familyValue)
      ? familyValue as NarrationFamily : "faceless";
    if (language && !isAvailableNarrationLocale(language, family)) {
      return NextResponse.json({ error: "Unsupported narration language." }, { status: 400 });
    }
    const modelId = language ? generationNarrationModel(family, language) : undefined;
    const voices = await timer.step("elevenlabs_voices", () => listPickerVoices({
      search: readQuery(req, "search"),
      category: readQuery(req, "category"),
      voiceType: readQuery(req, "voiceType"),
      gender: readQuery(req, "gender"),
      age: readQuery(req, "age"),
      accent: readQuery(req, "accent"),
      preferredLanguage: language,
      locale: readQuery(req, "locale"),
      preferredModelId: modelId,
      style: readQuery(req, "style"),
      useCase: readQuery(req, "useCase"),
      pageSize: 100,
    }));
    return NextResponse.json({ voices }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not load voices.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

import { validateGenerationVoice } from "@/lib/elevenlabs/voice-selection";
import { synthesizeSpeechToMp3 } from "@/lib/elevenlabs/synthesize";
import { voicePreviewSample } from "@/lib/elevenlabs/voice-preview-text";
import { generationNarrationModel, supportsPerformanceTags, type NarrationFamily } from "@/lib/elevenlabs/model-routing";
import { directedSpeechText, isVoiceDeliveryStyle, timedVoiceStyle } from "@/lib/elevenlabs/delivery-style";
import { isAvailableNarrationLocale } from "@/lib/video-script/locale";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function POST(req: Request): Promise<Response> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const voiceId =
    typeof body === "object" &&
    body !== null &&
    "elevenLabsVoiceId" in body &&
    typeof (body as { elevenLabsVoiceId: unknown }).elevenLabsVoiceId ===
      "string"
      ? (body as { elevenLabsVoiceId: string }).elevenLabsVoiceId.trim()
      : "";

  if (!voiceId) {
    return NextResponse.json(
      { error: "Invalid voice selection." },
      { status: 400 },
    );
  }

  let sample: ReturnType<typeof voicePreviewSample>;
  let family: NarrationFamily;
  let style: import("@/lib/elevenlabs/delivery-style").VoiceDeliveryStyle;
  try {
    const locale = (body as { locale?: unknown }).locale;
    if (locale !== undefined && typeof locale !== "string")
      throw new Error("Invalid locale.");
    const rawFamily = (body as { family?: unknown }).family ?? "faceless";
    if (rawFamily !== "faceless" && rawFamily !== "gameplay" && rawFamily !== "avatar" && rawFamily !== "talking_character") throw new Error("Invalid family.");
    family = rawFamily;
    if (!isAvailableNarrationLocale(locale ?? "en-US", family)) throw new Error("Unsupported locale.");
    sample = voicePreviewSample(locale);
    const rawStyle = (body as { voiceDeliveryStyle?: unknown }).voiceDeliveryStyle ?? "auto";
    if (!isVoiceDeliveryStyle(rawStyle)) throw new Error("Invalid delivery style.");
    style = rawStyle;
  } catch {
    return NextResponse.json(
      { error: "Unsupported preview locale." },
      { status: 400 },
    );
  }

  try {
    const voice = await validateGenerationVoice({
      family,
      locale: sample.languageCode,
      voiceId,
    });
    if (!voice.ok) {
      return NextResponse.json(
        { error: voice.error },
        { status: 400 },
      );
    }

    const modelId = generationNarrationModel(family, sample.languageCode);
    const buffer = await synthesizeSpeechToMp3({
      text: supportsPerformanceTags(modelId) ? directedSpeechText(sample.text, style) : sample.text,
      languageCode: sample.languageCode,
      modelId,
      voiceSettings: supportsPerformanceTags(modelId) ? { stability: 0.5 } : { style: timedVoiceStyle(style) },
      elevenLabsVoiceId: voiceId,
    });
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Text-to-speech request failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

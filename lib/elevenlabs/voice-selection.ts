import { generationNarrationModel, supportsNarrationLanguage, type NarrationFamily } from "./model-routing";
import { isElevenLabsVoiceIdAvailable } from "./voices";
import { isAvailableNarrationLocale, narrationProfile } from "@/lib/video-script/locale";

/** Reject unsupported paid generations before credits are reserved. */
export async function validateGenerationVoice(params: {
  family: NarrationFamily;
  locale?: string;
  voiceId: string | null;
}): Promise<{ ok: true; locale: string } | { ok: false; error: string }> {
  let locale: string;
  try {
    locale = narrationProfile(params.locale).locale;
  } catch {
    return { ok: false, error: "Choose a supported narration language." };
  }
  if (!isAvailableNarrationLocale(locale, params.family)) {
    return { ok: false, error: "Choose a supported narration language." };
  }
  if (!params.voiceId) return { ok: false, error: "Choose a narrator voice." };
  const language = new Intl.Locale(locale).language;
  let modelId: string;
  try {
    modelId = generationNarrationModel(params.family, locale);
  } catch {
    return { ok: false, error: "Narration model is not configured correctly." };
  }
  if (!supportsNarrationLanguage(modelId, language)) {
    return { ok: false, error: `The narration model does not support ${locale}.` };
  }
  try {
    if (await isElevenLabsVoiceIdAvailable(params.voiceId)) return { ok: true, locale };
    return { ok: false, error: "This voice is no longer available on your ElevenLabs account." };
  } catch {
    return { ok: false, error: "Could not verify voices for this language. Please try again." };
  }
}

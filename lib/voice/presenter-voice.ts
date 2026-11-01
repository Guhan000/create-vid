import { narrationProfile, isAvailableNarrationLocale } from "@/lib/video-script/locale";
import { DEFAULT_PRUNA_VOICE, isPrunaVoiceId, prunaLanguageForLocale } from "./pruna-voices";

/**
 * Validate a v2 UGC/3D take spoken by Pruna's own voice: the narration locale
 * must be one of Pruna's 10 languages (others need ElevenLabs).
 */
export function validatePrunaPresenterVoice(params: {
  family: "avatar" | "talking_character";
  locale?: string;
  prunaVoice?: string | null;
}): { ok: true; locale: string; prunaVoice: string; prunaVoiceLanguage: string } | { ok: false; error: string } {
  let locale: string;
  try {
    locale = narrationProfile(params.locale).locale;
  } catch {
    return { ok: false, error: "Choose a supported narration language." };
  }
  if (!isAvailableNarrationLocale(locale, params.family)) {
    return { ok: false, error: "Choose a supported narration language." };
  }
  const language = prunaLanguageForLocale(locale);
  if (!language) return { ok: false, error: "This language needs an ElevenLabs voice. Pick one from the ElevenLabs tab." };
  if (params.prunaVoice && !isPrunaVoiceId(params.prunaVoice)) {
    return { ok: false, error: "Pick a valid CreatVid voice." };
  }
  return { ok: true, locale, prunaVoice: params.prunaVoice || DEFAULT_PRUNA_VOICE, prunaVoiceLanguage: language };
}

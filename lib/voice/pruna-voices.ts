import { PRUNA_VOICE_LANGUAGES, type PrunaVoiceLanguage } from "../replicate/pruna-v2";
import type { VoiceDeliveryStyle } from "../elevenlabs/delivery-style";

/**
 * Pruna p-video-2-pro-avatar native voices. The model's enum strings are
 * "<Name> (Female|Male)" (docs show "Zephyr (Female)"). Genders and styles
 * follow the matching Gemini TTS voice set; verify the exact enum against the
 * live schema with `node scripts/check-pruna-voices.mjs` before rollout.
 */
export type PrunaVoice = {
  name: string;
  gender: "Female" | "Male";
  style: string;
};

export const PRUNA_VOICES: PrunaVoice[] = [
  { name: "Zephyr", gender: "Female", style: "Bright" },
  { name: "Puck", gender: "Male", style: "Upbeat" },
  { name: "Charon", gender: "Male", style: "Informative" },
  { name: "Kore", gender: "Female", style: "Firm" },
  { name: "Fenrir", gender: "Male", style: "Excitable" },
  { name: "Leda", gender: "Female", style: "Youthful" },
  { name: "Orus", gender: "Male", style: "Firm" },
  { name: "Aoede", gender: "Female", style: "Breezy" },
  { name: "Callirrhoe", gender: "Female", style: "Easy-going" },
  { name: "Autonoe", gender: "Female", style: "Bright" },
  { name: "Enceladus", gender: "Male", style: "Breathy" },
  { name: "Iapetus", gender: "Male", style: "Clear" },
  { name: "Umbriel", gender: "Male", style: "Easy-going" },
  { name: "Algieba", gender: "Male", style: "Smooth" },
  { name: "Despina", gender: "Female", style: "Smooth" },
  { name: "Erinome", gender: "Female", style: "Clear" },
  { name: "Algenib", gender: "Male", style: "Gravelly" },
  { name: "Rasalgethi", gender: "Male", style: "Informative" },
  { name: "Laomedeia", gender: "Female", style: "Upbeat" },
  { name: "Achernar", gender: "Female", style: "Soft" },
  { name: "Alnilam", gender: "Male", style: "Firm" },
  { name: "Schedar", gender: "Male", style: "Even" },
  { name: "Gacrux", gender: "Female", style: "Mature" },
  { name: "Pulcherrima", gender: "Female", style: "Forward" },
  { name: "Achird", gender: "Male", style: "Friendly" },
  { name: "Zubenelgenubi", gender: "Male", style: "Casual" },
  { name: "Vindemiatrix", gender: "Female", style: "Gentle" },
  { name: "Sadachbia", gender: "Male", style: "Lively" },
  { name: "Sadaltager", gender: "Male", style: "Knowledgeable" },
  { name: "Sulafat", gender: "Female", style: "Warm" },
];

export const DEFAULT_PRUNA_VOICE = "Zephyr (Female)";

export function prunaVoiceId(voice: PrunaVoice): string {
  return `${voice.name} (${voice.gender})`;
}

export function isPrunaVoiceId(value: string | null | undefined): boolean {
  return Boolean(value && PRUNA_VOICES.some((voice) => prunaVoiceId(voice) === value));
}

/** Narration locale → Pruna speech language; null means ElevenLabs must speak. */
export function prunaLanguageForLocale(locale: string | null | undefined): PrunaVoiceLanguage | null {
  if (!locale) return "English (US)";
  let parsed: Intl.Locale;
  try {
    parsed = new Intl.Locale(locale);
  } catch {
    return null;
  }
  const region = parsed.region?.toUpperCase();
  switch (parsed.language) {
    case "en": return region === "GB" || region === "UK" || region === "IE" ? "English (UK)" : "English (US)";
    case "es": return "Spanish";
    case "fr": return "French";
    case "de": return "German";
    case "it": return "Italian";
    case "pt": return region === "PT" ? null : "Portuguese (Brazil)";
    case "ja": return "Japanese";
    case "ko": return "Korean";
    case "hi": return "Hindi";
    default: return null;
  }
}

export function isPrunaVoiceLanguage(value: string | null | undefined): value is PrunaVoiceLanguage {
  return (PRUNA_VOICE_LANGUAGES as readonly string[]).includes(value ?? "");
}

/** Delivery direction for Pruna's voice (not spoken), keyed by VoiceDeliveryStyle. */
export function prunaDeliveryPrompt(style: VoiceDeliveryStyle | null | undefined): string {
  const prompts: Record<VoiceDeliveryStyle, string> = {
    auto: "Speak naturally to camera, warm and engaging, with clear diction and natural pauses.",
    calm: "Speak calmly and softly at a steady pace, reassuring and clear.",
    warm: "Speak warmly like a friendly creator talking to one viewer, relaxed with natural pauses.",
    energetic: "Speak with high energy and enthusiasm, punchy and upbeat, without shouting.",
    dramatic: "Speak with dramatic tension: lower and slower on key lines, pausing before reveals.",
    authoritative: "Speak with confident authority: firm, clear and measured.",
    playful: "Speak playfully with a smile in the voice, light and expressive.",
  };
  return prompts[style ?? "auto"] ?? prompts.auto;
}

/** Short line for UI preview requests (keeps ElevenLabs cost low). */
import { NARRATION_LANGUAGE_CANDIDATES } from "@/lib/video-script/locale";
export const VOICE_PREVIEW_SAMPLE_TEXT =
  "This is CreatVid — a quick preview of how this voice will sound on your short-form video.";

const SAMPLES: Record<string, string> = {
  en: VOICE_PREVIEW_SAMPLE_TEXT,
  ta: "வணக்கம்! உங்கள் கதையை இந்தக் குரலில் கேளுங்கள். ஒவ்வொரு கதைக்கும் ஒரு புதிய தொடக்கம் உண்டு.",
  hi: "नमस्ते! सुनिए, आपकी कहानी इस आवाज़ में कैसी लगेगी। हर कहानी की एक नई शुरुआत होती है।",
  es: "Hola. Así sonará tu historia con esta voz. Cada historia tiene un nuevo comienzo.",
  fr: "Bonjour. Voici comment votre histoire sonnera avec cette voix. Chaque histoire a un nouveau départ.",
  ja: "こんにちは。この声であなたの物語をお届けします。すべての物語には、新しい始まりがあります。",
  zh: "你好，听听用这个声音讲述你的故事。每一个故事都有一个新的开始。",
  ar: "مرحباً، استمع إلى قصتك بهذا الصوت. لكل قصة بداية جديدة.",
  he: "שלום, כך יישמע הסיפור שלך בקול הזה. לכל סיפור יש התחלה חדשה.",
};

export function voicePreviewSample(locale = "en-US"): {
  text: string;
  languageCode: string;
} {
  const languageCode = new Intl.Locale(locale).language;
  if (!(NARRATION_LANGUAGE_CANDIDATES as readonly string[]).includes(languageCode))
    throw new Error(`Unsupported preview language: ${languageCode}`);
  // Newly verified languages can use their self-name until a reviewed sample is added.
  const nativeName = new Intl.DisplayNames([locale], { type: "language" }).of(languageCode);
  const text = SAMPLES[languageCode] ?? (nativeName ? `${nativeName}. ${nativeName}. CreatVid.` : null);
  if (!text) throw new Error(`Unsupported preview language: ${languageCode}`);
  return { text, languageCode };
}

import { captionLanguage } from "../lib/captions/locale";

/** Load only the script required by this render, not every language in the bundle. */
export async function loadCaptionFont(locale: string): Promise<string | null> {
  const options = {
    weights: ["700" as const],
    ignoreTooManyRequestsWarning: true,
  };
  switch (captionLanguage(locale)) {
    case "ta":
      return (await import("@remotion/google-fonts/NotoSansTamil")).loadFont(
        "normal",
        options,
      ).fontFamily;
    case "hi":
      return (
        await import("@remotion/google-fonts/NotoSansDevanagari")
      ).loadFont("normal", options).fontFamily;
    case "ar":
      return (await import("@remotion/google-fonts/NotoSansArabic")).loadFont(
        "normal",
        options,
      ).fontFamily;
    case "he":
      return (await import("@remotion/google-fonts/NotoSansHebrew")).loadFont(
        "normal",
        options,
      ).fontFamily;
    case "ja":
      return (await import("@remotion/google-fonts/NotoSansJP")).loadFont(
        "normal",
        options,
      ).fontFamily;
    case "zh":
      return (await import("@remotion/google-fonts/NotoSansSC")).loadFont(
        "normal",
        options,
      ).fontFamily;
    default:
      return null;
  }
}

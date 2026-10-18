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
    case "mr":
    case "ne":
      return (
        await import("@remotion/google-fonts/NotoSansDevanagari")
      ).loadFont("normal", options).fontFamily;
    case "ar":
    case "fa":
    case "ur":
    case "ps":
    case "sd":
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
    case "yue":
      return (await import("@remotion/google-fonts/NotoSansSC")).loadFont(
        "normal",
        options,
      ).fontFamily;
    case "bn": case "as":
      return (await import("@remotion/google-fonts/NotoSansBengali")).loadFont("normal", options).fontFamily;
    case "ko":
      return (await import("@remotion/google-fonts/NotoSansKR")).loadFont("normal", options).fontFamily;
    case "or":
      return (await import("@remotion/google-fonts/NotoSansOriya")).loadFont("normal", options).fontFamily;
    case "gu":
      return (await import("@remotion/google-fonts/NotoSansGujarati")).loadFont("normal", options).fontFamily;
    case "pa":
      return (await import("@remotion/google-fonts/NotoSansGurmukhi")).loadFont("normal", options).fontFamily;
    case "kn":
      return (await import("@remotion/google-fonts/NotoSansKannada")).loadFont("normal", options).fontFamily;
    case "ml":
      return (await import("@remotion/google-fonts/NotoSansMalayalam")).loadFont("normal", options).fontFamily;
    case "te":
      return (await import("@remotion/google-fonts/NotoSansTelugu")).loadFont("normal", options).fontFamily;
    case "th":
      return (await import("@remotion/google-fonts/NotoSansThai")).loadFont("normal", options).fontFamily;
    case "my":
      return (await import("@remotion/google-fonts/NotoSansMyanmar")).loadFont("normal", options).fontFamily;
    case "hy":
      return (await import("@remotion/google-fonts/NotoSansArmenian")).loadFont("normal", options).fontFamily;
    case "ka":
      return (await import("@remotion/google-fonts/NotoSansGeorgian")).loadFont("normal", options).fontFamily;
    default:
      return null;
  }
}

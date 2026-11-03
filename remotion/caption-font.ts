import { captionLanguage } from "../lib/captions/locale";

type GoogleFontInfo = {
  fontFamily: string;
  unicodeRanges: Record<string, string>;
  fonts: Record<string, Record<string, Record<string, string>>>;
};
type GoogleFontModule = { getInfo: () => GoogleFontInfo };

const FONT_FILE_TIMEOUT_MS = 20_000;

/** Narration-script fonts, imported lazily so a render only bundles what it uses. */
async function scriptFontModule(locale: string): Promise<GoogleFontModule | null> {
  switch (captionLanguage(locale)) {
    case "ta": return import("@remotion/google-fonts/NotoSansTamil");
    case "hi": case "mr": case "ne": return import("@remotion/google-fonts/NotoSansDevanagari");
    case "ar": case "fa": case "ur": case "ps": case "sd": return import("@remotion/google-fonts/NotoSansArabic");
    case "he": return import("@remotion/google-fonts/NotoSansHebrew");
    case "ja": return import("@remotion/google-fonts/NotoSansJP");
    case "zh": case "yue": return import("@remotion/google-fonts/NotoSansSC");
    case "bn": case "as": return import("@remotion/google-fonts/NotoSansBengali");
    case "ko": return import("@remotion/google-fonts/NotoSansKR");
    case "or": return import("@remotion/google-fonts/NotoSansOriya");
    case "gu": return import("@remotion/google-fonts/NotoSansGujarati");
    case "pa": return import("@remotion/google-fonts/NotoSansGurmukhi");
    case "kn": return import("@remotion/google-fonts/NotoSansKannada");
    case "ml": return import("@remotion/google-fonts/NotoSansMalayalam");
    case "te": return import("@remotion/google-fonts/NotoSansTelugu");
    case "th": return import("@remotion/google-fonts/NotoSansThai");
    case "my": return import("@remotion/google-fonts/NotoSansMyanmar");
    case "hy": return import("@remotion/google-fonts/NotoSansArmenian");
    case "ka": return import("@remotion/google-fonts/NotoSansGeorgian");
    default: return null;
  }
}

/** Parse a CSS unicode-range list ("U+0B82-0BFA, U+20B9") into numeric spans. */
export function parseUnicodeRanges(value: string): Array<[number, number]> {
  return value.split(",").flatMap((part) => {
    const match = /U\+([0-9a-f?]+)(?:-([0-9a-f]+))?/i.exec(part.trim());
    if (!match) return [];
    const start = parseInt(match[1].replace(/\?/g, "0"), 16);
    const end = match[2]
      ? parseInt(match[2], 16)
      : parseInt(match[1].replace(/\?/g, "f"), 16);
    return Number.isFinite(start) && Number.isFinite(end) ? [[start, end] as [number, number]] : [];
  });
}

/**
 * Font subsets whose unicode-range covers at least one caption character.
 * CJK fonts ship ~100+ range slices; loading every slice in every Lambda
 * chunk was slow enough to time renders out.
 */
export function subsetsForText(info: Pick<GoogleFontInfo, "unicodeRanges">, subsets: string[], text: string): string[] {
  const codePoints = [...new Set(Array.from(text, (character) => character.codePointAt(0) ?? 0))]
    .filter((codePoint) => codePoint > 0x20);
  return subsets.filter((subset) => {
    const ranges = parseUnicodeRanges(info.unicodeRanges[subset] ?? "");
    return codePoints.some((codePoint) => ranges.some(([start, end]) => codePoint >= start && codePoint <= end));
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Timed out loading caption font.")), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/** Load only the needed slices; a failed slice falls back to system fonts. */
async function loadFontForText(
  fontModule: GoogleFontModule,
  weight: string,
  text: string,
): Promise<string | null> {
  if (typeof FontFace === "undefined" || typeof document === "undefined") return null;
  const info = fontModule.getInfo();
  const files = info.fonts.normal?.[weight];
  if (!files) return null;
  const needed = subsetsForText(info, Object.keys(files), text);
  const loaded = await Promise.allSettled(needed.map(async (subset) => {
    const face = new FontFace(info.fontFamily, `url(${files[subset]}) format('woff2')`, {
      weight,
      style: "normal",
      unicodeRange: info.unicodeRanges[subset],
    });
    await withTimeout(face.load(), FONT_FILE_TIMEOUT_MS);
    document.fonts.add(face);
  }));
  return loaded.some((result) => result.status === "fulfilled") ? info.fontFamily : null;
}

/** Load only the script required by this render, not every language in the bundle. */
export async function loadCaptionFont(locale: string, text: string): Promise<string | null> {
  const fontModule = await scriptFontModule(locale);
  return fontModule ? loadFontForText(fontModule, "700", text) : null;
}

/** Display fonts of the v2 caption styles, keyed by the first family in the stack. */
async function displayFontModule(family: string): Promise<GoogleFontModule | null> {
  switch (family) {
    case "Inter": return import("@remotion/google-fonts/Inter");
    case "Montserrat": return import("@remotion/google-fonts/Montserrat");
    case "Poppins": return import("@remotion/google-fonts/Poppins");
    case "Outfit": return import("@remotion/google-fonts/Outfit");
    case "Anton": return import("@remotion/google-fonts/Anton");
    case "Bebas Neue": return import("@remotion/google-fonts/BebasNeue");
    case "Archivo Black": return import("@remotion/google-fonts/ArchivoBlack");
    case "Bangers": return import("@remotion/google-fonts/Bangers");
    default: return null;
  }
}

/** The closest weight the font actually ships (single-weight display fonts are 400). */
export function nearestFontWeight(available: string[], wanted: number): string | null {
  const weights = available.map(Number).filter(Number.isFinite);
  if (!weights.length) return null;
  return String(weights.reduce((best, weight) => (Math.abs(weight - wanted) < Math.abs(best - wanted) ? weight : best)));
}

/**
 * Load the style's Latin font. Without it, Lambda's headless Chrome silently
 * renders a fallback font that differs from the preview. Legacy styles use
 * Inter (unchanged behaviour); v2 styles add a few display fonts.
 */
export async function loadLatinCaptionFont(
  fontFamily: string,
  fontWeight: number,
  text: string,
): Promise<void> {
  const family = fontFamily.split(",")[0]?.trim().replace(/^["']|["']$/g, "") ?? "";
  if (family === "Inter" || /^Inter\b/.test(family) || (!family && /\bInter\b/.test(fontFamily))) {
    const weight = String(Math.min(900, Math.max(100, Math.round(fontWeight / 100) * 100)));
    await loadFontForText(await import("@remotion/google-fonts/Inter"), weight, text);
    return;
  }
  const fontModule = await displayFontModule(family);
  if (!fontModule) {
    // Stacks that merely mention Inter later still load it (legacy behaviour).
    if (/\bInter\b/.test(fontFamily)) {
      const weight = String(Math.min(900, Math.max(100, Math.round(fontWeight / 100) * 100)));
      await loadFontForText(await import("@remotion/google-fonts/Inter"), weight, text);
    }
    return;
  }
  const weight = nearestFontWeight(Object.keys(fontModule.getInfo().fonts.normal ?? {}), fontWeight);
  if (weight) await loadFontForText(fontModule, weight, text);
}

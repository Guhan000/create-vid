import {
  NARRATION_CANDIDATE_OPTIONS,
  NARRATION_LANGUAGE_CANDIDATES,
  NARRATION_LOCALE_OPTIONS,
} from "./locale";

/**
 * Display data for narration languages (create-form picker, landing and mode
 * pages). Flags only help people scan; the label and native name carry the
 * meaning.
 */

/** Representative flag for languages offered without a region subtag. */
const LANGUAGE_REGION: Record<string, string> = {
  af: "ZA", ar: "SA", hy: "AM", as: "IN", ast: "ES", az: "AZ", be: "BY", bn: "BD",
  bs: "BA", bg: "BG", my: "MM", yue: "HK", ca: "AD", ceb: "PH", ny: "MW", hr: "HR",
  cs: "CZ", da: "DK", nl: "NL", en: "US", et: "EE", fil: "PH", fi: "FI", fr: "FR",
  gl: "ES", ka: "GE", de: "DE", el: "GR", gu: "IN", ha: "NG", he: "IL", hi: "IN",
  hu: "HU", is: "IS", id: "ID", ga: "IE", it: "IT", ja: "JP", jv: "ID", kn: "IN",
  kk: "KZ", ky: "KG", ko: "KR", lv: "LV", ln: "CD", lt: "LT", lb: "LU", mk: "MK",
  ms: "MY", ml: "IN", mt: "MT", mi: "NZ", mr: "IN", mn: "MN", ne: "NP", no: "NO",
  oc: "FR", or: "IN", ps: "AF", fa: "IR", pl: "PL", pt: "BR", pa: "IN", ro: "RO",
  ru: "RU", sr: "RS", sd: "PK", sk: "SK", sl: "SI", so: "SO", es: "ES", sw: "KE",
  sv: "SE", tg: "TJ", ta: "IN", te: "IN", th: "TH", tr: "TR", uk: "UA", ur: "PK",
  uz: "UZ", vi: "VN", cy: "GB", yo: "NG", zh: "CN",
};

export type LanguageChoice = {
  locale: string;
  language: string;
  label: string;
  /** Name of the language in itself ("தமிழ்"), omitted when it matches the English name. */
  native: string | null;
  flag: string | null;
  tested: boolean;
};

function flagEmoji(region: string | undefined): string | null {
  if (!region || !/^[A-Z]{2}$/.test(region)) return null;
  return String.fromCodePoint(...[...region].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

function toChoice(option: { locale: string; label: string }, tested: boolean): LanguageChoice {
  const parsed = new Intl.Locale(option.locale);
  const language = parsed.language;
  let native: string | null = null;
  try {
    const name = new Intl.DisplayNames([option.locale], { type: "language" }).of(language);
    if (name) native = name.charAt(0).toLocaleUpperCase(option.locale) + name.slice(1);
  } catch {
    native = null;
  }
  const englishBase = option.label.replace(/\s*\(.*\)$/, "");
  return {
    locale: option.locale,
    language,
    label: option.label,
    native: native && native.toLowerCase() !== englishBase.toLowerCase() ? native : null,
    flag: flagEmoji(parsed.region ?? LANGUAGE_REGION[language]),
    tested,
  };
}

export const LANGUAGE_CHOICES: LanguageChoice[] = [
  ...NARRATION_LOCALE_OPTIONS.map((option) => toChoice(option, true)),
  ...NARRATION_CANDIDATE_OPTIONS.map((option) => toChoice(option, false)),
];

export function languageChoiceFor(locale: string): LanguageChoice {
  return (
    LANGUAGE_CHOICES.find((choice) => choice.locale === locale) ??
    toChoice({ locale, label: locale }, false)
  );
}

/** Distinct narration languages, and the rounded-down figure marketing copy uses ("80+"). */
export const NARRATION_LANGUAGE_COUNT = NARRATION_LANGUAGE_CANDIDATES.length;
export const NARRATION_LANGUAGE_COUNT_LABEL = `${Math.floor(NARRATION_LANGUAGE_COUNT / 10) * 10}+`;

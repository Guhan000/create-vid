import { LoginButton } from "../LoginButton";
import { Reveal } from "./Reveal";
import { SpotlightLayer } from "./SpotlightLayer";
import { captionIsRtl, captionPreviewSample } from "@/lib/captions/locale";
import { CAPTION_STYLES } from "@/lib/captions/styles";
import {
  LANGUAGE_CHOICES,
  NARRATION_LANGUAGE_COUNT_LABEL,
  languageChoiceFor,
  type LanguageChoice,
} from "@/lib/video-script/language-display";
import { cn } from "@/lib/utils";
import { ArrowRight, Captions, FileText, Languages, Mic } from "lucide-react";

/* One brief, rendered as the caption line each tested locale actually gets:
   sample sentences come from lib/captions/locale.ts and the lettering from the
   default TikTok caption style, so the card shows what the renderer draws. */

const OUTPUT_LOCALES = ["es-ES", "hi-IN", "ta-IN", "fr-FR", "ja-JP", "ar-SA", "zh-CN", "he-IL"] as const;
const CAPTION = (CAPTION_STYLES.find((s) => s.id === "tiktok") ?? CAPTION_STYLES[1]).render;

const POINTS = [
  { icon: FileText, title: "Script written in your language", body: "The narration is written in it from the start, paced for how that language is spoken." },
  { icon: Mic, title: "Voices that speak it", body: "Preview any voice in your language before you generate, so you hear the accent first." },
  { icon: Captions, title: "Captions in the right script", body: "Timed to every spoken word, including right-to-left Arabic and Hebrew and CJK text." },
] as const;

/** One chip per language for the marquee (regional variants collapse to the first). */
const MARQUEE: LanguageChoice[] = LANGUAGE_CHOICES.filter(
  (choice, index, all) => all.findIndex((other) => other.language === choice.language) === index,
);
const MARQUEE_ROWS = [
  MARQUEE.filter((_, i) => i % 2 === 0),
  MARQUEE.filter((_, i) => i % 2 === 1),
];

const baseName = (label: string) => label.replace(/\s*\(.*\)$/, "");

function Flag({ choice, className }: { choice: LanguageChoice; className?: string }): React.ReactElement {
  return (
    <span aria-hidden className={cn("font-cv-flag leading-none", className)}>
      {choice.flag}
    </span>
  );
}

function OutputRow({ locale, active }: { locale: string; active: boolean }): React.ReactElement {
  const choice = languageChoiceFor(locale);
  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-lg border px-3 py-2 transition-colors duration-base",
        active ? "border-cv-gold-muted bg-cv-accent-wash" : "border-cv-border bg-cv-bg-deep/50 hover:border-cv-border-strong",
      )}
    >
      <span className="flex size-9 flex-none items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep">
        <Flag choice={choice} className="text-title" />
      </span>
      <span className="w-20 flex-none sm:w-24">
        <span className="block truncate text-label font-semibold text-cv-text-primary">{baseName(choice.label)}</span>
        <span className="block font-mono text-caption text-cv-text-tertiary">{choice.locale}</span>
      </span>
      <span
        lang={locale}
        dir={captionIsRtl(locale) ? "rtl" : "ltr"}
        className="min-w-0 flex-1 truncate text-right text-body leading-tight sm:text-body-lg"
        style={{
          fontFamily: CAPTION.fontFamily,
          fontWeight: CAPTION.fontWeight,
          color: CAPTION.color,
          textShadow: CAPTION.textShadow ?? undefined,
          WebkitTextStroke: CAPTION.strokeColor ? `2px ${CAPTION.strokeColor}` : undefined,
          paintOrder: "stroke fill",
        }}
      >
        {captionPreviewSample(locale)}
      </span>
    </li>
  );
}

function LanguageChip({ choice }: { choice: LanguageChoice }): React.ReactElement {
  return (
    <span className="inline-flex h-10 flex-none items-center gap-2 whitespace-nowrap rounded-full border border-cv-border bg-cv-bg-elevated pl-2.5 pr-4 transition-colors duration-base hover:border-cv-border-strong">
      <Flag choice={choice} className="text-body-lg" />
      <span lang={choice.locale} className="text-label font-semibold text-cv-text-primary">
        {choice.native ?? baseName(choice.label)}
      </span>
      {choice.native ? <span className="text-caption text-cv-text-tertiary">{baseName(choice.label)}</span> : null}
    </span>
  );
}

function MarqueeRow({ choices, reverse }: { choices: LanguageChoice[]; reverse?: boolean }): React.ReactElement {
  return (
    <div className="flex overflow-hidden">
      <div
        className={cn("flex w-max gap-3 pr-3", reverse ? "animate-cv-marquee-reverse" : "animate-cv-marquee")}
        style={{ "--cv-marquee-duration": reverse ? "96s" : "84s" } as React.CSSProperties}
      >
        {/* Content is duplicated once so the -50% loop is seamless; the copy is hidden from AT. */}
        <ul className="flex gap-3" aria-label="Supported narration languages">
          {choices.map((choice) => (
            <li key={choice.locale}><LanguageChip choice={choice} /></li>
          ))}
        </ul>
        <ul className="flex gap-3" aria-hidden>
          {choices.map((choice) => (
            <li key={choice.locale}><LanguageChip choice={choice} /></li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function LandingLanguages(): React.ReactElement {
  const brief = languageChoiceFor("en-US");
  return (
    <section
      id="languages"
      className="scroll-mt-24 overflow-hidden py-20 sm:py-24"
      aria-labelledby="languages-heading"
    >
      <div className="mx-auto grid max-w-page grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14 lg:px-10">
        <Reveal>
          <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-cv-border-strong bg-cv-bg-elevated px-3 py-1.5 text-caption font-semibold text-cv-text-secondary">
            <Languages className="h-3.5 w-3.5" aria-hidden />
            Multilingual
          </span>
          <h2
            id="languages-heading"
            className="max-w-[520px] font-display text-[clamp(1.9rem,4.5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            Make videos in <span className="text-cv-accent">{NARRATION_LANGUAGE_COUNT_LABEL} languages</span>
          </h2>
          <p className="mt-4 max-w-[480px] text-base leading-relaxed text-cv-text-secondary">
            Every language is a new audience. Pick one and the whole video
            follows it, so a Spanish, a Hindi and an English channel all run
            from the same dashboard, no translator needed.
          </p>

          <ul className="mt-8 flex flex-col gap-5">
            {POINTS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 flex-none items-center justify-center rounded-md border border-cv-border bg-cv-bg-elevated text-cv-text-primary">
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
                <span>
                  <span className="block text-title text-cv-text-primary">{title}</span>
                  <span className="mt-1 block max-w-[44ch] text-body text-cv-text-secondary">{body}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <LoginButton className="group h-auto w-auto gap-1 whitespace-nowrap rounded-none border-0 bg-transparent p-0 text-label font-semibold text-cv-accent hover:bg-transparent hover:brightness-110 md:w-auto dark:border-0 dark:hover:bg-transparent">
              Create in your language
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
                aria-hidden
              />
            </LoginButton>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="group relative overflow-hidden rounded-xl border border-cv-border bg-cv-bg-elevated p-5 sm:p-6">
            <SpotlightLayer />
            <div className="relative flex items-center gap-3 rounded-lg border border-cv-border-strong bg-cv-bg-deep px-3 py-2.5">
              <span className="flex size-9 flex-none items-center justify-center rounded-md border border-cv-border bg-cv-bg-card">
                <Flag choice={brief} className="text-title" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-caption text-cv-text-tertiary">Your brief</span>
                <span className="block truncate text-label font-semibold text-cv-text-primary">
                  &ldquo;{captionPreviewSample("en-US")}&rdquo;
                </span>
              </span>
              <span className="hidden flex-none rounded-xs border border-cv-border px-1.5 py-0.5 font-mono text-caption text-cv-text-secondary sm:inline">
                en-US
              </span>
            </div>

            <div className="relative my-4 flex items-center gap-3" aria-hidden>
              <span className="h-px flex-1 bg-cv-border" />
              <span className="text-caption font-medium text-cv-text-tertiary">Narrated and captioned in</span>
              <span className="h-px flex-1 bg-cv-border" />
            </div>

            <ul className="relative flex flex-col gap-2" aria-label="The same line, captioned in eight languages">
              {OUTPUT_LOCALES.map((locale, i) => (
                <OutputRow key={locale} locale={locale} active={i === 1} />
              ))}
            </ul>
          </div>
        </Reveal>
      </div>

      <Reveal delay={0.15} className="cv-marquee-pausable mt-14 flex flex-col gap-3 [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
        <MarqueeRow choices={MARQUEE_ROWS[0]} />
        <MarqueeRow choices={MARQUEE_ROWS[1]} reverse />
      </Reveal>
    </section>
  );
}

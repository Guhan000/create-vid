"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { SettingRow } from "@/app/dashboard/components/create/ui";
import { availableLanguageCodes, type VideoLocaleFamily } from "@/lib/video-script/locale";
import {
  LANGUAGE_CHOICES,
  languageChoiceFor as choiceFor,
  type LanguageChoice,
} from "@/lib/video-script/language-display";
import { cn } from "@/lib/utils";
import { Check, Globe, Languages, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

/**
 * Narration language UI for every create form: a setting row that opens the
 * picker, a compact bar for the voice picker, and the picker content itself.
 */

export function LanguageFlag({
  locale,
  className,
}: {
  locale: string;
  className?: string;
}): React.ReactElement {
  const flag = choiceFor(locale).flag;
  if (!flag) return <Globe className={cn("h-4 w-4 text-cv-text-tertiary", className)} aria-hidden />;
  return (
    <span aria-hidden className={cn("font-cv-flag text-title leading-none", className)}>
      {flag}
    </span>
  );
}

/** Setting row for the form's Format section; opens the language picker. */
export function NarrationLanguageRow({
  value,
  onClick,
  label = "Narration language",
  detail = "Script, voice and captions",
}: {
  value: string;
  onClick: () => void;
  /** AI Film: "Dialogue language". */
  label?: string;
  detail?: string;
}): React.ReactElement {
  const choice = choiceFor(value);
  return (
    <SettingRow
      icon={Languages}
      leading={<LanguageFlag locale={value} className="text-section" />}
      label={label}
      value={choice.label}
      detail={[choice.native, detail].filter(Boolean).join(" · ")}
      actionLabel={`Change ${label.toLowerCase()}`}
      onClick={onClick}
    />
  );
}

/** Group and footer copy for the picker; narration modes use the defaults. */
export type LanguagePickerCopy = {
  testedTitle: string;
  testedHint: string;
  moreTitle: string;
  moreHint: string;
  footer: string;
};

const NARRATION_PICKER_COPY: LanguagePickerCopy = {
  testedTitle: "Tested",
  testedHint: "Script pacing tuned for these locales",
  moreTitle: "More languages",
  moreHint: "Supported by the narration model · accents vary by voice",
  footer: "Script, voice previews, and captions use this language. Preview a voice to check its accent.",
};

/** Compact current-language strip used at the top of the voice picker. */
export function NarrationLanguageBar({
  value,
  onChange,
}: {
  value: string;
  onChange: () => void;
}): React.ReactElement {
  const choice = choiceFor(value);
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep">
        <LanguageFlag locale={value} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-caption text-cv-text-tertiary">Voices for</span>
        <span className="block truncate text-label font-semibold text-cv-text-primary">
          {choice.label}
          {choice.native ? (
            <span className="ml-1.5 font-normal text-cv-text-secondary">{choice.native}</span>
          ) : null}
        </span>
      </span>
      <button
        type="button"
        onClick={onChange}
        className={buttonClasses({ variant: "secondary", size: "sm", className: "shrink-0" })}
      >
        <Languages className="h-4 w-4" aria-hidden />
        <span className="sm:hidden">Change</span>
        <span className="hidden sm:inline">Change language</span>
      </button>
    </div>
  );
}

const SEARCH_CLASS =
  "flex h-10 items-center gap-2.5 rounded-md border border-cv-border bg-cv-bg-deep px-3 transition-[border-color,box-shadow] duration-fast hover:border-cv-border-strong focus-within:border-cv-border-strong focus-within:ring-3 focus-within:ring-cv-accent/35";

/** Same sticky footer recipe as the voice and music pickers. */
const FOOTER_CLASS =
  "sticky -bottom-4 -mx-4 -mb-4 mt-4 flex items-center justify-between gap-4 border-t border-cv-border bg-cv-bg-elevated px-4 py-3 sm:-bottom-5 sm:-mx-6 sm:-mb-5 sm:px-6 sm:py-4";

function LanguageTile({
  choice,
  selected,
  onSelect,
}: {
  choice: LanguageChoice;
  selected: boolean;
  onSelect: () => void;
}): React.ReactElement {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "group flex min-h-14 w-full min-w-0 items-center gap-3 rounded-lg border px-3 py-2 text-left transition-[border-color,background-color,box-shadow] duration-fast ease-cv",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-elevated",
        selected
          ? "border-cv-accent/70 bg-cv-accent/6 shadow-[0_0_0_1px_var(--cv-gold-muted)]"
          : "border-cv-border bg-cv-bg-card hover:border-cv-border-strong hover:bg-cv-bg-elevated",
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep">
        <LanguageFlag locale={choice.locale} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-label font-semibold text-cv-text-primary">
          {choice.label}
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-caption text-cv-text-tertiary">
          {choice.native ? (
            <span lang={choice.locale} className="truncate group-hover:text-cv-text-secondary">
              {choice.native}
            </span>
          ) : null}
          <span className="shrink-0 font-mono tabular-nums">{choice.locale}</span>
        </span>
      </span>
      {selected ? (
        <span
          aria-hidden
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-cv-accent text-cv-accent-ink"
        >
          <Check className="size-3" strokeWidth={3} />
        </span>
      ) : null}
    </button>
  );
}

function LanguageGroup({
  title,
  hint,
  choices,
  value,
  onSelect,
}: {
  title: string;
  hint: string;
  choices: LanguageChoice[];
  value: string;
  onSelect: (locale: string) => void;
}): React.ReactElement | null {
  if (choices.length === 0) return null;
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-label font-semibold text-cv-text-primary">
          {title}
          <span className="ml-1.5 font-mono font-medium tabular-nums text-cv-text-tertiary">
            {choices.length}
          </span>
        </h3>
        <span className="text-caption text-cv-text-tertiary">{hint}</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {choices.map((choice) => (
          <LanguageTile
            key={choice.locale}
            choice={choice}
            selected={choice.locale === value}
            onSelect={() => onSelect(choice.locale)}
          />
        ))}
      </div>
    </section>
  );
}

export function NarrationLanguagePickerContent({
  value,
  onChange,
  family = "faceless",
  languages,
  copy = NARRATION_PICKER_COPY,
  onDone,
}: {
  value: string;
  onChange: (locale: string) => void;
  family?: VideoLocaleFamily;
  /** Base language codes to offer instead of the family's narration list (AI Film). */
  languages?: readonly string[];
  copy?: LanguagePickerCopy;
  onDone: () => void;
}): React.ReactElement {
  const [search, setSearch] = useState("");
  const needle = search.trim().toLowerCase();
  const available = useMemo(
    () => (languages ? new Set<string>(languages) : availableLanguageCodes(family)),
    [family, languages],
  );
  const visible = LANGUAGE_CHOICES.filter(
    (choice) =>
      available.has(choice.language) &&
      (!needle ||
        choice.label.toLowerCase().includes(needle) ||
        choice.locale.toLowerCase().includes(needle) ||
        (choice.native?.toLowerCase().includes(needle) ?? false)),
  );
  const tested = visible.filter((choice) => choice.tested);
  const more = visible.filter((choice) => !choice.tested);
  const current = choiceFor(value);

  return (
    <div>
      <div className="sticky -top-4 z-sticky -mx-4 -mt-4 bg-cv-bg-elevated px-4 pb-4 pt-4 sm:-top-5 sm:-mx-6 sm:-mt-5 sm:px-6 sm:pt-5">
        <label className={SEARCH_CLASS}>
          <Search className="h-4 w-4 shrink-0 text-cv-text-tertiary" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by language, native name, or code"
            aria-label="Search narration languages"
            className="w-full bg-transparent text-body text-cv-text-primary outline-none pointer-coarse:text-base placeholder:text-cv-text-tertiary [&::-webkit-search-cancel-button]:hidden"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="-mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-cv-text-tertiary transition-colors duration-fast hover:bg-cv-bg-card hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          ) : null}
        </label>
      </div>

      <div className="space-y-6">
        <LanguageGroup
          title={copy.testedTitle}
          hint={copy.testedHint}
          choices={tested}
          value={value}
          onSelect={(locale) => {
            onChange(locale);
            setSearch("");
          }}
        />
        <LanguageGroup
          title={copy.moreTitle}
          hint={copy.moreHint}
          choices={more}
          value={value}
          onSelect={(locale) => {
            onChange(locale);
            setSearch("");
          }}
        />
        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="flex size-10 items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep text-cv-text-tertiary">
              <Globe className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="text-title font-semibold text-cv-text-primary">No languages match “{search.trim()}”</p>
              <p className="mt-1 text-body text-cv-text-secondary">Try the English name, the native name, or a code like “ta”.</p>
            </div>
          </div>
        ) : null}
      </div>

      <div className={FOOTER_CLASS}>
        <div className="flex min-w-0 items-center gap-3">
          <LanguageFlag locale={value} className="shrink-0" />
          <p className="min-w-0 text-caption text-cv-text-secondary">
            <span className="block truncate font-semibold text-cv-text-primary">{current.label}</span>
            <span className="hidden sm:block">{copy.footer}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onDone}
          className={buttonClasses({ variant: "primary", size: "md", className: "min-h-11 shrink-0 sm:min-h-10" })}
        >
          Use language
        </button>
      </div>
    </div>
  );
}

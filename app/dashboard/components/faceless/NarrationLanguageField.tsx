"use client";

import { Input, Select } from "@/app/components/ui/Input";
import { NARRATION_CANDIDATE_OPTIONS, NARRATION_LOCALE_OPTIONS, availableLanguageCodes, type VideoLocaleFamily } from "@/lib/video-script/locale";
import { useId, useState } from "react";

export function NarrationLanguageField({
  value,
  onChange,
  compact = false,
  family = "faceless",
}: {
  value: string;
  onChange: (locale: string) => void;
  compact?: boolean;
  family?: VideoLocaleFamily;
}): React.ReactElement {
  const id = useId();
  const [search, setSearch] = useState("");
  const needle = search.trim().toLowerCase();
  const available = availableLanguageCodes(family);
  const matches = (option: { locale: string; label: string }) => !needle || option.label.toLowerCase().includes(needle) || option.locale.toLowerCase().includes(needle) || option.locale === value;
  const options = [...NARRATION_LOCALE_OPTIONS, ...NARRATION_CANDIDATE_OPTIONS];
  const visible = options.filter((option) => available.has(new Intl.Locale(option.locale).language) && matches(option));
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-label font-medium text-cv-text-primary">
        Narration language
      </label>
      <Input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search languages"
        aria-label="Search narration languages"
      />
      <Select
        id={id}
        value={value}
        onChange={(event) => { onChange(event.target.value); setSearch(""); }}
      >
        {visible.map((option) => <option key={option.locale} value={option.locale}>{option.label}</option>)}
      </Select>
      {!compact ? <p className="text-caption text-cv-text-tertiary">
        Script, voice previews, and captions use this language. Preview a voice to check its accent before generating.
      </p> : null}
    </div>
  );
}

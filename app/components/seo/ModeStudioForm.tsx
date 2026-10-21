"use client";

import { STYLE_IMAGES } from "../landing/landing-samples";
import { Field } from "../ui/Field";
import { Textarea } from "../ui/Input";
import { OptionCard } from "../ui/OptionCard";
import { SegmentedControl } from "../ui/SegmentedControl";
import { ModeGenerateButton } from "./ModeGenerateButton";
import type { ModeChoice, ModePageContent, Presenter } from "./mode-pages";
import { cn } from "@/lib/utils";
import { Captions, Mic, Music } from "lucide-react";
import { useState } from "react";

// Mirrors each dashboard create form's options (labels only - the real forms
// own pricing and validation). Picks here are a preview; Generate continues
// in the dashboard studio for this mode.

const STYLES = STYLE_IMAGES.slice(0, 5).map((s) => ({ id: s.id, label: s.name, src: s.src }));
const CARD_COLS: Record<number, string> = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3" };

function ChoiceField({
  choice,
  value,
  onChange,
}: {
  choice: ModeChoice;
  value: string;
  onChange: (value: string) => void;
}): React.ReactElement {
  if (choice.display === "chips") {
    return (
      <div className="flex min-w-0 flex-col gap-2">
        <span id={`seo-${choice.id}-label`} className="text-label font-medium text-cv-text-primary">
          {choice.label}
        </span>
        <div role="radiogroup" aria-labelledby={`seo-${choice.id}-label`} className="flex flex-wrap gap-2">
          {choice.options.map((o) => {
            const selected = value === o.id;
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange(o.id)}
                className={cn(
                  "inline-flex h-9 items-center rounded-full border px-4 text-label transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                  selected
                    ? "border-cv-gold-muted bg-cv-accent-wash text-cv-text-primary"
                    : "border-cv-border bg-cv-bg-card text-cv-text-secondary hover:border-cv-border-strong hover:text-cv-text-primary",
                )}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-label font-medium text-cv-text-primary">{choice.label}</legend>
      <div className={cn("grid grid-cols-1 gap-2", CARD_COLS[choice.options.length])}>
        {choice.options.map((o) => (
          <OptionCard
            key={o.id}
            name={`seo-${choice.id}`}
            value={o.id}
            checked={value === o.id}
            onChange={onChange}
            title={o.label}
            description={o.hint}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** Five-up thumbnail radio row: visual styles, or avatar presenters. */
function ThumbPicker({
  id,
  label,
  items,
  value,
  onChange,
  objectPosition = "object-center",
}: {
  id: string;
  label: string;
  items: { id: string; label: string; src: string }[];
  value: string;
  onChange: (value: string) => void;
  objectPosition?: string;
}): React.ReactElement {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span id={`${id}-label`} className="text-label font-medium text-cv-text-primary">
        {label}
        {/* phones hide the per-thumb names, so show the pick here */}
        <span className="font-normal text-cv-text-tertiary sm:hidden">
          {" · "}
          {items.find((s) => s.id === value)?.label}
        </span>
      </span>
      <div role="radiogroup" aria-labelledby={`${id}-label`} className="grid grid-cols-5 gap-2">
        {items.map((s) => {
          const selected = value === s.id;
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={s.label}
              onClick={() => onChange(s.id)}
              className="group flex min-w-0 flex-col gap-1.5 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- small R2 thumbnail */}
              <img
                src={s.src}
                alt=""
                width={96}
                height={96}
                loading="lazy"
                className={cn(
                  "aspect-square w-full rounded-sm border bg-cv-bg-card object-cover transition-colors duration-fast ease-cv",
                  objectPosition,
                  selected
                    ? "border-cv-accent"
                    : "border-cv-border opacity-80 group-hover:border-cv-border-strong group-hover:opacity-100",
                )}
              />
              <span
                className={cn(
                  "hidden truncate text-caption sm:block",
                  selected ? "text-cv-text-primary" : "text-cv-text-tertiary",
                )}
              >
                {s.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ModeStudioForm({
  content,
  presenters,
}: {
  content: ModePageContent;
  presenters: Presenter[];
}): React.ReactElement {
  const { form, dashboardHref } = content;
  const [brief, setBrief] = useState("");
  const [picks, setPicks] = useState<Record<string, string>>(() =>
    Object.fromEntries(form.choices.map((c) => [c.id, c.defaultId])),
  );
  const [aspect, setAspect] = useState(form.aspects[0]);
  const [duration, setDuration] = useState(form.durations[1] ?? form.durations[0]);
  const [style, setStyle] = useState(STYLES[0].id);
  const presenterChoices = presenters.slice(0, 5);
  const [presenter, setPresenter] = useState(presenterChoices[0]?.id ?? "");

  const hide = form.styles?.hideWhen;
  const showStyles = Boolean(form.styles) && !(hide && picks[hide.choice] === hide.value);
  const summary = [
    { Icon: Mic, label: "Voice", value: form.summary.voice },
    { Icon: Captions, label: "Captions", value: form.summary.captions },
    { Icon: Music, label: "Music", value: form.summary.music },
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface text-left shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
      <div className="flex items-center gap-3 border-b border-cv-border bg-cv-bg-deep px-5 py-3 sm:px-6">
        <div className="flex gap-1.5" aria-hidden>
          {/* macOS window controls - fixed system colors */}
          <span className="size-2.5 rounded-full bg-[#ff5f57]" /> {/* design-tokens-ignore */}
          <span className="size-2.5 rounded-full bg-[#febc2e]" /> {/* design-tokens-ignore */}
          <span className="size-2.5 rounded-full bg-[#28c840]" /> {/* design-tokens-ignore */}
        </div>
        <h2 className="flex-1 truncate text-center text-label font-semibold text-cv-text-primary">{form.heading}</h2>
        <span className="font-mono text-caption text-cv-text-tertiary">
          {aspect} · {duration}
        </span>
      </div>

      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <Field id="seo-brief" label={form.briefLabel}>
          <Textarea
            id="seo-brief"
            rows={3}
            maxLength={500}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            placeholder={form.briefPlaceholder}
            className="min-h-24 resize-none"
          />
          <div className="flex flex-wrap gap-2" aria-label="Topic ideas">
            {form.ideas.map((idea, i) => (
              <button
                key={idea}
                type="button"
                onClick={() => setBrief(idea)}
                // two ideas on phones keep the form short; all of them from sm
                className={cn(
                  "inline-flex h-8 max-w-full items-center truncate rounded-full border border-cv-border bg-cv-bg-card px-3 text-caption text-cv-text-secondary transition-colors duration-fast ease-cv hover:border-cv-border-strong hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                  i >= 2 && "hidden sm:inline-flex",
                )}
              >
                {idea}
              </button>
            ))}
          </div>
        </Field>

        {form.presenters && presenterChoices.length > 0 ? (
          <ThumbPicker
            id="seo-presenter"
            label="Creator"
            items={presenterChoices}
            value={presenter}
            onChange={setPresenter}
            objectPosition="object-top"
          />
        ) : null}

        {form.choices.map((c) => (
          <ChoiceField
            key={c.id}
            choice={c}
            value={picks[c.id]}
            onChange={(v) => setPicks((p) => ({ ...p, [c.id]: v }))}
          />
        ))}

        <div className="grid grid-cols-2 gap-3">
          <div className="flex min-w-0 flex-col gap-2">
            <span className="text-label font-medium text-cv-text-primary">Aspect ratio</span>
            <SegmentedControl
              aria-label="Aspect ratio"
              options={form.aspects.map((a) => ({ value: a, label: a }))}
              value={aspect}
              onChange={setAspect}
              className="flex w-full [&>button]:flex-1 [&>button]:px-1"
            />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="text-label font-medium text-cv-text-primary">Duration</span>
            <SegmentedControl
              aria-label="Duration"
              options={form.durations.map((d) => ({ value: d, label: d }))}
              value={duration}
              onChange={setDuration}
              className="flex w-full [&>button]:flex-1 [&>button]:px-1"
            />
          </div>
        </div>

        {showStyles ? (
          <ThumbPicker id="seo-style" label="Visual style" items={STYLES} value={style} onChange={setStyle} />
        ) : null}

        <dl className="grid grid-cols-3 divide-x divide-cv-border rounded-lg border border-cv-border bg-cv-bg-deep/50">
          {summary.map(({ Icon, label, value }) => (
            <div key={label} className="flex min-w-0 items-center gap-3 px-3 py-3 sm:px-4">
              <Icon className="hidden size-4 shrink-0 text-cv-text-tertiary sm:block" strokeWidth={1.75} aria-hidden />
              <div className="min-w-0">
                <dt className="text-caption text-cv-text-tertiary">{label}</dt>
                <dd className="truncate text-label text-cv-text-primary">{value}</dd>
              </div>
            </div>
          ))}
        </dl>

        <div className="flex flex-col gap-2">
          <ModeGenerateButton href={dashboardHref} className="w-full" />
          <p className="text-center text-caption text-cv-text-tertiary">
            Fine-tune voice, music and captions in the studio before you render.
          </p>
        </div>
      </div>
    </div>
  );
}

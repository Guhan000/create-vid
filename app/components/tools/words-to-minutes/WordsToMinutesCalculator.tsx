"use client";

import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input, Textarea } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { trackGoal } from "@/lib/analytics/track";
import { SCRIPT_LENGTHS } from "@/lib/content/shorts-script";
import {
  DEFAULT_PACE,
  EXAMPLE_TEXT,
  PACES,
  SILENT_READING_WPM,
  WPM_MAX,
  WPM_MIN,
  clock,
  creatvidFit,
  lengthChecks,
  paceById,
  parseDuration,
  secondsFor,
  spokenDuration,
  timeScript,
  wordsFor,
} from "@/lib/content/speech-time";
import { cn } from "@/lib/utils";
import { Check, Circle, Copy, Link2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

type Mode = "script" | "words" | "time";
type State = { mode: Mode; text: string; words: number; target: number; wpm: number; linePause: number };

const DEFAULT_WPM = paceById(DEFAULT_PACE)!.wpm;
const DEFAULTS: State = { mode: "script", text: EXAMPLE_TEXT, words: 500, target: 60, wpm: DEFAULT_WPM, linePause: 0 };
const TARGETS = [15, 30, 60, 90, 180, 300, 600];
const BRIEF_MAX = 3000;

const clampInt = (n: number, max: number, min = 0): number => (Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : min);
const digitsOnly = (s: string): number => Number(s.replace(/[^\d]/g, ""));
const fmt = (n: number): string => Math.round(n).toLocaleString("en-US");

/* ── URL state: ?words=500&wpm=148, ?t=60&wpm=148, ?pace=calm ─────────── */

export type CalculatorParams = Record<string, string | string[] | undefined>;

function fromParams(params: CalculatorParams): State {
  const get = (k: string): string | undefined => {
    const v = params[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const out: State = { ...DEFAULTS };
  const pace = paceById(get("pace"));
  if (pace) out.wpm = pace.wpm;
  const wpm = Number(get("wpm"));
  if (get("wpm") && Number.isFinite(wpm)) out.wpm = clampInt(wpm, WPM_MAX, WPM_MIN);
  const words = Number(get("words"));
  if (get("words") && Number.isFinite(words) && words > 0) {
    out.mode = "words";
    out.words = clampInt(words, 1_000_000);
  }
  const t = parseDuration(get("t") ?? "");
  if (t !== null && t > 0) {
    out.mode = "time";
    out.target = clampInt(t, 36_000, 1);
  }
  return out;
}

function toQuery(s: State): string {
  const p = new URLSearchParams();
  if (s.mode === "words") p.set("words", String(s.words));
  if (s.mode === "time") p.set("t", String(s.target));
  const preset = PACES.find((x) => x.wpm === s.wpm);
  if (preset) p.set("pace", preset.id);
  else p.set("wpm", String(s.wpm));
  return p.toString();
}

/* ── Pieces ──────────────────────────────────────────────────────────── */

function LedgerRow({ label, value, sub, strong }: { label: React.ReactNode; value: string; sub?: string; strong?: boolean }): React.ReactElement {
  return (
    <div className="flex items-baseline gap-3 py-2">
      <span className={cn("min-w-0 text-body", strong ? "font-semibold text-cv-text-primary" : "text-cv-text-secondary")}>{label}</span>
      <span className="mb-1 min-w-4 flex-1 border-b border-dotted border-cv-border-strong" aria-hidden />
      <span className="shrink-0 text-right">
        <span className={cn("font-mono tabular-nums", strong ? "text-body-lg font-semibold text-cv-text-primary" : "text-body text-cv-text-primary")}>{value}</span>
        {sub ? <span className="block font-mono text-caption tabular-nums text-cv-text-tertiary sm:ml-2 sm:inline">{sub}</span> : null}
      </span>
    </div>
  );
}

function Pill({ active, onClick, children, label }: { active: boolean; onClick: () => void; children: React.ReactNode; label?: string }): React.ReactElement {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-caption font-medium transition-colors duration-fast",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
        active ? "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary" : "border-cv-border text-cv-text-secondary hover:text-cv-text-primary",
      )}
    >
      {children}
    </button>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }): React.ReactElement {
  return <p className="pb-1 pt-2 text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">{children}</p>;
}

/* ── Calculator ──────────────────────────────────────────────────────── */

export function WordsToMinutesCalculator({ params = {} }: { params?: CalculatorParams }): React.ReactElement {
  const [state, setState] = useState<State>(() => fromParams(params));
  const [targetInput, setTargetInput] = useState(() => clock(fromParams(params).target));
  const [copied, setCopied] = useState<"link" | "lines" | null>(null);
  const firstRender = useRef(true);
  const { mode, text, words, target, wpm, linePause } = state;
  const set = (patch: Partial<State>): void => setState((s) => ({ ...s, ...patch }));

  // The address follows the numbers (not the script text), so an estimate can be shared.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const t = window.setTimeout(() => window.history.replaceState(null, "", `?${toQuery(state)}`), 250);
    return () => window.clearTimeout(t);
  }, [state]);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const timing = useMemo(() => timeScript(text, wpm, linePause), [text, wpm, linePause]);
  const spokenWords = mode === "script" ? timing.words : words;
  const seconds = mode === "script" ? timing.seconds : secondsFor(words, wpm);
  const pace = PACES.find((p) => p.wpm === wpm);
  const fit = creatvidFit(spokenWords);
  const checks = lengthChecks(mode === "time" ? target : seconds);

  async function copy(kind: "link" | "lines"): Promise<void> {
    const body =
      kind === "link"
        ? `${window.location.origin}${window.location.pathname}?${toQuery(state)}`
        : timing.lines.map((l) => `${clock(l.start)}–${clock(l.end)}  ${l.text}`).join("\n");
    try {
      await navigator.clipboard.writeText(body);
      setCopied(kind);
      trackGoal("tool_copy", { tool: "words_to_minutes", what: kind });
    } catch {
      // Clipboard blocked: nothing else to do.
    }
  }

  const brief = mode === "script" && timing.words > 0 ? text.slice(0, BRIEF_MAX) : "";
  const createHref = brief ? `/dashboard/create/faceless?brief=${encodeURIComponent(brief)}` : "/dashboard/create/faceless";

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* Inputs */}
      <section aria-label="Your script" className="flex min-w-0 flex-col gap-8 p-5 sm:p-8">
        <SegmentedControl<Mode>
          aria-label="What do you want to work out?"
          value={mode}
          onChange={(m) => set({ mode: m })}
          className="self-start"
          options={[
            { value: "script", label: "Script" },
            { value: "words", label: "Words → time" },
            { value: "time", label: "Time → words" },
          ]}
        />

        {mode === "script" ? (
          <div className="flex min-w-0 flex-col gap-3">
            <Field
              id="wtm-text"
              label="Your script"
              hint={
                <>
                  One line per beat for line-by-line timestamps. Text in [square brackets] isn&apos;t counted; [pause] or [pause 2s] adds silence. Numbers count as spoken: 1,250,000 is six words.
                </>
              }
            >
              <Textarea
                id="wtm-text"
                rows={14}
                value={text}
                onChange={(e) => set({ text: e.target.value })}
                aria-describedby="wtm-text-hint"
                spellCheck
                className="text-body leading-relaxed"
              />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => set({ text: "" })} disabled={!text}>
                Clear
              </Button>
              {text !== EXAMPLE_TEXT ? (
                <Button variant="ghost" size="sm" onClick={() => set({ text: EXAMPLE_TEXT })}>
                  Show the example
                </Button>
              ) : null}
            </div>
          </div>
        ) : mode === "words" ? (
          <Field id="wtm-words" label="Number of words" hint="Paste from your word processor's word count.">
            <Input
              id="wtm-words"
              inputMode="numeric"
              autoComplete="off"
              value={words ? words.toLocaleString("en-US") : ""}
              onChange={(e) => set({ words: clampInt(digitsOnly(e.target.value), 1_000_000) })}
              aria-describedby="wtm-words-hint"
              className="font-mono text-body-lg tabular-nums"
            />
            <div className="flex flex-wrap gap-2">
              {[150, 300, 500, 1000, 1500, 2000].map((w) => (
                <Pill key={w} active={words === w} onClick={() => set({ words: w })}>
                  <span className="font-mono">{w.toLocaleString("en-US")}</span>
                </Pill>
              ))}
            </div>
          </Field>
        ) : (
          <Field id="wtm-target" label="Target length" hint='Seconds, or minutes and seconds: "45", "1:30", "10:00".'>
            <Input
              id="wtm-target"
              inputMode="text"
              autoComplete="off"
              value={targetInput}
              onChange={(e) => {
                setTargetInput(e.target.value);
                const t = parseDuration(e.target.value);
                if (t !== null && t > 0) set({ target: clampInt(t, 36_000, 1) });
              }}
              aria-describedby="wtm-target-hint"
              className="font-mono text-body-lg tabular-nums"
            />
            <div className="flex flex-wrap gap-2">
              {TARGETS.map((t) => (
                <Pill
                  key={t}
                  active={target === t}
                  onClick={() => {
                    set({ target: t });
                    setTargetInput(clock(t));
                  }}
                >
                  <span className="font-mono">{t < 60 ? `${t}s` : `${t / 60} min`}</span>
                </Pill>
              ))}
            </div>
          </Field>
        )}

        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="mb-2 text-label font-medium text-cv-text-primary">Speaking pace</legend>
          <div className="flex flex-wrap gap-2">
            {PACES.map((p) => (
              <Pill key={p.id} active={wpm === p.wpm} onClick={() => set({ wpm: p.wpm })} label={`${p.label}, ${p.wpm} words per minute`}>
                {p.label} <span className="font-mono text-cv-text-tertiary">{p.wpm}</span>
              </Pill>
            ))}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-3">
            <label htmlFor="wtm-wpm" className="text-body text-cv-text-secondary">
              Words per minute
            </label>
            <span className="font-mono text-body tabular-nums text-cv-text-primary">{wpm}</span>
          </div>
          <input
            id="wtm-wpm"
            type="range"
            min={WPM_MIN}
            max={WPM_MAX}
            value={wpm}
            onChange={(e) => set({ wpm: Number(e.target.value) })}
            aria-valuetext={`${wpm} words per minute`}
            aria-describedby="wtm-wpm-hint"
            className="cv-range"
          />
          <p id="wtm-wpm-hint" className="text-caption text-cv-text-tertiary">
            {pace ? (
              <>
                <span className="text-cv-text-secondary">{pace.use}.</span> {pace.basis}
              </>
            ) : (
              "Custom pace. Time yourself reading 100 words aloud to find yours: 100 words in 40 seconds is 150 a minute."
            )}
          </p>
        </fieldset>

        {mode === "script" ? (
          <fieldset className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 text-label font-medium text-cv-text-primary">Beat between lines</legend>
            <div className="flex flex-wrap gap-2">
              {[0, 0.5, 1].map((s) => (
                <Pill key={s} active={linePause === s} onClick={() => set({ linePause: s })}>
                  <span className="font-mono">{s === 0 ? "None" : `${s}s`}</span>
                </Pill>
              ))}
            </div>
            <p className="text-caption text-cv-text-tertiary">An AI voice reads straight through. A person reading a script usually leaves a small beat between beats.</p>
          </fieldset>
        ) : null}
      </section>

      {/* Result */}
      <section aria-label="Result" className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep p-5 sm:p-8 lg:border-l lg:border-t-0">
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-cv-border-strong pb-4">
          <p className="font-mono text-caption uppercase tracking-[0.08em] text-cv-text-tertiary">{mode === "time" ? "Words to write" : "Speaking time"}</p>
          <p className="font-mono text-caption text-cv-text-tertiary">at {wpm} wpm</p>
        </div>

        <div className="py-6" aria-live="polite">
          {mode === "time" ? (
            <>
              <p className="text-label text-cv-text-secondary">For {spokenDuration(target)} of speech, write about</p>
              <p className="mt-1 font-display text-[clamp(2.75rem,5vw+1rem,4.5rem)] font-bold leading-none tracking-tight text-cv-accent tabular-nums">
                {fmt(wordsFor(target, wpm))} <span className="text-title font-semibold tracking-normal text-cv-text-secondary">words</span>
              </p>
              <p className="mt-3 text-body text-cv-text-secondary">
                Anywhere from <span className="font-mono tabular-nums text-cv-text-primary">{fmt(wordsFor(target, PACES[0].wpm))}</span> read calmly to{" "}
                <span className="font-mono tabular-nums text-cv-text-primary">{fmt(wordsFor(target, PACES[PACES.length - 1].wpm))}</span> read fast.
              </p>
            </>
          ) : (
            <>
              <p className="text-label text-cv-text-secondary">Takes about</p>
              <p className="mt-1 font-display text-[clamp(2.75rem,5vw+1rem,4.5rem)] font-bold leading-none tracking-tight text-cv-accent tabular-nums">{clock(seconds)}</p>
              <p className="mt-3 text-body text-cv-text-secondary">
                {spokenDuration(seconds)} for <span className="font-mono tabular-nums text-cv-text-primary">{fmt(spokenWords)}</span> spoken words.
                {mode === "script" && timing.pauses > 0 ? <> Includes {Math.round(timing.pauses * 10) / 10}s of pauses.</> : null}
              </p>
            </>
          )}
        </div>

        <div className="border-t border-dashed border-cv-border-strong pt-3">
          {mode === "time" ? (
            <>
              <SectionLabel>At each pace</SectionLabel>
              {PACES.map((p) => (
                <LedgerRow key={p.id} label={p.label} value={`${fmt(wordsFor(target, p.wpm))} words`} sub={`${p.wpm} wpm`} strong={p.wpm === wpm} />
              ))}
            </>
          ) : (
            <>
              <SectionLabel>At each pace</SectionLabel>
              {PACES.map((p) => (
                <LedgerRow
                  key={p.id}
                  label={p.label}
                  value={clock(mode === "script" ? timeScript(text, p.wpm, linePause).seconds : secondsFor(words, p.wpm))}
                  sub={`${p.wpm} wpm`}
                  strong={p.wpm === wpm}
                />
              ))}
              <LedgerRow label="Read silently" value={clock(secondsFor(spokenWords, SILENT_READING_WPM))} sub={`${SILENT_READING_WPM} wpm`} />
              {mode === "script" && timing.numbers > 0 ? (
                <p className="pt-2 text-caption text-cv-text-tertiary">
                  {timing.written.toLocaleString("en-US")} written words, {fmt(spokenWords)} spoken: {timing.numbers} number{timing.numbers === 1 ? "" : "s"} read out in full.
                </p>
              ) : null}
            </>
          )}
        </div>

        {mode === "script" && timing.lines.length > 1 ? (
          <div className="mt-4 border-t border-dashed border-cv-border-strong pt-3">
            <div className="flex items-center justify-between gap-3">
              <SectionLabel>Line by line</SectionLabel>
              <button
                type="button"
                onClick={() => void copy("lines")}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-caption font-medium text-cv-text-secondary transition-colors hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
              >
                {copied === "lines" ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                {copied === "lines" ? "Copied" : "Copy timestamps"}
              </button>
            </div>
            <ol className="mt-1 flex max-h-[440px] flex-col divide-y divide-cv-border overflow-y-auto">
              {timing.lines.map((l, i) => (
                <li key={i} className="grid grid-cols-[5.5rem_minmax(0,1fr)_2.5rem] items-baseline gap-3 py-2">
                  <span className="font-mono text-caption tabular-nums text-cv-text-tertiary">
                    {clock(l.start)}–{clock(l.end)}
                  </span>
                  <span className={cn("line-clamp-2 text-caption leading-relaxed", l.words ? "text-cv-text-secondary" : "italic text-cv-text-tertiary")}>{l.text}</span>
                  <span className="text-right font-mono text-caption tabular-nums text-cv-text-tertiary">{l.words || ""}</span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        <div className="mt-4 border-t border-dashed border-cv-border-strong pt-3">
          <SectionLabel>Where {mode === "time" ? "this length" : "it"} fits</SectionLabel>
          <ul className="mt-2 flex flex-col gap-3">
            {checks.map((c) => (
              <li key={c.id} className="flex gap-3">
                {c.ok ? (
                  <Check className="mt-0.5 size-4 shrink-0 text-cv-success" strokeWidth={2.5} aria-hidden />
                ) : (
                  <Circle className="mt-0.5 size-4 shrink-0 text-cv-text-disabled" strokeWidth={2} aria-hidden />
                )}
                <div className="min-w-0">
                  <p className="text-body font-semibold text-cv-text-primary">
                    {c.label}
                    <span className="sr-only">{c.ok ? ": yes." : ": no."}</span>
                  </p>
                  <p className="text-caption text-cv-text-tertiary">{c.note}</p>
                </div>
              </li>
            ))}
          </ul>
          {mode !== "time" ? (
            <p className="mt-4 text-caption text-cv-text-tertiary">
              {fit ? (
                <>
                  <span className="text-cv-text-secondary">Fits a {fit.label} CreatVid video</span> ({fit.words.min}–{fit.words.max} words of narration).
                </>
              ) : (
                <>
                  CreatVid narrates {SCRIPT_LENGTHS.map((l) => `${l.label} (${l.words.min}–${l.words.max} words)`).join(", ")}.
                </>
              )}
            </p>
          ) : null}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-8">
          <Button variant="secondary" size="sm" icon={copied === "link" ? <Check /> : <Link2 />} onClick={() => void copy("link")}>
            {copied === "link" ? "Link copied" : "Copy link"}
          </Button>
          <p className="text-caption text-cv-text-tertiary">Your script stays in your browser.</p>
        </div>
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "words_to_minutes" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Script the right length? Hear it narrated.</p>
          <p className="mt-1 text-body text-cv-text-secondary">
            {brief
              ? "Send this script to CreatVid: it adds a voice, a visual for every line and captions, and renders a vertical video."
              : "Give CreatVid a topic and a length: it writes to the word budget, then adds a voice, visuals and captions."}
          </p>
        </div>
        <ModeGenerateButton href={createHref} size="md">
          {brief ? "Make it a video" : "Start a video"}
        </ModeGenerateButton>
      </div>
    </div>
  );
}

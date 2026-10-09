"use client";

import { CopyButton } from "../../niche/CopyButton";
import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Alert } from "../../ui/Alert";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input, Select } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { Skeleton } from "../../ui/Skeleton";
import { trackGoal } from "@/lib/analytics/track";
import {
  EXAMPLE_SCRIPT,
  EXAMPLE_SCRIPT_FORMAT,
  EXAMPLE_SCRIPT_LENGTH,
  EXAMPLE_SCRIPT_TOPIC,
  FORMAT_BY_ID,
  SCRIPT_FORMATS,
  SCRIPT_LENGTHS,
  SCRIPT_TOPIC_MAX,
  SCRIPT_TOPIC_MIN,
  beatTimings,
  countWords,
  lengthById,
  scriptBrief,
  type GeneratedScript,
  type ScriptFormatId,
  type ScriptLength,
} from "@/lib/content/shorts-script";
import { cn } from "@/lib/utils";
import { Check, Copy, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

const CREATE_PATH = "/dashboard/create/faceless";
const IDEAS: { topic: string; format: ScriptFormatId }[] = [
  { topic: "Why the Leaning Tower of Pisa never fell", format: "explainer" },
  { topic: "A lighthouse keeper's last night on the job", format: "story" },
  { topic: "3 kitchen tools worth the money", format: "list" },
  { topic: "Fold a fitted sheet in under a minute", format: "howto" },
];

type Result = { topic: string; length: ScriptLength; script: GeneratedScript; example: boolean };

const fmtTime = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function narration(script: GeneratedScript): string {
  return script.beats.map((b) => b.line).join(" ");
}

/** Spoken-word count against the target range for the chosen length. */
function WordMeter({ script, length }: { script: GeneratedScript; length: ScriptLength }): React.ReactElement {
  const words = countWords(narration(script));
  const { min, max } = lengthById(length).words;
  const inRange = words >= min && words <= max;
  const pct = Math.min(100, (words / max) * 100);
  return (
    <div className="flex items-center gap-3">
      <div className="relative h-1.5 w-24 shrink-0 rounded-full bg-cv-bg-elevated" aria-hidden>
        <div className={cn("absolute inset-y-0 left-0 rounded-full", inRange ? "bg-cv-success" : "bg-cv-warning")} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-caption text-cv-text-tertiary">
        <span className="font-medium text-cv-text-secondary">{words} words</span> · target {min}–{max} for {length}s
      </span>
    </div>
  );
}

function ScriptView({ result }: { result: Result }): React.ReactElement {
  const times = beatTimings(result.script.beats, result.length);
  return (
    <ol className="divide-y divide-cv-border" style={{ listStyle: "none", padding: 0 }}>
      {result.script.beats.map((b, i) => (
        <li key={`${result.topic}-${i}`} className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:gap-4 sm:p-6">
          <div className="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2">
            <span className="font-mono text-caption text-cv-text-tertiary">
              {fmtTime(times[i].start)}–{fmtTime(times[i].end)}
            </span>
            <span className="rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2 py-0.5 text-caption font-medium text-cv-text-secondary">
              {b.label}
            </span>
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex items-start gap-3">
              <p className="min-w-0 flex-1 text-body-lg leading-relaxed text-cv-text-primary [text-wrap:pretty]">{b.line}</p>
              <CopyButton text={b.line} label={`Copy ${b.label.toLowerCase()} line`} />
            </div>
            {b.visual ? (
              <p className="text-caption text-cv-text-tertiary">
                <span className="font-medium text-cv-text-secondary">On screen: </span>
                {b.visual}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

function LoadingRows(): React.ReactElement {
  return (
    <div className="divide-y divide-cv-border" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-4 p-5 sm:p-6">
          <Skeleton className="h-5 w-14 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ScriptGenerator(): React.ReactElement {
  const [topic, setTopic] = useState("");
  const [format, setFormat] = useState<ScriptFormatId>("explainer");
  const [length, setLength] = useState<ScriptLength>(60);
  const [result, setResult] = useState<Result>({
    topic: EXAMPLE_SCRIPT_TOPIC,
    length: EXAMPLE_SCRIPT_LENGTH,
    script: EXAMPLE_SCRIPT,
    example: true,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  // ?topic= from blog posts and niche pages pre-fills the form.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const incoming = params.get("topic")?.trim();
    const fmt = params.get("format");
    if (incoming) setTopic(incoming.slice(0, SCRIPT_TOPIC_MAX));
    if (fmt && fmt in FORMAT_BY_ID) setFormat(fmt as ScriptFormatId);
  }, []);

  useEffect(() => {
    if (!copiedAll) return;
    const t = window.setTimeout(() => setCopiedAll(false), 2000);
    return () => window.clearTimeout(t);
  }, [copiedAll]);

  const trimmed = topic.trim();
  const canSubmit = trimmed.length >= SCRIPT_TOPIC_MIN && trimmed.length <= SCRIPT_TOPIC_MAX && !loading;
  const exampleFormat = FORMAT_BY_ID[EXAMPLE_SCRIPT_FORMAT].name;

  async function generate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "script_generator", format, length: String(length) });
    try {
      const res = await fetch("/api/tools/script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: trimmed, format, length }),
      });
      const data = (await res.json().catch(() => ({}))) as { script?: GeneratedScript; remaining?: number; error?: string };
      if (!res.ok || !data.script?.beats?.length) {
        setError(data.error ?? "Couldn't write a script this time. Try again.");
        return;
      }
      setResult({ topic: trimmed, length, script: data.script, example: false });
      if (typeof data.remaining === "number") setRemaining(data.remaining);
    } catch {
      setError("Couldn't reach the generator. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyAll(): Promise<void> {
    try {
      await navigator.clipboard.writeText(narration(result.script));
      setCopiedAll(true);
      trackGoal("tool_copy", { tool: "script_generator" });
    } catch {
      // Clipboard blocked: each beat still has its own copy button.
    }
  }

  const makeHref = `${CREATE_PATH}?brief=${encodeURIComponent(scriptBrief(result.topic, result.script))}`;

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void generate(e)} aria-label="Your Short" className="flex flex-col gap-7 self-start p-5 sm:p-8 lg:sticky lg:top-20">
        <Field id="sg-topic" label="What's the Short about?" hint={`A topic with an angle works best. ${SCRIPT_TOPIC_MAX} characters max.`}>
          <Input
            id="sg-topic"
            value={topic}
            maxLength={SCRIPT_TOPIC_MAX}
            autoComplete="off"
            placeholder="e.g. Why airlines overbook flights"
            onChange={(e) => setTopic(e.target.value)}
            aria-describedby="sg-topic-hint"
            className="h-12 text-body-lg"
          />
          <div className="flex flex-wrap gap-2">
            {IDEAS.map((idea) => (
              <button
                key={idea.topic}
                type="button"
                onClick={() => {
                  setTopic(idea.topic);
                  setFormat(idea.format);
                }}
                className={cn(
                  "rounded-full border border-cv-border px-3 py-1 text-caption text-cv-text-secondary transition-colors duration-fast hover:border-cv-border-strong hover:text-cv-text-primary",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                )}
              >
                {idea.topic}
              </button>
            ))}
          </div>
        </Field>

        <Field id="sg-format" label="Format" hint={FORMAT_BY_ID[format].job}>
          <Select id="sg-format" value={format} onChange={(e) => setFormat(e.target.value as ScriptFormatId)} aria-describedby="sg-format-hint">
            {SCRIPT_FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} · {f.beats.join(" → ")}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Length</span>
          <SegmentedControl<ScriptLength>
            aria-label="Length"
            value={length}
            onChange={setLength}
            className="self-start"
            options={SCRIPT_LENGTHS.map((l) => ({ value: l.id, label: l.label }))}
          />
          <p className="text-caption text-cv-text-tertiary">About {lengthById(length).words.target} spoken words at a natural narration pace.</p>
        </div>

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={loading} disabled={!canSubmit} icon={<Sparkles />}>
            {loading ? "Writing script…" : "Write my script"}
          </Button>
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {remaining !== null ? `${remaining} free ${remaining === 1 ? "script" : "scripts"} left today.` : "Free, no sign-up. A few scripts per visitor per day."}
          </p>
        </div>
      </form>

      {/* Results */}
      <section aria-label="Script" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="flex flex-col gap-3 border-b border-cv-border px-5 py-4 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-caption text-cv-text-tertiary">
              {result.example ? `Example · ${exampleFormat} · ` : "Script for: "}
              <span className="font-medium text-cv-text-secondary">{result.topic}</span>
            </p>
            <Button variant="secondary" size="sm" icon={copiedAll ? <Check /> : <Copy />} onClick={() => void copyAll()} disabled={loading}>
              {copiedAll ? "Copied" : "Copy script"}
            </Button>
          </div>
          {loading ? null : (
            <>
              {result.script.title ? <p className="font-display text-xl font-bold tracking-tight text-cv-text-primary">{result.script.title}</p> : null}
              <WordMeter script={result.script} length={result.length} />
            </>
          )}
        </div>
        {error ? (
          <div className="p-5 sm:p-6">
            <Alert tone="warning" title="No script this time">
              {error}
            </Alert>
          </div>
        ) : null}
        <div aria-live="polite">{loading ? <LoadingRows /> : <ScriptView result={result} />}</div>
        <div className="mt-auto flex flex-col gap-3 border-t border-cv-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-caption text-cv-text-tertiary">
            {result.example ? "Timings come from each line's share of the spoken words." : "Written by AI. Check any fact before you post it."}
          </p>
          {loading ? null : (
            <span onClickCapture={() => trackGoal("tool_cta_click", { tool: "script_generator", source: "result" })}>
              <ModeGenerateButton href={makeHref} size="sm" variant="ghost">
                Make this video
              </ModeGenerateButton>
            </span>
          )}
        </div>
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "script_generator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Script done. Now skip the editing.</p>
          <p className="mt-1 text-body text-cv-text-secondary">CreatVid reads your script with an AI voice, builds a visual for every beat and times captions to each word.</p>
        </div>
        <ModeGenerateButton href={makeHref} size="md">
          Turn it into a video
        </ModeGenerateButton>
      </div>
    </div>
  );
}

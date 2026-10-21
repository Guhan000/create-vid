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
  EXAMPLE_HOOKS,
  EXAMPLE_TOPIC,
  HOOK_COUNT,
  HOOK_NICHES,
  HOOK_TONES,
  PATTERN_BY_ID,
  TOPIC_MAX,
  TOPIC_MIN,
  hookBrief,
  type GeneratedHook,
  type HookNicheId,
  type HookToneId,
} from "@/lib/content/hooks";
import { cn } from "@/lib/utils";
import { Check, Copy, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

const CREATE_PATH = "/dashboard/create/faceless";
const IDEAS = ["Why Rome fell so slowly", "Meal prep for the whole week in an hour", "The 50/30/20 budget rule", "How noise-cancelling headphones work"];

type Result = { topic: string; hooks: GeneratedHook[]; example: boolean };

function HookRow({ hook, topic, index }: { hook: GeneratedHook; topic: string; index: number }): React.ReactElement {
  const pattern = PATTERN_BY_ID[hook.pattern];
  return (
    <li className="flex flex-col gap-3 p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="font-mono text-caption text-cv-text-tertiary">{String(index + 1).padStart(2, "0")}</span>
        <span className="rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2.5 py-0.5 text-caption font-medium text-cv-text-secondary" title={pattern.job}>
          {pattern.name}
        </span>
      </div>
      <div className="flex items-start gap-3">
        <p className="min-w-0 flex-1 text-body-lg font-medium leading-relaxed text-cv-text-primary [text-wrap:pretty]">{hook.line}</p>
        <CopyButton text={hook.line} label="Copy hook" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {hook.onScreen ? (
          <p className="flex min-w-0 items-center gap-2 text-caption text-cv-text-tertiary">
            <span className="shrink-0">On screen</span>
            <span className="truncate rounded-sm bg-cv-bg-elevated px-2 py-0.5 font-display text-label font-bold text-cv-text-primary">{hook.onScreen}</span>
          </p>
        ) : (
          <span />
        )}
        <span onClickCapture={() => trackGoal("tool_cta_click", { tool: "hook_generator", pattern: hook.pattern })}>
          <ModeGenerateButton href={`${CREATE_PATH}?brief=${encodeURIComponent(hookBrief(topic, hook.line))}`} size="sm" variant="ghost">
            Make this video
          </ModeGenerateButton>
        </span>
      </div>
    </li>
  );
}

function LoadingRows(): React.ReactElement {
  return (
    <ul className="divide-y divide-cv-border" aria-hidden>
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="flex flex-col gap-3 p-5 sm:p-6">
          <Skeleton className="h-5 w-28 rounded-full" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-2/3" />
        </li>
      ))}
    </ul>
  );
}

export function HookGenerator(): React.ReactElement {
  const [topic, setTopic] = useState("");
  const [niche, setNiche] = useState<HookNicheId>("general");
  const [tone, setTone] = useState<HookToneId>("bold");
  const [result, setResult] = useState<Result>({ topic: EXAMPLE_TOPIC, hooks: EXAMPLE_HOOKS, example: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  useEffect(() => {
    if (!copiedAll) return;
    const t = window.setTimeout(() => setCopiedAll(false), 2000);
    return () => window.clearTimeout(t);
  }, [copiedAll]);

  const trimmed = topic.trim();
  const canSubmit = trimmed.length >= TOPIC_MIN && trimmed.length <= TOPIC_MAX && !loading;

  async function generate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "hook_generator", niche, tone });
    try {
      const res = await fetch("/api/tools/hooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: trimmed, niche, tone }),
      });
      const data = (await res.json().catch(() => ({}))) as { hooks?: GeneratedHook[]; remaining?: number; error?: string };
      if (!res.ok || !data.hooks?.length) {
        setError(data.error ?? "Couldn't write hooks this time. Try again.");
        return;
      }
      setResult({ topic: trimmed, hooks: data.hooks, example: false });
      if (typeof data.remaining === "number") setRemaining(data.remaining);
    } catch {
      setError("Couldn't reach the generator. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyAll(): Promise<void> {
    try {
      await navigator.clipboard.writeText(result.hooks.map((h) => h.line).join("\n"));
      setCopiedAll(true);
      trackGoal("tool_copy", { tool: "hook_generator" });
    } catch {
      // Clipboard blocked: each row still has its own copy button.
    }
  }

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void generate(e)} aria-label="Your video" className="flex flex-col gap-7 self-start p-5 sm:p-8 lg:sticky lg:top-20">
        <Field id="hg-topic" label="What's the video about?" hint={`A topic or an angle. ${TOPIC_MAX} characters max.`}>
          <Input
            id="hg-topic"
            value={topic}
            maxLength={TOPIC_MAX}
            autoComplete="off"
            placeholder="e.g. Why airlines overbook flights"
            onChange={(e) => setTopic(e.target.value)}
            aria-describedby="hg-topic-hint"
            className="h-12 text-body-lg"
          />
          <div className="flex flex-wrap gap-2">
            {IDEAS.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => setTopic(idea)}
                className={cn(
                  "rounded-full border border-cv-border px-3 py-1 pointer-coarse:py-2 text-caption text-cv-text-secondary transition-colors duration-fast hover:border-cv-border-strong hover:text-cv-text-primary",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                )}
              >
                {idea}
              </button>
            ))}
          </div>
        </Field>

        <Field id="hg-niche" label="Niche" hint="Shapes the references and the kind of payoff each hook promises.">
          <Select id="hg-niche" value={niche} onChange={(e) => setNiche(e.target.value as HookNicheId)} aria-describedby="hg-niche-hint">
            {HOOK_NICHES.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">
            Tone
          </span>
          <SegmentedControl<HookToneId>
            aria-label="Tone"
            value={tone}
            onChange={setTone}
            className="self-start"
            options={HOOK_TONES.map((t) => ({ value: t.id, label: t.label }))}
          />
        </div>

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={loading} disabled={!canSubmit} icon={<Sparkles />}>
            {loading ? "Writing hooks…" : `Write ${HOOK_COUNT} hooks`}
          </Button>
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {remaining !== null ? `${remaining} free ${remaining === 1 ? "run" : "runs"} left today.` : "Free, no sign-up. A few runs per visitor per day."}
          </p>
        </div>
      </form>

      {/* Results */}
      <section aria-label="Hooks" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="flex items-center justify-between gap-3 border-b border-cv-border px-5 py-4 sm:px-6">
          <p className="min-w-0 truncate text-caption text-cv-text-tertiary">
            {result.example ? "Example for: " : "Hooks for: "}
            <span className="font-medium text-cv-text-secondary">{result.topic}</span>
          </p>
          <Button variant="secondary" size="sm" icon={copiedAll ? <Check /> : <Copy />} onClick={() => void copyAll()} disabled={loading}>
            {copiedAll ? "Copied" : "Copy all"}
          </Button>
        </div>
        {error ? (
          <div className="p-5 sm:p-6">
            <Alert tone="warning" title="No hooks this time">
              {error}
            </Alert>
          </div>
        ) : null}
        <div aria-live="polite">
          {loading ? (
            <LoadingRows />
          ) : (
            <ul className="divide-y divide-cv-border">
              {result.hooks.map((h, i) => (
                <HookRow key={`${result.topic}-${h.pattern}`} hook={h} topic={result.topic} index={i} />
              ))}
            </ul>
          )}
        </div>
        {result.example ? null : (
          <p className="mt-auto border-t border-cv-border px-5 py-3 text-caption text-cv-text-tertiary sm:px-6">
            Written by AI. Check any fact or number before you post it, since a hook is a promise the video has to keep.
          </p>
        )}
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "hook_generator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Got your hook? Make the rest of the Short.</p>
          <p className="mt-1 text-body text-cv-text-secondary">CreatVid writes the script behind your first line, adds the voice, visuals and word-by-word captions, and hands back a finished video.</p>
        </div>
        <ModeGenerateButton href={CREATE_PATH} size="md">
          Make a Short
        </ModeGenerateButton>
      </div>
    </div>
  );
}

"use client";

import { CopyButton } from "../../niche/CopyButton";
import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Alert } from "../../ui/Alert";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input, Select } from "../../ui/Input";
import { Skeleton } from "../../ui/Skeleton";
import { trackGoal } from "@/lib/analytics/track";
import {
  EXAMPLE_TITLES,
  EXAMPLE_TITLE_HOOK,
  EXAMPLE_TITLE_TOPIC,
  STYLE_BY_ID,
  TITLE_CHAR_TARGET,
  TITLE_COUNT,
  TITLE_HOOK_MAX,
  TITLE_NICHES,
  TITLE_TOPIC_MAX,
  TITLE_TOPIC_MIN,
  titleBrief,
  type GeneratedTitle,
  type TitleNicheId,
} from "@/lib/content/titles";
import { cn } from "@/lib/utils";
import { Check, Copy, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

const CREATE_PATH = "/dashboard/create/faceless";
const IDEAS = ["Why the Titanic's lifeboats were half empty", "Meal prep for the whole week in an hour", "How noise-cancelling headphones work", "The 50/30/20 budget rule"];

type Result = { topic: string; hook: string; titles: GeneratedTitle[]; example: boolean };

function TitleRow({ item, topic, index }: { item: GeneratedTitle; topic: string; index: number }): React.ReactElement {
  const style = STYLE_BY_ID[item.style];
  const chars = item.title.length;
  const long = chars > TITLE_CHAR_TARGET;
  return (
    <li className="flex flex-col gap-3 p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-caption text-cv-text-tertiary">{String(index + 1).padStart(2, "0")}</span>
        <span className="rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2.5 py-0.5 text-caption font-medium text-cv-text-secondary" title={style.job}>
          {style.name}
        </span>
        <span className="text-caption text-cv-text-tertiary">{style.surface === "Both" ? "Search + feed" : style.surface}</span>
        <span
          className={cn("ml-auto font-mono text-caption", long ? "text-cv-warning" : "text-cv-text-tertiary")}
          title={long ? "Likely to be cut off on phones. Make sure the first words carry it." : undefined}
        >
          {chars}/100
        </span>
      </div>
      <div className="flex items-start gap-3">
        <p className="min-w-0 flex-1 text-body-lg font-semibold leading-snug text-cv-text-primary [text-wrap:pretty]">{item.title}</p>
        <CopyButton text={item.title} label="Copy title" />
      </div>
      <div className="flex justify-end" onClickCapture={() => trackGoal("tool_cta_click", { tool: "title_generator", style: item.style })}>
        <ModeGenerateButton href={`${CREATE_PATH}?brief=${encodeURIComponent(titleBrief(topic, item.title))}`} size="sm" variant="ghost">
          Make this video
        </ModeGenerateButton>
      </div>
    </li>
  );
}

function LoadingRows(): React.ReactElement {
  return (
    <ul className="divide-y divide-cv-border" aria-hidden>
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="flex flex-col gap-3 p-5 sm:p-6">
          <Skeleton className="h-5 w-32 rounded-full" />
          <Skeleton className="h-6 w-3/4" />
        </li>
      ))}
    </ul>
  );
}

export function TitleGenerator(): React.ReactElement {
  const [topic, setTopic] = useState("");
  const [hook, setHook] = useState("");
  const [niche, setNiche] = useState<TitleNicheId>("general");
  const [result, setResult] = useState<Result>({ topic: EXAMPLE_TITLE_TOPIC, hook: EXAMPLE_TITLE_HOOK, titles: EXAMPLE_TITLES, example: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  useEffect(() => {
    if (!copiedAll) return;
    const t = window.setTimeout(() => setCopiedAll(false), 2000);
    return () => window.clearTimeout(t);
  }, [copiedAll]);

  // ?topic= and ?hook= prefill, e.g. from the hook generator or a blog post.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("topic")?.trim();
    const h = params.get("hook")?.trim();
    if (t) setTopic(t.slice(0, TITLE_TOPIC_MAX));
    if (h) setHook(h.slice(0, TITLE_HOOK_MAX));
  }, []);

  const trimmed = topic.trim();
  const canSubmit = trimmed.length >= TITLE_TOPIC_MIN && trimmed.length <= TITLE_TOPIC_MAX && hook.trim().length <= TITLE_HOOK_MAX && !loading;

  async function generate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "title_generator", niche, with_hook: hook.trim() ? "yes" : "no" });
    try {
      const res = await fetch("/api/tools/titles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: trimmed, hook: hook.trim(), niche }),
      });
      const data = (await res.json().catch(() => ({}))) as { titles?: GeneratedTitle[]; remaining?: number; error?: string };
      if (!res.ok || !data.titles?.length) {
        setError(data.error ?? "Couldn't write titles this time. Try again.");
        return;
      }
      setResult({ topic: trimmed, hook: hook.trim(), titles: data.titles, example: false });
      if (typeof data.remaining === "number") setRemaining(data.remaining);
    } catch {
      setError("Couldn't reach the generator. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyAll(): Promise<void> {
    try {
      await navigator.clipboard.writeText(result.titles.map((t) => t.title).join("\n"));
      setCopiedAll(true);
      trackGoal("tool_copy", { tool: "title_generator" });
    } catch {
      // Clipboard blocked: each row still has its own copy button.
    }
  }

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void generate(e)} aria-label="Your Short" className="flex flex-col gap-7 self-start p-5 sm:p-8 lg:sticky lg:top-20">
        <Field id="tg-topic" label="What's the Short about?" hint={`A topic or an angle. ${TITLE_TOPIC_MAX} characters max.`}>
          <Input
            id="tg-topic"
            value={topic}
            maxLength={TITLE_TOPIC_MAX}
            autoComplete="off"
            placeholder="e.g. Why airlines overbook flights"
            onChange={(e) => setTopic(e.target.value)}
            aria-describedby="tg-topic-hint"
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

        <Field id="tg-hook" label="First spoken line" optional hint="Paste your hook and the titles won't repeat it. They'll add what it leaves out.">
          <Input
            id="tg-hook"
            value={hook}
            maxLength={TITLE_HOOK_MAX}
            autoComplete="off"
            placeholder="e.g. Airlines sell more seats than the plane has. On purpose."
            onChange={(e) => setHook(e.target.value)}
            aria-describedby="tg-hook-hint"
          />
        </Field>

        <Field id="tg-niche" label="Niche" hint="Shapes the words searchers in that niche use.">
          <Select id="tg-niche" value={niche} onChange={(e) => setNiche(e.target.value as TitleNicheId)} aria-describedby="tg-niche-hint">
            {TITLE_NICHES.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={loading} disabled={!canSubmit} icon={<Sparkles />}>
            {loading ? "Writing titles…" : `Write ${TITLE_COUNT} titles`}
          </Button>
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {remaining !== null ? `${remaining} free ${remaining === 1 ? "run" : "runs"} left today.` : "Free, no sign-up. A few runs per visitor per day."}
          </p>
        </div>
      </form>

      {/* Results */}
      <section aria-label="Titles" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="flex items-center justify-between gap-3 border-b border-cv-border px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="truncate text-caption text-cv-text-tertiary">
              {result.example ? "Example for: " : "Titles for: "}
              <span className="font-medium text-cv-text-secondary">{result.topic}</span>
            </p>
            {result.hook ? (
              <p className="mt-0.5 truncate text-caption text-cv-text-tertiary">
                Hook: <span className="text-cv-text-secondary">{result.hook}</span>
              </p>
            ) : null}
          </div>
          <Button variant="secondary" size="sm" icon={copiedAll ? <Check /> : <Copy />} onClick={() => void copyAll()} disabled={loading}>
            {copiedAll ? "Copied" : "Copy all"}
          </Button>
        </div>
        {error ? (
          <div className="p-5 sm:p-6">
            <Alert tone="warning" title="No titles this time">
              {error}
            </Alert>
          </div>
        ) : null}
        <div aria-live="polite">
          {loading ? (
            <LoadingRows />
          ) : (
            <ul className="divide-y divide-cv-border">
              {result.titles.map((t, i) => (
                <TitleRow key={`${result.topic}-${t.style}`} item={t} topic={result.topic} index={i} />
              ))}
            </ul>
          )}
        </div>
        {result.example ? null : (
          <p className="mt-auto border-t border-cv-border px-5 py-3 text-caption text-cv-text-tertiary sm:px-6">
            Written by AI. Check any name, number or claim before you post. A title is a promise the video has to keep.
          </p>
        )}
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "title_generator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Have the title? Make the Short behind it.</p>
          <p className="mt-1 text-body text-cv-text-secondary">CreatVid writes a script that pays off your title, adds the voice, visuals and word-by-word captions, and hands back a finished video.</p>
        </div>
        <ModeGenerateButton href={CREATE_PATH} size="md">
          Make a Short
        </ModeGenerateButton>
      </div>
    </div>
  );
}

"use client";

import { CopyButton } from "../../niche/CopyButton";
import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Alert } from "../../ui/Alert";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input, Select } from "../../ui/Input";
import { Skeleton } from "../../ui/Skeleton";
import { trackGoal } from "@/lib/analytics/track";
import { toolPath } from "@/lib/content/tools";
import {
  EXAMPLE_IDEAS,
  EXAMPLE_IDEA_TOPIC,
  FORMAT_BY_ID,
  IDEA_AUDIENCE_MAX,
  IDEA_COUNT,
  IDEA_NICHES,
  IDEA_TOPIC_MAX,
  IDEA_TOPIC_MIN,
  ideaBrief,
  type GeneratedIdea,
  type IdeaNicheId,
} from "@/lib/content/video-ideas";
import { cn } from "@/lib/utils";
import { Check, Copy, Eye, Lightbulb } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

const CREATE_PATH = "/dashboard/create/faceless";
const NICHES = ["Personal finance for students", "Retro gaming", "Easy weeknight dinners", "Learning Spanish"];

type Result = { topic: string; ideas: GeneratedIdea[]; example: boolean };

const NEXT_LINK = "text-caption font-medium text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline";

function IdeaCard({ idea, index }: { idea: GeneratedIdea; index: number }): React.ReactElement {
  const format = FORMAT_BY_ID[idea.format];
  // Prefilled ?topic= hand-offs are nofollow: every example idea would otherwise
  // surface a parameter URL that Google crawls only to drop as a canonical duplicate.
  const q = (params: Record<string, string>) => `?${new URLSearchParams(params).toString()}`;
  return (
    <li className="flex flex-col gap-3 p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-caption text-cv-text-tertiary">{String(index + 1).padStart(2, "0")}</span>
        <span className="rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2.5 py-0.5 text-caption font-medium text-cv-text-secondary" title={format.job}>
          {format.name}
        </span>
        <span className="text-caption text-cv-text-tertiary">{format.surface === "Both" ? "Search + feed" : format.surface}</span>
      </div>
      <div className="flex items-start gap-3">
        <h3 className="min-w-0 flex-1 text-body-lg font-semibold leading-snug text-cv-text-primary [text-wrap:pretty]">{idea.title}</h3>
        <CopyButton text={`${idea.title}\nHook: ${idea.hook}\n${idea.angle}\nOn screen: ${idea.visual}`} label="Copy idea" />
      </div>
      <p className="rounded-md border border-cv-border bg-cv-bg-surface px-4 py-3 text-body italic leading-relaxed text-cv-text-secondary">
        <span className="sr-only">Opening line: </span>&ldquo;{idea.hook}&rdquo;
      </p>
      <p className="text-body text-cv-text-secondary">{idea.angle}</p>
      <p className="flex items-start gap-2 text-caption text-cv-text-tertiary">
        <Eye className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          <span className="sr-only">On screen: </span>
          {idea.visual}
        </span>
      </p>
      <div className="flex flex-col gap-3 border-t border-cv-border pt-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <Link href={`${toolPath("youtube-shorts-script-generator")}${q({ topic: idea.title })}`} rel="nofollow" className={NEXT_LINK}>
            Script
          </Link>
          <Link href={`${toolPath("youtube-shorts-title-generator")}${q({ topic: idea.title, hook: idea.hook })}`} rel="nofollow" className={NEXT_LINK}>
            More titles
          </Link>
          <Link href={`${toolPath("hashtag-generator")}${q({ topic: idea.title })}`} rel="nofollow" className={NEXT_LINK}>
            Hashtags
          </Link>
        </div>
        <div className="self-end sm:self-auto" onClickCapture={() => trackGoal("tool_cta_click", { tool: "video_ideas_generator", format: idea.format })}>
          <ModeGenerateButton href={`${CREATE_PATH}?brief=${encodeURIComponent(ideaBrief(idea))}`} size="sm" variant="ghost">
            Make this video
          </ModeGenerateButton>
        </div>
      </div>
    </li>
  );
}

function LoadingCards(): React.ReactElement {
  return (
    <ul className="divide-y divide-cv-border" aria-hidden>
      {Array.from({ length: 3 }, (_, i) => (
        <li key={i} className="flex flex-col gap-3 p-5 sm:p-6">
          <Skeleton className="h-5 w-32 rounded-full" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </li>
      ))}
    </ul>
  );
}

export function VideoIdeasGenerator(): React.ReactElement {
  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("");
  const [niche, setNiche] = useState<IdeaNicheId>("general");
  const [result, setResult] = useState<Result>({ topic: EXAMPLE_IDEA_TOPIC, ideas: EXAMPLE_IDEAS, example: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  useEffect(() => {
    if (!copiedAll) return;
    const t = window.setTimeout(() => setCopiedAll(false), 2000);
    return () => window.clearTimeout(t);
  }, [copiedAll]);

  // ?niche= prefill, e.g. from the channel ideas generator or a blog post.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("niche")?.trim();
    if (t) setTopic(t.slice(0, IDEA_TOPIC_MAX));
  }, []);

  const trimmed = topic.trim();
  const canSubmit = trimmed.length >= IDEA_TOPIC_MIN && trimmed.length <= IDEA_TOPIC_MAX && audience.trim().length <= IDEA_AUDIENCE_MAX && !loading;

  async function generate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "video_ideas_generator", niche, with_audience: audience.trim() ? "yes" : "no" });
    try {
      const res = await fetch("/api/tools/video-ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: trimmed, audience: audience.trim(), niche }),
      });
      const data = (await res.json().catch(() => ({}))) as { ideas?: GeneratedIdea[]; remaining?: number; error?: string };
      if (!res.ok || !data.ideas?.length) {
        setError(data.error ?? "Couldn't write ideas this time. Try again.");
        return;
      }
      setResult({ topic: trimmed, ideas: data.ideas, example: false });
      if (typeof data.remaining === "number") setRemaining(data.remaining);
    } catch {
      setError("Couldn't reach the generator. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyAll(): Promise<void> {
    try {
      const text = result.ideas
        .map((i, n) => `${n + 1}. ${i.title} (${FORMAT_BY_ID[i.format].name})\n   Hook: ${i.hook}\n   ${i.angle}\n   On screen: ${i.visual}`)
        .join("\n\n");
      await navigator.clipboard.writeText(text);
      setCopiedAll(true);
      trackGoal("tool_copy", { tool: "video_ideas_generator" });
    } catch {
      // Clipboard blocked: each idea still has its own copy button.
    }
  }

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void generate(e)} aria-label="Your channel" className="flex flex-col gap-7 self-start p-5 sm:p-8 lg:sticky lg:top-20">
        <Field id="vi-topic" label="Your niche" hint={`What your channel covers, in a few words. ${IDEA_TOPIC_MAX} characters max.`}>
          <Input
            id="vi-topic"
            value={topic}
            maxLength={IDEA_TOPIC_MAX}
            autoComplete="off"
            placeholder="e.g. Home workouts for beginners"
            onChange={(e) => setTopic(e.target.value)}
            aria-describedby="vi-topic-hint"
            className="h-12 text-body-lg"
          />
          <div className="flex flex-wrap gap-2">
            {NICHES.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setTopic(n)}
                className={cn(
                  "rounded-full border border-cv-border px-3 py-1 text-caption text-cv-text-secondary transition-colors duration-fast hover:border-cv-border-strong hover:text-cv-text-primary",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                )}
              >
                {n}
              </button>
            ))}
          </div>
        </Field>

        <Field id="vi-audience" label="Who it's for" optional hint="The ideas get sharper when they know who's watching.">
          <Input
            id="vi-audience"
            value={audience}
            maxLength={IDEA_AUDIENCE_MAX}
            autoComplete="off"
            placeholder="e.g. Busy parents with 20 minutes a day"
            onChange={(e) => setAudience(e.target.value)}
            aria-describedby="vi-audience-hint"
          />
        </Field>

        <Field id="vi-niche" label="Category" hint="Sets the tone and keeps money and health ideas careful.">
          <Select id="vi-niche" value={niche} onChange={(e) => setNiche(e.target.value as IdeaNicheId)} aria-describedby="vi-niche-hint">
            {IDEA_NICHES.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={loading} disabled={!canSubmit} icon={<Lightbulb />}>
            {loading ? "Thinking of ideas…" : `Get ${IDEA_COUNT} video ideas`}
          </Button>
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {remaining !== null ? `${remaining} free ${remaining === 1 ? "run" : "runs"} left today.` : "Free, no sign-up. A few runs per visitor per day."}
          </p>
        </div>
      </form>

      {/* Results */}
      <section aria-label="Video ideas" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="flex items-center justify-between gap-3 border-b border-cv-border px-5 py-4 sm:px-6">
          <p className="min-w-0 truncate text-caption text-cv-text-tertiary">
            {result.example ? "Example for: " : "Ideas for: "}
            <span className="font-medium text-cv-text-secondary">{result.topic}</span>
          </p>
          <Button variant="secondary" size="sm" icon={copiedAll ? <Check /> : <Copy />} onClick={() => void copyAll()} disabled={loading}>
            {copiedAll ? "Copied" : "Copy all"}
          </Button>
        </div>
        {error ? (
          <div className="p-5 sm:p-6">
            <Alert tone="warning" title="No ideas this time">
              {error}
            </Alert>
          </div>
        ) : null}
        <div aria-live="polite">
          {loading ? (
            <LoadingCards />
          ) : (
            <ul className="divide-y divide-cv-border">
              {result.ideas.map((idea, i) => (
                <IdeaCard key={`${result.topic}-${idea.format}`} idea={idea} index={i} />
              ))}
            </ul>
          )}
        </div>
        {result.example ? null : (
          <p className="mt-auto border-t border-cv-border px-5 py-3 text-caption text-cv-text-tertiary sm:px-6">
            Written by AI. Check any fact, name or date before you make the video.
          </p>
        )}
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "video_ideas_generator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Ten ideas is a week and a half of posts.</p>
          <p className="mt-1 text-body text-cv-text-secondary">Pick one and CreatVid makes it: script, voice, a visual for every line and word-by-word captions, ready to post.</p>
        </div>
        <ModeGenerateButton href={CREATE_PATH} size="md">
          Make a video
        </ModeGenerateButton>
      </div>
    </div>
  );
}

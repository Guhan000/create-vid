"use client";

import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Alert } from "../../ui/Alert";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input, Select } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { Skeleton } from "../../ui/Skeleton";
import { trackGoal } from "@/lib/analytics/track";
import {
  AGE_BANDS,
  AGE_BY_ID,
  CHILD_NAME_MAX,
  EXAMPLE_STORY,
  EXAMPLE_STORY_AGE,
  EXAMPLE_STORY_TOPIC,
  STORY_LENGTHS,
  STORY_THEMES,
  STORY_TOPIC_MAX,
  STORY_TOPIC_MIN,
  readAloudSeconds,
  storyBrief,
  storyWords,
  type AgeBandId,
  type GeneratedStory,
  type StoryMinutes,
  type ThemeId,
} from "@/lib/content/bedtime-stories";
import { spokenDuration } from "@/lib/content/speech-time";
import { cn } from "@/lib/utils";
import { Check, Copy, Download, Moon } from "lucide-react";
import { useEffect, useState } from "react";

const CREATE_PATH = "/dashboard/create/faceless";
const IDEAS = ["A sleepy dragon who can't find his pillow", "A cloud that wants to visit the sea", "A teddy bear's first night at grandma's", "An owl who helps the moon get dressed"];

type Result = { topic: string; age: AgeBandId; story: GeneratedStory; example: boolean };

function storyText(story: GeneratedStory): string {
  return [story.title, "", ...story.paragraphs].join("\n\n").replace(/\n{3,}/g, "\n\n");
}

function fileName(title: string): string {
  return `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "bedtime-story"}.txt`;
}

function LoadingStory(): React.ReactElement {
  return (
    <div className="flex flex-col gap-4 p-5 sm:p-8" aria-hidden>
      <Skeleton className="h-8 w-2/3" />
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      ))}
    </div>
  );
}

export function BedtimeStoryGenerator(): React.ReactElement {
  const [topic, setTopic] = useState("");
  const [name, setName] = useState("");
  const [age, setAge] = useState<AgeBandId>("5-7");
  const [theme, setTheme] = useState<ThemeId>("none");
  const [minutes, setMinutes] = useState<StoryMinutes>(5);
  const [result, setResult] = useState<Result>({ topic: EXAMPLE_STORY_TOPIC, age: EXAMPLE_STORY_AGE, story: EXAMPLE_STORY, example: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  // ?topic= prefill, e.g. from a blog post.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("topic")?.trim();
    if (t) setTopic(t.slice(0, STORY_TOPIC_MAX));
  }, []);

  const trimmed = topic.trim();
  const canSubmit = trimmed.length >= STORY_TOPIC_MIN && trimmed.length <= STORY_TOPIC_MAX && !loading;

  async function generate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "bedtime_story", age, theme, minutes: String(minutes), with_name: name.trim() ? "yes" : "no" });
    try {
      const res = await fetch("/api/tools/bedtime-story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: trimmed, name: name.trim(), age, theme, minutes }),
      });
      const data = (await res.json().catch(() => ({}))) as { story?: GeneratedStory; remaining?: number; error?: string };
      if (!res.ok || !data.story?.paragraphs?.length) {
        setError(data.error ?? "Couldn't write a story this time. Try again.");
        return;
      }
      setResult({ topic: trimmed, age, story: data.story, example: false });
      if (typeof data.remaining === "number") setRemaining(data.remaining);
    } catch {
      setError("Couldn't reach the generator. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyStory(): Promise<void> {
    try {
      await navigator.clipboard.writeText(storyText(result.story));
      setCopied(true);
      trackGoal("tool_copy", { tool: "bedtime_story" });
    } catch {
      // Clipboard blocked: the download still works.
    }
  }

  function download(): void {
    const url = URL.createObjectURL(new Blob([storyText(result.story)], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName(result.story.title);
    a.click();
    URL.revokeObjectURL(url);
    trackGoal("tool_export", { tool: "bedtime_story" });
  }

  const words = storyWords(result.story);
  const videoHref = `${CREATE_PATH}?brief=${encodeURIComponent(storyBrief(result.story, result.age))}`;

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void generate(e)} aria-label="Your story" className="flex flex-col gap-7 self-start p-5 sm:p-8 lg:sticky lg:top-20">
        <Field id="bs-topic" label="What's the story about?" hint={`A character, a place or a little problem. ${STORY_TOPIC_MAX} characters max.`}>
          <Input
            id="bs-topic"
            value={topic}
            maxLength={STORY_TOPIC_MAX}
            autoComplete="off"
            placeholder="e.g. A hedgehog who's scared of thunder"
            onChange={(e) => setTopic(e.target.value)}
            aria-describedby="bs-topic-hint"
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

        <Field id="bs-name" label="Child's first name" optional hint="They become the hero. Used only to write this story, never saved.">
          <Input
            id="bs-name"
            value={name}
            maxLength={CHILD_NAME_MAX}
            autoComplete="off"
            placeholder="e.g. Maya"
            onChange={(e) => setName(e.target.value)}
            aria-describedby="bs-name-hint"
          />
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Age</span>
          <SegmentedControl<AgeBandId>
            aria-label="Age"
            value={age}
            onChange={setAge}
            className="self-start"
            options={AGE_BANDS.map((a) => ({ value: a.id, label: a.label.replace("Ages ", "") }))}
          />
          <p className="text-caption text-cv-text-tertiary">Sentences {AGE_BY_ID[age].sentences.toLowerCase()}.</p>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Reading time</span>
          <SegmentedControl<StoryMinutes>
            aria-label="Reading time"
            value={minutes}
            onChange={setMinutes}
            className="self-start"
            options={STORY_LENGTHS.map((l) => ({ value: l.minutes, label: l.label }))}
          />
          <p className="text-caption text-cv-text-tertiary">Read slowly, about {STORY_LENGTHS.find((l) => l.minutes === minutes)?.words} words.</p>
        </div>

        <Field id="bs-theme" label="Gentle theme" optional hint="Shown through the story, never as a lecture at the end.">
          <Select id="bs-theme" value={theme} onChange={(e) => setTheme(e.target.value as ThemeId)} aria-describedby="bs-theme-hint">
            {STORY_THEMES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={loading} disabled={!canSubmit} icon={<Moon />}>
            {loading ? "Writing the story…" : "Write a bedtime story"}
          </Button>
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {remaining !== null ? `${remaining} free ${remaining === 1 ? "story" : "stories"} left today.` : "Free, no sign-up. A few stories per visitor per day."}
          </p>
        </div>
      </form>

      {/* Story */}
      <section aria-label="Story" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cv-border px-5 py-4 sm:px-6">
          <p className="min-w-0 truncate text-caption text-cv-text-tertiary">
            {result.example ? "Example for: " : "Story for: "}
            <span className="font-medium text-cv-text-secondary">{result.topic}</span>
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" icon={copied ? <Check /> : <Copy />} onClick={() => void copyStory()} disabled={loading}>
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button variant="secondary" size="sm" icon={<Download />} onClick={download} disabled={loading}>
              .txt
            </Button>
          </div>
        </div>
        {error ? (
          <div className="p-5 sm:p-6">
            <Alert tone="warning" title="No story this time">
              {error}
            </Alert>
          </div>
        ) : null}
        <div aria-live="polite">
          {loading ? (
            <LoadingStory />
          ) : (
            <article className="mx-auto w-full max-w-[640px] px-5 py-8 sm:px-8 sm:py-10">
              <h3 className="font-display text-[clamp(1.5rem,1.2vw+1rem,2rem)] font-bold leading-tight tracking-tight text-cv-text-primary [text-wrap:balance]">{result.story.title}</h3>
              <p className="mt-3 font-mono text-caption text-cv-text-tertiary">
                {AGE_BY_ID[result.age].label} · {words} words · about {spokenDuration(readAloudSeconds(result.story))} read slowly
              </p>
              <div className="mt-6 flex flex-col gap-4 text-body-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
                {result.story.paragraphs.map((p, i) => (
                  <p key={`${i}-${p.slice(0, 16)}`}>{p}</p>
                ))}
              </div>
            </article>
          )}
        </div>
        {result.example ? null : (
          <p className="mt-auto border-t border-cv-border px-5 py-3 text-caption text-cv-text-tertiary sm:px-6">
            Written by AI. Read it through once before bedtime and change anything that doesn&apos;t suit your child.
          </p>
        )}
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "bedtime_story" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Run a kids&apos; story channel? Turn this story into a video.</p>
          <p className="mt-1 text-body text-cv-text-secondary">CreatVid cuts it down to a 30 to 90 second script, then adds a calm narrator, soft illustrated scenes and captions.</p>
        </div>
        <ModeGenerateButton href={videoHref} size="md">
          Make it a video
        </ModeGenerateButton>
      </div>
    </div>
  );
}

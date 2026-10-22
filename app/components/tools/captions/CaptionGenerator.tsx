"use client";

import { CopyButton } from "../../niche/CopyButton";
import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Alert } from "../../ui/Alert";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { Skeleton } from "../../ui/Skeleton";
import { trackGoal } from "@/lib/analytics/track";
import {
  CAPTION_COUNT,
  CAPTION_EMOJI_OPTIONS,
  CAPTION_PLATFORMS,
  CAPTION_PLATFORM_BY_ID,
  CAPTION_STYLE_BY_ID,
  CAPTION_TONES,
  CAPTION_TOPIC_MAX,
  CAPTION_TOPIC_MIN,
  EXAMPLE_CAPTIONS,
  EXAMPLE_CAPTION_TOPIC,
  splitAtPreview,
  type CaptionEmojiId,
  type CaptionPlatformId,
  type CaptionToneId,
  type GeneratedCaption,
} from "@/lib/content/captions";
import { toolPath } from "@/lib/content/tools";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, Copy, MessageSquareText } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

const CREATE_PATH = "/dashboard/create/faceless";
const HASHTAG_TOOL = toolPath("hashtag-generator");
const IDEAS = ["Repainting an old dresser on a budget", "3 phone settings that save battery", "Easy sourdough for beginners", "Lisbon in one day"];

type Result = { topic: string; captions: GeneratedCaption[]; example: boolean };

/** The caption as the feed shows it: the part before "more" bright, the rest dimmed. */
function FeedText({ text, platform }: { text: string; platform: CaptionPlatformId }): React.ReactElement {
  const { shown, hidden } = splitAtPreview(text, platform);
  return (
    <p className="whitespace-pre-line break-words text-body-lg leading-relaxed text-cv-text-primary [text-wrap:pretty]">
      {shown}
      {hidden ? (
        <>
          <span className="mx-1 inline-block rounded-xs border border-cv-border-strong bg-cv-bg-elevated px-1.5 align-middle font-mono text-caption text-cv-text-tertiary" title="Roughly where the feed cuts off with 'more'">
            more
          </span>
          <span className="text-cv-text-tertiary">{hidden}</span>
        </>
      ) : null}
    </p>
  );
}

function CaptionRow({ item, platform, index }: { item: GeneratedCaption; platform: CaptionPlatformId; index: number }): React.ReactElement {
  const style = CAPTION_STYLE_BY_ID[item.style];
  const limit = CAPTION_PLATFORM_BY_ID[platform].limit;
  return (
    <li className="flex flex-col gap-3 p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-caption text-cv-text-tertiary">{String(index + 1).padStart(2, "0")}</span>
        <span className="rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2.5 py-0.5 text-caption font-medium text-cv-text-secondary">{style.name}</span>
        <span className="hidden text-caption text-cv-text-tertiary sm:inline">{style.job}</span>
        <span className="ml-auto font-mono text-caption text-cv-text-tertiary">
          {item.text.length}/{limit.toLocaleString("en-US")}
        </span>
      </div>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <FeedText text={item.text} platform={platform} />
        </div>
        <CopyButton text={item.text} label="Copy caption" />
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
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-2/3" />
        </li>
      ))}
    </ul>
  );
}

export function CaptionGenerator(): React.ReactElement {
  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState<CaptionToneId>("friendly");
  const [emoji, setEmoji] = useState<CaptionEmojiId>("none");
  const [platform, setPlatform] = useState<CaptionPlatformId>("tiktok");
  const [result, setResult] = useState<Result>({ topic: EXAMPLE_CAPTION_TOPIC, captions: EXAMPLE_CAPTIONS, example: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  useEffect(() => {
    if (!copiedAll) return;
    const t = window.setTimeout(() => setCopiedAll(false), 2000);
    return () => window.clearTimeout(t);
  }, [copiedAll]);

  // ?topic= prefill, e.g. from a blog post or another tool.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("topic")?.trim();
    if (t) setTopic(t.slice(0, CAPTION_TOPIC_MAX));
  }, []);

  const trimmed = topic.trim();
  const canSubmit = trimmed.length >= CAPTION_TOPIC_MIN && trimmed.length <= CAPTION_TOPIC_MAX && !loading;
  const rules = CAPTION_PLATFORM_BY_ID[platform];

  async function generate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "caption_generator", tone, emoji });
    try {
      const res = await fetch("/api/tools/captions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: trimmed, tone, emoji }),
      });
      const data = (await res.json().catch(() => ({}))) as { captions?: GeneratedCaption[]; remaining?: number; error?: string };
      if (!res.ok || !data.captions?.length) {
        setError(data.error ?? "Couldn't write captions this time. Try again.");
        return;
      }
      setResult({ topic: trimmed, captions: data.captions, example: false });
      if (typeof data.remaining === "number") setRemaining(data.remaining);
    } catch {
      setError("Couldn't reach the generator. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyAll(): Promise<void> {
    try {
      await navigator.clipboard.writeText(result.captions.map((c) => c.text).join("\n\n"));
      setCopiedAll(true);
      trackGoal("tool_copy", { tool: "caption_generator" });
    } catch {
      // Clipboard blocked: each row still has its own copy button.
    }
  }

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void generate(e)} aria-label="Your video" className="flex flex-col gap-7 self-start p-5 sm:p-8 lg:sticky lg:top-20">
        <Field id="cg-topic" label="What's the video about?" hint={`The subject and what happens in it. ${CAPTION_TOPIC_MAX} characters max.`}>
          <Input
            id="cg-topic"
            value={topic}
            maxLength={CAPTION_TOPIC_MAX}
            autoComplete="off"
            placeholder="e.g. Turning a balcony into a herb garden"
            onChange={(e) => setTopic(e.target.value)}
            aria-describedby="cg-topic-hint"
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

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Tone</span>
          <SegmentedControl<CaptionToneId>
            aria-label="Tone"
            value={tone}
            onChange={setTone}
            className="max-w-full self-start overflow-x-auto"
            options={CAPTION_TONES.map((t) => ({ value: t.id, label: t.label }))}
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Emojis</span>
          <SegmentedControl<CaptionEmojiId>
            aria-label="Emojis"
            value={emoji}
            onChange={setEmoji}
            className="self-start"
            options={CAPTION_EMOJI_OPTIONS.map((e) => ({ value: e.id, label: e.label }))}
          />
        </div>

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={loading} disabled={!canSubmit} icon={<MessageSquareText />}>
            {loading ? "Writing captions…" : `Write ${CAPTION_COUNT} captions`}
          </Button>
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {remaining !== null ? `${remaining} free ${remaining === 1 ? "run" : "runs"} left today.` : "Free, no sign-up. A few runs per visitor per day."}
          </p>
        </div>
      </form>

      {/* Results */}
      <section aria-label="Captions" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="flex flex-col gap-3 border-b border-cv-border px-5 py-4 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-caption text-cv-text-tertiary">
              {result.example ? "Example for: " : "Captions for: "}
              <span className="font-medium text-cv-text-secondary">{result.topic}</span>
            </p>
            <Button variant="secondary" size="sm" icon={copiedAll ? <Check /> : <Copy />} onClick={() => void copyAll()} disabled={loading}>
              {copiedAll ? "Copied" : "Copy all"}
            </Button>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <SegmentedControl<CaptionPlatformId>
              aria-label="Preview for platform"
              size="sm"
              value={platform}
              onChange={setPlatform}
              className="max-w-full self-start overflow-x-auto"
              options={CAPTION_PLATFORMS.map((p) => ({ value: p.id, label: p.name }))}
            />
            <p className="text-caption text-cv-text-tertiary">
              {`Dimmed: roughly what ${rules.name} hides behind “more”.`}
            </p>
          </div>
        </div>
        {error ? (
          <div className="p-5 sm:p-6">
            <Alert tone="warning" title="No captions this time">
              {error}
            </Alert>
          </div>
        ) : null}
        <div aria-live="polite">
          {loading ? (
            <LoadingRows />
          ) : (
            <ul className="divide-y divide-cv-border">
              {result.captions.map((c, i) => (
                <CaptionRow key={`${result.topic}-${c.style}`} item={c} platform={platform} index={i} />
              ))}
            </ul>
          )}
        </div>
        <div className="mt-auto flex flex-col gap-2 border-t border-cv-border px-5 py-4 sm:px-6">
          <p className="text-caption text-cv-text-secondary">
            <span className="font-medium text-cv-text-primary">{rules.name}: </span>
            {rules.rule} Hashtags: {rules.hashtags}
          </p>
          <Link
            href={`${HASHTAG_TOOL}?topic=${encodeURIComponent(result.topic)}`}
            className="inline-flex items-center gap-1.5 self-start text-caption font-semibold text-cv-text-primary underline-offset-4 hover:underline"
            onClick={() => trackGoal("tool_cta_click", { tool: "caption_generator", to: "hashtag_generator" })}
          >
            Add hashtags for this video
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
          {result.example ? null : (
            <p className="text-caption text-cv-text-tertiary">Written by AI. Check any step, name or claim before you post, and make the caption match what the video actually shows.</p>
          )}
        </div>
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "caption_generator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Caption written. Now the video under it.</p>
          <p className="mt-1 text-body text-cv-text-secondary">CreatVid turns your topic into a finished vertical video: script, voice, a visual for every line and on-screen captions timed to each word.</p>
        </div>
        <ModeGenerateButton href={result.example ? CREATE_PATH : `${CREATE_PATH}?brief=${encodeURIComponent(result.topic)}`} size="md">
          Make this video
        </ModeGenerateButton>
      </div>
    </div>
  );
}

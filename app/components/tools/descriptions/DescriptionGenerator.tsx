"use client";

import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Alert } from "../../ui/Alert";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input, Textarea } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { Skeleton } from "../../ui/Skeleton";
import { trackGoal } from "@/lib/analytics/track";
import {
  DESCRIPTION_FORMATS,
  DESCRIPTION_KEYWORD_MAX,
  DESCRIPTION_LINKS_MAX,
  DESCRIPTION_TOPIC_MAX,
  DESCRIPTION_TOPIC_MIN,
  EXAMPLE_CHAPTERS,
  EXAMPLE_DESCRIPTIONS,
  EXAMPLE_TOPIC,
  OPENING_STYLES,
  OPENING_STYLE_BY_ID,
  YOUTUBE_LIMITS,
  buildDescription,
  byteLength,
  checkChapters,
  splitAtSearchPreview,
  type DescriptionFormatId,
  type GeneratedDescription,
  type OpeningStyleId,
} from "@/lib/content/descriptions";
import { toolPath } from "@/lib/content/tools";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, Copy, FileText } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const CREATE_PATH = "/dashboard/create/faceless";
const TITLE_TOOL = toolPath("youtube-shorts-title-generator");
const HASHTAG_TOOL = toolPath("hashtag-generator");
const IDEAS = ["Beginner home workout with no equipment", "Budget week in Lisbon", "How to clean a cast iron pan", "Excel pivot tables in 10 minutes"];

type Result = { topic: string; description: GeneratedDescription; example: boolean };

const EXAMPLES: Record<DescriptionFormatId, Result> = {
  long: { topic: EXAMPLE_TOPIC, description: EXAMPLE_DESCRIPTIONS.long, example: true },
  short: { topic: EXAMPLE_TOPIC, description: EXAMPLE_DESCRIPTIONS.short, example: true },
};

/** The description with the part a search result roughly shows bright and the rest dimmed. */
function SearchText({ text }: { text: string }): React.ReactElement {
  const { shown, hidden } = splitAtSearchPreview(text);
  return (
    <p className="whitespace-pre-line break-words text-body-lg leading-relaxed text-cv-text-primary [text-wrap:pretty]">
      {shown}
      {hidden ? (
        <>
          <span
            className="mx-1 inline-block rounded-xs border border-cv-border-strong bg-cv-bg-elevated px-1.5 align-middle font-mono text-caption text-cv-text-tertiary"
            title="Roughly where a search result stops showing the description"
          >
            more
          </span>
          <span className="text-cv-text-tertiary">{hidden}</span>
        </>
      ) : null}
    </p>
  );
}

function Meter({ label, value, max }: { label: string; value: number; max: number }): React.ReactElement {
  const over = value > max;
  return (
    <span className={cn("font-mono text-caption", over ? "text-cv-danger" : "text-cv-text-tertiary")}>
      {value.toLocaleString("en-US")}/{max.toLocaleString("en-US")} {label}
    </span>
  );
}

function LoadingBlock(): React.ReactElement {
  return (
    <div className="flex flex-col gap-3 p-5 sm:p-6" aria-hidden>
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-5 w-4/5" />
      <Skeleton className="mt-3 h-5 w-full" />
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="mt-3 h-5 w-1/2" />
      <Skeleton className="h-5 w-3/5" />
    </div>
  );
}

export function DescriptionGenerator(): React.ReactElement {
  const [format, setFormat] = useState<DescriptionFormatId>("long");
  const [topic, setTopic] = useState("");
  const [keyword, setKeyword] = useState("");
  const [chapterText, setChapterText] = useState("");
  const [links, setLinks] = useState("");
  const [results, setResults] = useState<Record<DescriptionFormatId, Result>>(EXAMPLES);
  const [openingStyle, setOpeningStyle] = useState<OpeningStyleId>("search");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  // ?topic=&keyword=&format=short prefill, e.g. from a blog post or another tool.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("topic")?.trim();
    const k = params.get("keyword")?.trim();
    if (t) setTopic(t.slice(0, DESCRIPTION_TOPIC_MAX));
    if (k) setKeyword(k.slice(0, DESCRIPTION_KEYWORD_MAX));
    if (params.get("format") === "short") setFormat("short");
  }, []);

  const result = results[format];
  const isLong = format === "long";
  // The example shows sample chapters until the visitor types their own.
  const chapterSource = isLong ? (chapterText.trim() ? chapterText : result.example ? EXAMPLE_CHAPTERS : "") : "";
  const chapterCheck = useMemo(() => checkChapters(chapterSource), [chapterSource]);
  const typedCheck = chapterText.trim() ? chapterCheck : null;
  const opening = result.description.openings.find((o) => o.style === openingStyle) ?? result.description.openings[0];

  const text = buildDescription({
    format,
    opening: opening?.text ?? "",
    summary: result.description.summary,
    points: result.description.points,
    chapters: chapterCheck.issues.length ? [] : chapterCheck.chapters,
    links,
    cta: result.description.cta,
  });
  const chars = Array.from(text).length;
  const bytes = byteLength(text);

  const trimmed = topic.trim();
  const canSubmit =
    trimmed.length >= DESCRIPTION_TOPIC_MIN && trimmed.length <= DESCRIPTION_TOPIC_MAX && keyword.trim().length <= DESCRIPTION_KEYWORD_MAX && !loading;

  async function generate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "description_generator", format, keyword: keyword.trim() ? "yes" : "no" });
    try {
      const res = await fetch("/api/tools/descriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format, topic: trimmed, keyword: keyword.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { description?: GeneratedDescription; remaining?: number; error?: string };
      if (!res.ok || !data.description?.openings?.length) {
        setError(data.error ?? "Couldn't write a description this time. Try again.");
        return;
      }
      const description = data.description;
      setResults((prev) => ({ ...prev, [format]: { topic: trimmed, description, example: false } }));
      if (!description.openings.some((o) => o.style === openingStyle)) setOpeningStyle(description.openings[0].style);
      if (typeof data.remaining === "number") setRemaining(data.remaining);
    } catch {
      setError("Couldn't reach the generator. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      trackGoal("tool_copy", { tool: "description_generator", format });
    } catch {
      // Clipboard blocked: the text is still selectable.
    }
  }

  const handoff = encodeURIComponent(result.topic);

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void generate(e)} aria-label="Your video" className="flex flex-col gap-7 self-start p-5 sm:p-8">
        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Format</span>
          <SegmentedControl<DescriptionFormatId>
            aria-label="Format"
            value={format}
            onChange={setFormat}
            className="self-start"
            options={DESCRIPTION_FORMATS.map((f) => ({ value: f.id, label: f.name }))}
          />
        </div>

        <Field id="dg-topic" label="What's the video about?" hint={`What it covers and who it's for. ${DESCRIPTION_TOPIC_MAX} characters max.`}>
          <Input
            id="dg-topic"
            value={topic}
            maxLength={DESCRIPTION_TOPIC_MAX}
            autoComplete="off"
            placeholder="e.g. Meal prep for the week on a $50 budget"
            onChange={(e) => setTopic(e.target.value)}
            aria-describedby="dg-topic-hint"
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

        <Field id="dg-keyword" label="Main search phrase" optional hint="The words you'd type to find this video. It goes in the first sentence, once.">
          <Input
            id="dg-keyword"
            value={keyword}
            maxLength={DESCRIPTION_KEYWORD_MAX}
            autoComplete="off"
            placeholder="e.g. cheap meal prep"
            onChange={(e) => setKeyword(e.target.value)}
            aria-describedby="dg-keyword-hint"
          />
        </Field>

        {isLong ? (
          <>
            <Field
              id="dg-chapters"
              label="Chapters"
              optional
              hint="One per line, starting at 0:00. Checked against YouTube's rules as you type."
              error={typedCheck?.issues.length ? `${typedCheck.issues.length === 1 ? "1 thing" : `${typedCheck.issues.length} things`} to fix before YouTube shows them:` : undefined}
            >
              <Textarea
                id="dg-chapters"
                rows={5}
                value={chapterText}
                placeholder={EXAMPLE_CHAPTERS.split("\n").slice(0, 3).join("\n")}
                onChange={(e) => setChapterText(e.target.value)}
                invalid={Boolean(typedCheck?.issues.length)}
                aria-describedby={typedCheck?.issues.length ? "dg-chapters-error dg-chapters-issues" : "dg-chapters-hint"}
                className="font-mono text-body"
              />
              {typedCheck?.issues.length ? (
                <ul id="dg-chapters-issues" className="flex flex-col gap-1 text-caption text-cv-text-secondary">
                  {typedCheck.issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              ) : typedCheck ? (
                <p className="flex items-center gap-1.5 text-caption text-cv-success">
                  <Check className="size-3.5" aria-hidden />
                  {typedCheck.chapters.length} chapters, ready for YouTube. Make sure the last one runs at least {YOUTUBE_LIMITS.chapterMinSeconds} seconds.
                </p>
              ) : null}
            </Field>

            <Field id="dg-links" label="Links" optional hint="Pasted as you write them, one per line. Never sent to our server.">
              <Textarea
                id="dg-links"
                rows={3}
                value={links}
                maxLength={DESCRIPTION_LINKS_MAX}
                placeholder={"Full recipe: https://…\nMy camera gear: https://…"}
                onChange={(e) => setLinks(e.target.value)}
                aria-describedby="dg-links-hint"
              />
            </Field>
          </>
        ) : (
          <div className="rounded-lg border border-cv-border bg-cv-bg-deep p-4">
            <p className="text-label font-medium text-cv-text-primary">No links or chapters on Shorts</p>
            <p className="mt-1 text-caption text-cv-text-secondary">
              Links in Shorts descriptions haven&apos;t been clickable since August 31, 2023. To send viewers to one of your videos, use the Related video option when you edit the Short in YouTube Studio.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={loading} disabled={!canSubmit} icon={<FileText />}>
            {loading ? "Writing the description…" : "Write my description"}
          </Button>
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {remaining !== null ? `${remaining} free ${remaining === 1 ? "run" : "runs"} left today.` : "Free, no sign-up. A few runs per visitor per day."}
          </p>
        </div>
      </form>

      {/* Result */}
      <section aria-label="Description" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="flex flex-col gap-3 border-b border-cv-border px-5 py-4 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-caption text-cv-text-tertiary">
              {result.example ? "Example for: " : "Description for: "}
              <span className="font-medium text-cv-text-secondary">{result.topic}</span>
            </p>
            <Button variant="secondary" size="sm" icon={copied ? <Check /> : <Copy />} onClick={() => void copy()} disabled={loading}>
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-caption text-cv-text-tertiary">Opening line</span>
            <SegmentedControl<OpeningStyleId>
              aria-label="Opening line"
              size="sm"
              value={opening?.style ?? "search"}
              onChange={setOpeningStyle}
              className="max-w-full self-start overflow-x-auto"
              options={OPENING_STYLES.filter((s) => result.description.openings.some((o) => o.style === s.id)).map((s) => ({ value: s.id, label: s.name }))}
            />
            {opening ? <p className="text-caption text-cv-text-tertiary">{OPENING_STYLE_BY_ID[opening.style].job}</p> : null}
          </div>
        </div>

        {error ? (
          <div className="p-5 sm:p-6">
            <Alert tone="warning" title="No description this time">
              {error}
            </Alert>
          </div>
        ) : null}

        <div aria-live="polite" className="flex-1">
          {loading ? (
            <LoadingBlock />
          ) : (
            <div className="p-5 sm:p-6">
              <SearchText text={text} />
            </div>
          )}
        </div>

        <div className="mt-auto flex flex-col gap-3 border-t border-cv-border px-5 py-4 sm:px-6">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <Meter label="characters" value={chars} max={YOUTUBE_LIMITS.description} />
            <Meter label="bytes" value={bytes} max={YOUTUBE_LIMITS.descriptionBytes} />
          </div>
          <p className="text-caption text-cv-text-secondary">
            Dimmed: roughly what a search result cuts off (an estimate). Studio allows {YOUTUBE_LIMITS.description.toLocaleString("en-US")} characters; schedulers posting through YouTube&apos;s API are held to{" "}
            {YOUTUBE_LIMITS.descriptionBytes.toLocaleString("en-US")} bytes, and emojis or non-Latin letters take 2 to 4 bytes each.
          </p>
          {isLong && chapterText.trim() && chapterCheck.issues.length ? (
            <p className="text-caption text-cv-warning">Chapters are left out of the text until the list passes YouTube&apos;s rules.</p>
          ) : null}
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link
              href={`${TITLE_TOOL}?topic=${handoff}`}
              className="inline-flex items-center gap-1.5 text-caption font-semibold text-cv-text-primary underline-offset-4 hover:underline"
              onClick={() => trackGoal("tool_cta_click", { tool: "description_generator", to: "title_generator" })}
            >
              Write the title
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
            <Link
              href={`${HASHTAG_TOOL}?topic=${handoff}`}
              className="inline-flex items-center gap-1.5 text-caption font-semibold text-cv-text-primary underline-offset-4 hover:underline"
              onClick={() => trackGoal("tool_cta_click", { tool: "description_generator", to: "hashtag_generator" })}
            >
              Add up to 3 hashtags
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
          {result.example ? null : (
            <p className="text-caption text-cv-text-tertiary">Written by AI. Make sure every line matches what the video actually shows before you publish.</p>
          )}
        </div>
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "description_generator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Description done. Need the video too?</p>
          <p className="mt-1 text-body text-cv-text-secondary">
            CreatVid turns your topic into a finished video with a script, voice, visuals and word-by-word captions, then schedules it to YouTube with this description.
          </p>
        </div>
        <ModeGenerateButton href={result.example ? CREATE_PATH : `${CREATE_PATH}?brief=${handoff}`} size="md">
          Make this video
        </ModeGenerateButton>
      </div>
    </div>
  );
}

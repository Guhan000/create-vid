"use client";

import { CopyButton } from "../../niche/CopyButton";
import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Alert } from "../../ui/Alert";
import { Button, IconButton } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { Skeleton } from "../../ui/Skeleton";
import { makeZip } from "../fake-text/zip";
import { WyrCard } from "./WyrCard";
import { trackGoal } from "@/lib/analytics/track";
import { postPath } from "@/lib/content/blog";
import { toolPath } from "@/lib/content/tools";
import {
  EXAMPLE_WYR_SET,
  EXAMPLE_WYR_TOPIC,
  WYR_CATEGORIES,
  WYR_CATEGORY_BY_ID,
  WYR_COUNT,
  WYR_OPTION_MAX,
  WYR_QUESTION_TOTAL,
  WYR_TOPIC_MAX,
  WYR_TOPIC_MIN,
  WYR_VIBES,
  cardFileName,
  wyrBrief,
  wyrText,
  type WyrCategoryId,
  type WyrQuestion,
  type WyrVibeId,
} from "@/lib/content/would-you-rather";
import { saveBlob, wyrCardBlob } from "@/lib/tools/would-you-rather-card";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Copy, Download, FileArchive, Plus, Shuffle, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

const CREATE_PATH = "/dashboard/create/faceless";
const QUESTIONS_POST = postPath("would-you-rather-questions");
const SAFE_ZONE_TOOL = toolPath("safe-zone-checker");
const IDEAS = ["Minecraft", "School", "Summer holidays", "Dogs", "Pizza"];

type Source = "shuffle" | "ai" | "own";
type CategoryChoice = WyrCategoryId | "all";
type Result = { kind: "example" | "shuffle" | "ai" | "own"; heading: string; questions: WyrQuestion[]; topic?: string };

const EXAMPLE: Result = { kind: "example", heading: `Example set for: ${EXAMPLE_WYR_TOPIC}`, questions: EXAMPLE_WYR_SET, topic: EXAMPLE_WYR_TOPIC.toLowerCase() };

/** WYR_COUNT random questions from one category, or from all of them. Never repeats one from `avoid` if it can help it. */
function shuffleFrom(category: CategoryChoice, avoid: WyrQuestion[]): WyrQuestion[] {
  const pool = category === "all" ? WYR_CATEGORIES.flatMap((c) => c.questions) : WYR_CATEGORY_BY_ID[category].questions;
  const fresh = pool.filter((q) => !avoid.includes(q));
  const source = fresh.length >= WYR_COUNT ? fresh : pool;
  const copy = [...source];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, WYR_COUNT);
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }): React.ReactElement {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-caption font-medium transition-colors duration-fast pointer-coarse:py-2",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
        active
          ? "border-cv-accent bg-cv-accent text-cv-accent-ink"
          : "border-cv-border text-cv-text-secondary hover:border-cv-border-strong hover:text-cv-text-primary",
      )}
    >
      {children}
    </button>
  );
}

function LoadingRows(): React.ReactElement {
  return (
    <ul className="divide-y divide-cv-border" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <li key={i} className="flex flex-col gap-2 px-5 py-4 sm:px-6">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-2/3" />
        </li>
      ))}
    </ul>
  );
}

export function WouldYouRatherGenerator(): React.ReactElement {
  const [source, setSource] = useState<Source>("shuffle");
  const [category, setCategory] = useState<CategoryChoice>("all");
  const [topic, setTopic] = useState("");
  const [vibe, setVibe] = useState<WyrVibeId>("funny");
  const [ownA, setOwnA] = useState("");
  const [ownB, setOwnB] = useState("");
  const [result, setResult] = useState<Result>(EXAMPLE);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<"one" | "all" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  useEffect(() => {
    if (!copiedAll) return;
    const t = window.setTimeout(() => setCopiedAll(false), 2000);
    return () => window.clearTimeout(t);
  }, [copiedAll]);

  // ?topic= opens the AI tab prefilled; ?category= picks a Shuffle list.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("topic")?.trim();
    if (t) {
      setSource("ai");
      setTopic(t.slice(0, WYR_TOPIC_MAX));
    }
    const c = params.get("category");
    if (c && c in WYR_CATEGORY_BY_ID) setCategory(c as WyrCategoryId);
  }, []);

  const questions = result.questions;
  const current = questions[Math.min(index, questions.length - 1)];
  const trimmed = topic.trim();
  const canWrite = trimmed.length >= WYR_TOPIC_MIN && trimmed.length <= WYR_TOPIC_MAX && !loading;
  const cleanOwn = (v: string) => v.replace(/\s+/g, " ").replace(/^would you rather\s+/i, "").replace(/[\s?.!]+$/, "").trim();
  const canAdd = cleanOwn(ownA).length >= 2 && cleanOwn(ownB).length >= 2;
  const ownCount = result.kind === "own" ? result.questions.length : 0;

  function show(next: Result): void {
    setResult(next);
    setIndex(0);
  }

  function shuffle(): void {
    setError(null);
    const label = category === "all" ? "All categories" : WYR_CATEGORY_BY_ID[category].short;
    show({ kind: "shuffle", heading: `Shuffled from: ${label}`, questions: shuffleFrom(category, result.questions) });
    trackGoal("tool_generate", { tool: "would_you_rather", source: "shuffle", category });
  }

  async function write(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (source === "shuffle") {
      shuffle();
      return;
    }
    if (source === "own") {
      addOwn();
      return;
    }
    if (!canWrite) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "would_you_rather", source: "ai", vibe });
    try {
      const res = await fetch("/api/tools/would-you-rather", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: trimmed, vibe }),
      });
      const data = (await res.json().catch(() => ({}))) as { questions?: WyrQuestion[]; remaining?: number; error?: string };
      if (!res.ok || !data.questions?.length) {
        setError(data.error ?? "Couldn't write questions this time. Try again.");
        return;
      }
      show({ kind: "ai", heading: `Written for: ${trimmed}`, questions: data.questions, topic: trimmed });
      if (typeof data.remaining === "number") setRemaining(data.remaining);
    } catch {
      setError("Couldn't reach the generator. Check your connection and try again, or use Shuffle.");
    } finally {
      setLoading(false);
    }
  }

  /** Adds the typed question to "Your questions" (newest last, at most WYR_COUNT) and shows it on the card. */
  function addOwn(): void {
    if (!canAdd) return;
    setError(null);
    const q = { a: cleanOwn(ownA), b: cleanOwn(ownB) };
    const kept = result.kind === "own" ? result.questions.slice(-(WYR_COUNT - 1)) : [];
    const next = [...kept, q];
    setResult({ kind: "own", heading: "Your questions", questions: next });
    setIndex(next.length - 1);
    setOwnA("");
    setOwnB("");
    trackGoal("tool_generate", { tool: "would_you_rather", source: "own" });
  }

  async function downloadOne(): Promise<void> {
    if (!current) return;
    setExporting("one");
    try {
      const blob = await wyrCardBlob(current);
      if (blob) saveBlob(blob, cardFileName(index));
      trackGoal("tool_export", { tool: "would_you_rather", count: "1" });
    } finally {
      setExporting(null);
    }
  }

  async function downloadAll(): Promise<void> {
    setExporting("all");
    try {
      const files: { name: string; blob: Blob }[] = [];
      for (const [i, q] of questions.entries()) {
        const blob = await wyrCardBlob(q);
        if (blob) files.push({ name: cardFileName(i), blob });
      }
      if (files.length) saveBlob(await makeZip(files), "would-you-rather-cards.zip");
      trackGoal("tool_export", { tool: "would_you_rather", count: String(files.length) });
    } finally {
      setExporting(null);
    }
  }

  async function copyAll(): Promise<void> {
    try {
      await navigator.clipboard.writeText(questions.map((q, i) => `${i + 1}. ${wyrText(q)}`).join("\n"));
      setCopiedAll(true);
      trackGoal("tool_copy", { tool: "would_you_rather" });
    } catch {
      // Clipboard blocked: each row still has its own copy button.
    }
  }

  const step = (by: number) => setIndex((i) => (i + by + questions.length) % questions.length);

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void write(e)} aria-label="Question settings" className="flex flex-col gap-7 self-start p-5 sm:p-8 lg:sticky lg:top-20">
        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Where the questions come from</span>
          <SegmentedControl<Source>
            aria-label="Question source"
            value={source}
            onChange={(s) => {
              setSource(s);
              setError(null);
            }}
            className="max-w-full self-start overflow-x-auto"
            options={[
              { value: "shuffle", label: "Shuffle" },
              { value: "ai", label: "Write with AI" },
              { value: "own", label: "Your own" },
            ]}
          />
        </div>

        {source === "shuffle" ? (
          <div className="flex flex-col gap-3">
            <span id="wyr-cat-label" className="text-label font-medium text-cv-text-primary">
              Category
            </span>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="wyr-cat-label">
              <Chip active={category === "all"} onClick={() => setCategory("all")}>
                All
              </Chip>
              {WYR_CATEGORIES.map((c) => (
                <Chip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>
                  {c.short}
                </Chip>
              ))}
            </div>
            <p className="text-caption text-cv-text-tertiary">
              Instant and unlimited: {WYR_COUNT} at random from our {WYR_QUESTION_TOTAL} hand-written questions, each checked so both sides pull.
            </p>
          </div>
        ) : source === "own" ? (
          <>
            <Field id="wyr-own-a" label="First option" hint="Finish the sentence “Would you rather…”. It goes on the top half.">
              <Input
                id="wyr-own-a"
                value={ownA}
                maxLength={WYR_OPTION_MAX}
                autoComplete="off"
                placeholder="e.g. live in a treehouse"
                onChange={(e) => setOwnA(e.target.value)}
                aria-describedby="wyr-own-a-hint"
              />
            </Field>
            <Field id="wyr-own-b" label="Second option" hint={`Goes on the bottom half. ${WYR_OPTION_MAX} characters max each.`}>
              <Input
                id="wyr-own-b"
                value={ownB}
                maxLength={WYR_OPTION_MAX}
                autoComplete="off"
                placeholder="e.g. live in a submarine"
                onChange={(e) => setOwnB(e.target.value)}
                aria-describedby="wyr-own-b-hint"
              />
            </Field>
          </>
        ) : (
          <>
            <Field id="wyr-topic" label="Topic" hint={`A game, a subject, a holiday, a class. ${WYR_TOPIC_MAX} characters max.`}>
              <Input
                id="wyr-topic"
                value={topic}
                maxLength={WYR_TOPIC_MAX}
                autoComplete="off"
                placeholder="e.g. Minecraft"
                onChange={(e) => setTopic(e.target.value)}
                aria-describedby="wyr-topic-hint"
                className="h-12 text-body-lg"
              />
              <div className="flex flex-wrap gap-2">
                {IDEAS.map((idea) => (
                  <Chip key={idea} active={false} onClick={() => setTopic(idea)}>
                    {idea}
                  </Chip>
                ))}
              </div>
            </Field>
            <div className="flex flex-col gap-2">
              <span className="text-label font-medium text-cv-text-primary">Vibe</span>
              <SegmentedControl<WyrVibeId>
                aria-label="Vibe"
                value={vibe}
                onChange={setVibe}
                className="max-w-full self-start overflow-x-auto"
                options={WYR_VIBES.map((v) => ({ value: v.id, label: v.label }))}
              />
            </div>
          </>
        )}

        <div className="flex flex-col gap-3">
          {source === "shuffle" ? (
            <Button type="submit" size="lg" icon={<Shuffle />}>
              Shuffle {WYR_COUNT} questions
            </Button>
          ) : source === "own" ? (
            <Button type="submit" size="lg" disabled={!canAdd} icon={<Plus />}>
              Add to my set{ownCount ? ` (${ownCount}/${WYR_COUNT})` : ""}
            </Button>
          ) : (
            <Button type="submit" size="lg" loading={loading} disabled={!canWrite} icon={<Sparkles />}>
              {loading ? "Writing questions…" : `Write ${WYR_COUNT} questions`}
            </Button>
          )}
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {source === "shuffle"
              ? "Free, no sign-up, runs in your browser."
              : source === "own"
                ? `Up to ${WYR_COUNT} of your own. Nothing leaves your browser.`
                : remaining !== null
                ? `${remaining} free AI ${remaining === 1 ? "run" : "runs"} left today. Shuffle stays unlimited.`
                : "Free, no sign-up. A few AI runs per visitor per day."}
          </p>
        </div>
      </form>

      {/* Results */}
      <section aria-label="Questions" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="flex items-center justify-between gap-3 border-b border-cv-border px-5 py-4 sm:px-6">
          <p className="min-w-0 truncate text-caption font-medium text-cv-text-secondary">{result.heading}</p>
          <Button variant="secondary" size="sm" icon={copiedAll ? <Check /> : <Copy />} onClick={() => void copyAll()} disabled={loading}>
            {copiedAll ? "Copied" : "Copy all"}
          </Button>
        </div>

        {error ? (
          <div className="px-5 pt-5 sm:px-6">
            <Alert tone="warning" title="No questions this time">
              {error}
            </Alert>
          </div>
        ) : null}

        {/* The card */}
        {current && !loading ? (
          <div className="flex flex-col items-center gap-6 border-b border-cv-border p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="w-[min(100%,236px)] shrink-0 overflow-hidden rounded-lg border border-cv-border-strong shadow-lg">
              <WyrCard question={current} />
            </div>
            <div className="flex w-full min-w-0 flex-1 flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-caption text-cv-text-tertiary" aria-live="polite">
                  Question {String(index + 1).padStart(2, "0")} of {String(questions.length).padStart(2, "0")}
                </span>
                <div className="flex items-center gap-1">
                  <IconButton variant="secondary" size="sm" aria-label="Previous question" onClick={() => step(-1)}>
                    <ChevronLeft aria-hidden />
                  </IconButton>
                  <IconButton variant="secondary" size="sm" aria-label="Next question" onClick={() => step(1)}>
                    <ChevronRight aria-hidden />
                  </IconButton>
                </div>
              </div>
              <p className="break-words text-body-lg leading-relaxed text-cv-text-primary [text-wrap:pretty]">{wyrText(current)}</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" icon={<Download />} loading={exporting === "one"} disabled={exporting !== null} onClick={() => void downloadOne()}>
                  Download card
                </Button>
                <Button variant="secondary" size="sm" icon={<FileArchive />} loading={exporting === "all"} disabled={exporting !== null} onClick={() => void downloadAll()}>
                  {questions.length === 1 ? "As ZIP" : `All ${questions.length} as ZIP`}
                </Button>
              </div>
              <p className="text-caption text-cv-text-tertiary">
                1080 × 1920 PNG. The words stay inside the area TikTok, Reels and Shorts all leave clear.{" "}
                <Link href={SAFE_ZONE_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                  Check it
                </Link>
              </p>
            </div>
          </div>
        ) : null}

        <div aria-live="polite">
          {loading ? (
            <LoadingRows />
          ) : (
            <ol className="divide-y divide-cv-border">
              {questions.map((q, i) => (
                <li key={`${result.heading}-${i}-${q.a}`} className={cn("flex items-start gap-3 px-5 py-4 sm:px-6", i === index && "bg-cv-bg-surface")}>
                  <button
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-current={i === index ? "true" : undefined}
                    className="flex min-w-0 flex-1 items-start gap-3 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                  >
                    <span className={cn("pt-0.5 font-mono text-caption", i === index ? "text-cv-accent" : "text-cv-text-tertiary")}>{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1 break-words text-body text-cv-text-primary [text-wrap:pretty]">{wyrText(q)}</span>
                  </button>
                  <CopyButton text={wyrText(q)} label="Copy question" />
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="mt-auto flex flex-col gap-2 border-t border-cv-border px-5 py-4 sm:px-6">
          <Link
            href={QUESTIONS_POST}
            className="inline-flex items-center gap-1.5 self-start text-caption font-semibold text-cv-text-primary underline-offset-4 hover:underline"
            onClick={() => trackGoal("tool_cta_click", { tool: "would_you_rather", to: "questions_post" })}
          >
            See all {WYR_QUESTION_TOTAL} questions, sorted by mood
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
          {result.kind === "ai" ? (
            <p className="text-caption text-cv-text-tertiary">Written by AI. Read each one before you use it with a group or in a video.</p>
          ) : null}
        </div>
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "would_you_rather" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Turn this round into a would you rather Short</p>
          <p className="mt-1 text-body text-cv-text-secondary">CreatVid writes the round, voices it, shows a scene for each option and times the captions to every word.</p>
        </div>
        <ModeGenerateButton href={`${CREATE_PATH}?brief=${encodeURIComponent(wyrBrief(questions, result.topic))}`} size="md">
          Make the video
        </ModeGenerateButton>
      </div>
    </div>
  );
}

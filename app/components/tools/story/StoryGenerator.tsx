"use client";

import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Alert } from "../../ui/Alert";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input, Select, Textarea } from "../../ui/Input";
import { Skeleton } from "../../ui/Skeleton";
import { trackGoal } from "@/lib/analytics/track";
import {
  CHARACTER_MAX,
  ENDINGS,
  ENDING_BY_ID,
  EXAMPLE_ENDING,
  EXAMPLE_GENRE,
  EXAMPLE_IDEA,
  EXAMPLE_LENGTH,
  EXAMPLE_POV,
  EXAMPLE_STORY,
  GENRES,
  GENRE_BY_ID,
  POVS,
  STORY_IDEA_MAX,
  STORY_IDEA_MIN,
  STORY_LENGTHS,
  STORY_PREMISES,
  lengthById,
  narrationSeconds,
  storyVideoBrief,
  storyWords,
  type EndingId,
  type GeneratedStory,
  type GenreId,
  type LengthId,
  type PovId,
} from "@/lib/content/stories";
import { spokenDuration } from "@/lib/content/speech-time";
import { cn } from "@/lib/utils";
import { BookOpen, Check, Copy, Download, Shuffle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const CREATE_PATH = "/dashboard/create/faceless";

type Result = { idea: string; genre: GenreId; story: GeneratedStory; example: boolean };

function storyText(story: GeneratedStory): string {
  return [story.title, story.logline, ...story.paragraphs].filter(Boolean).join("\n\n");
}

function fileName(title: string): string {
  return `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "story"}.txt`;
}

function LoadingStory(): React.ReactElement {
  return (
    <div className="flex flex-col gap-4 p-5 sm:p-8" aria-hidden>
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-4 w-5/6" />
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

/** Wrapping single-choice chips (radio semantics), so five options fit a phone. */
function ChipGroup<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }): React.ReactElement {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-full border px-3 py-1.5 pointer-coarse:py-2 text-caption font-medium transition-colors duration-fast",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
            value === o.value ? "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary" : "border-cv-border text-cv-text-secondary hover:text-cv-text-primary",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function StoryGenerator(): React.ReactElement {
  const [idea, setIdea] = useState("");
  const [character, setCharacter] = useState("");
  const [genre, setGenre] = useState<GenreId>(EXAMPLE_GENRE);
  const [length, setLength] = useState<LengthId>(EXAMPLE_LENGTH);
  const [pov, setPov] = useState<PovId>(EXAMPLE_POV);
  const [ending, setEnding] = useState<EndingId>(EXAMPLE_ENDING);
  const [result, setResult] = useState<Result>({ idea: EXAMPLE_IDEA, genre: EXAMPLE_GENRE, story: EXAMPLE_STORY, example: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const lastPremise = useRef(-1);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  // ?idea= / ?genre= prefill, e.g. from a blog post.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const i = p.get("idea")?.trim();
    if (i) setIdea(i.slice(0, STORY_IDEA_MAX));
    const g = p.get("genre");
    if (g && g in GENRE_BY_ID) setGenre(g as GenreId);
  }, []);

  const trimmed = idea.trim();
  const canSubmit = trimmed.length >= STORY_IDEA_MIN && trimmed.length <= STORY_IDEA_MAX && !loading;

  function surprise(): void {
    let i = Math.floor(Math.random() * STORY_PREMISES.length);
    if (i === lastPremise.current) i = (i + 1) % STORY_PREMISES.length;
    lastPremise.current = i;
    setIdea(STORY_PREMISES[i].idea);
    setGenre(STORY_PREMISES[i].genre);
    trackGoal("tool_shuffle", { tool: "story_generator" });
  }

  async function generate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "story_generator", genre, length, pov, ending, with_character: character.trim() ? "yes" : "no" });
    try {
      const res = await fetch("/api/tools/story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea: trimmed, character: character.trim(), genre, length, pov, ending }),
      });
      const data = (await res.json().catch(() => ({}))) as { story?: GeneratedStory; remaining?: number; error?: string };
      if (!res.ok || !data.story?.paragraphs?.length) {
        setError(data.error ?? "Couldn't write a story this time. Try again.");
        return;
      }
      setResult({ idea: trimmed, genre, story: data.story, example: false });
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
      trackGoal("tool_copy", { tool: "story_generator" });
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
    trackGoal("tool_export", { tool: "story_generator" });
  }

  const words = storyWords(result.story);
  const videoHref = `${CREATE_PATH}?brief=${encodeURIComponent(storyVideoBrief(result.story, result.genre))}`;
  const lengthInfo = lengthById(length);

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void generate(e)} aria-label="Your story" className="flex flex-col gap-7 self-start p-5 sm:p-8 lg:sticky lg:top-20">
        <Field id="sg-idea" label="What's the story about?" hint={`A person, a want and something in the way works best. ${STORY_IDEA_MAX} characters max.`}>
          <Textarea
            id="sg-idea"
            value={idea}
            maxLength={STORY_IDEA_MAX}
            rows={3}
            placeholder="e.g. A wedding DJ realizes every request tonight comes from a guest who isn't on the list"
            onChange={(e) => setIdea(e.target.value)}
            aria-describedby="sg-idea-hint"
            className="text-body-lg"
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="secondary" size="sm" icon={<Shuffle />} onClick={surprise}>
              Surprise me
            </Button>
            <span className="text-caption text-cv-text-tertiary">Picks one of {STORY_PREMISES.length} original premises and its genre.</span>
          </div>
        </Field>

        <Field id="sg-genre" label="Genre" hint={`${GENRE_BY_ID[genre].promise}.`}>
          <Select id="sg-genre" value={genre} onChange={(e) => setGenre(e.target.value as GenreId)} aria-describedby="sg-genre-hint">
            {GENRES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Length</span>
          <ChipGroup label="Length" value={length} onChange={setLength} options={STORY_LENGTHS.map((l) => ({ value: l.id, label: l.label }))} />
          <p className="text-caption text-cv-text-tertiary">
            About {lengthInfo.words.toLocaleString("en-US")} words. {lengthInfo.use}.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Ending</span>
          <ChipGroup label="Ending" value={ending} onChange={setEnding} options={ENDINGS.map((x) => ({ value: x.id, label: x.label }))} />
          <p className="text-caption text-cv-text-tertiary">{ENDING_BY_ID[ending].rule}</p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <Field id="sg-pov" label="Point of view">
            <Select id="sg-pov" value={pov} onChange={(e) => setPov(e.target.value as PovId)}>
              {POVS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="sg-character" label="Main character" optional hint="A name, a job, or both.">
            <Input
              id="sg-character"
              value={character}
              maxLength={CHARACTER_MAX}
              autoComplete="off"
              placeholder="e.g. Rosa, a tow-truck driver"
              onChange={(e) => setCharacter(e.target.value)}
              aria-describedby="sg-character-hint"
            />
          </Field>
        </div>

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={loading} disabled={!canSubmit} icon={<BookOpen />}>
            {loading ? "Writing your story…" : "Write my story"}
          </Button>
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {remaining !== null ? `${remaining} free ${remaining === 1 ? "story" : "stories"} left today.` : "Free, no sign-up. Up to ten stories per visitor per day."}
          </p>
        </div>
      </form>

      {/* Story */}
      <section aria-label="Story" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cv-border px-5 py-4 sm:px-6">
          <p className="min-w-0 truncate text-caption text-cv-text-tertiary">
            {result.example ? "Example for: " : "Story for: "}
            <span className="font-medium text-cv-text-secondary">{result.idea}</span>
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
              <p className="text-caption font-semibold uppercase tracking-[0.08em] text-cv-accent">{GENRE_BY_ID[result.genre].label}</p>
              <h3 className="mt-2 font-display text-[clamp(1.5rem,1.2vw+1rem,2rem)] font-bold leading-tight tracking-tight text-cv-text-primary [text-wrap:balance]">{result.story.title}</h3>
              {result.story.logline ? <p className="mt-2 text-body-lg italic text-cv-text-secondary [text-wrap:pretty]">{result.story.logline}</p> : null}
              <p className="mt-3 font-mono text-caption text-cv-text-tertiary">
                {words.toLocaleString("en-US")} words · about {spokenDuration(narrationSeconds(result.story))} narrated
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
            Written by AI. Edit it and make it yours before you publish it anywhere.
          </p>
        )}
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "story_generator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Run a story channel? Turn this into a narrated video.</p>
          <p className="mt-1 text-body text-cv-text-secondary">CreatVid cuts it to a 30 to 90 second script, then adds a narrator, a scene for every line and word-by-word captions.</p>
        </div>
        <ModeGenerateButton href={videoHref} size="md">
          Make it a video
        </ModeGenerateButton>
      </div>
    </div>
  );
}

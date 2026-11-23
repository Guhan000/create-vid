"use client";

import { CopyButton } from "../../niche/CopyButton";
import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Alert } from "../../ui/Alert";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Select, Textarea } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { Skeleton } from "../../ui/Skeleton";
import { trackGoal } from "@/lib/analytics/track";
import {
  EXAMPLE_CAST,
  EXAMPLE_ENDING,
  EXAMPLE_GENRE,
  EXAMPLE_IDEA,
  EXAMPLE_LOOK,
  EXAMPLE_SCRIPT,
  EXAMPLE_SECONDS,
  FILM_CAST_SIZES,
  FILM_ENDINGS,
  FILM_ENDING_BY_ID,
  FILM_GENRES,
  FILM_GENRE_BY_ID,
  FILM_IDEA_MAX,
  FILM_IDEA_MIN,
  FILM_LENGTHS,
  FILM_LOOKS,
  FILM_PREMISES,
  countWords,
  filmPrompt,
  lineBudget,
  scriptSeconds,
  scriptText,
  shotTimes,
  type FilmCastSize,
  type FilmEndingId,
  type FilmGenreId,
  type FilmLook,
  type FilmSeconds,
  type GeneratedFilmScript,
} from "@/lib/content/film-scripts";
import { cn } from "@/lib/utils";
import { Clapperboard, Shuffle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const FILM_PATH = "/dashboard/create/ai-film";

type Result = { idea: string; script: GeneratedFilmScript; example: boolean };

/** Wrapping single-choice chips (radio semantics), so eight genres fit a phone. */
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

function LoadingScript(): React.ReactElement {
  return (
    <div className="flex flex-col gap-4 p-5 sm:p-6" aria-hidden>
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-3 w-full" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

/** One bar per shot, width = its seconds; gold where someone speaks. */
function ShotStrip({ script }: { script: GeneratedFilmScript }): React.ReactElement {
  const total = scriptSeconds(script);
  return (
    <div className="flex flex-col gap-1.5">
      <div
        className="flex h-2.5 gap-0.5 overflow-hidden rounded-full"
        role="img"
        aria-label={`${script.shots.length} shots over ${total} seconds: ${script.shots.map((s, i) => `shot ${i + 1}, ${s.seconds} seconds${s.line ? `, ${s.speaker} speaks` : ""}`).join("; ")}.`}
      >
        {script.shots.map((s, i) => (
          <span key={i} className={cn("h-full", s.line ? "bg-cv-accent" : "bg-cv-border-strong")} style={{ width: `${(s.seconds / total) * 100}%` }} />
        ))}
      </div>
      <div className="flex justify-between font-mono text-caption tabular-nums text-cv-text-tertiary" aria-hidden>
        <span>0s</span>
        <span>{total}s</span>
      </div>
    </div>
  );
}

function ScriptView({ script }: { script: GeneratedFilmScript }): React.ReactElement {
  const times = shotTimes(script.shots);
  return (
    <div className="flex flex-col gap-6 p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <p className="font-display text-page-title font-bold tracking-tight text-cv-text-primary [text-wrap:balance]">{script.title}</p>
        <p className="text-body-lg text-cv-text-secondary [text-wrap:pretty]">{script.logline}</p>
        <p className="font-mono text-caption text-cv-text-tertiary">
          {scriptSeconds(script)}s · {script.shots.length} shots · {script.look}
        </p>
      </div>

      <ShotStrip script={script} />

      <div className="flex flex-col gap-2">
        <p className="text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">Cast, word for word in every shot</p>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {script.cast.map((c) => (
            <li key={c.name} className="rounded-md border border-cv-border bg-cv-bg-surface px-4 py-3">
              <span className="block text-body font-semibold text-cv-text-primary">{c.name}</span>
              <span className="mt-0.5 block text-caption leading-relaxed text-cv-text-secondary">{c.look}</span>
            </li>
          ))}
        </ul>
      </div>

      <ol className="flex flex-col gap-3">
        {script.shots.map((s, i) => {
          const words = countWords(s.line);
          const budget = lineBudget(s.seconds);
          return (
            <li key={i} className="grid grid-cols-1 gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-4 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-5 sm:p-5">
              <div className="flex items-baseline gap-3 sm:flex-col sm:gap-1">
                <span className="font-mono text-caption font-semibold text-cv-accent">SHOT {i + 1}</span>
                <span className="font-mono text-caption tabular-nums text-cv-text-tertiary">
                  {times[i].start}–{times[i].end}s
                </span>
                <span className="text-caption text-cv-text-tertiary">{s.framing}</span>
              </div>
              <div className="flex min-w-0 flex-col gap-2.5">
                <p className="text-body leading-relaxed text-cv-text-primary [text-wrap:pretty]">{s.action}</p>
                {s.line ? (
                  <div className="rounded-md border border-cv-gold-muted bg-cv-accent-wash px-3 py-2">
                    <p className="text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-secondary">
                      {s.speaker}
                      {s.delivery ? <span className="font-normal normal-case tracking-normal text-cv-text-tertiary"> · {s.delivery}</span> : null}
                    </p>
                    <p className="mt-0.5 text-body-lg text-cv-text-primary">&ldquo;{s.line}&rdquo;</p>
                    <p className="mt-1 font-mono text-caption tabular-nums text-cv-text-tertiary">
                      {words} of {budget} words this shot fits
                    </p>
                  </div>
                ) : (
                  <p className="text-caption text-cv-text-tertiary">No dialogue: the picture carries this shot.</p>
                )}
                {s.sound ? (
                  <p className="text-caption text-cv-text-secondary">
                    <span className="mr-1.5 font-mono font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">Sound</span>
                    {s.sound}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function FilmScriptGenerator(): React.ReactElement {
  const [idea, setIdea] = useState("");
  const [genre, setGenre] = useState<FilmGenreId>(EXAMPLE_GENRE);
  const [ending, setEnding] = useState<FilmEndingId>(EXAMPLE_ENDING);
  const [seconds, setSeconds] = useState<FilmSeconds>(EXAMPLE_SECONDS);
  const [cast, setCast] = useState<FilmCastSize>(EXAMPLE_CAST);
  const [look, setLook] = useState<FilmLook>(EXAMPLE_LOOK);
  const [result, setResult] = useState<Result>({ idea: EXAMPLE_IDEA, script: EXAMPLE_SCRIPT, example: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const lastPremise = useRef(-1);

  // ?idea= prefill, e.g. from a blog post.
  useEffect(() => {
    const i = new URLSearchParams(window.location.search).get("idea")?.trim();
    if (i) setIdea(i.slice(0, FILM_IDEA_MAX));
  }, []);

  const trimmed = idea.trim();
  const canSubmit = trimmed.length >= FILM_IDEA_MIN && trimmed.length <= FILM_IDEA_MAX && !loading;
  const length = FILM_LENGTHS.find((l) => l.seconds === seconds) ?? FILM_LENGTHS[0];
  const filmHref = `${FILM_PATH}?prompt=${encodeURIComponent(filmPrompt(result.script))}`;

  function surprise(): void {
    let i = Math.floor(Math.random() * FILM_PREMISES.length);
    if (i === lastPremise.current) i = (i + 1) % FILM_PREMISES.length;
    lastPremise.current = i;
    setIdea(FILM_PREMISES[i].idea);
    setGenre(FILM_PREMISES[i].genre);
    setEnding(FILM_PREMISES[i].ending);
    trackGoal("tool_shuffle", { tool: "film_script_generator" });
  }

  async function generate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "film_script_generator", genre, ending, seconds: String(seconds), cast: String(cast), look });
    try {
      const res = await fetch("/api/tools/film-scripts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea: trimmed, genre, ending, seconds, cast, look }),
      });
      const data = (await res.json().catch(() => ({}))) as { script?: GeneratedFilmScript; remaining?: number; error?: string };
      if (!res.ok || !data.script) {
        setError(data.error ?? "Couldn't write a script this time. Try again.");
        return;
      }
      setResult({ idea: trimmed, script: data.script, example: false });
      if (typeof data.remaining === "number") setRemaining(data.remaining);
    } catch {
      setError("Couldn't reach the generator. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void generate(e)} aria-label="Your film" className="flex flex-col gap-7 self-start p-5 sm:p-8 lg:sticky lg:top-20">
        <Field id="fs-idea" label="What's the film about?" hint={`A person, what they want and what's in the way. One sentence is enough. ${FILM_IDEA_MAX} characters max.`}>
          <Textarea
            id="fs-idea"
            value={idea}
            maxLength={FILM_IDEA_MAX}
            rows={3}
            placeholder="e.g. A wedding DJ realizes the couple's first-dance song is about the bride's ex"
            onChange={(e) => setIdea(e.target.value)}
            aria-describedby="fs-idea-hint"
            className="text-body-lg"
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="secondary" size="sm" icon={<Shuffle />} onClick={surprise}>
              Surprise me
            </Button>
            <span className="text-caption text-cv-text-tertiary">Picks one of {FILM_PREMISES.length} original premises.</span>
          </div>
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Genre</span>
          <ChipGroup label="Genre" value={genre} onChange={setGenre} options={FILM_GENRES.map((g) => ({ value: g.id, label: g.label }))} />
          <p className="text-caption text-cv-text-tertiary">{FILM_GENRE_BY_ID[genre].rule}</p>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Ending</span>
          <ChipGroup label="Ending" value={ending} onChange={setEnding} options={FILM_ENDINGS.map((e) => ({ value: e.id, label: e.label }))} />
          <p className="text-caption text-cv-text-tertiary">{FILM_ENDING_BY_ID[ending].rule}</p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <span className="text-label font-medium text-cv-text-primary">Length</span>
            <SegmentedControl aria-label="Length" size="sm" value={seconds} onChange={setSeconds} options={FILM_LENGTHS.map((l) => ({ value: l.seconds, label: `${l.seconds}s` }))} />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-label font-medium text-cv-text-primary">Speaking characters</span>
            <SegmentedControl aria-label="Speaking characters" size="sm" value={cast} onChange={setCast} options={FILM_CAST_SIZES.map((c) => ({ value: c, label: String(c) }))} />
          </div>
        </div>
        <p className="-mt-4 text-caption text-cv-text-tertiary">
          {length.use}. About {length.shots} shots.
        </p>

        <Field id="fs-look" label="Look" hint="Matches a visual style in CreatVid, so the film keeps it.">
          <Select id="fs-look" value={look} onChange={(e) => setLook(e.target.value as FilmLook)} aria-describedby="fs-look-hint">
            {FILM_LOOKS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={loading} disabled={!canSubmit} icon={<Clapperboard />}>
            {loading ? "Writing your script…" : "Write the script"}
          </Button>
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {remaining !== null ? `${remaining} free ${remaining === 1 ? "run" : "runs"} left today.` : "Free, no sign-up. Up to ten scripts per visitor per day."}
          </p>
        </div>
      </form>

      {/* Script */}
      <section aria-label="Script" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cv-border px-5 py-4 sm:px-6">
          <p className="min-w-0 flex-1 truncate text-caption text-cv-text-tertiary">
            {result.example ? "Example for: " : "Script for: "}
            <span className="font-medium text-cv-text-secondary">{result.idea}</span>
          </p>
          <span onClickCapture={() => trackGoal("tool_copy", { tool: "film_script_generator" })}>
            <CopyButton text={scriptText(result.script)} label="Copy the script" />
          </span>
        </div>
        {error ? (
          <div className="p-5 sm:p-6">
            <Alert tone="warning" title="No script this time">
              {error}
            </Alert>
          </div>
        ) : null}
        <div aria-live="polite">{loading ? <LoadingScript /> : <ScriptView script={result.script} />}</div>
        {result.example ? null : (
          <p className="mt-auto border-t border-cv-border px-5 py-3 text-caption text-cv-text-tertiary sm:px-6">
            Written by AI. Read every line out loud before you film it, and change anything that doesn&apos;t sound like your characters.
          </p>
        )}
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "film_script_generator", placement: "footer" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Turn this script into the film.</p>
          <p className="mt-1 text-body text-cv-text-secondary">
            CreatVid&apos;s AI Film opens with the script filled in. It plans the shots, keeps the cast on-model, and each character speaks their line in the shot, with the sound of the scene.
          </p>
        </div>
        <ModeGenerateButton href={filmHref} size="md">
          Make this film
        </ModeGenerateButton>
      </div>
    </div>
  );
}

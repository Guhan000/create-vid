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
  EXAMPLE_INTERESTS,
  EXAMPLE_PACE,
  EXAMPLE_RESULT,
  FORMAT_BY_ID,
  INTERESTS_MAX,
  INTERESTS_MIN,
  LOOKS,
  PACES,
  audienceRpm,
  monthlyCost,
  videoBrief,
  type ChannelConcept,
  type ChannelIdeasResult,
  type LookId,
  type PaceId,
} from "@/lib/content/channel-ideas";
import { formatRpm } from "@/lib/content/shorts-pay";
import { n } from "@/lib/content/video-costs";
import { cn } from "@/lib/utils";
import { AlertTriangle, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

const CALCULATOR = "/tools/youtube-shorts-money-calculator";
const IDEAS = [
  "Ancient Rome and military history",
  "Ocean animals and the deep sea",
  "Personal finance for people in their 20s",
  "Scary stories and urban legends",
];

type Result = { interests: string; pace: PaceId; result: ChannelIdeasResult; example: boolean };

function createHref(concept: ChannelConcept, index: number): string {
  const video = concept.videos[index] ?? concept.videos[0];
  return `${FORMAT_BY_ID[concept.format].createPath}?brief=${encodeURIComponent(videoBrief(concept, video))}`;
}

/** Format, style, voice, captions and music: the exact CreatVid settings. */
function Setup({ concept }: { concept: ChannelConcept }): React.ReactElement {
  const rows = [
    { label: "Format", value: FORMAT_BY_ID[concept.format].name },
    concept.style ? { label: "Visual style", value: concept.style } : null,
    { label: "Voice", value: concept.voice },
    { label: "Captions", value: concept.captions },
    { label: "Music", value: concept.music },
  ].filter(Boolean) as { label: string; value: string }[];
  return (
    <div className="rounded-lg border border-cv-border bg-cv-bg-surface">
      <p className="border-b border-cv-border px-4 py-3 text-caption font-medium text-cv-text-tertiary">Setup in CreatVid</p>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 px-4 py-4 sm:grid-cols-2">
        {rows.map((r) => (
          <div key={r.label} className="min-w-0">
            <dt className="text-caption text-cv-text-tertiary">{r.label}</dt>
            <dd className="truncate text-body font-medium text-cv-text-primary">{r.value}</dd>
          </div>
        ))}
      </dl>
      {concept.why ? <p className="border-t border-cv-border px-4 py-3 text-body text-cv-text-secondary">{concept.why}</p> : null}
    </div>
  );
}

/** What the pace costs in credits, and what the niche's likely audience pays per 1,000 engaged views. */
function Numbers({ concept, pace }: { concept: ChannelConcept; pace: PaceId }): React.ReactElement {
  const cost = monthlyCost(concept.format, pace);
  const paceLabel = (PACES.find((p) => p.id === pace)?.label ?? "Daily").toLowerCase();
  const audience = audienceRpm(concept.audience);
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="rounded-lg border border-cv-border bg-cv-bg-surface p-4">
        <p className="text-caption text-cv-text-tertiary">Cost posting {paceLabel}</p>
        <p className="mt-1 font-mono text-title font-semibold text-cv-text-primary">{n(cost.perMonth)} credits/mo</p>
        <p className="mt-1 text-caption text-cv-text-secondary">
          {n(cost.perVideo)} per 60-second video.{" "}
          {cost.plan ? `Fits the ${cost.plan} plan.` : "More than any plan covers: post less often or make 30-second videos."}
        </p>
      </div>
      <div className="rounded-lg border border-cv-border bg-cv-bg-surface p-4">
        <p className="text-caption text-cv-text-tertiary">Shorts ad pay, estimated</p>
        <p className="mt-1 font-mono text-title font-semibold text-cv-text-primary">
          {formatRpm(audience.rpm.low)}–{formatRpm(audience.rpm.high)}
        </p>
        <p className="mt-1 text-caption text-cv-text-secondary">
          Per 1,000 engaged views, for an audience that&apos;s {audience.label.charAt(0).toLowerCase() + audience.label.slice(1)}.{" "}
          <Link href={`${CALCULATOR}?mix=${audience.mix}`} className="text-cv-text-primary underline-offset-4 hover:underline">
            Run the numbers
          </Link>
        </p>
      </div>
    </div>
  );
}

function ConceptView({ concept, pace }: { concept: ChannelConcept; pace: PaceId }): React.ReactElement {
  return (
    <div className="flex flex-col gap-6 p-5 sm:p-6">
      <div>
        <h3 className="font-display text-xl font-bold tracking-tight text-cv-text-primary">{concept.niche}</h3>
        <p className="mt-2 text-body-lg text-cv-text-secondary [text-wrap:pretty]">{concept.promise}</p>
      </div>

      {concept.names.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-caption font-medium text-cv-text-tertiary">Channel name ideas</p>
          <ul className="flex flex-wrap gap-2">
            {concept.names.map((name) => (
              <li key={name} className="flex items-center gap-1.5 rounded-full border border-cv-border-strong bg-cv-bg-elevated py-0.5 pl-3 pr-0.5">
                <span className="text-label font-medium text-cv-text-primary">{name}</span>
                <CopyButton text={name} label={`Copy ${name}`} className="size-7 border-0" />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Setup concept={concept} />
      <Numbers concept={concept} pace={pace} />

      {concept.pillars.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-caption font-medium text-cv-text-tertiary">Series to rotate</p>
          <ul className="flex flex-wrap gap-2">
            {concept.pillars.map((p) => (
              <li key={p} className="rounded-full border border-cv-border px-3 py-1 text-caption text-cv-text-secondary">
                {p}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <p className="text-caption font-medium text-cv-text-tertiary">First {concept.videos.length} videos</p>
        <ol className="divide-y divide-cv-border overflow-hidden rounded-lg border border-cv-border" style={{ listStyle: "none", padding: 0 }}>
          {concept.videos.map((v, i) => (
            <li key={`${i}-${v.title}`} className="flex flex-col gap-3 bg-cv-bg-deep p-4 sm:flex-row sm:items-start">
              <span className="font-mono text-caption text-cv-text-tertiary sm:pt-0.5">{String(i + 1).padStart(2, "0")}</span>
              <div className="min-w-0 flex-1">
                <p className="text-body font-semibold text-cv-text-primary">{v.title}</p>
                <p className="mt-1 text-body text-cv-text-secondary [text-wrap:pretty]">{v.hook}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <CopyButton text={`${v.title}\n${v.hook}`} label={`Copy video ${i + 1}`} />
                <span onClickCapture={() => trackGoal("tool_cta_click", { tool: "channel_ideas", source: "video" })}>
                  <ModeGenerateButton href={createHref(concept, i)} size="sm" variant="ghost">
                    Make it
                  </ModeGenerateButton>
                </span>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {concept.watchOut ? (
        <div className="flex gap-3 rounded-lg border border-cv-warning/30 bg-cv-warning/12 p-4">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-cv-warning" aria-hidden />
          <p className="text-body text-cv-text-primary">
            <span className="font-semibold">Watch out: </span>
            {concept.watchOut}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function LoadingConcept(): React.ReactElement {
  return (
    <div className="flex flex-col gap-5 p-5 sm:p-6" aria-hidden>
      <Skeleton className="h-7 w-2/3" />
      <Skeleton className="h-5 w-full" />
      <div className="flex gap-2">
        <Skeleton className="h-8 w-28 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-32 rounded-full" />
      </div>
      <Skeleton className="h-36 w-full" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}

export function ChannelIdeasGenerator(): React.ReactElement {
  const [interests, setInterests] = useState("");
  const [look, setLook] = useState<LookId>("any");
  const [pace, setPace] = useState<PaceId>("daily");
  const [result, setResult] = useState<Result>({ interests: EXAMPLE_INTERESTS, pace: EXAMPLE_PACE, result: EXAMPLE_RESULT, example: true });
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);

  // ?interests= from blog posts pre-fills the form.
  useEffect(() => {
    const incoming = new URLSearchParams(window.location.search).get("interests")?.trim();
    if (incoming) setInterests(incoming.slice(0, INTERESTS_MAX));
  }, []);

  const trimmed = interests.trim();
  const canSubmit = trimmed.length >= INTERESTS_MIN && trimmed.length <= INTERESTS_MAX && !loading;
  const concepts = result.result.concepts;
  const concept = concepts[Math.min(active, concepts.length - 1)];

  async function generate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "channel_ideas", look, pace });
    try {
      const res = await fetch("/api/tools/channel-ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interests: trimmed, look, pace }),
      });
      const data = (await res.json().catch(() => ({}))) as { result?: ChannelIdeasResult; remaining?: number; error?: string };
      if (!res.ok || !data.result?.concepts?.length) {
        setError(data.error ?? "Couldn't come up with ideas this time. Try again.");
        return;
      }
      setResult({ interests: trimmed, pace, result: data.result, example: false });
      setActive(0);
      if (typeof data.remaining === "number") setRemaining(data.remaining);
    } catch {
      setError("Couldn't reach the generator. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void generate(e)} aria-label="Your interests" className="flex flex-col gap-7 self-start p-5 sm:p-8 lg:sticky lg:top-20">
        <Field id="ci-interests" label="What could you talk about for a year?" hint={`Topics, hobbies, your job, what you watch. ${INTERESTS_MAX} characters max.`}>
          <Textarea
            id="ci-interests"
            value={interests}
            rows={3}
            maxLength={INTERESTS_MAX}
            placeholder="e.g. Old cars, how engines work and motorsport history"
            onChange={(e) => setInterests(e.target.value)}
            aria-describedby="ci-interests-hint"
            className="text-body-lg"
          />
          <div className="flex flex-wrap gap-2">
            {IDEAS.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => setInterests(idea)}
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

        <Field id="ci-look" label="How should the videos look?" hint="Pick one, or let each idea use the format that suits it.">
          <Select id="ci-look" value={look} onChange={(e) => setLook(e.target.value as LookId)} aria-describedby="ci-look-hint">
            {LOOKS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">How often will you post?</span>
          <SegmentedControl<PaceId> aria-label="Posting pace" value={pace} onChange={setPace} className="self-start" options={PACES.map((p) => ({ value: p.id, label: p.label }))} />
          <p className="text-caption text-cv-text-tertiary">Used for the monthly cost, and to favor cheaper formats when you post a lot.</p>
        </div>

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={loading} disabled={!canSubmit} icon={<Sparkles />}>
            {loading ? "Thinking up channels…" : "Find my channel"}
          </Button>
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {remaining !== null ? `${remaining} free ${remaining === 1 ? "run" : "runs"} left today.` : "Free, no sign-up. A few runs per visitor per day."}
          </p>
        </div>
      </form>

      {/* Results */}
      <section aria-label="Channel ideas" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="flex flex-col gap-3 border-b border-cv-border px-5 py-4 sm:px-6">
          <p className="min-w-0 truncate text-caption text-cv-text-tertiary">
            {result.example ? "Example for: " : "Ideas for: "}
            <span className="font-medium text-cv-text-secondary">{result.interests}</span>
          </p>
          {loading ? null : (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Channel concepts">
              {concepts.map((c, i) => (
                <button
                  key={c.niche}
                  type="button"
                  aria-pressed={i === active}
                  onClick={() => setActive(i)}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-label font-medium transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                    i === active
                      ? "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary"
                      : "border-cv-border text-cv-text-secondary hover:border-cv-border-strong hover:text-cv-text-primary",
                  )}
                >
                  <span className="font-mono text-cv-text-tertiary">{i + 1}</span> {c.niche}
                </button>
              ))}
            </div>
          )}
        </div>
        {error ? (
          <div className="p-5 sm:p-6">
            <Alert tone="warning" title="No ideas this time">
              {error}
            </Alert>
          </div>
        ) : null}
        <div aria-live="polite">{loading ? <LoadingConcept /> : <ConceptView concept={concept} pace={result.pace} />}</div>
        <p className="mt-auto border-t border-cv-border px-5 py-4 text-caption text-cv-text-tertiary sm:px-6">
          {result.example
            ? "Costs come from CreatVid's credit rates; pay estimates from the Shorts money calculator."
            : "Written by AI. Check facts, and search a name on YouTube before you use it."}
        </p>
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "channel_ideas" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Pick one. Make the first video today.</p>
          <p className="mt-1 text-body text-cv-text-secondary">
            CreatVid opens with video 1 of “{concept.niche}” filled in. It writes the script, adds the voice and visuals, and times the captions.
          </p>
        </div>
        <ModeGenerateButton href={createHref(concept, 0)} size="md">
          Make video 1
        </ModeGenerateButton>
      </div>
    </div>
  );
}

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
  EXAMPLE_HASHTAGS,
  EXAMPLE_HASHTAG_TOPIC,
  HASHTAG_NICHES,
  HASHTAG_PLATFORMS,
  HASHTAG_TIERS,
  HASHTAG_TOPIC_MAX,
  HASHTAG_TOPIC_MIN,
  PLATFORM_BY_ID,
  buildPlatformSet,
  type GeneratedHashtags,
  type HashtagNicheId,
  type HashtagPlatformId,
} from "@/lib/content/hashtags";
import { cn } from "@/lib/utils";
import { Check, Copy, Hash } from "lucide-react";
import { useEffect, useState } from "react";

const CREATE_PATH = "/dashboard/create/faceless";
const IDEAS = ["Repotting a monstera without killing it", "3 budget phones worth buying", "A day in Lisbon on $50", "Beginner deadlift form"];

type Result = { topic: string; tags: GeneratedHashtags; example: boolean };

function TagChip({ tag, lead }: { tag: string; lead?: boolean }): React.ReactElement {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-3 py-1.5 font-mono text-label",
        lead ? "border-cv-accent/50 bg-cv-accent-wash text-cv-text-primary" : "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary",
      )}
    >
      {tag}
    </span>
  );
}

function LoadingSet(): React.ReactElement {
  return (
    <div className="flex flex-col gap-4 p-5 sm:p-6" aria-hidden>
      <Skeleton className="h-9 w-64 rounded-md" />
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-28 rounded-full" />
        ))}
      </div>
      <Skeleton className="h-4 w-3/4" />
    </div>
  );
}

export function HashtagGenerator(): React.ReactElement {
  const [topic, setTopic] = useState("");
  const [niche, setNiche] = useState<HashtagNicheId>("general");
  const [platform, setPlatform] = useState<HashtagPlatformId>("youtube");
  const [result, setResult] = useState<Result>({ topic: EXAMPLE_HASHTAG_TOPIC, tags: EXAMPLE_HASHTAGS, example: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  // ?topic= prefill, e.g. from the video ideas generator or a blog post.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("topic")?.trim();
    if (t) setTopic(t.slice(0, HASHTAG_TOPIC_MAX));
  }, []);

  const trimmed = topic.trim();
  const canSubmit = trimmed.length >= HASHTAG_TOPIC_MIN && trimmed.length <= HASHTAG_TOPIC_MAX && !loading;
  const set = buildPlatformSet(result.tags, platform);
  const rules = PLATFORM_BY_ID[platform];

  async function generate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "hashtag_generator", niche });
    try {
      const res = await fetch("/api/tools/hashtags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: trimmed, niche }),
      });
      const data = (await res.json().catch(() => ({}))) as { hashtags?: GeneratedHashtags; remaining?: number; error?: string };
      if (!res.ok || !data.hashtags) {
        setError(data.error ?? "Couldn't pick hashtags this time. Try again.");
        return;
      }
      setResult({ topic: trimmed, tags: data.hashtags, example: false });
      if (typeof data.remaining === "number") setRemaining(data.remaining);
    } catch {
      setError("Couldn't reach the generator. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copySet(): Promise<void> {
    try {
      await navigator.clipboard.writeText(set.tags.join(" "));
      setCopied(true);
      trackGoal("tool_copy", { tool: "hashtag_generator", platform });
    } catch {
      // Clipboard blocked: each tier still has its own copy button.
    }
  }

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void generate(e)} aria-label="Your video" className="flex flex-col gap-7 self-start p-5 sm:p-8 lg:sticky lg:top-20">
        <Field id="hg-topic" label="What's the video about?" hint={`The subject and the angle. ${HASHTAG_TOPIC_MAX} characters max.`}>
          <Input
            id="hg-topic"
            value={topic}
            maxLength={HASHTAG_TOPIC_MAX}
            autoComplete="off"
            placeholder="e.g. How to keep basil alive on a windowsill"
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

        <Field id="hg-niche" label="Niche" hint="Helps pick the tags that niche's viewers already follow.">
          <Select id="hg-niche" value={niche} onChange={(e) => setNiche(e.target.value as HashtagNicheId)} aria-describedby="hg-niche-hint">
            {HASHTAG_NICHES.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={loading} disabled={!canSubmit} icon={<Hash />}>
            {loading ? "Picking hashtags…" : "Get my hashtags"}
          </Button>
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {remaining !== null ? `${remaining} free ${remaining === 1 ? "run" : "runs"} left today.` : "Free, no sign-up. A few runs per visitor per day."}
          </p>
        </div>
      </form>

      {/* Results */}
      <section aria-label="Hashtags" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="border-b border-cv-border px-5 py-4 sm:px-6">
          <p className="truncate text-caption text-cv-text-tertiary">
            {result.example ? "Example for: " : "Hashtags for: "}
            <span className="font-medium text-cv-text-secondary">{result.topic}</span>
          </p>
        </div>
        {error ? (
          <div className="p-5 sm:p-6">
            <Alert tone="warning" title="No hashtags this time">
              {error}
            </Alert>
          </div>
        ) : null}

        <div aria-live="polite">
          {loading ? (
            <LoadingSet />
          ) : (
            <>
              {/* The ready-to-paste set for one platform */}
              <div className="flex flex-col gap-5 p-5 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <SegmentedControl<HashtagPlatformId>
                    aria-label="Platform"
                    size="sm"
                    value={platform}
                    onChange={setPlatform}
                    className="max-w-full self-start overflow-x-auto"
                    options={HASHTAG_PLATFORMS.map((p) => ({ value: p.id, label: p.name }))}
                  />
                  <Button variant="secondary" size="sm" icon={copied ? <Check /> : <Copy />} onClick={() => void copySet()} className="self-start sm:self-auto">
                    {copied ? "Copied" : `Copy ${set.tags.length} tags`}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {set.tags.map((t, i) => (
                    <TagChip key={t} tag={t} lead={i < set.lead} />
                  ))}
                </div>
                <div className="flex flex-col gap-1.5 rounded-md border border-cv-border bg-cv-bg-surface px-4 py-3">
                  <p className="text-caption text-cv-text-secondary">
                    <span className="font-medium text-cv-text-primary">{rules.name}: </span>
                    {rules.rule}
                  </p>
                  <p className="text-caption text-cv-text-tertiary">{rules.where}</p>
                  {set.lead ? (
                    <p className="flex items-center gap-2 text-caption text-cv-text-tertiary">
                      <span className="inline-block size-2.5 rounded-full border border-cv-accent/60 bg-cv-accent-wash" aria-hidden />
                      Highlighted: the {set.lead} tags to put first.
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Every tag, by tier */}
              <ul className="divide-y divide-cv-border border-t border-cv-border">
                {HASHTAG_TIERS.map((tier) => {
                  const tags = result.tags[tier.id];
                  if (!tags.length) return null;
                  return (
                    <li key={tier.id} className="flex flex-col gap-3 px-5 py-4 sm:px-6">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-caption text-cv-text-tertiary">
                          <span className="font-medium text-cv-text-secondary">{tier.name}</span> · {tier.job}
                        </p>
                        <CopyButton text={tags.join(" ")} label={`Copy ${tier.name.toLowerCase()} tags`} />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {tags.map((t) => (
                          <TagChip key={t} tag={t} />
                        ))}
                      </div>
                    </li>
                  );
                })}
                {result.tags.tiktok || result.tags.instagram ? (
                  <li className="flex flex-col gap-3 px-5 py-4 sm:px-6">
                    <p className="text-caption text-cv-text-tertiary">
                      <span className="font-medium text-cv-text-secondary">Platform communities</span> · Used in that app&apos;s set only
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {result.tags.tiktok ? <TagChip tag={result.tags.tiktok} /> : null}
                      {result.tags.instagram ? <TagChip tag={result.tags.instagram} /> : null}
                    </div>
                  </li>
                ) : null}
              </ul>
            </>
          )}
        </div>
        <p className="mt-auto border-t border-cv-border px-5 py-3 text-caption text-cv-text-tertiary sm:px-6">
          {result.example
            ? "An example set. Describe your own video to get yours."
            : "Picked by AI to describe your video, not from live trend data. Tap a tag in the app to see how active it is before you post."}
        </p>
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "hashtag_generator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Tags sorted. Now the video they describe.</p>
          <p className="mt-1 text-body text-cv-text-secondary">CreatVid turns your topic into a finished Short: script, voice, a visual for every line and word-by-word captions.</p>
        </div>
        <ModeGenerateButton href={result.example ? CREATE_PATH : `${CREATE_PATH}?brief=${encodeURIComponent(result.topic)}`} size="md">
          Make this video
        </ModeGenerateButton>
      </div>
    </div>
  );
}

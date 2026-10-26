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
  BIO_COUNT,
  BIO_EMOJI_OPTIONS,
  BIO_FACTS_MAX,
  BIO_GOALS,
  BIO_MINIMAL_MAX,
  BIO_PLATFORMS,
  BIO_PLATFORM_BY_ID,
  BIO_STYLE_BY_ID,
  BIO_TONES,
  BIO_TOPIC_MAX,
  BIO_TOPIC_MIN,
  EXAMPLE_BIOS,
  EXAMPLE_BIO_TOPIC,
  bioLength,
  type BioEmojiId,
  type BioGoalId,
  type BioPlatformId,
  type BioToneId,
  type GeneratedBio,
} from "@/lib/content/bios";
import { toolPath } from "@/lib/content/tools";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, Copy, Eye, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

const CREATE_PATH = "/dashboard/create/faceless";
const CAPTION_TOOL = toolPath("caption-generator");
const IDEAS = ["Easy vegan dinners for students", "Home workouts with no equipment", "Watercolor tutorials for beginners", "Personal finance in your twenties"];

type Result = { topic: string; platform: BioPlatformId; bios: GeneratedBio[]; example: boolean };

/** How full the field is: a thin bar plus the count, amber past 90%. */
function LengthMeter({ text, max }: { text: string; max: number }): React.ReactElement {
  const used = bioLength(text);
  const share = Math.min(1, used / max);
  return (
    <span className="ml-auto flex items-center gap-2">
      <span className="hidden h-1 w-16 overflow-hidden rounded-full bg-cv-bg-elevated sm:block" aria-hidden>
        <span className={cn("block h-full rounded-full", share > 0.9 ? "bg-cv-warning" : "bg-cv-accent")} style={{ width: `${share * 100}%` }} />
      </span>
      <span className="font-mono text-caption text-cv-text-tertiary">
        {used}/{max}
      </span>
    </span>
  );
}

/** The selected bio as it sits on a profile, laid out like each app's header. */
function ProfileMock({ bio, platform, topic }: { bio: GeneratedBio; platform: BioPlatformId; topic: string }): React.ReactElement {
  const initial = topic.trim().charAt(0).toUpperCase() || "Y";
  if (platform === "tiktok") {
    return (
      <div className="flex flex-col items-center gap-2 px-5 py-5 text-center">
        <span className="flex size-14 items-center justify-center rounded-full border border-cv-border-strong bg-cv-bg-elevated font-display text-xl font-bold text-cv-text-secondary" aria-hidden>
          {initial}
        </span>
        <span className="text-body font-semibold text-cv-text-primary">@yourname</span>
        <span className="flex gap-5 text-caption text-cv-text-tertiary" aria-hidden>
          <span>Following</span>
          <span>Followers</span>
          <span>Likes</span>
        </span>
        <p className="max-w-[300px] whitespace-pre-line break-words text-body leading-snug text-cv-text-primary">{bio.text}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 px-5 py-5">
      <div className="flex items-center gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full border border-cv-border-strong bg-cv-bg-elevated font-display text-xl font-bold text-cv-text-secondary" aria-hidden>
          {initial}
        </span>
        <span className="flex flex-1 justify-around text-center text-caption text-cv-text-tertiary" aria-hidden>
          <span>posts</span>
          <span>followers</span>
          <span>following</span>
        </span>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="text-body font-semibold text-cv-text-primary">Your Name</span>
        <p className="whitespace-pre-line break-words text-body leading-snug text-cv-text-primary">{bio.text}</p>
      </div>
    </div>
  );
}

function BioRow({
  item,
  platform,
  index,
  selected,
  onSelect,
}: {
  item: GeneratedBio;
  platform: BioPlatformId;
  index: number;
  selected: boolean;
  onSelect: () => void;
}): React.ReactElement {
  const style = BIO_STYLE_BY_ID[item.style];
  const max = item.style === "minimal" ? BIO_MINIMAL_MAX : BIO_PLATFORM_BY_ID[platform].limit;
  return (
    <li className={cn("flex flex-col gap-3 p-5 sm:p-6", selected && "bg-cv-bg-surface")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-caption text-cv-text-tertiary">{String(index + 1).padStart(2, "0")}</span>
        <span className="rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2.5 py-0.5 text-caption font-medium text-cv-text-secondary">{style.name}</span>
        <span className="hidden text-caption text-cv-text-tertiary sm:inline">{style.job}</span>
        <LengthMeter text={item.text} max={max} />
      </div>
      <div className="flex items-start gap-3">
        <p className="min-w-0 flex-1 whitespace-pre-line break-words text-body-lg leading-relaxed text-cv-text-primary [text-wrap:pretty]">{item.text}</p>
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="sm" icon={<Eye />} onClick={onSelect} aria-pressed={selected} aria-label={`Preview the ${style.name} bio on a profile`}>
            <span className="hidden sm:inline">{selected ? "Shown" : "Preview"}</span>
          </Button>
          <CopyButton text={item.text} label="Copy bio" />
        </div>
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
          <Skeleton className="h-5 w-1/2" />
        </li>
      ))}
    </ul>
  );
}

export function BioGenerator(): React.ReactElement {
  const [topic, setTopic] = useState("");
  const [facts, setFacts] = useState("");
  const [platform, setPlatform] = useState<BioPlatformId>("instagram");
  const [tone, setTone] = useState<BioToneId>("friendly");
  const [goal, setGoal] = useState<BioGoalId>("follow");
  const [emoji, setEmoji] = useState<BioEmojiId>("none");
  const [result, setResult] = useState<Result>({ topic: EXAMPLE_BIO_TOPIC, platform: "instagram", bios: EXAMPLE_BIOS.instagram, example: true });
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  useEffect(() => {
    if (!copiedAll) return;
    const t = window.setTimeout(() => setCopiedAll(false), 2000);
    return () => window.clearTimeout(t);
  }, [copiedAll]);

  // ?topic= and ?platform= prefill, e.g. from a blog post or another tool.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("topic")?.trim();
    if (t) setTopic(t.slice(0, BIO_TOPIC_MAX));
    const p = params.get("platform");
    if (p === "instagram" || p === "tiktok") {
      setPlatform(p);
      setResult({ topic: EXAMPLE_BIO_TOPIC, platform: p, bios: EXAMPLE_BIOS[p], example: true });
    }
  }, []);

  function choosePlatform(next: BioPlatformId): void {
    setPlatform(next);
    // The example follows the switch; a generated set stays until the next run.
    if (result.example) {
      setResult({ topic: EXAMPLE_BIO_TOPIC, platform: next, bios: EXAMPLE_BIOS[next], example: true });
      setSelected(0);
    }
  }

  const trimmed = topic.trim();
  const canSubmit = trimmed.length >= BIO_TOPIC_MIN && trimmed.length <= BIO_TOPIC_MAX && facts.trim().length <= BIO_FACTS_MAX && !loading;
  const rules = BIO_PLATFORM_BY_ID[result.platform];
  const shown = result.bios[Math.min(selected, result.bios.length - 1)];

  async function generate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "bio_generator", platform, tone, goal, emoji });
    try {
      const res = await fetch("/api/tools/bios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: trimmed, facts: facts.trim(), platform, tone, goal, emoji }),
      });
      const data = (await res.json().catch(() => ({}))) as { bios?: GeneratedBio[]; remaining?: number; error?: string };
      if (!res.ok || !data.bios?.length) {
        setError(data.error ?? "Couldn't write bios this time. Try again.");
        return;
      }
      setResult({ topic: trimmed, platform, bios: data.bios, example: false });
      setSelected(0);
      if (typeof data.remaining === "number") setRemaining(data.remaining);
    } catch {
      setError("Couldn't reach the generator. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyAll(): Promise<void> {
    try {
      await navigator.clipboard.writeText(result.bios.map((b) => b.text).join("\n\n"));
      setCopiedAll(true);
      trackGoal("tool_copy", { tool: "bio_generator" });
    } catch {
      // Clipboard blocked: each row still has its own copy button.
    }
  }

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void generate(e)} aria-label="Your account" className="flex flex-col gap-7 self-start p-5 sm:p-8 lg:sticky lg:top-20">
        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Platform</span>
          <SegmentedControl<BioPlatformId>
            aria-label="Platform"
            value={platform}
            onChange={choosePlatform}
            className="self-start"
            options={BIO_PLATFORMS.map((p) => ({ value: p.id, label: `${p.name} · ${p.limit}` }))}
          />
        </div>

        <Field id="bg-topic" label="What do you post, and for whom?" hint={`Your topic in plain words. ${BIO_TOPIC_MAX} characters max.`}>
          <Input
            id="bg-topic"
            value={topic}
            maxLength={BIO_TOPIC_MAX}
            autoComplete="off"
            placeholder="e.g. Cheap weeknight meals for students"
            onChange={(e) => setTopic(e.target.value)}
            aria-describedby="bg-topic-hint"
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

        <Field id="bg-facts" label="Facts worth saying (optional)" hint="Where you're based, how often you post, a real credential. Only these facts appear in your bios.">
          <Input
            id="bg-facts"
            value={facts}
            maxLength={BIO_FACTS_MAX}
            autoComplete="off"
            placeholder="e.g. Nurse in Leeds. New recipe every Sunday."
            onChange={(e) => setFacts(e.target.value)}
            aria-describedby="bg-facts-hint"
          />
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">What should the bio get you?</span>
          <SegmentedControl<BioGoalId>
            aria-label="Goal"
            value={goal}
            onChange={setGoal}
            className="max-w-full self-start overflow-x-auto"
            options={BIO_GOALS.map((g) => ({ value: g.id, label: g.label }))}
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Tone</span>
          <SegmentedControl<BioToneId>
            aria-label="Tone"
            value={tone}
            onChange={setTone}
            className="max-w-full self-start overflow-x-auto"
            options={BIO_TONES.map((t) => ({ value: t.id, label: t.label }))}
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Emojis</span>
          <SegmentedControl<BioEmojiId>
            aria-label="Emojis"
            value={emoji}
            onChange={setEmoji}
            className="self-start"
            options={BIO_EMOJI_OPTIONS.map((e) => ({ value: e.id, label: e.label }))}
          />
        </div>

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={loading} disabled={!canSubmit} icon={<UserRound />}>
            {loading ? "Writing bios…" : `Write ${BIO_COUNT} ${BIO_PLATFORM_BY_ID[platform].name} bios`}
          </Button>
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {remaining !== null ? `${remaining} free ${remaining === 1 ? "run" : "runs"} left today.` : "Free, no sign-up. A few runs per visitor per day."}
          </p>
        </div>
      </form>

      {/* Results */}
      <section aria-label="Bios" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="flex items-center justify-between gap-3 border-b border-cv-border px-5 py-4 sm:px-6">
          <p className="min-w-0 truncate text-caption text-cv-text-tertiary">
            {result.example ? `Example ${rules.name} bios for: ` : `${rules.name} bios for: `}
            <span className="font-medium text-cv-text-secondary">{result.topic}</span>
          </p>
          <Button variant="secondary" size="sm" icon={copiedAll ? <Check /> : <Copy />} onClick={() => void copyAll()} disabled={loading}>
            {copiedAll ? "Copied" : "Copy all"}
          </Button>
        </div>

        {shown && !loading ? (
          <div className="border-b border-cv-border p-5 sm:p-6">
            <div className="mx-auto w-full max-w-[380px] overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-surface">
              <div className="border-b border-cv-border px-4 py-2 text-caption text-cv-text-tertiary">
                On your {rules.name} profile · <span className="text-cv-text-secondary">{BIO_STYLE_BY_ID[shown.style].name}</span>
              </div>
              <ProfileMock bio={shown} platform={result.platform} topic={result.topic} />
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="p-5 sm:p-6">
            <Alert tone="warning" title="No bios this time">
              {error}
            </Alert>
          </div>
        ) : null}
        <div aria-live="polite">
          {loading ? (
            <LoadingRows />
          ) : (
            <ul className="divide-y divide-cv-border">
              {result.bios.map((b, i) => (
                <BioRow
                  key={`${result.platform}-${result.topic}-${b.style}`}
                  item={b}
                  platform={result.platform}
                  index={i}
                  selected={i === selected}
                  onSelect={() => setSelected(i)}
                />
              ))}
            </ul>
          )}
        </div>
        <div className="mt-auto flex flex-col gap-2 border-t border-cv-border px-5 py-4 sm:px-6">
          <p className="text-caption text-cv-text-secondary">
            <span className="font-medium text-cv-text-primary">{rules.name}: </span>
            {rules.rule} Links: {rules.links}
          </p>
          <p className="text-caption text-cv-text-tertiary">The counter is strict: most emoji count as two, so a bio that fits here won&apos;t be cut off.</p>
          <Link
            href={CAPTION_TOOL}
            className="inline-flex items-center gap-1.5 self-start text-caption font-semibold text-cv-text-primary underline-offset-4 hover:underline"
            onClick={() => trackGoal("tool_cta_click", { tool: "bio_generator", to: "caption_generator" })}
          >
            Write captions for your next video
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
          {result.example ? null : (
            <p className="text-caption text-cv-text-tertiary">Written by AI. Make sure every word is true of your account before you paste it in.</p>
          )}
        </div>
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "bio_generator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">The bio promises videos. Here&apos;s how to keep the promise.</p>
          <p className="mt-1 text-body text-cv-text-secondary">CreatVid turns a topic into a finished vertical video: script, voice, a visual for every line and on-screen captions timed to each word.</p>
        </div>
        <ModeGenerateButton href={result.example ? CREATE_PATH : `${CREATE_PATH}?brief=${encodeURIComponent(result.topic)}`} size="md">
          Make a video
        </ModeGenerateButton>
      </div>
    </div>
  );
}

"use client";

import { CopyButton } from "../../niche/CopyButton";
import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Alert } from "../../ui/Alert";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Select, Textarea } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { Skeleton } from "../../ui/Skeleton";
import { AI_CLIP_MAX_SECONDS } from "@/lib/ai-clip/settings";
import { trackGoal } from "@/lib/analytics/track";
import {
  EXAMPLE_ASPECT,
  EXAMPLE_IDEA,
  EXAMPLE_LOOK,
  EXAMPLE_PROMPTS,
  EXAMPLE_SECONDS,
  EXAMPLE_TARGET,
  LOOKS,
  LOOK_BY_ID,
  PROMPT_ASPECTS,
  PROMPT_IDEA_MAX,
  PROMPT_IDEA_MIN,
  PROMPT_LENGTHS,
  PROMPT_PREMISES,
  TARGETS,
  TARGET_BY_ID,
  promptWords,
  type GeneratedPrompt,
  type LookId,
  type PromptAspect,
  type PromptSeconds,
  type TargetId,
} from "@/lib/content/video-prompts";
import { cn } from "@/lib/utils";
import { Check, Copy, Shuffle, WandSparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const CLIP_PATH = "/dashboard/create/ai-clip";
const CLIP_MODEL_NAMES = (() => {
  const names = TARGETS.filter((t) => t.modelIds.length > 0).map((t) => t.label);
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
})();

type Result = { idea: string; target: TargetId; prompts: GeneratedPrompt[]; example: boolean };

/** Wrapping single-choice chips (radio semantics), so six options fit a phone. */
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

function LoadingPrompts(): React.ReactElement {
  return (
    <div className="flex flex-col gap-4 p-5 sm:p-6" aria-hidden>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

/** One prompt: the paragraph, its AUDIO line set apart, and the actions. */
function PromptCard({ prompt, index, target, onUse }: { prompt: GeneratedPrompt; index: number; target: TargetId; onUse: () => void }): React.ReactElement {
  const [body, audio] = prompt.prompt.split(/\nAUDIO:\s*/);
  const words = promptWords(prompt.prompt);
  return (
    <li className="flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-caption text-cv-text-tertiary">{String(index + 1).padStart(2, "0")}</p>
          <p className="text-title font-semibold text-cv-text-primary">{prompt.angle}</p>
        </div>
        <CopyButton text={prompt.prompt} label={`Copy prompt ${index + 1}`} />
      </div>
      <p className="whitespace-pre-line text-body-lg leading-relaxed text-cv-text-primary [text-wrap:pretty]">{body}</p>
      {audio ? (
        <p className="rounded-md border border-cv-border bg-cv-bg-deep px-3 py-2 text-body text-cv-text-secondary">
          <span className="mr-1.5 font-mono text-caption font-semibold uppercase tracking-[0.06em] text-cv-accent">Audio</span>
          {audio}
        </p>
      ) : null}
      {prompt.note ? <p className="text-body text-cv-text-secondary">{prompt.note}</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cv-border pt-4">
        <span className="font-mono text-caption text-cv-text-tertiary">
          {words} words · {prompt.prompt.length.toLocaleString("en-US")} characters
        </span>
        {target === "other" ? null : (
          <span onClickCapture={onUse}>
            <ModeGenerateButton href={`${CLIP_PATH}?prompt=${encodeURIComponent(prompt.prompt)}`} size="sm" variant="secondary">
              Make this clip
            </ModeGenerateButton>
          </span>
        )}
      </div>
    </li>
  );
}

export function VideoPromptGenerator(): React.ReactElement {
  const [idea, setIdea] = useState("");
  const [target, setTarget] = useState<TargetId>(EXAMPLE_TARGET);
  const [look, setLook] = useState<LookId>(EXAMPLE_LOOK);
  const [aspect, setAspect] = useState<PromptAspect>(EXAMPLE_ASPECT);
  const [seconds, setSeconds] = useState<PromptSeconds>(EXAMPLE_SECONDS);
  const [sound, setSound] = useState(true);
  const [result, setResult] = useState<Result>({ idea: EXAMPLE_IDEA, target: EXAMPLE_TARGET, prompts: EXAMPLE_PROMPTS, example: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const lastPremise = useRef(-1);

  useEffect(() => {
    if (!copiedAll) return;
    const t = window.setTimeout(() => setCopiedAll(false), 2000);
    return () => window.clearTimeout(t);
  }, [copiedAll]);

  // ?idea= / ?model= prefill, e.g. from a blog post.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const i = p.get("idea")?.trim();
    if (i) setIdea(i.slice(0, PROMPT_IDEA_MAX));
    const m = p.get("model");
    if (m && m in TARGET_BY_ID) setTarget(m as TargetId);
  }, []);

  const trimmed = idea.trim();
  const canSubmit = trimmed.length >= PROMPT_IDEA_MIN && trimmed.length <= PROMPT_IDEA_MAX && !loading;
  const length = PROMPT_LENGTHS.find((l) => l.seconds === seconds) ?? PROMPT_LENGTHS[0];

  function surprise(): void {
    let i = Math.floor(Math.random() * PROMPT_PREMISES.length);
    if (i === lastPremise.current) i = (i + 1) % PROMPT_PREMISES.length;
    lastPremise.current = i;
    setIdea(PROMPT_PREMISES[i].idea);
    setLook(PROMPT_PREMISES[i].look);
    trackGoal("tool_shuffle", { tool: "video_prompt_generator" });
  }

  async function generate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    trackGoal("tool_generate", { tool: "video_prompt_generator", target, look, aspect, seconds: String(seconds), sound: sound ? "on" : "off" });
    try {
      const res = await fetch("/api/tools/video-prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea: trimmed, target, look, aspect, seconds, sound }),
      });
      const data = (await res.json().catch(() => ({}))) as { prompts?: GeneratedPrompt[]; remaining?: number; error?: string };
      if (!res.ok || !data.prompts?.length) {
        setError(data.error ?? "Couldn't write prompts this time. Try again.");
        return;
      }
      setResult({ idea: trimmed, target, prompts: data.prompts, example: false });
      if (typeof data.remaining === "number") setRemaining(data.remaining);
    } catch {
      setError("Couldn't reach the generator. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyAll(): Promise<void> {
    try {
      await navigator.clipboard.writeText(result.prompts.map((p) => `${p.angle}\n${p.prompt}`).join("\n\n"));
      setCopiedAll(true);
      trackGoal("tool_copy", { tool: "video_prompt_generator" });
    } catch {
      // Clipboard blocked: each card still has its own copy button.
    }
  }

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      {/* Inputs */}
      <form onSubmit={(e) => void generate(e)} aria-label="Your shot" className="flex flex-col gap-7 self-start p-5 sm:p-8 lg:sticky lg:top-20">
        <Field id="vp-idea" label="What happens in the shot?" hint={`Who or what, and what they do. One sentence is enough. ${PROMPT_IDEA_MAX} characters max.`}>
          <Textarea
            id="vp-idea"
            value={idea}
            maxLength={PROMPT_IDEA_MAX}
            rows={3}
            placeholder="e.g. A food truck chef flipping tacos as the dinner rush lines up"
            onChange={(e) => setIdea(e.target.value)}
            aria-describedby="vp-idea-hint"
            className="text-body-lg"
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="secondary" size="sm" icon={<Shuffle />} onClick={surprise}>
              Surprise me
            </Button>
            <span className="text-caption text-cv-text-tertiary">Picks one of {PROMPT_PREMISES.length} original shot ideas and a look.</span>
          </div>
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-label font-medium text-cv-text-primary">Video model</span>
          <ChipGroup label="Video model" value={target} onChange={setTarget} options={TARGETS.map((t) => ({ value: t.id, label: t.label }))} />
          <p className="text-caption text-cv-text-tertiary">{TARGET_BY_ID[target].rule}</p>
        </div>

        <Field id="vp-look" label="Look" hint={LOOK_BY_ID[look].rule}>
          <Select id="vp-look" value={look} onChange={(e) => setLook(e.target.value as LookId)} aria-describedby="vp-look-hint">
            {LOOKS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <span className="text-label font-medium text-cv-text-primary">Frame</span>
            <SegmentedControl aria-label="Frame" size="sm" value={aspect} onChange={setAspect} options={PROMPT_ASPECTS.map((a) => ({ value: a.id, label: a.label }))} />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-label font-medium text-cv-text-primary">Length</span>
            <SegmentedControl aria-label="Length" size="sm" value={seconds} onChange={setSeconds} options={PROMPT_LENGTHS.map((l) => ({ value: l.seconds, label: `${l.seconds}s` }))} />
          </div>
        </div>
        <p className="-mt-4 text-caption text-cv-text-tertiary">
          {length.use}. About {length.words[0]} to {length.words[1]} words.
        </p>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-cv-border bg-cv-bg-deep p-4">
          <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} className="mt-1 size-4 accent-cv-accent" />
          <span className="min-w-0">
            <span className="block text-label font-medium text-cv-text-primary">Write the sound too</span>
            <span className="block text-caption text-cv-text-tertiary">Adds an AUDIO line with sound effects and any spoken words. Every AI Clip model makes its own sound.</span>
          </span>
        </label>

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={loading} disabled={!canSubmit} icon={<WandSparkles />}>
            {loading ? "Writing your prompts…" : "Write 3 prompts"}
          </Button>
          <p className="text-caption text-cv-text-tertiary" aria-live="polite">
            {remaining !== null ? `${remaining} free ${remaining === 1 ? "run" : "runs"} left today.` : "Free, no sign-up. Up to ten runs per visitor per day."}
          </p>
        </div>
      </form>

      {/* Prompts */}
      <section aria-label="Prompts" aria-busy={loading} className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep lg:border-l lg:border-t-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cv-border px-5 py-4 sm:px-6">
          <p className="min-w-0 truncate text-caption text-cv-text-tertiary">
            {result.example ? "Example for: " : "Prompts for: "}
            <span className="font-medium text-cv-text-secondary">{result.idea}</span>
            <span className="text-cv-text-tertiary"> · {TARGET_BY_ID[result.target].label}</span>
          </p>
          <Button variant="secondary" size="sm" icon={copiedAll ? <Check /> : <Copy />} onClick={() => void copyAll()} disabled={loading}>
            {copiedAll ? "Copied" : "Copy all"}
          </Button>
        </div>
        {error ? (
          <div className="p-5 sm:p-6">
            <Alert tone="warning" title="No prompts this time">
              {error}
            </Alert>
          </div>
        ) : null}
        <div aria-live="polite">
          {loading ? (
            <LoadingPrompts />
          ) : (
            <ol className="flex flex-col gap-4 p-5 sm:p-6">
              {result.prompts.map((p, i) => (
                <PromptCard
                  key={`${i}-${p.angle}`}
                  prompt={p}
                  index={i}
                  target={result.target}
                  onUse={() => trackGoal("tool_cta_click", { tool: "video_prompt_generator", placement: "prompt_card" })}
                />
              ))}
            </ol>
          )}
        </div>
        {result.example ? null : (
          <p className="mt-auto border-t border-cv-border px-5 py-3 text-caption text-cv-text-tertiary sm:px-6">
            Written by AI. Every model reads prompts a little differently, so run one, then adjust a single part at a time.
          </p>
        )}
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "video_prompt_generator", placement: "footer" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Run the prompt without switching apps.</p>
          <p className="mt-1 text-body text-cv-text-secondary">{`CreatVid's AI Clip runs ${CLIP_MODEL_NAMES} from one credit balance, with sound, up to ${AI_CLIP_MAX_SECONDS} seconds.`}</p>
        </div>
        <ModeGenerateButton href={`${CLIP_PATH}?prompt=${encodeURIComponent(result.prompts[0]?.prompt ?? "")}`} size="md">
          Make it a clip
        </ModeGenerateButton>
      </div>
    </div>
  );
}

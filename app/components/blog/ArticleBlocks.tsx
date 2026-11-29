import { RedditPostCard } from "../tools/reddit-post/RedditPostCard";
import { HookPreview } from "../tools/hooks/HookPreview";
import { ScriptPreview } from "../tools/script/ScriptPreview";
import { ChannelIdeasPreview } from "../tools/channel-ideas/ChannelIdeasPreview";
import { CalculatorPreview } from "../tools/shorts-money/CalculatorPreview";
import { TikTokCalculatorPreview } from "../tools/tiktok-money/TikTokCalculatorPreview";
import { DEFAULT_POST } from "../tools/reddit-post/presets";
import { ChatScreen } from "../tools/fake-text/ChatScreen";
import { DEFAULT_CHAT } from "../tools/fake-text/presets";
import { TitlePreview } from "../tools/titles/TitlePreview";
import { WordsToMinutesPreview } from "../tools/words-to-minutes/WordsToMinutesPreview";
import { BedtimeStoryPreview } from "../tools/bedtime-story/BedtimeStoryPreview";
import { HashtagPreview } from "../tools/hashtags/HashtagPreview";
import { VideoIdeasPreview } from "../tools/video-ideas/VideoIdeasPreview";
import { CaptionPreview } from "../tools/captions/CaptionPreview";
import { EngagementRatePreview } from "../tools/engagement-rate/EngagementRatePreview";
import { RetentionPreview } from "../tools/retention/RetentionPreview";
import { SafeZonePreview } from "../tools/safe-zone/SafeZonePreview";
import { ThumbnailPreview } from "../tools/thumbnail/ThumbnailPreview";
import { DescriptionPreview } from "../tools/descriptions/DescriptionPreview";
import { BioPreview } from "../tools/bios/BioPreview";
import { WyrPreview } from "../tools/would-you-rather/WyrPreview";
import { VideoPromptPreview } from "../tools/video-prompts/VideoPromptPreview";
import { AspectRatioPreview } from "../tools/aspect-ratio/AspectRatioPreview";
import { buttonClasses } from "../ui/Button";
import { getTool, toolPath } from "@/lib/content/tools";
import { cn } from "@/lib/utils";
import { AlertTriangle, ArrowRight, Check, Info, Lightbulb } from "lucide-react";
import Link from "next/link";

// Building blocks available inside MDX posts (registered in mdx-components.tsx).
// All server components; anything animated is CSS, paused off screen.

/* ── Callout ─────────────────────────────────────────────────────────── */

const CALLOUT = {
  tip: { Icon: Lightbulb, label: "Tip", tone: "text-cv-success", ring: "border-cv-success/25 bg-cv-success/6" },
  note: { Icon: Info, label: "Note", tone: "text-cv-info", ring: "border-cv-info/25 bg-cv-info/6" },
  warning: { Icon: AlertTriangle, label: "Heads up", tone: "text-cv-warning", ring: "border-cv-warning/25 bg-cv-warning/6" },
} as const;

export function Callout({
  type = "tip",
  title,
  children,
}: {
  type?: keyof typeof CALLOUT;
  title?: string;
  children: React.ReactNode;
}): React.ReactElement {
  const c = CALLOUT[type];
  return (
    <aside className={cn("flex gap-4 rounded-lg border p-5", c.ring)}>
      <c.Icon className={cn("mt-1 size-5 shrink-0", c.tone)} strokeWidth={1.75} aria-hidden />
      <div className="min-w-0 [&>*+*]:mt-2">
        <p className="font-semibold text-cv-text-primary">{title ?? c.label}</p>
        {children}
      </div>
    </aside>
  );
}

/* ── Key takeaways (top of post) ─────────────────────────────────────── */

export function KeyTakeaways({ items }: { items: string[] }): React.ReactElement {
  return (
    <aside aria-label="Key takeaways" className="rounded-lg border border-cv-border bg-cv-bg-surface p-6">
      <p className="text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">The short version</p>
      <ul className="mt-4 flex flex-col gap-3" style={{ listStyle: "none", padding: 0 }}>
        {items.map((t) => (
          <li key={t} className="flex gap-3" style={{ padding: 0, margin: 0 }}>
            <span className="mt-1.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-cv-border-strong bg-cv-bg-elevated">
              <Check className="size-3 text-cv-text-primary" strokeWidth={2.5} aria-hidden />
            </span>
            <span className="text-cv-text-primary">{t}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/* ── Steps: a real sequence, so numbered ─────────────────────────────── */

export function Steps({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <ol className="relative flex flex-col gap-6" style={{ listStyle: "none", padding: 0 }}>
      <span className="absolute bottom-4 left-4 top-4 w-px bg-cv-border-strong" aria-hidden />
      {children}
    </ol>
  );
}

export function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }): React.ReactElement {
  return (
    <li className="relative flex gap-5" style={{ padding: 0, margin: 0 }}>
      <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full border border-cv-border-strong bg-cv-bg-elevated font-mono text-label font-bold text-cv-text-primary">
        {n}
      </span>
      <div className="min-w-0 pt-0.5 [&>*+*]:mt-2">
        <p className="font-semibold text-cv-text-primary">{title}</p>
        {children}
      </div>
    </li>
  );
}

/* ── Figure: screenshot or still with caption ────────────────────────── */

export function Figure({
  src,
  alt,
  caption,
  width,
  height,
}: {
  src: string;
  alt: string;
  caption?: string;
  width: number;
  height: number;
}): React.ReactElement {
  return (
    <figure>
      {/* eslint-disable-next-line @next/next/no-img-element -- static asset with explicit size */}
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        className="h-auto w-full rounded-lg border border-cv-border bg-cv-bg-card"
      />
      {caption ? <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">{caption}</figcaption> : null}
    </figure>
  );
}

/* ── Memes: original, text + emoji (no third-party templates) ────────── */

type Panel = { caption: string; emoji: string };

/** Two-panel "nope / yep" reaction meme. */
export function Meme({ no, yes, alt }: { no: Panel; yes: Panel; alt: string }): React.ReactElement {
  const rows = [
    { ...no, verdict: "Nope", tone: "text-cv-danger" },
    { ...yes, verdict: "Yep", tone: "text-cv-success" },
  ];
  return (
    <figure role="img" aria-label={alt} className="mx-auto max-w-[520px] overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-surface">
      {rows.map((r, i) => (
        <div key={r.verdict} className={cn("grid grid-cols-[112px_minmax(0,1fr)] sm:grid-cols-[140px_minmax(0,1fr)]", i === 0 && "border-b border-cv-border")}>
          <div className="flex flex-col items-center justify-center gap-1 border-r border-cv-border bg-cv-bg-elevated py-5">
            <span className="text-5xl leading-none" aria-hidden>
              {r.emoji}
            </span>
            <span className={cn("text-caption font-semibold uppercase tracking-[0.06em]", r.tone)}>{r.verdict}</span>
          </div>
          <p className="flex items-center px-5 py-5 font-display text-lg font-bold leading-snug text-cv-text-primary [text-wrap:balance]">
            {r.caption}
          </p>
        </div>
      ))}
    </figure>
  );
}

/** "Nobody: / Me:" style text meme. */
export function TextMeme({ lines, alt }: { lines: { who: string; says: string }[]; alt: string }): React.ReactElement {
  return (
    <figure role="img" aria-label={alt} className="mx-auto max-w-[520px] rounded-lg border border-cv-border-strong bg-cv-bg-surface p-6">
      <dl className="flex flex-col gap-3">
        {lines.map((l) => (
          <div key={l.who + l.says} className="flex gap-3">
            <dt className="shrink-0 font-semibold text-cv-text-primary">{l.who}:</dt>
            <dd className="text-cv-text-secondary">{l.says}</dd>
          </div>
        ))}
      </dl>
    </figure>
  );
}

/* ── Tool embed: live card preview + link to the tool ───────────────── */

/** Preview art and button label per tool. */
const EMBEDS: Record<string, { preview: React.ReactNode; action: string }> = {
  "aspect-ratio-calculator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <AspectRatioPreview />
      </div>
    ),
    action: "Work out my crop",
  },
  "ai-video-prompt-generator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <VideoPromptPreview />
      </div>
    ),
    action: "Write my prompts",
  },
  "reddit-post-generator": {
    preview: (
      <div className="cv-checker flex justify-center px-4 py-8 sm:px-8">
        <RedditPostCard post={DEFAULT_POST} width={480} />
      </div>
    ),
    action: "Open the generator",
  },
  "youtube-shorts-money-calculator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <CalculatorPreview />
      </div>
    ),
    action: "Open the calculator",
  },
  "tiktok-money-calculator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <TikTokCalculatorPreview />
      </div>
    ),
    action: "Open the calculator",
  },
  "safe-zone-checker": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <SafeZonePreview />
      </div>
    ),
    action: "Check my video",
  },
  "youtube-thumbnail-preview": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <ThumbnailPreview />
      </div>
    ),
    action: "Preview my thumbnail",
  },
  "retention-calculator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <RetentionPreview />
      </div>
    ),
    action: "Find my drop",
  },
  "engagement-rate-calculator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <EngagementRatePreview />
      </div>
    ),
    action: "Check my video",
  },
  "words-to-minutes-calculator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <WordsToMinutesPreview />
      </div>
    ),
    action: "Time my script",
  },
  "bedtime-story-generator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <BedtimeStoryPreview />
      </div>
    ),
    action: "Write a story",
  },
  "hook-generator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <HookPreview />
      </div>
    ),
    action: "Write my hooks",
  },
  "youtube-shorts-script-generator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <ScriptPreview />
      </div>
    ),
    action: "Write my script",
  },
  "faceless-channel-ideas": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <ChannelIdeasPreview />
      </div>
    ),
    action: "Find my channel",
  },
  "youtube-shorts-title-generator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <TitlePreview />
      </div>
    ),
    action: "Write my titles",
  },
  "hashtag-generator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <HashtagPreview />
      </div>
    ),
    action: "Get my hashtags",
  },
  "video-ideas-generator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <VideoIdeasPreview />
      </div>
    ),
    action: "Get my ideas",
  },
  "youtube-description-generator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <DescriptionPreview />
      </div>
    ),
    action: "Write my description",
  },
  "would-you-rather-generator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <WyrPreview />
      </div>
    ),
    action: "Make questions",
  },
  "bio-generator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <BioPreview />
      </div>
    ),
    action: "Write my bio",
  },
  "caption-generator": {
    preview: (
      <div className="flex justify-center bg-cv-bg-elevated px-4 py-8 sm:px-8">
        <CaptionPreview />
      </div>
    ),
    action: "Write my captions",
  },
  "fake-text-message-generator": {
    preview: (
      <div className="cv-checker flex justify-center px-4 py-8 sm:px-8" aria-hidden>
        <div className="w-[360px] max-w-full">
          <ChatScreen data={DEFAULT_CHAT} mode="bubbles" upTo={6} typing={false} />
        </div>
      </div>
    ),
    action: "Make a chat",
  },
};

export function ToolEmbed({ slug }: { slug: string }): React.ReactElement {
  const tool = getTool(slug);
  const embed = EMBEDS[slug];
  return (
    <aside className="overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface">
      {embed?.preview}
      <div className="flex flex-col gap-4 border-t border-cv-border p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="min-w-0 flex-1">
          <p className="text-caption font-medium text-cv-text-tertiary">Free tool · no sign-up</p>
          <p className="mt-1 font-semibold text-cv-text-primary">{tool.name}</p>
          <p className="mt-1 text-body text-cv-text-secondary">{tool.summary}</p>
        </div>
        <Link href={toolPath(slug)} data-plain className={buttonClasses({ variant: "primary", size: "md" })}>
          {embed?.action ?? "Open the tool"}
          <ArrowRight aria-hidden />
        </Link>
      </div>
    </aside>
  );
}

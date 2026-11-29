import { SpotlightLayer } from "../landing/SpotlightLayer";
import { Badge } from "../ui/Badge";
import { RedditPostCard } from "./reddit-post/RedditPostCard";
import { HookPreview } from "./hooks/HookPreview";
import { ScriptPreview } from "./script/ScriptPreview";
import { ChannelIdeasPreview } from "./channel-ideas/ChannelIdeasPreview";
import { CalculatorPreview } from "./shorts-money/CalculatorPreview";
import { TikTokCalculatorPreview } from "./tiktok-money/TikTokCalculatorPreview";
import { ChatScreen } from "./fake-text/ChatScreen";
import { DEFAULT_CHAT } from "./fake-text/presets";
import { TitlePreview } from "./titles/TitlePreview";
import { WordsToMinutesPreview } from "./words-to-minutes/WordsToMinutesPreview";
import { BedtimeStoryPreview } from "./bedtime-story/BedtimeStoryPreview";
import { HashtagPreview } from "./hashtags/HashtagPreview";
import { VideoIdeasPreview } from "./video-ideas/VideoIdeasPreview";
import { CaptionPreview } from "./captions/CaptionPreview";
import { EngagementRatePreview } from "./engagement-rate/EngagementRatePreview";
import { RetentionPreview } from "./retention/RetentionPreview";
import { DescriptionPreview } from "./descriptions/DescriptionPreview";
import { BioPreview } from "./bios/BioPreview";
import { SafeZonePreview } from "./safe-zone/SafeZonePreview";
import { AspectRatioPreview } from "./aspect-ratio/AspectRatioPreview";
import { ThumbnailPreview } from "./thumbnail/ThumbnailPreview";
import { WyrPreview } from "./would-you-rather/WyrPreview";
import { VideoPromptPreview } from "./video-prompts/VideoPromptPreview";
import { DEFAULT_POST } from "./reddit-post/presets";
import { toolPath, type ToolEntry } from "@/lib/content/tools";
import { Activity, AlignLeft, ArrowUpRight, BookOpen, Calculator, CirclePlay, Clapperboard, FileText, Frame, Hash, Heading, ImageIcon, Lightbulb, MessageSquareText, MessagesSquare, Moon, Ratio, Split, TextQuote, Timer, UserRound, WandSparkles, Zap } from "lucide-react";
import Link from "next/link";

const ICONS = {
  reddit: MessagesSquare,
  script: FileText,
  hook: Zap,
  calculator: Calculator,
  message: MessageSquareText,
  idea: Lightbulb,
  title: Heading,
  timer: Timer,
  moon: Moon,
  hash: Hash,
  film: Clapperboard,
  caption: TextQuote,
  pulse: Activity,
  align: AlignLeft,
  user: UserRound,
  frame: Frame,
  image: ImageIcon,
  split: Split,
  play: CirclePlay,
  book: BookOpen,
  wand: WandSparkles,
  ratio: Ratio,
} as const;

export function ToolIcon({ icon }: { icon: ToolEntry["icon"] }): React.ReactElement {
  const Icon = ICONS[icon];
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-cv-border-strong bg-cv-bg-elevated">
      <Icon className="size-5 text-cv-text-primary" strokeWidth={1.75} aria-hidden />
    </span>
  );
}

/** Preview art per live tool, shown on its index card. */
function ToolPreview({ tool }: { tool: ToolEntry }): React.ReactElement | null {
  if (tool.slug === "reddit-post-generator") {
    return (
      <div className="cv-checker flex h-full items-center justify-center overflow-hidden p-6 sm:p-10">
        <div className="w-full max-w-[460px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <RedditPostCard post={DEFAULT_POST} width={460} />
        </div>
      </div>
    );
  }
  if (tool.slug === "youtube-shorts-money-calculator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[400px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <CalculatorPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "tiktok-money-calculator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[400px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <TikTokCalculatorPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "safe-zone-checker") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[400px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <SafeZonePreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "aspect-ratio-calculator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[400px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <AspectRatioPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "ai-video-prompt-generator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[460px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <VideoPromptPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "youtube-thumbnail-preview") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[420px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <ThumbnailPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "retention-calculator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[400px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <RetentionPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "engagement-rate-calculator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[400px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <EngagementRatePreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "words-to-minutes-calculator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[420px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <WordsToMinutesPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "bedtime-story-generator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[420px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <BedtimeStoryPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "hook-generator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[420px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <HookPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "youtube-shorts-script-generator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[420px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <ScriptPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "faceless-channel-ideas") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[420px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <ChannelIdeasPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "youtube-shorts-title-generator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[420px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <TitlePreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "youtube-description-generator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[420px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <DescriptionPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "would-you-rather-generator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="flex w-full max-w-[440px] justify-center transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <WyrPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "bio-generator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[420px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <BioPreview />
        </div>
      </div>
    );
  }
  if (tool.slug === "hashtag-generator" || tool.slug === "video-ideas-generator" || tool.slug === "caption-generator") {
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10">
        <div className="w-full max-w-[420px] transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          {tool.slug === "hashtag-generator" ? <HashtagPreview /> : tool.slug === "caption-generator" ? <CaptionPreview /> : <VideoIdeasPreview />}
        </div>
      </div>
    );
  }
  if (tool.slug === "fake-text-message-generator") {
    // Bubbles only, at a fixed size: the full screen is too tall for the card.
    return (
      <div className="flex h-full items-center justify-center overflow-hidden bg-cv-bg-elevated p-6 sm:p-10" aria-hidden>
        <div className="w-[360px] max-w-full origin-center scale-90 transition-transform duration-slow ease-cv group-hover:-translate-y-1 motion-reduce:transition-none">
          <ChatScreen data={{ ...DEFAULT_CHAT, theme: "dark" }} mode="bubbles" upTo={6} typing={false} />
        </div>
      </div>
    );
  }
  return null;
}

/** Wide card for a live tool on /tools. */
export function FeaturedToolCard({ tool }: { tool: ToolEntry }): React.ReactElement {
  return (
    <article className="group relative grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border bg-cv-bg-surface transition-colors duration-slow ease-cv hover:border-cv-border-strong md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <SpotlightLayer />
      <div className="relative flex flex-col p-6 sm:p-8 lg:p-10">
        <div className="flex items-center gap-3">
          <ToolIcon icon={tool.icon} />
          <Badge tone="success">Live</Badge>
        </div>
        <p className="mt-6 text-caption text-cv-text-tertiary">{tool.category}</p>
        <h3 className="mt-1 font-display text-[clamp(1.5rem,1.5vw+1rem,2.25rem)] font-bold leading-[1.15] tracking-tight text-cv-text-primary">
          <Link href={toolPath(tool.slug)} className="after:absolute after:inset-0 focus-visible:outline-none">
            {tool.name}
          </Link>
        </h3>
        <p className="mt-3 max-w-[420px] text-body-lg text-cv-text-secondary [text-wrap:pretty]">{tool.summary}</p>
        <ul className="mt-6 flex flex-wrap gap-2 text-caption text-cv-text-secondary">
          {["Free", "No sign-up", tool.runsOnServer ? "Written by AI" : "Runs in your browser"].map((t) => (
            <li key={t} className="rounded-full border border-cv-border px-2.5 py-1">
              {t}
            </li>
          ))}
        </ul>
        <span className="mt-auto inline-flex items-center gap-1.5 pt-8 text-label font-semibold text-cv-text-primary">
          Open tool
          <ArrowUpRight className="size-4 transition-transform duration-base ease-cv group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
      <div className="relative min-h-[260px] border-t border-cv-border md:border-l md:border-t-0">
        <ToolPreview tool={tool} />
      </div>
    </article>
  );
}

/** Compact card for the category grids on /tools: icon, name, one line, tags. */
export function ToolCard({ tool }: { tool: ToolEntry }): React.ReactElement {
  // Phones: a compact row (icon beside the text, two-line summary). sm and up: a grid card.
  return (
    <article className="group relative flex h-full gap-4 overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface p-4 transition-colors duration-slow ease-cv hover:border-cv-gold-muted sm:flex-col sm:gap-0 sm:p-6">
      <SpotlightLayer />
      <div className="relative flex items-start justify-between gap-3">
        <ToolIcon icon={tool.icon} />
        <ArrowUpRight
          className="hidden size-4 text-cv-text-tertiary transition-[transform,color] duration-base ease-cv group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-cv-accent sm:block"
          aria-hidden
        />
      </div>
      <div className="relative flex min-w-0 flex-1 flex-col">
        <h3 className="text-title font-semibold leading-snug text-cv-text-primary sm:mt-5">
          <Link href={toolPath(tool.slug)} className="after:absolute after:inset-0 focus-visible:outline-none">
            {tool.name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-body text-cv-text-secondary [text-wrap:pretty] sm:mt-2 sm:line-clamp-none">{tool.summary}</p>
        <p className="mt-auto hidden pt-5 text-caption text-cv-text-tertiary sm:block">
          Free · No sign-up · {tool.runsOnServer ? "Written by AI" : "Runs in your browser"}
        </p>
      </div>
    </article>
  );
}

/** Compact row for a tool that isn't live yet. Not a link. */
export function UpcomingToolRow({ tool }: { tool: ToolEntry }): React.ReactElement {
  return (
    <li className="flex items-start gap-4 p-5">
      <ToolIcon icon={tool.icon} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-title font-semibold text-cv-text-primary">{tool.name}</h3>
          <Badge tone="idle" dot={false}>
            Soon
          </Badge>
        </div>
        <p className="mt-1 text-body text-cv-text-secondary">{tool.summary}</p>
      </div>
    </li>
  );
}

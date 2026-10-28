import { DEMO_THUMB, YT_BADGE, YT_THEME, type MockTheme } from "@/lib/tools/youtube-mock";
import { cn } from "@/lib/utils";
import { Heart } from "lucide-react";

// Plain look-alikes of where a YouTube thumbnail appears: Home, Search, the
// Up next column, the phone feed and the Shorts shelf. Each is drawn at its
// approximate real width (lib/content/thumbnails.ts SURFACES) so the preview
// shows the image as small as viewers really see it. No YouTube logos or
// icons, only the layout and the page colors. Shared by the tool, its card
// preview and the blog post.

export type ThumbSource = { kind: "image"; url: string; alt: string } | { kind: "demo" };
export type ThumbLook = { blur?: boolean; gray?: boolean };
export type CardText = { title: string; channel: string; meta: string; duration: string | null };

export const DEMO_TEXT: CardText = {
  title: "Why an octopus has three hearts (and blue blood)",
  channel: "Deep Facts",
  meta: "48K views · 2 days ago",
  duration: "8:42",
};

const lookStyle = (look?: ThumbLook): React.CSSProperties | undefined =>
  look?.blur || look?.gray ? { filter: [look.blur ? "blur(2px)" : "", look.gray ? "grayscale(1)" : ""].join(" ").trim() } : undefined;

/** The sample thumbnail, drawn in CSS so it scales to any size. */
export function DemoThumb({ vertical = false }: { vertical?: boolean }): React.ReactElement {
  return (
    <div
      className="absolute inset-0 flex items-center overflow-hidden [container-type:size]"
      style={{ background: `radial-gradient(ellipse 60% 70% at ${vertical ? "50% 30%" : "72% 50%"}, ${DEMO_THUMB.glow}, transparent 70%), linear-gradient(135deg, ${DEMO_THUMB.from}, ${DEMO_THUMB.to})` }}
      aria-hidden
    >
      <div className={cn("flex size-full", vertical ? "flex-col items-center justify-center gap-[4cqh]" : "items-center justify-between gap-[3cqw] px-[7cqw]")}>
        <div className={cn("flex flex-col font-display font-bold leading-[0.82] tracking-tight", vertical ? "items-center" : "items-start")}>
          <span style={{ color: DEMO_THUMB.number, fontSize: vertical ? "40cqw" : "48cqh" }}>3</span>
          <span style={{ color: DEMO_THUMB.word, fontSize: vertical ? "17cqw" : "22cqh" }}>HEARTS</span>
        </div>
        {/* One big heart, clear of the length badge's corner. */}
        <Heart fill={DEMO_THUMB.heart} stroke="none" className="shrink-0" style={{ width: vertical ? "44cqw" : "52cqh", height: vertical ? "44cqw" : "52cqh" }} />
      </div>
    </div>
  );
}

/** One thumbnail with its duration badge, at the width of its container. */
export function Thumb({
  src,
  vertical = false,
  duration,
  look,
  radius = "rounded-lg",
}: {
  src: ThumbSource;
  vertical?: boolean;
  duration?: string | null;
  look?: ThumbLook;
  radius?: string;
}): React.ReactElement {
  return (
    <div className={cn("relative w-full overflow-hidden", vertical ? "aspect-[9/16]" : "aspect-video", radius)} style={{ background: "var(--yt-skeleton)" }}>
      <div className="absolute inset-0" style={lookStyle(look)}>
        {src.kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL, never optimized
          <img src={src.url} alt={src.alt} className={cn("absolute inset-0 size-full", vertical ? "object-cover" : "object-contain")} draggable={false} />
        ) : (
          <DemoThumb vertical={vertical} />
        )}
      </div>
      {duration && !vertical ? (
        <span className="absolute bottom-1 right-1 rounded-xs px-1 py-px text-caption font-medium tabular-nums leading-4" style={YT_BADGE}>
          {duration}
        </span>
      ) : null}
    </div>
  );
}

/** Root of every mock: YouTube's page color and text colors for the theme. */
export function MockPage({ theme, className, children }: { theme: MockTheme; className?: string; children: React.ReactNode }): React.ReactElement {
  return (
    <div className={cn("text-[color:var(--yt-text)]", className)} style={{ ...YT_THEME[theme], background: "var(--yt-bg)" }}>
      {children}
    </div>
  );
}

function Avatar({ size = "size-9" }: { size?: string }): React.ReactElement {
  return <span className={cn("shrink-0 rounded-full", size)} style={{ background: "var(--yt-chip)" }} aria-hidden />;
}

function Lines({ rows, className }: { rows: string[]; className?: string }): React.ReactElement {
  return (
    <div className={cn("flex flex-col gap-1.5", className)} aria-hidden>
      {rows.map((w, i) => (
        <span key={i} className="h-2.5 rounded-full" style={{ width: w, background: "var(--yt-skeleton)" }} />
      ))}
    </div>
  );
}

const clamp2 = "line-clamp-2 [overflow-wrap:anywhere]";

/** Home grid card. */
export function HomeCard({ src, text, look, width = 360 }: { src: ThumbSource; text: CardText; look?: ThumbLook; width?: number }): React.ReactElement {
  return (
    <div className="flex max-w-full shrink-0 flex-col gap-3" style={{ width }}>
      <Thumb src={src} duration={text.duration} look={look} radius="rounded-xl" />
      <div className="flex gap-3">
        <Avatar />
        <div className="flex min-w-0 flex-col gap-1">
          <p className={cn("text-body-lg font-semibold leading-snug", clamp2)}>{text.title}</p>
          <p className="text-label text-[color:var(--yt-text-2)]">{text.channel}</p>
          <p className="text-label text-[color:var(--yt-text-2)]">{text.meta}</p>
        </div>
      </div>
    </div>
  );
}

/** A grey stand-in for another video in the same feed. */
export function HomeSkeleton({ width = 360 }: { width?: number }): React.ReactElement {
  return (
    <div className="flex max-w-full shrink-0 flex-col gap-3" style={{ width }} aria-hidden>
      <span className="block aspect-video w-full rounded-xl" style={{ background: "var(--yt-skeleton)" }} />
      <div className="flex gap-3">
        <Avatar />
        <Lines rows={["92%", "64%", "40%"]} className="flex-1 pt-1" />
      </div>
    </div>
  );
}

/** Search result row: image left, text right. */
export function SearchRow({ src, text, look, width = 360 }: { src: ThumbSource; text: CardText; look?: ThumbLook; width?: number }): React.ReactElement {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:gap-4">
      <div className="max-w-full shrink-0" style={{ width }}>
        <Thumb src={src} duration={text.duration} look={look} radius="rounded-xl" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className={cn("text-body-lg font-medium leading-snug", clamp2)}>{text.title}</p>
        <p className="text-caption text-[color:var(--yt-text-2)]">{text.meta}</p>
        <p className="flex items-center gap-2 py-1 text-caption text-[color:var(--yt-text-2)]">
          <Avatar size="size-6" />
          {text.channel}
        </p>
        <Lines rows={["88%", "56%"]} />
      </div>
    </div>
  );
}

export function SearchSkeleton({ width = 360 }: { width?: number }): React.ReactElement {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:gap-4" aria-hidden>
      <span className="block aspect-video max-w-full shrink-0 rounded-xl" style={{ width, background: "var(--yt-skeleton)" }} />
      <Lines rows={["80%", "36%", "28%", "70%"]} className="flex-1 pt-1" />
    </div>
  );
}

/** The column beside the player: the smallest a thumbnail gets. */
export function UpNextRow({ src, text, look, width = 168 }: { src: ThumbSource; text: CardText; look?: ThumbLook; width?: number }): React.ReactElement {
  return (
    <div className="flex gap-2">
      <div className="shrink-0" style={{ width }}>
        <Thumb src={src} duration={text.duration} look={look} />
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <p className={cn("text-label font-semibold leading-snug", clamp2)}>{text.title}</p>
        <p className="text-caption text-[color:var(--yt-text-2)]">{text.channel}</p>
        <p className="text-caption text-[color:var(--yt-text-2)]">{text.meta}</p>
      </div>
    </div>
  );
}

export function UpNextSkeleton({ width = 168 }: { width?: number }): React.ReactElement {
  return (
    <div className="flex gap-2" aria-hidden>
      <span className="block aspect-video shrink-0 rounded-lg" style={{ width, background: "var(--yt-skeleton)" }} />
      <Lines rows={["90%", "70%", "45%"]} className="flex-1 pt-0.5" />
    </div>
  );
}

/** Phone Home feed: edge to edge. */
export function MobileCard({ src, text, look }: { src: ThumbSource; text: CardText; look?: ThumbLook }): React.ReactElement {
  return (
    <div className="flex flex-col gap-3">
      <Thumb src={src} duration={text.duration} look={look} radius="rounded-none" />
      <div className="flex gap-3 px-3">
        <Avatar />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className={cn("text-body font-medium leading-snug", clamp2)}>{text.title}</p>
          <p className="text-caption text-[color:var(--yt-text-2)]">
            {text.channel} · {text.meta}
          </p>
        </div>
      </div>
    </div>
  );
}

/** A Short on the Home page shelf or a channel's Shorts tab. */
export function ShortsTile({ src, text, look, width = 200 }: { src: ThumbSource; text: CardText; look?: ThumbLook; width?: number }): React.ReactElement {
  return (
    <div className="flex max-w-full shrink-0 flex-col gap-2" style={{ width }}>
      <Thumb src={src} vertical look={look} radius="rounded-xl" />
      <p className={cn("text-body font-medium leading-snug", clamp2)}>{text.title}</p>
      <p className="text-caption text-[color:var(--yt-text-2)]">{text.meta.split(" · ")[0]}</p>
    </div>
  );
}

export function ShortsSkeleton({ width = 200 }: { width?: number }): React.ReactElement {
  return (
    <div className="flex max-w-full shrink-0 flex-col gap-2" style={{ width }} aria-hidden>
      <span className="block aspect-[9/16] w-full rounded-xl" style={{ background: "var(--yt-skeleton)" }} />
      <Lines rows={["90%", "40%"]} />
    </div>
  );
}

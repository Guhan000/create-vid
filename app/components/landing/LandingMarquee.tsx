import { SHOWCASE_VIDEOS, type ShowcaseVideo } from "./thumbnails";
import { Eye, Play } from "lucide-react";

function MarqueeCard({
  v,
  progress,
}: {
  v: ShowcaseVideo;
  progress: number;
}): React.ReactElement {
  return (
    <div className="w-[240px] flex-none sm:w-[272px] lg:w-[296px]">
      <div
        className="group relative flex aspect-[9/16] flex-col justify-end overflow-hidden rounded-[18px] border border-cv-border-strong p-[18px] shadow-[0_24px_60px_rgba(0,0,0,0.45)] transition-transform duration-300 ease-out hover:-translate-y-2 hover:border-cv-gold-muted motion-reduce:transition-none motion-reduce:hover:translate-y-0"
        style={{ background: v.grad }}
      >
        {/* legibility scrim behind the caption block */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] bg-gradient-to-t from-black/70 to-transparent"
          aria-hidden
        />
        <span className="absolute left-3.5 top-3.5 rounded-md border border-white/15 bg-black/45 px-2 py-1 font-mono text-[10px] font-semibold text-white">
          {v.plat}
        </span>
        <span className="absolute right-3.5 top-3.5 rounded-md border border-white/15 bg-black/45 px-2 py-1 font-mono text-[10px] font-semibold text-white/85">
          {v.dur}
        </span>
        <span
          className="absolute left-1/2 top-1/2 flex h-[52px] w-[52px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/[0.14] text-white backdrop-blur-[3px] transition duration-300 ease-out group-hover:scale-110 group-hover:bg-cv-accent group-hover:text-cv-accent-ink motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          aria-hidden
        >
          <Play className="h-4 w-4 translate-x-px" fill="currentColor" />
        </span>

        <div className="relative">
          <div className="font-[800] text-[17.5px] leading-[1.16] text-white [text-shadow:0_2px_8px_rgba(0,0,0,0.6)]">
            {v.c1} <span className="text-cv-accent">{v.c2}</span>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 overflow-hidden font-mono text-[10.5px] font-medium text-white/75">
            <Eye className="h-3 w-3 shrink-0" aria-hidden />
            <span className="shrink-0 whitespace-nowrap">{v.views} views</span>
            <span className="shrink-0 text-white/40">·</span>
            <span className="truncate">{v.title}</span>
          </div>
        </div>

        {/* faux playback scrubber */}
        <div className="relative mt-3 h-[3px] overflow-hidden rounded-full bg-white/20" aria-hidden>
          <div
            className="h-full rounded-full bg-cv-accent"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export function LandingMarquee(): React.ReactElement {
  return (
    <section
      id="showcase"
      className="scroll-mt-24 overflow-hidden pb-20 pt-4 sm:pt-4"
      aria-labelledby="showcase-heading"
    >

      <div className="cv-marquee-pausable relative">
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-[2] w-16 bg-gradient-to-r from-cv-bg-deep to-transparent sm:w-36"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-[2] w-16 bg-gradient-to-l from-cv-bg-deep to-transparent sm:w-36"
          aria-hidden
        />
        <div
          className="animate-cv-marquee flex w-max gap-6 px-6 py-3"
          style={{ "--cv-marquee-duration": "80s" } as React.CSSProperties}
        >
          {SHOWCASE_VIDEOS.map((v, i) => (
            <MarqueeCard key={v.title} v={v} progress={22 + ((i * 23) % 61)} />
          ))}
          {/* duplicate pass makes the -50% translate loop seamless */}
          <div aria-hidden className="contents">
            {SHOWCASE_VIDEOS.map((v, i) => (
              <MarqueeCard key={`${v.title}-dup`} v={v} progress={22 + ((i * 23) % 61)} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

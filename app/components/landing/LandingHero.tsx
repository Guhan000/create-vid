import {
  FacebookIcon,
  InstagramIcon,
  ThreadsIcon,
  TikTokIcon,
  XIcon,
  YouTubeIcon,
} from "../icons/BrandIcons";
import { LoginButton } from "../LoginButton";
import { HoverVideo } from "./HoverVideo";
import { SAMPLES, type Sample } from "./landing-samples";
import { cn } from "@/lib/utils";
import { ArrowRight } from "lucide-react";

const PLATFORMS = [
  { label: "TikTok", Icon: TikTokIcon, tint: "text-cv-channel-tiktok" },
  { label: "Instagram", Icon: InstagramIcon, tint: "text-cv-channel-instagram" },
  { label: "YouTube", Icon: YouTubeIcon, tint: "text-cv-channel-youtube" },
  { label: "Facebook", Icon: FacebookIcon, tint: "text-cv-channel-facebook" },
  { label: "Threads", Icon: ThreadsIcon, tint: "text-cv-text-primary" },
  { label: "X", Icon: XIcon, tint: "text-cv-text-primary" },
] as const;

/** Staggered load sequence for the hero - one orchestrated entrance (DESIGN.md §7). */
function enter(delay: number): React.CSSProperties {
  return { animationDelay: `${delay}s` };
}

/* ── Phone fan - the hero visual. Poster first, video on hover / tap. ── */

type FanPhone = {
  sample: Sample;
  mode: string;
  /** Badge text on narrow phones (<640px). */
  short: string;
  rot: number;
  y: number;
  /** Width from sm up; mobile uses one fixed width in a straight row. */
  w: string;
  center?: boolean;
};

// One per generator type (two for faceless), outer → centre → outer.
const FAN: readonly FanPhone[] = [
  { sample: SAMPLES.talking, mode: "Talking character", short: "Character", rot: -14, y: 46, w: "sm:w-[150px] lg:w-[172px]" },
  { sample: SAMPLES.stock, mode: "Faceless · Stock", short: "Stock", rot: -7, y: 14, w: "sm:w-[164px] lg:w-[190px]" },
  { sample: SAMPLES.facelessAi, mode: "Faceless · Full AI", short: "Faceless", rot: 0, y: 0, w: "sm:w-[190px] lg:w-[222px]", center: true },
  { sample: SAMPLES.avatar, mode: "Avatar", short: "Avatar", rot: 7, y: 14, w: "sm:w-[164px] lg:w-[190px]" },
  { sample: SAMPLES.gameplay, mode: "Gameplay", short: "Gameplay", rot: 14, y: 46, w: "sm:w-[150px] lg:w-[172px]" },
];

function HeroPhone({ phone }: { phone: FanPhone }): React.ReactElement {
  return (
    <HoverVideo
      sample={phone.sample}
      priority={phone.center}
      className={cn(
        "aspect-[9/16] w-full rounded-xl border",
        phone.center
          ? "border-cv-gold-muted shadow-[0_24px_60px_rgba(0,0,0,0.55),0_0_0_1px_var(--cv-gold-muted)]"
          : "border-white/12 shadow-lg",
      )}
    >
      <span className="pointer-events-none absolute left-2.5 top-2.5 z-1 max-w-[calc(100%-1.25rem)] truncate rounded-xs border border-white/15 bg-black/55 px-1.5 py-0.5 font-mono text-caption font-semibold text-white">
        <span className="sm:hidden">{phone.short}</span>
        <span className="hidden sm:inline">{phone.mode}</span>
      </span>
    </HoverVideo>
  );
}

/**
 * Mobile: a straight, swipeable row (snap). From sm up: the tilted fan.
 * The tilt lives in --fan-t so mobile can simply ignore it.
 */
function HeroFan(): React.ReactElement {
  return (
    <div
      id="showcase"
      className="cv-animate-fade-up relative -mx-4 mt-12 scroll-mt-24 sm:mx-auto sm:mt-16 sm:max-w-[1000px]"
      style={enter(0.4)}
      aria-label="Sample videos: faceless, avatar, gameplay and talking character"
    >
      {/* floor glow under the fan (gradient only - no filter cost) */}
      <div
        className="pointer-events-none absolute -bottom-10 left-1/2 hidden h-48 w-[80%] -translate-x-1/2 sm:block"
        style={{ background: "radial-gradient(ellipse at center, rgba(201,162,39,0.18), transparent 70%)" }}
        aria-hidden
      />
      <ul className="cv-scrollbar-none flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:snap-none sm:justify-center sm:gap-0 sm:overflow-visible sm:px-0 sm:pb-0">
        {FAN.map((f, i) => (
          <li
            key={f.mode}
            className={cn(
              "cv-fan-item relative w-[150px] flex-none snap-center sm:-mx-1.5 lg:mx-0",
              f.w,
              f.center ? "z-2" : "z-1",
            )}
            style={{ "--fan-t": `translateY(${f.y}px) rotate(${f.rot}deg)` } as React.CSSProperties}
          >
            <div
              className="cv-float-sm"
              style={{ animationDelay: `${i * 0.7}s`, animationDuration: `${5 + (i % 2)}s` }}
            >
              <HeroPhone phone={f} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 font-mono text-caption text-cv-text-tertiary sm:hidden">
        Swipe · tap a video to play
      </p>
    </div>
  );
}

/* ── Section ─────────────────────────────────────────────────────────── */

export function LandingHero(): React.ReactElement {
  return (
    <section
      className="relative overflow-hidden px-4 pb-16 pt-16 text-center sm:px-6 sm:pb-20 sm:pt-20 lg:px-10"
      aria-labelledby="hero-heading"
    >
      {/* faint grid, faded out toward the edges */}
      <div
        className="pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_30%,black,transparent)]"
        style={{
          backgroundImage:
            "linear-gradient(var(--cv-grid-line) 1px, transparent 1px), linear-gradient(90deg, var(--cv-grid-line) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
        }}
        aria-hidden
      />
      {/* soft gold aura */}
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[540px] w-[1000px] max-w-[120vw] -translate-x-1/2 opacity-85"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(201,162,39,0.30), transparent 66%)",
        }}
        aria-hidden
      />

      <div className="relative mx-auto max-w-[900px]">
        <a
          href="#features"
          className="cv-animate-fade-up group mb-6 inline-flex items-center gap-2 rounded-full border border-cv-border-strong bg-cv-bg-elevated py-1.5 pl-1.5 pr-3.5 text-caption text-cv-text-secondary transition-colors hover:border-cv-gold-muted hover:text-cv-text-primary"
          style={enter(0)}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cv-accent-wash px-2 py-0.5 font-semibold text-cv-accent">
            <span className="animate-cv-pulse h-1.5 w-1.5 rounded-full bg-cv-accent" />
            #1
          </span>
          AI Video Creation, From Prompt to Publish
          <ArrowRight className="h-3 w-3 transition-transform duration-base group-hover:translate-x-0.5" aria-hidden />
        </a>

        <h1
          id="hero-heading"
          className="cv-animate-fade-up font-display text-[clamp(2.35rem,7vw,4.25rem)] font-bold leading-[1.03] tracking-tight text-cv-text-primary"
          style={enter(0.08)}
        >
          Create <span className="text-cv-accent">Viral Videos</span> That
          <br />
          <span className="text-cv-accent">Make Money</span>
        </h1>

        <p
          className="cv-animate-fade-up mx-auto mt-5 max-w-[600px] text-lg leading-normal text-cv-text-secondary"
          style={enter(0.16)}
        >
          Script, visuals, AI voice, editing, and publishing - all in one platform. Create videos people watch, share, and monetize faster.
        </p>

        <div
          className="cv-animate-fade-up mt-8 flex justify-center"
          style={enter(0.24)}
        >
          <LoginButton className="h-11 w-auto gap-2 whitespace-nowrap rounded-md border-0 bg-cv-accent px-6 text-body font-semibold text-cv-accent-ink shadow-glow hover:brightness-[1.08] sm:h-12 sm:px-7 sm:text-body-lg md:w-auto dark:border-0 dark:hover:brightness-[1.08]">
            Create Video Now
            <ArrowRight className="h-4 w-4" aria-hidden />
          </LoginButton>
        </div>

        <div
          className="cv-animate-fade-up mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 sm:gap-x-3.5 text-caption font-medium text-cv-text-tertiary"
          style={enter(0.32)}
        >
          <span className="hidden sm:inline">Publish to</span>
          {PLATFORMS.map(({ label, Icon, tint }) => (
            <span key={label} className="inline-flex items-center gap-1 text-cv-text-secondary" title={label}>
              <Icon className={cn("size-4", tint)} />
              {/* icons only on phones so all six fit on one line */}
              <span className="sr-only sm:not-sr-only">{label}</span>
            </span>
          ))}
          <span className="hidden sm:inline">&amp; more</span>
        </div>
      </div>

      <HeroFan />
    </section>
  );
}

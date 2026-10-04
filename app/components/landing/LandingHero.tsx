import {
  FacebookIcon,
  InstagramIcon,
  ThreadsIcon,
  TikTokIcon,
  XIcon,
  YouTubeIcon,
} from "../icons/BrandIcons";
import { LoginButton } from "../LoginButton";
import { HeroFan } from "./HeroFan";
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

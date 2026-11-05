import { LoginButton } from "../LoginButton";
import { HeroCarousel } from "./HeroCarousel";
import { ArrowRight, Check } from "lucide-react";

/** Reassurance under the button. Keep these literally true (auto-post is live for YouTube and TikTok only). */
const TRUST = ["Auto-post to YouTube & TikTok", "Cancel anytime", "Every mode, one credit balance"] as const;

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

        <ul
          className="cv-animate-fade-up mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-label text-cv-text-secondary"
          style={enter(0.32)}
        >
          {TRUST.map((item) => (
            <li key={item} className="inline-flex items-center gap-1.5">
              <Check className="size-3.5 text-cv-accent" strokeWidth={2.5} aria-hidden />
              {item}
            </li>
          ))}
        </ul>
      </div>

      <HeroCarousel />
    </section>
  );
}

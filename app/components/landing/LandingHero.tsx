import { LoginButton } from "../LoginButton";
import { Reveal } from "./Reveal";
import { THUMB_GRADIENTS } from "./thumbnails";
import { ArrowRight, Play } from "lucide-react";

export function LandingHero(): React.ReactElement {
  return (
    <section
      className="relative overflow-hidden px-4 pb-6 pt-16 text-center sm:px-6 sm:pb-8 sm:pt-20 lg:px-10"
      aria-labelledby="hero-heading"
    >
      {/* soft gold aura */}
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[540px] w-[1000px] max-w-[120vw] -translate-x-1/2 opacity-85 blur-[34px]"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(201,162,39,0.30), transparent 66%)",
        }}
        aria-hidden
      />

      <div className="relative mx-auto max-w-[860px]">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cv-border-strong bg-cv-bg-elevated px-3.5 py-1.5 text-caption text-cv-text-secondary">
          <span className="animate-cv-pulse h-1.5 w-1.5 rounded-full bg-cv-accent" />
          New · AI Clips turns one recording into ten shorts
        </div>

        <h1
          id="hero-heading"
          className="font-display text-[clamp(2.35rem,7vw,3.9rem)] font-bold leading-[1.03] tracking-tight text-cv-text-primary"
        >
          Create <span className="text-cv-accent">Viral Videos</span> That
          <br />
          <span className="text-cv-accent">Make Money</span>
        </h1>

        <p className="mx-auto mt-5 max-w-[600px] text-lg leading-normal text-cv-text-secondary">
          Script, visuals, AI voice, editing, and publishing—all in one platform. Create faceless videos people watch, share, and monetize faster.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <LoginButton className="h-auto w-full gap-2 whitespace-nowrap rounded-md border-0 bg-cv-accent px-6 py-[13px] text-body-lg font-semibold text-cv-accent-ink hover:brightness-[1.08] sm:w-auto md:w-auto dark:border-0 dark:hover:brightness-[1.08]">
            Create Video Now
            <ArrowRight className="h-4 w-4" aria-hidden />
          </LoginButton>
        </div>

        <div className="mt-4 font-mono text-caption font-medium text-cv-text-tertiary">
          Publish on Tiktok, Instagram, Youtube, & more
        </div>
      </div>
    </section>
  );
}

export function LandingProductShot(): React.ReactElement {
  return (
    <section
      id="product"
      className="relative scroll-mt-24 overflow-hidden px-4 pb-24 pt-4 sm:px-6 lg:px-10"
      aria-labelledby="product-heading"
    >
      <Reveal className="mx-auto mb-10 max-w-[640px] text-center">
        <h2
          id="product-heading"
          className="mb-3 font-display text-[clamp(1.9rem,4.5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-cv-text-primary [text-wrap:balance]"
        >
          The whole studio on one screen
        </h2>
        <p className="text-base text-cv-text-secondary">
          Script, visuals, voice, format &mdash; one form and a Generate button.
          Everything above came out of this exact screen.
        </p>
      </Reveal>

      <Reveal delay={0.12} className="relative mx-auto max-w-[1080px] pb-6">
        <div className="overflow-hidden rounded-2xl border border-cv-border-strong bg-cv-bg-elevated text-left shadow-xl">
          {/* window bar */}
          <div className="flex items-center gap-2 border-b border-cv-border bg-cv-bg-deep px-4 py-3">
            <div className="flex gap-[7px]">
              {/* macOS window controls — fixed system colors */}
              <span className="size-[11px] rounded-full bg-[#ff5f57]" /> {/* design-tokens-ignore */}
              <span className="size-[11px] rounded-full bg-[#febc2e]" /> {/* design-tokens-ignore */}
              <span className="size-[11px] rounded-full bg-[#28c840]" /> {/* design-tokens-ignore */}
            </div>
            <div className="flex-1 text-center font-mono text-xs text-cv-text-tertiary">
              app.creatvid.com/new
            </div>
          </div>

          {/* mini create UI */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_320px]">
            <div className="p-6 sm:p-7">
              <div className="mb-5 flex gap-6 overflow-x-auto border-b border-cv-border text-body font-medium">
                <span className="-mb-px whitespace-nowrap border-b-2 border-cv-accent pb-3 text-cv-text-primary">
                  Faceless
                </span>
                <span className="whitespace-nowrap pb-3 text-cv-text-secondary">Gameplay</span>
                <span className="whitespace-nowrap pb-3 text-cv-text-secondary">Avatar</span>
                <span className="whitespace-nowrap pb-3 text-cv-text-secondary">Talking Character</span>
              </div>
              <div className="mb-2 text-label font-medium text-cv-text-primary">
                Brief <span className="text-cv-text-tertiary">*</span>
              </div>
              <div className="min-h-[78px] rounded-md border border-cv-border bg-cv-bg-deep px-4 py-3 text-body text-cv-text-primary">
                Why deep-sea creatures glow at night — fast-paced, science-curious
                TikTok audience, end with a question.
              </div>
              <div className="mb-2 mt-5 text-label font-medium text-cv-text-primary">
                Video type
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-lg border border-cv-border bg-cv-bg-card p-3">
                  <div className="text-caption font-semibold text-cv-text-primary">Stock</div>
                  <div className="mt-1 font-mono text-caption text-cv-text-tertiary">~10 cr</div>
                </div>
                <div className="rounded-lg border border-cv-gold-muted bg-cv-accent-wash p-3">
                  <div className="text-caption font-semibold text-cv-text-primary">Moving image</div>
                  <div className="mt-1 font-mono text-caption text-cv-accent">~24 cr</div>
                </div>
                <div className="rounded-lg border border-cv-border bg-cv-bg-card p-3">
                  <div className="text-caption font-semibold text-cv-text-primary">Full AI</div>
                  <div className="mt-1 font-mono text-caption text-cv-text-tertiary">~60 cr</div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <div className="mb-2 text-label font-medium text-cv-text-primary">
                    Aspect ratio
                  </div>
                  <div className="flex rounded-md border border-cv-border bg-cv-bg-deep p-[3px] text-label font-medium">
                    <span className="flex-1 rounded-sm bg-cv-bg-elevated py-1.5 text-center text-cv-text-primary shadow-[inset_0_0_0_1px_var(--cv-border-strong)]">
                      9:16
                    </span>
                    <span className="flex-1 py-1.5 text-center text-cv-text-secondary">16:9</span>
                    <span className="flex-1 py-1.5 text-center text-cv-text-secondary">1:1</span>
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-label font-medium text-cv-text-primary">
                    Duration
                  </div>
                  <div className="flex rounded-md border border-cv-border bg-cv-bg-deep p-[3px] text-label font-medium">
                    <span className="flex-1 py-1.5 text-center text-cv-text-secondary">30s</span>
                    <span className="flex-1 rounded-sm bg-cv-bg-elevated py-1.5 text-center text-cv-text-primary shadow-[inset_0_0_0_1px_var(--cv-border-strong)]">
                      60s
                    </span>
                    <span className="flex-1 py-1.5 text-center text-cv-text-secondary">90s</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-3 rounded-lg border border-cv-border bg-cv-bg-card p-3">
                <span className="flex size-8 flex-none items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep text-cv-text-secondary">
                  <Play className="h-3 w-3 translate-x-px" fill="currentColor" aria-hidden />
                </span>
                <div className="flex-1">
                  <div className="text-label font-semibold text-cv-text-primary">Adam</div>
                  <div className="font-mono text-caption text-cv-text-secondary">
                    Deep, narrative · American
                  </div>
                </div>
                <LoginButton className="h-8 w-auto rounded-md border border-cv-border-strong bg-cv-bg-elevated px-3 text-label font-semibold text-cv-text-primary transition hover:bg-cv-bg-card md:w-auto dark:border-cv-border-strong dark:hover:bg-cv-bg-card">
                  Change voice
                </LoginButton>
              </div>

              <LoginButton className="mt-5 h-12 w-full gap-2 rounded-md border-0 bg-cv-accent px-5 text-body-lg font-semibold text-cv-accent-ink hover:bg-cv-accent-hover md:w-full dark:border-0 dark:hover:bg-cv-accent-hover">
                Generate video <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </LoginButton>
            </div>

            {/* preview column */}
            <div className="border-t border-cv-border bg-cv-bg-deep p-[22px] md:border-l md:border-t-0">
              <div className="mb-3 flex items-baseline justify-between text-caption font-medium text-cv-text-tertiary">
                <span>Sample</span>
                <span className="font-mono">9:16</span>
              </div>
              <div className="relative mx-auto flex aspect-[9/16] max-h-[280px] max-w-[200px] flex-col justify-end overflow-hidden rounded-md p-4 md:mx-0 md:w-full md:max-w-none"
                style={{ background: THUMB_GRADIENTS[0] }}
              >
                <div className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/[0.14] text-white backdrop-blur-sm">
                  <Play className="h-3.5 w-3.5 translate-x-px" fill="currentColor" aria-hidden />
                </div>
                <div className="font-[800] leading-[1.15] text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.6)]">
                  WHY THE OCEAN <span className="text-cv-accent">GLOWS AT NIGHT</span>
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-2.5 rounded-lg border border-cv-border p-4 text-caption">
                <div className="flex justify-between">
                  <span className="text-cv-text-secondary">Resolution</span>
                  <span className="font-mono text-cv-text-primary">1080×1920</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-cv-text-secondary">Length</span>
                  <span className="font-mono text-cv-text-primary">60s · ~8 scenes</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-cv-text-secondary">Voice</span>
                  <span className="font-mono text-cv-text-primary">Adam</span>
                </div>
                <div className="my-0.5 h-px bg-cv-border" />
                <div className="flex justify-between font-semibold">
                  <span className="text-cv-text-primary">Total</span>
                  <span className="font-mono text-cv-accent">40 cr</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* floating chip */}
        <div className="animate-cv-float absolute -bottom-1 left-2 flex items-center gap-3 rounded-lg border border-cv-border-strong bg-cv-bg-card px-4 py-3 shadow-lg sm:-left-2.5 sm:-bottom-5">
          <span className="size-2 rounded-full bg-cv-success" />
          <div>
            <div className="text-label font-semibold text-cv-text-primary">Render complete</div>
            <div className="font-mono text-caption text-cv-text-tertiary">8 scenes · 62s · 1080p</div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

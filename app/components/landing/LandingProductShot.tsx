import { LoginButton } from "../LoginButton";
import { Reveal } from "./Reveal";
import { HoverVideo } from "./HoverVideo";
import { SAMPLES } from "./landing-samples";
import { SpotlightLayer } from "./SpotlightLayer";
import { ArrowRight, Play, Sparkles } from "lucide-react";

export function LandingProductShot(): React.ReactElement {
  return (
    <section
      id="product"
      className="relative scroll-mt-24 overflow-hidden px-4 pb-16 pt-4 sm:px-6 sm:pb-24 lg:px-10"
      aria-labelledby="product-heading"
    >
      <Reveal className="mx-auto mb-8 max-w-[640px] sm:mb-10 text-center">
        <p className="mb-3 font-mono text-caption font-medium tracking-[0.14em] text-cv-accent">
          INSIDE THE STUDIO
        </p>
        <h2
          id="product-heading"
          className="mb-3 font-display text-[clamp(1.9rem,4.5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-cv-text-primary [text-wrap:balance]"
        >
          The whole studio on one screen
        </h2>
        <p className="text-base text-cv-text-secondary">
          Script, visuals, voice, format - one form and a Generate button.
          Everything above came out of this exact screen.
        </p>
      </Reveal>

      <Reveal delay={0.12} className="relative mx-auto max-w-[1080px] pb-6">
        {/* soft gold glow behind the window */}
        <div
          className="pointer-events-none absolute -inset-x-10 -top-10 bottom-0"
          style={{ background: "radial-gradient(ellipse 60% 55% at 50% 45%, rgba(201,162,39,0.16), transparent 70%)" }}
          aria-hidden
        />
        <div className="group relative overflow-hidden rounded-2xl border border-cv-border-strong bg-cv-bg-elevated text-left shadow-xl">
          <SpotlightLayer />
          {/* window bar */}
          <div className="flex items-center gap-2 border-b border-cv-border bg-cv-bg-deep px-4 py-3">
            <div className="flex gap-[7px]">
              {/* macOS window controls - fixed system colors */}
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
            <div className="p-4 sm:p-7">
              <div className="mb-5 flex gap-4 overflow-x-auto border-b border-cv-border text-label font-medium sm:gap-6 sm:text-body">
                <span className="-mb-px whitespace-nowrap border-b-2 border-cv-accent pb-3 text-cv-text-primary">
                  Faceless
                </span>
                <span className="whitespace-nowrap pb-3 text-cv-text-secondary">Gameplay</span>
                <span className="whitespace-nowrap pb-3 text-cv-text-secondary">UGC</span>
                <span className="whitespace-nowrap pb-3 text-cv-text-secondary">
                  <span className="sm:hidden">3D</span>
                  <span className="hidden sm:inline">3D Character</span>
                </span>
                <span className="whitespace-nowrap pb-3 text-cv-text-secondary">AI Film</span>
                <span className="whitespace-nowrap pb-3 text-cv-text-secondary">AI Clip</span>
              </div>
              <div className="mb-2 text-label font-medium text-cv-text-primary">
                Brief <span className="text-cv-text-tertiary">*</span>
              </div>
              <div className="min-h-[64px] rounded-md border border-cv-border bg-cv-bg-deep px-3 py-2.5 text-label sm:min-h-[78px] sm:px-4 sm:py-3 sm:text-body text-cv-text-primary">
                Man reading the important note at home&apos;s doorstep in vintage style with camera movement.
              </div>
              <div className="mb-2 mt-5 text-label font-medium text-cv-text-primary">
                Video type
              </div>
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                <div className="rounded-lg border border-cv-border bg-cv-bg-card p-2.5 sm:p-3">
                  <div className="text-caption font-semibold text-cv-text-primary">Stock</div>
                  <div className="mt-1 font-mono text-caption text-cv-text-tertiary">~10 cr</div>
                </div>
                <div className="rounded-lg border border-cv-border bg-cv-bg-card p-2.5 sm:p-3">
                  <div className="text-caption font-semibold text-cv-text-primary">
                    Moving<span className="hidden sm:inline"> image</span>
                  </div>
                  <div className="mt-1 font-mono text-caption text-cv-text-tertiary">~24 cr</div>
                </div>
                <div className="relative rounded-lg border border-cv-gold-muted bg-cv-accent-wash p-2.5 sm:p-3">
                  <Sparkles className="absolute right-2.5 top-2.5 h-3 w-3 text-cv-accent" aria-hidden />
                  <div className="text-caption font-semibold text-cv-text-primary">AI Scenes</div>
                  <div className="mt-1 font-mono text-caption text-cv-accent">~60 cr</div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3.5">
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

              <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-cv-border bg-cv-bg-card p-2.5 sm:gap-3 sm:p-3">
                <span className="flex size-8 flex-none items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep text-cv-text-secondary">
                  <Play className="h-3 w-3 translate-x-px" fill="currentColor" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-label font-semibold text-cv-text-primary">Adam</div>
                  <div className="truncate font-mono text-caption text-cv-text-secondary">
                    Deep, narrative · American
                  </div>
                </div>
                <LoginButton className="h-8 w-auto rounded-md border border-cv-border-strong bg-cv-bg-elevated px-3 text-label font-semibold text-cv-text-primary transition hover:bg-cv-bg-card md:w-auto dark:border-cv-border-strong dark:hover:bg-cv-bg-card">
                  Change<span className="hidden sm:inline">&nbsp;voice</span>
                </LoginButton>
              </div>

              <LoginButton className="mt-5 h-11 w-full gap-2 sm:h-12 rounded-md border-0 bg-cv-accent px-5 text-body-lg font-semibold text-cv-accent-ink hover:bg-cv-accent-hover md:w-full dark:border-0 dark:hover:bg-cv-accent-hover">
                Generate video <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </LoginButton>
            </div>

            {/* preview column */}
            <div className="border-t border-cv-border bg-cv-bg-deep p-4 sm:p-[22px] md:border-l md:border-t-0">
              <div className="mb-3 flex items-baseline justify-between text-caption font-medium text-cv-text-tertiary">
                <span>Live preview</span>
                <span className="font-mono">9:16</span>
              </div>
              <HoverVideo
                sample={SAMPLES.facelessAi2}
                inViewAutoplay
                className="mx-auto aspect-[9/16] w-[150px] rounded-md sm:w-[176px] border border-cv-gold-muted shadow-[0_18px_44px_rgba(0,0,0,0.5)]"
              >
                <span className="pointer-events-none absolute left-2.5 top-2.5 z-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-xs border border-white/15 bg-black/55 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white sm:text-caption">
                  <span className="animate-cv-pulse size-1.5 rounded-full bg-cv-accent" />
                  Faceless · AI Scenes
                </span>
                {/* playback bar - decorative */}
                <span className="pointer-events-none absolute inset-x-3 bottom-3 z-1 h-[3px] overflow-hidden rounded-full bg-white/20" aria-hidden>
                  <span className="block h-full w-2/5 rounded-full bg-cv-accent" />
                </span>
              </HoverVideo>
              <div className="mt-4 flex flex-col gap-2.5 rounded-lg border border-cv-border p-3 text-caption sm:p-4">
                <div className="flex justify-between">
                  <span className="text-cv-text-secondary">Resolution</span>
                  <span className="font-mono text-cv-text-primary">1080×1920</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-cv-text-secondary">Length</span>
                  <span className="font-mono text-cv-text-primary">60s · ~8 scenes</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-cv-text-secondary">Style</span>
                  <span className="font-mono text-cv-text-primary">AI Scenes · Cinematic</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-cv-text-secondary">Voice</span>
                  <span className="font-mono text-cv-text-primary">Adam</span>
                </div>
                <div className="my-0.5 h-px bg-cv-border" />
                <div className="flex justify-between font-semibold">
                  <span className="text-cv-text-primary">Total</span>
                  <span className="font-mono text-cv-accent">60 cr</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

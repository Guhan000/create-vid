import { LoginButton } from "../LoginButton";
import { ArrowRight, Play } from "lucide-react";

export function LandingHero(): React.ReactElement {
  return (
    <section
      className="relative overflow-hidden px-4 pb-10 pt-16 text-center sm:px-6 sm:pt-20 lg:px-10"
      aria-labelledby="hero-heading"
    >
      {/* soft gold aura */}
      <div
        className="pointer-events-none absolute -top-36 left-1/2 h-[520px] w-[900px] max-w-[120vw] -translate-x-1/2 opacity-80 blur-[30px]"
        style={{
          background:
            "radial-gradient(ellipse at center, var(--cv-gold-glow), transparent 66%)",
        }}
        aria-hidden
      />

      <div className="relative mx-auto max-w-[860px]">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cv-border-strong bg-cv-bg-elevated px-3.5 py-1.5 text-[12.5px] text-cv-text-secondary">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cv-accent" />
          New · AI Clips turns one recording into ten shorts
        </div>

        <h1
          id="hero-heading"
          className="font-display text-[clamp(2.35rem,7vw,3.9rem)] font-bold leading-[1.03] tracking-tight text-cv-text-primary"
        >
          Type a topic.
          <br />
          Get a video ready to post.
        </h1>

        <p className="mx-auto mt-5 max-w-[600px] text-lg leading-normal text-cv-text-secondary">
          CreatVid writes the script, matches the visuals, narrates it in a real
          voice, and schedules the post. No camera, no editing, no timeline.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <LoginButton className="h-auto w-full gap-2 rounded-[11px] border-0 bg-cv-accent px-6 py-[13px] text-[15px] font-semibold text-cv-accent-ink hover:brightness-[1.08] sm:w-auto dark:border-0 dark:hover:brightness-[1.08]">
            Start creating free
            <ArrowRight className="h-4 w-4" aria-hidden />
          </LoginButton>
          <a
            href="#how-it-works"
            className="inline-flex h-[50px] w-full items-center justify-center gap-2.5 rounded-[11px] border border-cv-border-strong bg-cv-bg-elevated px-[22px] text-[15px] font-semibold text-cv-text-primary transition hover:bg-cv-bg-card sm:w-auto"
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full border border-cv-text-secondary">
              <Play className="h-2 w-2 translate-x-px" fill="currentColor" aria-hidden />
            </span>
            Watch 60s demo
          </a>
        </div>

        <div className="mt-4 font-mono text-[12.5px] font-medium text-cv-text-tertiary">
          120 free credits &nbsp;·&nbsp; no card &nbsp;·&nbsp; export in ~90s
        </div>
      </div>

      {/* product shot */}
      <div className="relative mx-auto mt-13 max-w-[1080px] pb-6 sm:mt-14">
        <div className="overflow-hidden rounded-[18px] border border-cv-border-strong bg-cv-bg-elevated text-left shadow-[0_40px_120px_rgba(0,0,0,0.6)]">
          {/* window bar */}
          <div className="flex items-center gap-2 border-b border-cv-border bg-cv-bg-deep px-4 py-3">
            <div className="flex gap-[7px]">
              <span className="h-[11px] w-[11px] rounded-full bg-[#ff5f57]" />
              <span className="h-[11px] w-[11px] rounded-full bg-[#febc2e]" />
              <span className="h-[11px] w-[11px] rounded-full bg-[#28c840]" />
            </div>
            <div className="flex-1 text-center font-mono text-xs text-cv-text-tertiary">
              app.creatvid.com/new
            </div>
          </div>

          {/* mini create UI */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_300px]">
            <div className="p-6 sm:p-7">
              <div className="mb-5 flex gap-5 overflow-x-auto border-b border-cv-border pb-3.5 text-sm">
                <span className="whitespace-nowrap border-b-2 border-cv-accent pb-3 font-semibold text-cv-accent">
                  Faceless
                </span>
                <span className="whitespace-nowrap text-cv-text-tertiary">Avatar</span>
                <span className="whitespace-nowrap text-cv-text-tertiary">Product Video</span>
                <span className="whitespace-nowrap text-cv-text-tertiary">AI Clips</span>
              </div>
              <div className="mb-2 text-xs font-semibold text-cv-text-primary">
                Script <span className="text-cv-accent">*</span>
              </div>
              <div className="min-h-[78px] rounded-[11px] border border-cv-border-strong bg-cv-bg-deep p-[15px] text-sm leading-normal text-cv-text-primary">
                Why deep-sea creatures glow at night — fast-paced, science-curious
                TikTok audience, end with a question.
              </div>
              <div className="mb-2.5 mt-5 font-mono text-[11px] font-semibold tracking-wider text-cv-text-secondary">
                VISUALS
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-[10px] border border-cv-border bg-cv-bg-card p-3">
                  <div className="text-[12.5px] font-semibold text-cv-text-primary">Stock</div>
                  <div className="mt-1 font-mono text-[10px] text-cv-text-tertiary">~10 cr</div>
                </div>
                <div className="rounded-[10px] border border-cv-accent bg-cv-gold-wash p-3">
                  <div className="text-[12.5px] font-semibold text-cv-text-primary">Moving image</div>
                  <div className="mt-1 font-mono text-[10px] text-cv-accent">~24 cr</div>
                </div>
                <div className="rounded-[10px] border border-cv-border bg-cv-bg-card p-3">
                  <div className="text-[12.5px] font-semibold text-cv-text-primary">Full AI</div>
                  <div className="mt-1 font-mono text-[10px] text-cv-text-tertiary">~60 cr</div>
                </div>
              </div>
              <div className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-[10px] bg-cv-accent px-3 py-3 text-sm font-semibold text-cv-accent-ink">
                Generate video <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </div>
            </div>

            {/* preview column */}
            <div className="border-t border-cv-border bg-cv-bg-deep p-[22px] md:border-l md:border-t-0">
              <div className="mb-3 font-mono text-[10px] font-semibold tracking-[0.14em] text-cv-text-tertiary">
                SAMPLE · 9:16
              </div>
              <div className="relative mx-auto flex aspect-[9/16] max-w-[200px] flex-col justify-end overflow-hidden rounded-[12px] p-4 md:max-w-none"
                style={{ background: "linear-gradient(160deg,#1a2740,#0a0f1c)" }}
              >
                <div className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/[0.14] text-white backdrop-blur-sm">
                  <Play className="h-3.5 w-3.5 translate-x-px" fill="currentColor" aria-hidden />
                </div>
                <div className="font-[800] leading-[1.15] text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.6)]">
                  WHY THE OCEAN <span className="text-cv-accent">GLOWS AT NIGHT</span>
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-cv-text-secondary">Resolution</span>
                  <span className="font-mono text-cv-text-primary">1080×1920</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-cv-text-secondary">Voice</span>
                  <span className="font-mono text-cv-text-primary">Adam</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-cv-text-secondary">Total</span>
                  <span className="font-mono text-cv-accent">40 cr</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* floating chip */}
        <div className="animate-cv-float absolute -bottom-1 left-2 flex items-center gap-3 rounded-[13px] border border-cv-border-strong bg-cv-bg-card px-4 py-3 shadow-[0_18px_50px_rgba(0,0,0,0.5)] sm:-left-2.5 sm:-bottom-5">
          <span className="h-[9px] w-[9px] rounded-full bg-[#28c840]" />
          <div>
            <div className="text-[13px] font-semibold text-cv-text-primary">Render complete</div>
            <div className="font-mono text-[11px] text-cv-text-tertiary">8 scenes · 62s · 1080p</div>
          </div>
        </div>
      </div>
    </section>
  );
}

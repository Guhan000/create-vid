import { LoginButton } from "../LoginButton";
import { Reveal } from "./Reveal";
import { ArrowRight, Check, Play } from "lucide-react";

/* ── Step vignettes — live miniatures of the real flow, not icons ────── */

function TopicVignette(): React.ReactElement {
  return (
    <div className="flex h-full flex-col justify-center gap-3 p-5" aria-hidden>
      <div className="rounded-[12px] border border-cv-border-strong bg-cv-bg-deep p-3.5">
        <div className="mb-2 font-mono text-[9.5px] font-semibold tracking-[0.14em] text-cv-text-tertiary">
          TOPIC
        </div>
        <div className="font-mono text-[11.5px] leading-relaxed text-cv-text-primary">
          <span
            className="animate-cv-typing"
            style={{ "--cv-type-w": "26ch" } as React.CSSProperties}
          >
            why deep-sea creatures glow
          </span>
          <span className="animate-cv-caret -mb-0.5 ml-0.5 inline-block h-3.5 w-[2px] bg-cv-accent align-middle" />
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {["Fast-paced", "Science-curious", "End with a question"].map((c) => (
          <span
            key={c}
            className="rounded-full border border-cv-border bg-cv-bg-deep px-2.5 py-1 text-[10.5px] font-semibold text-cv-text-secondary"
          >
            {c}
          </span>
        ))}
      </div>
    </div>
  );
}

function StyleVignette(): React.ReactElement {
  return (
    <div className="flex h-full flex-col justify-center gap-2.5 p-5" aria-hidden>
      <div className="grid grid-cols-3 gap-1.5">
        {[
          { name: "Stock", active: false },
          { name: "Moving", active: true },
          { name: "Full AI", active: false },
        ].map((s) => (
          <div
            key={s.name}
            className={
              s.active
                ? "rounded-[9px] border border-cv-accent bg-cv-gold-wash px-2 py-2 text-center"
                : "rounded-[9px] border border-cv-border bg-cv-bg-deep px-2 py-2 text-center"
            }
          >
            <span
              className={
                s.active
                  ? "text-[10.5px] font-bold text-cv-accent"
                  : "text-[10.5px] font-semibold text-cv-text-secondary"
              }
            >
              {s.name}
            </span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2.5 rounded-[10px] border border-cv-border bg-cv-bg-deep px-3 py-2">
        <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-cv-gold-wash text-cv-accent">
          <Play className="h-2 w-2 translate-x-px" fill="currentColor" />
        </span>
        <span className="text-[11px] font-semibold text-cv-text-primary">Adam</span>
        {/* live voice preview */}
        <span className="ml-auto flex h-4 items-center gap-[2.5px]">
          {[0.45, 0.85, 0.6, 1, 0.5, 0.8, 0.4].map((h, i) => (
            <span
              key={i}
              className="animate-cv-eq w-[2.5px] rounded-full bg-cv-accent"
              style={{ height: `${h * 15}px`, animationDelay: `${i * 0.11}s` }}
            />
          ))}
        </span>
      </div>
      <div className="flex rounded-[9px] border border-cv-border bg-cv-bg-deep p-[3px] font-mono text-[9.5px] font-semibold">
        <span className="flex-1 rounded-md bg-cv-gold-wash py-1 text-center text-cv-accent">9:16</span>
        <span className="flex-1 py-1 text-center text-cv-text-tertiary">16:9</span>
        <span className="flex-1 py-1 text-center text-cv-text-tertiary">1:1</span>
      </div>
    </div>
  );
}

function RenderVignette(): React.ReactElement {
  return (
    <div className="flex h-full flex-col justify-center gap-3 p-5" aria-hidden>
      <div className="rounded-[12px] border border-cv-border-strong bg-cv-bg-deep p-3.5">
        <div className="flex items-center justify-between font-mono text-[9.5px] font-semibold">
          <span className="tracking-[0.14em] text-cv-text-tertiary">RENDERING</span>
          <span className="text-cv-accent">scene 7 / 8</span>
        </div>
        <div className="mt-2.5 h-[5px] overflow-hidden rounded-full bg-cv-bg-card">
          <div className="animate-cv-render h-full w-[97%] rounded-full bg-cv-accent" />
        </div>
        <div className="mt-2 font-mono text-[9.5px] text-cv-text-tertiary">
          1080×1920 · 62s · ~24s remaining
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {["TikTok", "Reels", "Shorts"].map((p, i) => (
          <span
            key={p}
            className="flex items-center gap-1.5 rounded-full border border-cv-border bg-cv-bg-deep px-2.5 py-1 text-[10.5px] font-semibold text-cv-text-primary"
          >
            <Check
              className="animate-cv-pulse h-3 w-3 text-[#5fe27a]"
              style={{ animationDelay: `${i * 0.35}s` }}
            />
            {p}
          </span>
        ))}
        <span className="rounded-full bg-cv-gold-wash px-2.5 py-1 font-mono text-[10px] font-bold text-cv-accent">
          Scheduled · Thu 6PM
        </span>
      </div>
    </div>
  );
}

/* ── Section ─────────────────────────────────────────────────────────── */

const steps = [
  {
    n: "1",
    title: "Start from a topic or script",
    body: "Give CreatVid a topic and audience, or paste your own script. It plans the scenes for you.",
    grad: "linear-gradient(165deg,#1b2b4d 0%,#0b1120 100%)",
    Vignette: TopicVignette,
    delay: 0,
  },
  {
    n: "2",
    title: "Pick visuals, voice & format",
    body: "Choose stock, moving image, or full AI video. Set the voice, captions, aspect ratio and length.",
    grad: "linear-gradient(165deg,#2e1c4a 0%,#160c26 100%)",
    Vignette: StyleVignette,
    delay: 0.12,
  },
  {
    n: "3",
    title: "Generate, schedule, post",
    body: "Render in about 90 seconds, then schedule straight to TikTok, Reels and Shorts from one place.",
    grad: "linear-gradient(165deg,#123a33 0%,#0a201b 100%)",
    Vignette: RenderVignette,
    delay: 0.24,
  },
] as const;

export function LandingHowItWorks(): React.ReactElement {
  return (
    <section
      id="how-it-works"
      className="mx-auto max-w-[1180px] scroll-mt-24 px-4 pb-20 pt-5 sm:px-6 sm:pb-24 lg:px-10"
      aria-labelledby="how-heading"
    >
      <Reveal className="mb-11 text-center">
        <h2
          id="how-heading"
          className="font-display text-[clamp(1.7rem,4vw,2.375rem)] font-bold tracking-tight text-cv-text-primary [text-wrap:balance]"
        >
          From idea to posted in three steps
        </h2>
        <p className="mx-auto mt-3 max-w-[520px] text-base text-cv-text-secondary">
          The whole pipeline runs itself &mdash; you only make the three calls
          that matter.
        </p>
      </Reveal>

      <ol className="relative grid gap-10 md:grid-cols-3 md:gap-7">
        {/* flowing connector between the step markers (desktop only) */}
        <div
          className="animate-cv-dash-flow absolute top-[14px] hidden h-[2px] md:block"
          style={{
            left: "calc(16.6% + 26px)",
            right: "calc(16.6% + 26px)",
            background:
              "repeating-linear-gradient(90deg, var(--cv-gold-muted) 0 6px, transparent 6px 12px)",
          }}
          aria-hidden
        />

        {steps.map(({ n, title, body, grad, Vignette, delay }) => (
          <li key={n} className="relative">
            <Reveal delay={delay}>
              <div className="mb-4 flex items-center gap-3">
                <span className="relative z-[1] flex h-7 w-7 items-center justify-center rounded-full bg-cv-accent font-mono text-[13px] font-bold text-cv-accent-ink">
                  {n}
                </span>
                <h3 className="font-display text-[19px] font-semibold text-cv-text-primary">
                  {title}
                </h3>
              </div>
              <div
                className="group relative mb-4 h-[218px] overflow-hidden rounded-2xl border border-cv-border transition duration-300 ease-out hover:border-cv-gold-muted motion-reduce:transition-none"
                style={{ background: grad }}
              >
                <Vignette />
              </div>
              <p className="text-sm leading-normal text-cv-text-secondary">
                {body}
              </p>
            </Reveal>
          </li>
        ))}
      </ol>

      <Reveal delay={0.3} className="mt-12 text-center">
        <LoginButton className="h-auto w-full gap-2 whitespace-nowrap rounded-[11px] border-0 bg-cv-accent px-6 py-[13px] text-[15px] font-semibold text-cv-accent-ink hover:brightness-[1.08] sm:w-auto md:w-auto dark:border-0 dark:hover:brightness-[1.08]">
          Start with your first topic
          <ArrowRight className="h-4 w-4" aria-hidden />
        </LoginButton>
        <p className="mt-3 font-mono text-[12.5px] font-medium text-cv-text-tertiary">
          120 free credits · no card needed
        </p>
      </Reveal>
    </section>
  );
}

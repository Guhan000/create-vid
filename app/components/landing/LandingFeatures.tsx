import { LoginButton } from "../LoginButton";
import { Reveal } from "./Reveal";
import {
  ArrowRight,
  Check,
  Gamepad2,
  Link2,
  MessagesSquare,
  Play,
  Scissors,
  ShoppingBag,
  UserRound,
} from "lucide-react";

function FormatBadges({ formats }: { formats: string[] }): React.ReactElement {
  return (
    <div className="flex items-center gap-1.5" aria-label={`Export formats: ${formats.join(", ")}`}>
      {formats.map((f) => (
        <span
          key={f}
          className="rounded-md border border-cv-border bg-cv-bg-deep px-1.5 py-[3px] font-mono text-[9.5px] font-semibold text-cv-text-secondary"
        >
          {f}
        </span>
      ))}
    </div>
  );
}

function CreateLink({ label }: { label: string }): React.ReactElement {
  return (
    <LoginButton className="h-auto w-auto gap-1 rounded-none border-0 bg-transparent p-0 text-[13px] font-semibold text-cv-accent hover:bg-transparent hover:brightness-110 md:w-auto dark:border-0 dark:hover:bg-transparent">
      {label}
      <ArrowRight
        className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
        aria-hidden
      />
    </LoginButton>
  );
}

const cardShell =
  "group relative flex flex-col overflow-hidden rounded-[20px] border border-cv-border bg-cv-bg-elevated transition duration-300 ease-out hover:-translate-y-1.5 hover:border-cv-gold-muted hover:shadow-[0_24px_60px_rgba(0,0,0,0.45)] motion-reduce:transition-none motion-reduce:hover:translate-y-0";

/* ── Per-mode preview vignettes — each one is a miniature of the actual
      output format, so the aspect ratio itself communicates the mode. ── */

function FacelessPhone(): React.ReactElement {
  return (
    <div
      className="relative flex aspect-[9/16] w-[164px] flex-col justify-end overflow-hidden rounded-[16px] border border-white/15 p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
      style={{ background: "linear-gradient(165deg,#1b2b4d 0%,#0b1120 100%)" }}
      aria-hidden
    >
      <span className="absolute left-3 top-3 rounded-md border border-white/15 bg-black/45 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white">
        TikTok
      </span>
      <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/[0.14] text-white backdrop-blur-[3px]">
        <Play className="h-3 w-3 translate-x-px" fill="currentColor" />
      </span>
      <div className="font-[800] text-[12.5px] leading-[1.2] text-white [text-shadow:0_2px_8px_rgba(0,0,0,0.6)]">
        WHY THE OCEAN <span className="text-cv-accent">GLOWS AT NIGHT</span>
      </div>
      <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-white/20">
        <div className="animate-cv-render h-full w-[97%] rounded-full bg-cv-accent" />
      </div>
    </div>
  );
}

function AvatarPreview(): React.ReactElement {
  return (
    <div
      className="relative flex aspect-[9/16] h-full max-h-[300px] flex-col items-center justify-center overflow-hidden rounded-[16px] border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
      style={{ background: "linear-gradient(165deg,#2e1c4a 0%,#160c26 100%)" }}
      aria-hidden
    >
      <span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white">
        <UserRound className="h-8 w-8" strokeWidth={1.6} />
      </span>
      <div className="mt-3 rounded-full border border-white/15 bg-black/45 px-2.5 py-1 font-mono text-[9.5px] font-semibold text-white">
        Maya · UGC creator
      </div>
      {/* speaking indicator */}
      <div className="mt-3 flex h-5 items-center gap-[3px]">
        {[0.5, 0.9, 0.7, 1, 0.6].map((h, i) => (
          <span
            key={i}
            className="animate-cv-eq w-[3px] rounded-full bg-cv-accent"
            style={{ height: `${h * 20}px`, animationDelay: `${i * 0.13}s` }}
          />
        ))}
      </div>
      <div className="absolute bottom-3 left-3 right-3 rounded-lg bg-black/45 px-2.5 py-1.5 text-center text-[10.5px] font-bold text-white">
        &ldquo;I tried it for 30 days&hellip;&rdquo;
      </div>
    </div>
  );
}

function TalkingPreview(): React.ReactElement {
  return (
    <div
      className="relative flex aspect-square h-[190px] flex-col items-center justify-center overflow-hidden rounded-[16px] border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
      style={{ background: "linear-gradient(165deg,#123a33 0%,#0a201b 100%)" }}
      aria-hidden
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white">
        <MessagesSquare className="h-6 w-6" strokeWidth={1.6} />
      </span>
      <div className="absolute bottom-3 left-3 right-3 rounded-lg bg-black/45 px-2.5 py-1.5 text-center text-[10.5px] font-bold text-white">
        POV: your dog <span className="text-cv-accent">explains Mondays</span>
      </div>
      <span className="absolute right-3 top-3 rounded-md border border-white/15 bg-black/45 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white">
        1:1
      </span>
    </div>
  );
}

function GameplayPreview(): React.ReactElement {
  return (
    <div
      className="relative flex aspect-[9/16] h-[190px] flex-col overflow-hidden rounded-[16px] border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
      aria-hidden
    >
      {/* caption half */}
      <div
        className="flex flex-1 items-center justify-center px-2 text-center"
        style={{ background: "linear-gradient(165deg,#3d2712 0%,#20130a 100%)" }}
      >
        <span className="text-[9.5px] font-bold leading-[1.3] text-white">
          THE INTERVIEW THAT <span className="text-cv-accent">WENT WRONG</span>
        </span>
      </div>
      {/* gameplay half */}
      <div
        className="relative flex flex-1 items-center justify-center"
        style={{
          background:
            "repeating-linear-gradient(115deg, rgba(255,255,255,0.07) 0 10px, transparent 10px 20px), linear-gradient(165deg,#33220f 0%,#160c05 100%)",
        }}
      >
        <Gamepad2 className="h-5 w-5 text-white/80" strokeWidth={1.6} />
      </div>
    </div>
  );
}

function ProductPreview(): React.ReactElement {
  return (
    <div className="flex h-[190px] w-full max-w-[240px] flex-col justify-center gap-2.5" aria-hidden>
      {/* link-in mini UI */}
      <div className="flex items-center gap-2 rounded-[10px] border border-cv-border-strong bg-cv-bg-deep px-3 py-2">
        <Link2 className="h-3.5 w-3.5 shrink-0 text-cv-text-secondary" />
        <span className="flex-1 truncate font-mono text-[10px] text-cv-text-secondary">
          store.com/products/glow-mug
        </span>
        <span className="rounded-md bg-cv-accent px-2 py-1 font-mono text-[9px] font-bold text-cv-accent-ink">
          FETCH
        </span>
      </div>
      {/* 1:1 ad-out */}
      <div
        className="relative flex aspect-square w-full flex-col items-center justify-center overflow-hidden rounded-[14px] border border-white/15"
        style={{ background: "linear-gradient(165deg,#33220f 0%,#160c05 100%)" }}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white">
          <ShoppingBag className="h-5 w-5" strokeWidth={1.6} />
        </span>
        <span className="absolute bottom-2.5 left-2.5 rounded-md bg-cv-accent px-2 py-1 font-mono text-[9px] font-bold text-cv-accent-ink">
          $29 · SHOP NOW
        </span>
      </div>
    </div>
  );
}

function ClipsPreview(): React.ReactElement {
  const clips = [
    { t: "0:42", score: 94 },
    { t: "12:08", score: 88 },
    { t: "31:56", score: 91 },
  ];
  return (
    <div
      className="flex flex-col items-center gap-5 md:flex-row md:justify-center md:gap-8"
      aria-hidden
    >
      {/* long-form source */}
      <div className="w-full max-w-[340px]">
        <div
          className="relative flex aspect-video items-center justify-center overflow-hidden rounded-[14px] border border-white/15"
          style={{ background: "linear-gradient(165deg,#301a1a 0%,#150808 100%)" }}
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.12] text-white">
            <Play className="h-3.5 w-3.5 translate-x-px" fill="currentColor" />
          </span>
          <span className="absolute left-2.5 top-2.5 rounded-md border border-white/15 bg-black/45 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white">
            podcast_ep42.mp4 · 48:12
          </span>
        </div>
        {/* timeline with detected highlights */}
        <div className="relative mt-2.5 h-2 rounded-full bg-cv-bg-card">
          {[8, 32, 68].map((left, i) => (
            <span
              key={left}
              className="animate-cv-pulse absolute top-0 h-full rounded-full bg-cv-accent"
              style={{ left: `${left}%`, width: "11%", animationDelay: `${i * 0.4}s` }}
            />
          ))}
        </div>
        <div className="mt-1.5 font-mono text-[10px] text-cv-text-tertiary">
          3 viral moments detected
        </div>
      </div>

      <ArrowRight className="h-5 w-5 rotate-90 text-cv-accent md:rotate-0" strokeWidth={2.2} />

      {/* clip outs */}
      <div className="flex gap-3">
        {clips.map((c, i) => (
          <div key={c.t} className="w-[86px]">
            <div
              className="relative flex aspect-[9/16] items-end overflow-hidden rounded-[10px] border border-white/15 p-1.5"
              style={{ background: THREE_CLIP_GRADS[i] }}
            >
              <span className="rounded bg-black/50 px-1 py-0.5 font-mono text-[8.5px] font-semibold text-white">
                {c.t}
              </span>
            </div>
            <div className="mt-1.5 text-center font-mono text-[9.5px] font-semibold text-cv-accent">
              {c.score} viral score
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const THREE_CLIP_GRADS = [
  "linear-gradient(160deg,#2a1836,#120a1c)",
  "linear-gradient(160deg,#0f2b28,#08140f)",
  "linear-gradient(160deg,#0d1c33,#070d18)",
];

/* ── Section ─────────────────────────────────────────────────────────── */

export function LandingFeatures(): React.ReactElement {
  return (
    <section
      id="features"
      className="mx-auto max-w-[1180px] scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24 lg:px-10"
      aria-labelledby="features-heading"
    >
      <Reveal className="mb-12 text-center sm:mb-13">
        <h2
          id="features-heading"
          className="mx-auto mb-3.5 max-w-2xl font-display text-[clamp(1.9rem,4.5vw,2.65rem)] font-bold leading-[1.1] tracking-tight text-cv-text-primary [text-wrap:balance]"
        >
          Whatever you&rsquo;re posting, there&rsquo;s a mode for it
        </h2>
        <p className="mx-auto max-w-[620px] text-base text-cv-text-secondary">
          Six ways to make video, one app. Every mode outputs a ready-to-post
          short in the format its platform expects &mdash; vertical, square or wide.
        </p>
      </Reveal>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {/* Faceless — flagship */}
        <Reveal className={`${cardShell} sm:col-span-2 lg:col-span-4`}>
          <div className="flex h-full flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-center">
            <div className="flex-1">
              <h3 className="font-display text-[22px] font-bold tracking-tight text-cv-text-primary">
                Faceless video
              </h3>
              <p className="mt-2 max-w-[46ch] text-[14.5px] leading-relaxed text-cv-text-secondary">
                Narrated shorts from a one-line brief. The pipeline writes the
                script, records the voice, times the captions and scores the
                music &mdash; no camera required.
              </p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {["Script", "Voice", "Captions", "Music"].map((s) => (
                  <li
                    key={s}
                    className="flex items-center gap-1.5 rounded-full border border-cv-border bg-cv-bg-deep px-2.5 py-1 text-xs font-semibold text-cv-text-primary"
                  >
                    <Check className="h-3 w-3 text-cv-accent" aria-hidden />
                    {s}
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex items-center gap-5">
                <CreateLink label="Create a faceless video" />
                <FormatBadges formats={["9:16", "1:1", "16:9"]} />
              </div>
            </div>
            <div className="relative mx-auto shrink-0 md:mx-0">
              <div
                className="pointer-events-none absolute -inset-8 rounded-full opacity-70 blur-2xl"
                style={{ background: "radial-gradient(circle, rgba(201,162,39,0.16), transparent 70%)" }}
                aria-hidden
              />
              <FacelessPhone />
            </div>
          </div>
        </Reveal>

        {/* Avatar */}
        <Reveal delay={0.08} className={`${cardShell} lg:col-span-2`}>
          <div className="flex h-full flex-col p-6">
            <div className="flex flex-1 items-center justify-center pb-5">
              <AvatarPreview />
            </div>
            <h3 className="font-display text-lg font-bold tracking-tight text-cv-text-primary">
              Avatar
            </h3>
            <p className="mt-1.5 text-[13px] leading-normal text-cv-text-secondary">
              Presenter-led clips for explainers, UGC and direct-response ads.
            </p>
            <div className="mt-3.5 flex items-center justify-between">
              <CreateLink label="Create" />
              <FormatBadges formats={["9:16"]} />
            </div>
          </div>
        </Reveal>

        {/* Talking character */}
        <Reveal className={`${cardShell} lg:col-span-2`}>
          <div className="flex h-full flex-col p-6">
            <div className="flex h-[210px] items-center justify-center pb-5">
              <TalkingPreview />
            </div>
            <h3 className="font-display text-lg font-bold tracking-tight text-cv-text-primary">
              Talking character
            </h3>
            <p className="mt-1.5 text-[13px] leading-normal text-cv-text-secondary">
              Character-led shorts with expressive delivery, framed for the feed.
            </p>
            <div className="mt-3.5 flex items-center justify-between">
              <CreateLink label="Create" />
              <FormatBadges formats={["1:1", "9:16"]} />
            </div>
          </div>
        </Reveal>

        {/* Product video */}
        <Reveal delay={0.06} className={`${cardShell} lg:col-span-2`}>
          <div className="flex h-full flex-col p-6">
            <div className="flex h-[210px] items-center justify-center pb-5">
              <ProductPreview />
            </div>
            <h3 className="font-display text-lg font-bold tracking-tight text-cv-text-primary">
              Product video
            </h3>
            <p className="mt-1.5 text-[13px] leading-normal text-cv-text-secondary">
              Drop a product link &mdash; we pull the images, write the hook, cut the ad.
            </p>
            <div className="mt-3.5 flex items-center justify-between">
              <CreateLink label="Create" />
              <FormatBadges formats={["1:1", "9:16"]} />
            </div>
          </div>
        </Reveal>

        {/* Gameplay */}
        <Reveal delay={0.12} className={`${cardShell} lg:col-span-2`}>
          <div className="flex h-full flex-col p-6">
            <div className="flex h-[210px] items-center justify-center pb-5">
              <GameplayPreview />
            </div>
            <h3 className="font-display text-lg font-bold tracking-tight text-cv-text-primary">
              Gameplay
            </h3>
            <p className="mt-1.5 text-[13px] leading-normal text-cv-text-secondary">
              Story on top, portrait gameplay underneath &mdash; the retention format.
            </p>
            <div className="mt-3.5 flex items-center justify-between">
              <CreateLink label="Create" />
              <FormatBadges formats={["9:16"]} />
            </div>
          </div>
        </Reveal>

        {/* AI Clips — full width */}
        <Reveal className={`${cardShell} sm:col-span-2 lg:col-span-6`}>
          <div className="flex h-full flex-col gap-7 p-6 sm:p-8 lg:flex-row lg:items-center">
            <div className="lg:w-[300px] lg:shrink-0">
              <h3 className="flex items-center gap-2 font-display text-[22px] font-bold tracking-tight text-cv-text-primary">
                <Scissors className="h-5 w-5 text-cv-accent" strokeWidth={1.8} aria-hidden />
                AI Clips
              </h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-cv-text-secondary">
                Upload one long recording. We find the moments worth posting,
                reframe them vertical and caption every word.
              </p>
              <div className="mt-5 flex items-center gap-5">
                <CreateLink label="Clip a recording" />
                <FormatBadges formats={["9:16"]} />
              </div>
            </div>
            <div className="flex-1">
              <ClipsPreview />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

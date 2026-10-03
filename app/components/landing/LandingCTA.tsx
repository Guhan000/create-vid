import { LoginButton } from "../LoginButton";
import { HoverVideo } from "./HoverVideo";
import { SAMPLES, STYLE_IMAGES, type Sample } from "./landing-samples";
import { ArrowRight } from "lucide-react";

type Tile =
  | { kind: "video"; sample: Sample; live?: boolean }
  | { kind: "image"; src: string };

const POSTERS = Object.values(SAMPLES);

/** Column c, slot k → a deterministic mix of 9:16 renders and 1:1 style art. */
function tileFor(c: number, k: number): Tile {
  if ((c + k) % 2 === 0) {
    const sample = POSTERS[(c * 3 + k * 5) % POSTERS.length];
    // Two clips actually play (only while the CTA is on screen).
    return { kind: "video", sample, live: k === 1 && (c === 1 || c === 6) };
  }
  return { kind: "image", src: STYLE_IMAGES[(c * 3 + k) % STYLE_IMAGES.length].src };
}

/** Tilted columns drifting up/down behind the CTA copy. */
function ReelBackdrop(): React.ReactElement {
  const cols = [0, 1, 2, 3, 4, 5, 6, 7];
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden [mask-image:radial-gradient(ellipse_55%_60%_at_50%_50%,transparent_25%,black_80%)]"
      aria-hidden
    >
      <div className="absolute left-1/2 top-1/2 flex w-[1400px] -translate-x-1/2 -translate-y-1/2 rotate-[-8deg] justify-center gap-4 opacity-50">
        {cols.map((c) => (
          <div key={c} className="w-[150px] flex-none">
            <div
              className="animate-cv-marquee-y flex flex-col gap-4"
              style={{
                "--cv-marquee-duration": `${36 + (c % 3) * 8}s`,
                animationDirection: c % 2 ? "reverse" : "normal",
              } as React.CSSProperties}
            >
              {[0, 1].flatMap((dup) =>
                [0, 1, 2, 3].map((k) => {
                  const t = tileFor(c, k);
                  const key = `${dup}-${k}`;
                  if (t.kind === "image") {
                    return (
                      // eslint-disable-next-line @next/next/no-img-element -- decorative style thumbnail from R2
                      <img
                        key={key}
                        src={t.src}
                        alt=""
                        width={150}
                        height={150}
                        loading="lazy"
                        decoding="async"
                        className="aspect-square w-full rounded-lg border border-white/10 object-cover"
                      />
                    );
                  }
                  return (
                    <HoverVideo
                      key={key}
                      sample={t.sample}
                      inViewAutoplay={Boolean(t.live) && dup === 0}
                      showControl={false}
                      className="aspect-[9/16] w-full rounded-lg border border-white/10"
                    />
                  );
                }),
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LandingCTA(): React.ReactElement {
  return (
    <section
      id="cta"
      className="mx-auto max-w-page scroll-mt-24 px-4 pb-20 sm:px-6 sm:pb-24 lg:px-10"
      aria-labelledby="cta-heading"
    >
      <div className="relative overflow-hidden rounded-2xl border border-cv-border-strong bg-cv-bg-elevated px-6 py-20 text-center sm:px-10 sm:py-28">
        <ReelBackdrop />
        <div
          className="pointer-events-none absolute -bottom-40 left-1/2 h-[420px] w-[760px] max-w-[120vw] -translate-x-1/2 opacity-70"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(201,162,39,0.30), transparent 66%)",
          }}
          aria-hidden
        />
        <div className="relative mx-auto max-w-2xl">
          <h2
            id="cta-heading"
            className="font-display text-[clamp(2.2rem,5.5vw,3.25rem)] font-bold leading-[1.05] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            Your next post is one topic away
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-cv-text-secondary">
            Start with 120 free credits. No card, no watermark on your trial.
          </p>
          <div className="mt-8 flex justify-center">
            <LoginButton className="h-auto w-auto gap-2 whitespace-nowrap rounded-md border-0 bg-cv-accent px-[30px] py-[15px] text-base font-semibold text-cv-accent-ink shadow-glow hover:brightness-[1.08] sm:w-auto md:w-auto dark:border-0 dark:hover:brightness-[1.08]">
              Create your first video
              <ArrowRight className="h-4 w-4" aria-hidden />
            </LoginButton>
          </div>
          <p className="mt-4 font-mono text-caption font-medium text-cv-text-tertiary">
            No camera · no timeline · no card
          </p>
        </div>
      </div>
    </section>
  );
}

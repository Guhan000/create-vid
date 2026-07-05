import { LoginButton } from "../LoginButton";
import { SHOWCASE_VIDEOS } from "./thumbnails";
import { ArrowRight } from "lucide-react";

const logos = [
  "Fashionaire",
  "Northbeam",
  "Loop",
  "Verable",
  "Kettle&Co",
  "Studio Nine",
];

const statsBand = [
  { v: "40M+", l: "videos generated" },
  { v: "190+", l: "countries" },
  { v: "4.9/5", l: "creator rating" },
  { v: "~90s", l: "avg. render time" },
];

export function LandingLogoStrip(): React.ReactElement {
  return (
    <section className="mt-10 border-y border-cv-border px-4 py-9 sm:px-6 lg:px-10">
      <p className="mb-5 text-center font-mono text-[11px] font-medium tracking-[0.14em] text-cv-text-tertiary">
        TRUSTED BY 40,000+ CREATORS &amp; BRANDS
      </p>
      <div className="flex flex-wrap items-center justify-center gap-x-11 gap-y-5 opacity-55">
        {logos.map((lg) => (
          <span
            key={lg}
            className="font-display text-[19px] font-bold tracking-tight text-cv-text-primary"
          >
            {lg}
          </span>
        ))}
      </div>
    </section>
  );
}

export function LandingTemplates(): React.ReactElement {
  return (
    <section
      id="templates"
      className="mx-auto max-w-[1180px] scroll-mt-24 px-4 pb-20 sm:px-6 sm:pb-24 lg:px-10"
      aria-labelledby="templates-heading"
    >
      <div className="mb-7 flex items-end justify-between gap-4">
        <div>
          <p className="mb-3 font-mono text-[11px] font-medium tracking-[0.14em] text-cv-accent">
            START FROM A TEMPLATE
          </p>
          <h2
            id="templates-heading"
            className="font-display text-[clamp(1.6rem,3.5vw,2.1rem)] font-bold tracking-tight text-cv-text-primary"
          >
            Proven formats, ready to remix
          </h2>
        </div>
        <LoginButton className="hidden h-auto w-auto min-w-0 shrink-0 gap-1.5 rounded-[10px] border border-cv-border-strong bg-cv-bg-card px-4 py-2.5 text-[13px] font-semibold text-cv-text-primary hover:bg-cv-bg-card hover:brightness-125 sm:inline-flex md:w-auto dark:border-cv-border-strong">
          Browse all
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </LoginButton>
      </div>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        {SHOWCASE_VIDEOS.map((v) => (
          <div key={v.title} className="cursor-pointer transition-transform hover:-translate-y-1">
            <div
              className="relative flex aspect-[9/16] flex-col justify-end overflow-hidden rounded-[12px] border border-cv-border p-2.5"
              style={{ background: v.grad }}
            >
              <span className="absolute left-2.5 top-2.5 rounded-[5px] bg-black/40 px-1.5 py-[3px] font-mono text-[9px] font-semibold text-white">
                {v.plat}
              </span>
              <div className="font-[800] leading-[1.15] text-white text-xs [text-shadow:0_2px_8px_rgba(0,0,0,0.6)]">
                {v.c1} <span className="text-cv-accent">{v.c2}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function LandingStatsBand(): React.ReactElement {
  return (
    <section className="border-y border-cv-border bg-cv-bg-elevated px-4 py-14 sm:px-6 lg:px-10">
      <div className="mx-auto grid max-w-[1000px] grid-cols-2 gap-6 text-center sm:grid-cols-4">
        {statsBand.map((s) => (
          <div key={s.l}>
            <div className="font-display text-[clamp(1.9rem,4vw,2.5rem)] font-bold tracking-tight text-cv-accent">
              {s.v}
            </div>
            <div className="mt-1.5 text-[13px] text-cv-text-secondary">{s.l}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

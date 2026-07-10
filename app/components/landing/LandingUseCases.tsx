"use client";

import { LoginButton } from "../LoginButton";
import { THUMB_GRADIENTS } from "./thumbnails";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, Play } from "lucide-react";
import { useState } from "react";

type UseCaseId = "founders" | "marketers" | "brands";

const useCases: Record<
  UseCaseId,
  {
    tab: string;
    label: string;
    title: string;
    pain: string;
    bullets: string[];
    tplPlat: string;
    tplName: React.ReactNode;
    grad: string;
  }
> = {
  founders: {
    tab: "Faceless founders",
    label: "FACELESS FOUNDERS",
    title: "Grow a channel without ever showing your face",
    pain: "You have the ideas but not the hours — scripting, recording, editing and posting is a second job. CreatVid turns tonight's topic into a finished short while you run the business.",
    bullets: [
      "Publish daily without filming or editing anything",
      "Consistent voice and caption style across every video",
      "Schedule a week of posts in one sitting",
    ],
    tplPlat: "TikTok",
    tplName: (
      <>
        3 HABITS THAT <span className="text-cv-accent">REWIRE YOUR BRAIN</span>
      </>
    ),
    grad: THUMB_GRADIENTS[0],
  },
  marketers: {
    tab: "Marketers",
    label: "MARKETERS",
    title: "Ship campaign video at the speed of copy",
    pain: "Briefing an editor for every variant kills testing velocity. Generate on-brand shorts straight from the messaging doc and have the next hook live the same afternoon.",
    bullets: [
      "Test ten hooks without booking an editor",
      "Every export sized for TikTok, Reels and Shorts",
      "Captions, voice and CTA stay on-brand automatically",
    ],
    tplPlat: "Reels",
    tplName: (
      <>
        THE $12 GADGET <span className="text-cv-accent">THAT WENT VIRAL</span>
      </>
    ),
    grad: THUMB_GRADIENTS[3],
  },
  brands: {
    tab: "Brands & agencies",
    label: "BRANDS & AGENCIES",
    title: "One team, every client channel covered",
    pain: "Client channels expect a steady drumbeat of content, but production budgets don't scale with it. Run multiple always-on channels from a single dashboard.",
    bullets: [
      "Batch-produce videos for every client in one place",
      "Approve, schedule and auto-post from a shared calendar",
      "Predictable per-video cost with credit pricing",
    ],
    tplPlat: "Shorts",
    tplName: (
      <>
        WHAT NASA FOUND <span className="text-cv-accent">ON EUROPA</span>
      </>
    ),
    grad: THUMB_GRADIENTS[7],
  },
};

const tabOrder: UseCaseId[] = ["founders", "marketers", "brands"];

export function LandingUseCases(): React.ReactElement {
  const [active, setActive] = useState<UseCaseId>("founders");
  const c = useCases[active];

  return (
    <section
      id="use-cases"
      className="mx-auto max-w-[1180px] scroll-mt-24 px-4 pb-20 sm:px-6 sm:pb-24 lg:px-10"
      aria-labelledby="use-cases-heading"
    >
      <div className="mb-8 text-center">
        <p className="mb-3.5 font-mono text-[11px] font-medium tracking-[0.14em] text-cv-accent">
          MADE FOR
        </p>
        <h2
          id="use-cases-heading"
          className="mb-5 font-display text-[clamp(1.7rem,4vw,2.375rem)] font-bold tracking-tight text-cv-text-primary"
        >
          Built around real posting problems
        </h2>
        <div
          className="inline-flex max-w-full flex-wrap justify-center gap-2 rounded-full border border-cv-border bg-cv-bg-elevated p-[5px]"
          role="tablist"
          aria-label="Who CreatVid is for"
        >
          {tabOrder.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`use-case-tab-${id}`}
              aria-selected={active === id}
              aria-controls="use-case-panel"
              onClick={() => setActive(id)}
              className={cn(
                "rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors",
                active === id
                  ? "bg-cv-accent text-cv-accent-ink"
                  : "text-cv-text-secondary hover:text-cv-text-primary",
              )}
            >
              {useCases[id].tab}
            </button>
          ))}
        </div>
      </div>

      <div
        id="use-case-panel"
        role="tabpanel"
        aria-labelledby={`use-case-tab-${active}`}
        className="grid items-center gap-10 rounded-[20px] border border-cv-border bg-cv-bg-elevated p-7 sm:p-11 md:grid-cols-[1fr_300px]"
      >
        <div>
          <p className="mb-3.5 font-mono text-[11px] font-semibold tracking-[0.14em] text-cv-accent">
            {c.label}
          </p>
          <h3 className="mb-3.5 font-display text-[clamp(1.4rem,3vw,1.75rem)] font-bold leading-[1.2] tracking-tight text-cv-text-primary">
            {c.title}
          </h3>
          <p className="mb-[22px] max-w-[62ch] text-[15px] leading-relaxed text-cv-text-secondary">
            {c.pain}
          </p>
          <ul className="mb-6 flex flex-col gap-3">
            {c.bullets.map((b) => (
              <li
                key={b}
                className="flex items-start gap-2.5 text-sm text-cv-text-primary"
              >
                <Check
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cv-accent"
                  aria-hidden
                />
                {b}
              </li>
            ))}
          </ul>
          <LoginButton className="h-auto w-full gap-1.5 rounded-[11px] border-0 bg-cv-accent px-[22px] py-3 text-sm font-semibold text-cv-accent-ink hover:brightness-[1.08] sm:w-auto md:w-auto dark:border-0 dark:hover:brightness-[1.08]">
            Try this template
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </LoginButton>
        </div>

        <div className="mx-auto w-full max-w-[240px] md:max-w-none">
          <div
            className="relative flex aspect-[9/16] flex-col justify-end overflow-hidden rounded-[14px] border border-cv-border-strong p-4 shadow-[0_30px_70px_rgba(0,0,0,0.5)]"
            style={{ background: c.grad }}
          >
            <span className="absolute left-3.5 top-3.5 rounded-md border border-white/15 bg-black/40 px-2 py-1 font-mono text-[9.5px] font-semibold text-white">
              {c.tplPlat}
            </span>
            <span
              className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/[0.12] text-white backdrop-blur-[3px]"
              aria-hidden
            >
              <Play className="h-3.5 w-3.5 translate-x-px" fill="currentColor" />
            </span>
            <div className="font-[800] text-[15px] leading-[1.2] text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.6)]">
              {c.tplName}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

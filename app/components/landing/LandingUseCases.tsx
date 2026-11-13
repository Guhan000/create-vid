"use client";

import { LoginButton } from "../LoginButton";
import { HoverVideo } from "./HoverVideo";
import type { Sample } from "./landing-samples";
import { SHOWCASE } from "./showcase-samples";
import { NARRATION_LANGUAGE_COUNT_LABEL } from "@/lib/video-script/language-display";
import { cn } from "@/lib/utils";
import { ArrowRight, Check } from "lucide-react";
import { useRef, useState } from "react";

/* Who CreatVid is for: four buyer groups, each with its goal, the modes
   that fit it, the routine it runs on, and a button into the right create
   page. The card beside the video illustrates that routine (product UI,
   not a result claim). */

type UseCaseId = "creators" | "stores" | "agencies" | "coaches";

type Routine =
  | { kind: "week"; title: string; caption: string }
  | { kind: "variants"; title: string; caption: string; hooks: string[] }
  | { kind: "clients"; title: string; clients: { name: string; count: string }[] }
  | { kind: "languages"; title: string; caption: string; langs: string[] };

type UseCase = {
  tab: string;
  /** One line under the tab name: the goal in two or three words. */
  goal: string;
  label: string;
  title: string;
  pain: string;
  bullets: string[];
  modes: string[];
  cta: string;
  createPath: string;
  sample: Sample;
  routine: Routine;
};

const USE_CASES: Record<UseCaseId, UseCase> = {
  creators: {
    tab: "Faceless creators",
    goal: "Grow a channel that pays",
    label: "FACELESS CREATORS",
    title: "Build a channel that pays, without ever showing your face",
    pain: "Channels grow by posting every day, and filming, editing and uploading every day is a full-time job. CreatVid writes, voices and edits each short, then posts it on schedule while you plan the next one.",
    bullets: [
      "A finished short from one topic: script, voice, visuals and captions",
      "The same voice and caption style on every video, so the channel feels like a brand",
      "Batch a week on Sunday and let posts go out on their own to YouTube, TikTok, Instagram, Facebook and Threads",
    ],
    modes: ["AI Scenes", "Moving image", "Stock footage", "Gameplay"],
    cta: "Start a faceless video",
    createPath: "/dashboard/create/faceless",
    sample: SHOWCASE.useCases.creators,
    routine: { kind: "week", title: "This week", caption: "7 shorts scheduled · auto-post on" },
  },
  stores: {
    tab: "Online stores",
    goal: "Turn views into orders",
    label: "ONLINE STORES & BRANDS",
    title: "Turn a product into ads that sell, the same afternoon",
    pain: "Creators charge per video and take weeks to deliver, so you test two hooks when you need twenty. Describe the product, pick an AI creator, and have UGC-style ads ready to run today.",
    bullets: [
      "UGC ads read to camera by an AI creator, no samples to ship",
      "Test ten hooks on the same product and keep the one that converts",
      "Commercial use rights on every video you make",
    ],
    modes: ["UGC", "AI Clip", "Stock footage"],
    cta: "Make a UGC ad",
    createPath: "/dashboard/create/ugc",
    sample: SHOWCASE.useCases.stores,
    routine: {
      kind: "variants",
      title: "Hook test",
      caption: "Same product, different openers",
      hooks: ["“I didn’t believe it either…”", "“3 reasons I switched”", "“Stop scrolling if your skin…”"],
    },
  },
  agencies: {
    tab: "Agencies",
    goal: "Cover every client",
    label: "AGENCIES & SOCIAL MANAGERS",
    title: "Every client channel covered, without hiring more editors",
    pain: "Clients expect a steady drumbeat of posts, but editing hours don’t grow with the retainer. Produce for every client in one place, keep each one’s look consistent, and know the cost of every video up front.",
    bullets: [
      "Batch a month of videos per client in one sitting",
      "One calendar for every scheduled post",
      "Predictable cost per video from a single credit balance",
    ],
    modes: ["AI Scenes", "UGC", "AI Film", "3D Character"],
    cta: "Start a client video",
    createPath: "/dashboard",
    sample: SHOWCASE.useCases.agencies,
    routine: {
      kind: "clients",
      title: "Client queue",
      clients: [
        { name: "Bakery · Reels", count: "12" },
        { name: "Dental clinic · Shorts", count: "8" },
        { name: "Fitness app · TikTok", count: "20" },
      ],
    },
  },
  coaches: {
    tab: "Coaches & experts",
    goal: "Show up daily",
    label: "COACHES, CREATORS & EXPERTS",
    title: "Show up every day without filming every day",
    pain: "Your audience wants a tip a day, but recording takes hours you’d rather spend with clients. Turn what you already know into explainer shorts with a voice and a look that stay yours.",
    bullets: [
      "Turn your notes or an outline into a narrated explainer",
      "Explain ideas with a talking 3D character or animated scenes",
      `Post the same tip in ${NARRATION_LANGUAGE_COUNT_LABEL} languages to reach new audiences`,
    ],
    modes: ["3D Character", "AI Scenes", "Moving image"],
    cta: "Start an explainer",
    createPath: "/dashboard/create/3d-character",
    sample: SHOWCASE.useCases.coaches,
    routine: {
      kind: "languages",
      title: "One tip, four markets",
      caption: "Same video, narrated and captioned in each",
      langs: ["English", "Español", "हिन्दी", "Português"],
    },
  },
};

const TAB_ORDER: UseCaseId[] = ["creators", "stores", "agencies", "coaches"];
const DAYS = ["M", "T", "W", "T", "F", "S", "S"] as const;

function RoutineCard({ routine }: { routine: Routine }): React.ReactElement {
  return (
    <div className="w-[min(100%,15.5rem)] rounded-xl border border-cv-border-strong bg-cv-bg-elevated/90 p-3.5 shadow-xl backdrop-blur-md">
      <p className="flex items-center gap-2 font-mono text-caption font-medium uppercase tracking-[0.08em] text-cv-text-tertiary">
        <span aria-hidden className="size-1.5 rounded-full bg-cv-accent" />
        {routine.title}
      </p>

      {routine.kind === "week" ? (
        <>
          <ul className="mt-3 grid grid-cols-7 gap-1.5" aria-label="One short scheduled for each day">
            {DAYS.map((d, i) => (
              <li key={i} className="flex flex-col items-center gap-1">
                <span className="text-caption text-cv-text-tertiary">{d}</span>
                <span className="flex size-6 items-center justify-center rounded-md bg-cv-accent-wash text-cv-accent">
                  <Check className="size-3" strokeWidth={3} aria-hidden />
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-caption text-cv-text-secondary">{routine.caption}</p>
        </>
      ) : null}

      {routine.kind === "variants" ? (
        <>
          <ul className="mt-3 flex flex-col gap-1.5">
            {routine.hooks.map((h, i) => (
              <li
                key={h}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-caption",
                  i === 0
                    ? "border-cv-gold-muted bg-cv-accent-wash text-cv-text-primary"
                    : "border-cv-border text-cv-text-secondary",
                )}
              >
                <span className="truncate">{h}</span>
                <span className="shrink-0 font-mono text-cv-text-tertiary">V{i + 1}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-caption text-cv-text-secondary">{routine.caption}</p>
        </>
      ) : null}

      {routine.kind === "clients" ? (
        <ul className="mt-3 flex flex-col divide-y divide-cv-border">
          {routine.clients.map((c) => (
            <li key={c.name} className="flex items-center justify-between gap-3 py-1.5 text-caption">
              <span className="truncate text-cv-text-secondary">{c.name}</span>
              <span className="shrink-0 font-mono font-semibold text-cv-text-primary">
                {c.count}
                <span className="font-normal text-cv-text-tertiary"> videos</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {routine.kind === "languages" ? (
        <>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {routine.langs.map((l, i) => (
              <li
                key={l}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-caption",
                  i === 0 ? "border-cv-accent bg-cv-accent text-cv-accent-ink" : "border-cv-border-strong text-cv-text-secondary",
                )}
              >
                {l}
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-caption text-cv-text-secondary">{routine.caption}</p>
        </>
      ) : null}
    </div>
  );
}

export function LandingUseCases(): React.ReactElement {
  const [active, setActive] = useState<UseCaseId>("creators");
  const tabRefs = useRef<Partial<Record<UseCaseId, HTMLButtonElement | null>>>({});
  const c = USE_CASES[active];

  // Arrow keys move between tabs (WAI-ARIA tabs pattern).
  function onTabKey(e: React.KeyboardEvent, id: UseCaseId): void {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = TAB_ORDER[(TAB_ORDER.indexOf(id) + step + TAB_ORDER.length) % TAB_ORDER.length];
    setActive(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <section
      id="use-cases"
      className="mx-auto max-w-page scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24 lg:px-10"
      aria-labelledby="use-cases-heading"
    >
      <div className="mb-8 flex flex-col gap-4 md:mb-10 md:flex-row md:items-end md:justify-between md:gap-10">
        <h2
          id="use-cases-heading"
          className="max-w-[560px] font-display text-[clamp(1.9rem,4.5vw,2.65rem)] font-bold leading-[1.1] tracking-tight text-cv-text-primary [text-wrap:balance]"
        >
          Built for people who need video to <span className="text-cv-accent">pay off</span>
        </h2>
        <p className="max-w-[380px] text-base leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
          Pick your lane. Each one comes with the modes and the posting routine that fit it.
        </p>
      </div>

      <div role="tablist" aria-label="Who CreatVid is for" className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {TAB_ORDER.map((id) => {
          const on = active === id;
          return (
            <button
              key={id}
              ref={(el) => {
                tabRefs.current[id] = el;
              }}
              type="button"
              role="tab"
              id={`use-case-tab-${id}`}
              aria-selected={on}
              aria-controls="use-case-panel"
              tabIndex={on ? 0 : -1}
              onClick={() => setActive(id)}
              onKeyDown={(e) => onTabKey(e, id)}
              className={cn(
                "relative flex flex-col items-start gap-0.5 overflow-hidden rounded-xl border px-4 py-3 text-left transition-[border-color,background-color] duration-base ease-cv focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cv-accent sm:px-5 sm:py-4",
                on
                  ? "border-cv-gold-muted bg-cv-accent-wash"
                  : "border-cv-border bg-cv-bg-elevated hover:border-cv-border-strong",
              )}
            >
              <span className={cn("text-body font-semibold sm:text-body-lg", on ? "text-cv-text-primary" : "text-cv-text-secondary")}>
                {USE_CASES[id].tab}
              </span>
              <span className={cn("text-caption", on ? "text-cv-accent" : "text-cv-text-tertiary")}>
                {USE_CASES[id].goal}
              </span>
              {/* gold rule along the bottom of the active tab */}
              <span
                aria-hidden
                className={cn(
                  "absolute inset-x-0 bottom-0 h-0.5 origin-left bg-cv-accent transition-transform duration-slow ease-cv",
                  on ? "scale-x-100" : "scale-x-0",
                )}
              />
            </button>
          );
        })}
      </div>

      <div
        id="use-case-panel"
        role="tabpanel"
        aria-labelledby={`use-case-tab-${active}`}
        className="mt-3 grid items-center gap-10 rounded-2xl border border-cv-border bg-cv-bg-elevated p-6 sm:mt-4 sm:p-10 md:grid-cols-[minmax(0,1fr)_minmax(0,300px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:gap-14 lg:p-12"
      >
        <div key={active} className="cv-animate-fade-up min-w-0">
          <p className="mb-3 flex items-center gap-2 font-mono text-caption font-medium tracking-[0.12em] text-cv-accent">
            <span aria-hidden className="size-1.5 rounded-full bg-cv-accent" />
            {c.label}
          </p>
          <h3 className="font-display text-[clamp(1.5rem,3.2vw,2.1rem)] font-bold leading-[1.15] tracking-tight text-cv-text-primary [text-wrap:balance]">
            {c.title}
          </h3>
          <p className="mt-4 max-w-[60ch] text-body-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            {c.pain}
          </p>

          <ul className="mt-6 flex flex-col gap-3">
            {c.bullets.map((b) => (
              <li key={b} className="flex items-start gap-3 text-body-lg text-cv-text-primary">
                <span className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-cv-accent-wash text-cv-accent">
                  <Check className="size-3" strokeWidth={3} aria-hidden />
                </span>
                {b}
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="mr-1 font-mono text-caption uppercase tracking-[0.1em] text-cv-text-tertiary">Best modes</span>
            {c.modes.map((m) => (
              <span
                key={m}
                className="rounded-full border border-cv-border-strong px-2.5 py-0.5 text-caption font-medium text-cv-text-secondary"
              >
                {m}
              </span>
            ))}
          </div>

          <div className="mt-8 border-t border-cv-border pt-6">
            <LoginButton
              nextPath={c.createPath}
              className="h-11 w-auto gap-2 whitespace-nowrap rounded-md border-0 bg-cv-accent px-5 text-body font-semibold text-cv-accent-ink shadow-glow hover:brightness-[1.08] md:w-auto dark:border-0 dark:hover:brightness-[1.08]"
            >
              {c.cta}
              <ArrowRight className="size-4" aria-hidden />
            </LoginButton>
          </div>
        </div>

        {/* Video with the routine card overlapping its lower edge */}
        <div key={`${active}-preview`} className="cv-animate-pop relative mx-auto w-full max-w-[260px] pb-16 md:max-w-none md:pb-14">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-[-15%] top-[10%] h-3/4 rounded-full"
            style={{ background: "radial-gradient(ellipse at center, rgba(201,162,39,0.18), transparent 70%)" }}
          />
          <HoverVideo
            sample={c.sample}
            className="relative ml-auto aspect-[9/16] w-[86%] rounded-xl border border-cv-border-strong shadow-xl"
          />
          <div className="absolute bottom-0 left-0 z-10">
            <RoutineCard routine={c.routine} />
          </div>
        </div>
      </div>
    </section>
  );
}

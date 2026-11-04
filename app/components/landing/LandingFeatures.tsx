"use client";

import { ArrowUpRight, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { LoginButton } from "../LoginButton";
import { HoverVideo } from "./HoverVideo";
import { AI_SAMPLES, SAMPLES, type Sample } from "./landing-samples";
import { Reveal } from "./Reveal";

/* Mode showcase: a masonry wall of real renders, one tile per video type.
   Hovering a tile plays its sample; clicking it opens that mode's create
   page (through the login popup when signed out). To give a type its own
   footage, change its `sample` below (assets live in landing-samples.ts). */

type Shape = "9:16" | "2:3" | "4:5" | "1:1";

type VideoType = {
  id: string;
  name: string;
  /** Who or what it is for, shown above the name. */
  kicker: string;
  line: string;
  sample: Sample;
  shape: Shape;
  createPath: string;
  cta: string;
  isNew?: boolean;
};

const SHAPE: Record<Shape, string> = {
  "9:16": "aspect-[9/16]",
  "2:3": "aspect-[2/3]",
  "4:5": "aspect-[4/5]",
  "1:1": "aspect-square",
};

const TYPES = {
  aiScenes: {
    id: "ai-scenes",
    name: "AI Scenes",
    kicker: "Faceless · Viral stories",
    line: "Every scene is a fully animated AI clip",
    sample: SAMPLES.facelessAi,
    shape: "9:16",
    createPath: "/dashboard/create/faceless",
    cta: "Create an AI Scenes video",
  },
  stock: {
    id: "stock",
    name: "Stock footage",
    kicker: "Faceless · Facts and news",
    line: "Cut from real footage, line by line",
    sample: SAMPLES.stock,
    shape: "1:1",
    createPath: "/dashboard/create/faceless",
    cta: "Create a stock footage video",
  },
  ugc: {
    id: "ugc",
    name: "UGC",
    kicker: "Product ads and reviews",
    line: "An AI creator reads your script to camera",
    sample: SAMPLES.avatar,
    shape: "4:5",
    createPath: "/dashboard/create/ugc",
    cta: "Create a UGC video",
  },
  clip: {
    id: "ai-clip",
    name: "AI Clip",
    kicker: "Hooks and trend clips",
    line: "One clip with sound, on the model you pick",
    sample: AI_SAMPLES.clip,
    shape: "2:3",
    createPath: "/dashboard/create/ai-clip",
    cta: "Create an AI clip",
    isNew: true,
  },
  moving: {
    id: "moving",
    name: "Moving image",
    kicker: "Faceless · History and motivation",
    line: "AI images for every scene, set in motion",
    sample: SAMPLES.facelessAi2,
    shape: "1:1",
    createPath: "/dashboard/create/faceless",
    cta: "Create a moving image video",
  },
  gameplay: {
    id: "gameplay",
    name: "Gameplay",
    kicker: "Reddit stories",
    line: "Your story over gameplay footage",
    sample: SAMPLES.gameplay,
    shape: "9:16",
    createPath: "/dashboard/create/gameplay",
    cta: "Create a gameplay video",
  },
  film: {
    id: "ai-film",
    name: "AI Film",
    kicker: "Short films and sketches",
    line: "Characters speak their own lines",
    sample: AI_SAMPLES.film,
    shape: "2:3",
    createPath: "/dashboard/create/ai-film",
    cta: "Create an AI film",
    isNew: true,
  },
  character: {
    id: "3d-character",
    name: "3D Character",
    kicker: "Explainers and mascots",
    line: "Animals, mascots and objects that talk",
    sample: SAMPLES.talking2,
    shape: "4:5",
    createPath: "/dashboard/create/3d-character",
    cta: "Create a 3D character video",
  },
} satisfies Record<string, VideoType>;

/* Each column adds up to almost the same height (9:16 + 1:1 ≈ 4:5 + 2:3),
   with the breaks staggered so the wall reads as masonry. The last tile in
   a column stretches a few pixels so every column ends on one line. */
const DESKTOP_COLUMNS: VideoType[][] = [
  [TYPES.aiScenes, TYPES.stock],
  [TYPES.ugc, TYPES.clip],
  [TYPES.moving, TYPES.gameplay],
  [TYPES.film, TYPES.character],
];
const MOBILE_COLUMNS: VideoType[][] = [
  [...DESKTOP_COLUMNS[0], ...DESKTOP_COLUMNS[2]],
  [...DESKTOP_COLUMNS[1], ...DESKTOP_COLUMNS[3]],
];

function TypeTile({ type, stretch }: { type: VideoType; stretch: boolean }): React.ReactElement {
  return (
    <HoverVideo
      sample={type.sample}
      showControl={false}
      className={cn(
        "group rounded-lg border border-cv-border transition-[border-color] duration-slow ease-cv hover:border-cv-border-strong",
        SHAPE[type.shape],
        stretch && "flex-1",
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black from-10% via-black/65 to-transparent"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute right-3 top-3 flex size-10 items-center justify-center rounded-full bg-black/65 text-white transition-opacity duration-base group-data-[playing=true]/video:opacity-0"
      >
        <Play className="ml-0.5 size-4" fill="currentColor" />
      </span>
      {type.isNew ? (
        <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-cv-accent px-2.5 py-0.5 text-caption font-semibold text-cv-accent-ink">
          New
        </span>
      ) : null}

      {/* The whole tile is the link target */}
      <LoginButton
        nextPath={type.createPath}
        className="absolute inset-0 h-auto w-full flex-col items-stretch justify-end gap-0 rounded-none border-0 bg-transparent p-4 text-left hover:border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cv-accent sm:p-5 md:w-full"
      >
        <span className="sr-only">{type.cta}. </span>
        <span className="hidden items-center gap-2 text-caption font-medium text-white/80 sm:flex">
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-cv-accent" />
          <span className="truncate">{type.kicker}</span>
        </span>
        <span className="mt-1.5 flex items-end justify-between gap-3">
          <span className="min-w-0">
            <span className="block font-display text-xl font-bold leading-tight tracking-tight text-white sm:text-2xl">
              {type.name}
            </span>
            <span className="mt-1 hidden text-label leading-snug text-white/70 sm:block">{type.line}</span>
          </span>
          <span
            aria-hidden
            className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-cv-accent text-cv-accent-ink opacity-0 transition-[opacity,transform] duration-base ease-cv group-hover:-translate-y-0.5 group-hover:opacity-100 group-focus-within:opacity-100 sm:flex motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
          >
            <ArrowUpRight className="size-4" />
          </span>
        </span>
      </LoginButton>
    </HoverVideo>
  );
}

function Wall({ columns, className }: { columns: VideoType[][]; className: string }): React.ReactElement {
  return (
    <div className={className}>
      {columns.map((column, ci) => (
        <Reveal key={ci} delay={ci * 0.06} className="flex flex-col gap-3 sm:gap-4">
          {column.map((type, ti) => (
            <TypeTile key={type.id} type={type} stretch={ti === column.length - 1} />
          ))}
        </Reveal>
      ))}
    </div>
  );
}

export function LandingFeatures(): React.ReactElement {
  return (
    <section
      id="features"
      className="mx-auto max-w-page scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24 lg:px-10"
      aria-labelledby="features-heading"
    >
      <Reveal className="mb-10 flex flex-col gap-4 md:mb-12 md:flex-row md:items-end md:justify-between">
        <h2
          id="features-heading"
          className="max-w-[560px] font-display text-[clamp(1.9rem,4.5vw,2.65rem)] font-bold leading-[1.1] tracking-tight text-cv-text-primary [text-wrap:balance]"
        >
          Whatever you&rsquo;re posting, there&rsquo;s a mode for it
        </h2>
        <p className="max-w-[400px] text-base leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
          Eight video types, one credit balance. Hover a tile to watch a real render, click to make your own.
        </p>
      </Reveal>

      <Wall columns={DESKTOP_COLUMNS} className="hidden grid-cols-4 items-stretch gap-4 lg:grid" />
      <Wall columns={MOBILE_COLUMNS} className="grid grid-cols-2 items-stretch gap-3 sm:gap-4 lg:hidden" />
    </section>
  );
}

"use client";

import { useState } from "react";
import { ArrowUpRight, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { LoginButton } from "../LoginButton";
import { HoverVideo } from "./HoverVideo";
import { AI_SAMPLES, SAMPLES, type Sample } from "./landing-samples";
import { Reveal } from "./Reveal";

/* Mode showcase: a gallery of real renders in mixed shapes (9:16, 1:1, 16:9).
   Tiles in a row share one height and together fill the row exactly; the
   name sits under each video so nothing covers the footage. Hovering or
   focusing a card plays its sample; clicking opens that mode's create page
   (through the login popup when signed out). */

type Shape = "9:16" | "1:1" | "16:9";

type VideoType = {
  id: string;
  name: string;
  /** Who or what it is for, shown under the name. */
  kicker: string;
  sample: Sample;
  createPath: string;
  cta: string;
  isNew?: boolean;
  /** Which part of the video stays in frame when the tile crops it (CSS object-position). */
  focus?: Focus;
};

type Cell = { type: VideoType; shape: Shape };

const RATIO: Record<Shape, number> = { "9:16": 9 / 16, "1:1": 1, "16:9": 16 / 9 };

const ASPECT: Record<Shape, string> = {
  "9:16": "aspect-[9/16]",
  "1:1": "aspect-square",
  "16:9": "aspect-video",
};

type Focus = "upper" | "center";
const FOCUS: Record<Focus, string> = {
  upper: "[&>img]:object-[50%_38%] [&>video]:object-[50%_38%]",
  center: "",
};

/* Every sample render is vertical today, so 16:9 tiles show a crop of it.
   To use true landscape footage, point that type's `sample` at a 16:9 clip
   (assets live in landing-samples.ts). */
const TYPES = {
  aiScenes: {
    id: "ai-scenes",
    name: "AI Scenes",
    kicker: "Faceless · Viral stories",
    sample: SAMPLES.facelessAi,
    createPath: "/dashboard/create/faceless",
    cta: "Create an AI Scenes video",
  },
  film: {
    id: "ai-film",
    name: "AI Film",
    kicker: "Short films and sketches",
    sample: AI_SAMPLES.film,
    createPath: "/dashboard/create/ai-film",
    cta: "Create an AI film",
    isNew: true,
    focus: "upper",
  },
  ugc: {
    id: "ugc",
    name: "UGC",
    kicker: "Product ads and reviews",
    sample: SAMPLES.avatar,
    createPath: "/dashboard/create/ugc",
    cta: "Create a UGC video",
  },
  clip: {
    id: "ai-clip",
    name: "AI Clip",
    kicker: "Hooks and trend clips",
    sample: AI_SAMPLES.clip,
    createPath: "/dashboard/create/ai-clip",
    cta: "Create an AI clip",
    isNew: true,
    focus: "upper",
  },
  moving: {
    id: "moving",
    name: "Moving image",
    kicker: "Faceless · Mystery and lore",
    sample: SAMPLES.facelessAi2,
    createPath: "/dashboard/create/faceless",
    cta: "Create a moving image video",
  },
  character: {
    id: "3d-character",
    name: "3D Character",
    kicker: "Explainers and mascots",
    sample: SAMPLES.talking2,
    createPath: "/dashboard/create/3d-character",
    cta: "Create a 3D character video",
    focus: "upper",
  },
  stock: {
    id: "stock",
    name: "Stock footage",
    kicker: "Faceless · Facts and news",
    sample: SAMPLES.stock,
    createPath: "/dashboard/create/faceless",
    cta: "Create a stock footage video",
  },
  gameplay: {
    id: "gameplay",
    name: "Gameplay",
    kicker: "Reddit stories",
    sample: SAMPLES.gameplay,
    createPath: "/dashboard/create/gameplay",
    cta: "Create a gameplay video",
  },
} satisfies Record<string, VideoType>;

const c = (type: VideoType, shape: Shape): Cell => ({ type, shape });

/* Desktop: tall–wide–tall, square–tall–square, then two wides. */
const DESKTOP_ROWS: Cell[][] = [
  [c(TYPES.aiScenes, "9:16"), c(TYPES.film, "16:9"), c(TYPES.ugc, "9:16")],
  [c(TYPES.clip, "1:1"), c(TYPES.gameplay, "9:16"), c(TYPES.character, "1:1")],
  [c(TYPES.stock, "16:9"), c(TYPES.moving, "16:9")],
];

/* Phones and tablets: full-width wides between matched pairs. */
const MOBILE_ROWS: Cell[][] = [
  [c(TYPES.film, "16:9")],
  [c(TYPES.aiScenes, "9:16"), c(TYPES.ugc, "9:16")],
  [c(TYPES.clip, "1:1"), c(TYPES.character, "1:1")],
  [c(TYPES.stock, "16:9")],
  [c(TYPES.moving, "9:16"), c(TYPES.gameplay, "9:16")],
];

function TypeCard({ cell }: { cell: Cell }): React.ReactElement {
  const { type, shape } = cell;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <div
      // Width grows with the tile's aspect ratio, so every tile in a row ends up the same height.
      style={{ flexGrow: RATIO[shape] }}
      className="group relative min-w-0 basis-0"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <HoverVideo
        sample={type.sample}
        showControl={false}
        active={hovered || focused}
        className={cn(
          "rounded-xl",
          ASPECT[shape],
          FOCUS[type.focus ?? "center"],
          // Slow push-in on the footage while hovered
          "[&>img]:transition-transform [&>img]:duration-slow [&>img]:ease-cv [&>video]:transition-[opacity,transform] [&>video]:ease-cv",
          "group-hover:[&>img]:scale-[1.03] group-hover:[&>video]:scale-[1.03] motion-reduce:group-hover:[&>img]:scale-100 motion-reduce:group-hover:[&>video]:scale-100",
        )}
      >
        {/* Hairline edge drawn over the footage, brightens on hover */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-white/10 transition-[box-shadow] duration-slow ease-cv group-hover:ring-white/25"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute right-3 top-3 flex size-8 items-center justify-center rounded-full bg-black/35 text-white ring-1 ring-inset ring-white/20 backdrop-blur-md transition-opacity duration-base group-data-[playing=true]/video:opacity-0"
        >
          <Play className="ml-0.5 size-3" fill="currentColor" />
        </span>
      </HoverVideo>

      <div className="mt-3 min-w-0">
        <p className="flex items-center gap-2">
          <span className="truncate font-display text-base font-semibold tracking-tight text-cv-text-primary sm:text-lg">
            {type.name}
          </span>
          {type.isNew ? (
            <span className="shrink-0 rounded-full bg-cv-accent px-2 py-px text-caption font-semibold text-cv-accent-ink">
              New
            </span>
          ) : null}
          <ArrowUpRight
            aria-hidden
            className="hidden size-4 shrink-0 -translate-x-1 text-cv-accent opacity-0 transition-[opacity,transform] duration-base ease-cv group-hover:translate-x-0 group-hover:opacity-100 sm:block motion-reduce:transition-none"
          />
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 text-caption text-cv-text-secondary">
          <span aria-hidden className="size-1 shrink-0 rounded-full bg-cv-accent" />
          <span className="truncate">{type.kicker}</span>
        </p>
      </div>

      {/* The whole card (video + caption) is the link target */}
      <LoginButton
        nextPath={type.createPath}
        className="absolute inset-0 h-auto w-full rounded-xl border-0 bg-transparent p-0 hover:border-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cv-accent md:w-full"
      >
        <span className="sr-only">{type.cta}</span>
      </LoginButton>
    </div>
  );
}

function Gallery({ rows, className }: { rows: Cell[][]; className: string }): React.ReactElement {
  return (
    <div className={className}>
      {rows.map((row, ri) => (
        <Reveal key={ri} delay={ri * 0.06} className="flex items-start gap-3 sm:gap-4">
          {row.map((cell) => (
            <TypeCard key={cell.type.id} cell={cell} />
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
      <Reveal className="mb-10 md:mb-12">
        <h2
          id="features-heading"
          className="max-w-[560px] font-display text-[clamp(1.9rem,4.5vw,2.65rem)] font-bold leading-[1.1] tracking-tight text-cv-text-primary [text-wrap:balance]"
        >
          Whatever you&rsquo;re posting, there&rsquo;s a mode for it
        </h2>
      </Reveal>

      <Gallery rows={DESKTOP_ROWS} className="hidden flex-col gap-10 lg:flex" />
      <Gallery rows={MOBILE_ROWS} className="flex flex-col gap-7 sm:gap-9 lg:hidden" />
    </section>
  );
}

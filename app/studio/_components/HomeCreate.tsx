"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import type { PRESET_CARDS } from "@/lib/studio/showcase";
import { CreateBox, type CreateBoxHandle } from "./CreateBox";

type Preset = (typeof PRESET_CARDS)[number];

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/80";
const FORMAT_LABEL = { clip: "Clip", drama: "Drama", narrated: "Narrated" } as const;

function PresetCard({ preset, onUse }: { preset: Preset; onUse: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  return (
    <button
      type="button"
      onClick={onUse}
      onMouseEnter={() => void video.current?.play().catch(() => {})}
      onMouseLeave={() => video.current?.pause()}
      className={`group flex w-[168px] flex-none flex-col gap-2.5 rounded-xl text-left sm:w-[184px] ${focus}`}
    >
      <span className="relative block aspect-[9/14] w-full overflow-hidden rounded-xl bg-st-elevated">
        <video ref={video} src={preset.video} poster={preset.poster} muted loop playsInline preload="none" className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
        <span className="absolute bottom-2 left-2 rounded-md bg-st-gold px-2 py-1 text-[12px] font-semibold text-st-ink opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
          Use preset
        </span>
      </span>
      <span className="flex flex-col gap-0.5 px-0.5">
        <span className="truncate text-[14px] text-st-text">{preset.name}</span>
        <span className="text-[12.5px] text-st-text-3">{FORMAT_LABEL[preset.format]}</span>
      </span>
    </button>
  );
}

/** Home's create panel plus the presets shelf that fills it. */
export function HomeCreate({ planId, presets }: { planId: string | null; presets: Preset[] }) {
  const box = useRef<CreateBoxHandle>(null);
  return (
    <>
      <div className="mx-auto w-full max-w-[980px]">
        <CreateBox ref={box} planId={planId} />
      </div>
      <section aria-labelledby="presets-h" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="presets-h" className="text-[18px] font-semibold tracking-[-0.01em]">
            Trending presets
          </h2>
          <Link href="/studio/presets" className={`flex flex-none items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-[13px] text-st-text-2 hover:text-st-text ${focus}`}>
            See all
            <ArrowRight size={13} />
          </Link>
        </div>
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-8 sm:px-8">
          {presets.map((p) => (
            <PresetCard
              key={p.name}
              preset={p}
              onUse={() => {
                box.current?.usePreset(p.prompt, p.format);
                window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
              }}
            />
          ))}
        </div>
      </section>
    </>
  );
}

"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowRight, Play } from "@phosphor-icons/react";
import type { PRESET_CARDS } from "@/lib/studio/showcase";
import { CreateBox, type CreateBoxHandle } from "./CreateBox";

type Preset = (typeof PRESET_CARDS)[number];

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/70";

function PresetCard({ preset, onUse }: { preset: Preset; onUse: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  return (
    <button
      type="button"
      onClick={onUse}
      onMouseEnter={() => void video.current?.play().catch(() => {})}
      onMouseLeave={() => video.current?.pause()}
      aria-label={`Use preset: ${preset.name}`}
      className={`group relative aspect-[9/14] w-[176px] flex-none overflow-hidden rounded-[22px] border border-st-line bg-st-surface text-left shadow-[0_24px_50px_-28px_rgba(0,0,0,0.9)] transition-[transform,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-st-gold/40 hover:shadow-st-glow-soft sm:w-[196px] ${focus}`}
    >
      <video ref={video} src={preset.video} poster={preset.poster} muted loop playsInline preload="none" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.05]" />
      <span className="absolute inset-0 bg-gradient-to-b from-black/85 via-black/10 to-black/40" />
      <span className="absolute inset-x-0 top-0 p-3.5 pr-12 font-st-display text-[15px] font-extrabold uppercase leading-[1.05] [font-stretch:110%] [text-shadow:0_2px_12px_rgba(0,0,0,0.6)]">
        {preset.name}
      </span>
      <span className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-black/45 text-st-text backdrop-blur-md">
        <Play size={13} weight="fill" />
      </span>
      <span className="st-gold-btn absolute bottom-3 left-3 flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-semibold opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
        Use preset
        <ArrowRight size={11} weight="bold" />
      </span>
    </button>
  );
}

/** Home's create panel plus the presets shelf that fills it. */
export function HomeCreate({ planId, presets, children }: { planId: string | null; presets: Preset[]; children?: React.ReactNode }) {
  const box = useRef<CreateBoxHandle>(null);
  return (
    <>
      <div className="mx-auto w-full max-w-[1040px]">
        <CreateBox ref={box} planId={planId} />
      </div>
      {children}
      <section aria-labelledby="presets-h" className="flex flex-col gap-5">
        <div className="flex items-end justify-between gap-4">
          <h2 id="presets-h" className="st-display text-[26px] sm:text-[30px]">
            Trending <span className="font-st-serif text-[1.15em] font-normal normal-case italic tracking-normal text-st-gold">presets</span>
          </h2>
          <Link href="/studio/presets" className={`flex flex-none items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-[13px] text-st-text-2 hover:text-st-text ${focus}`}>
            All presets
            <ArrowRight size={13} weight="bold" />
          </Link>
        </div>
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 [scrollbar-width:none] sm:-mx-8 sm:px-8">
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

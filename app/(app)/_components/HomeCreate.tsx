"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import type { CastChoice } from "./CastMenu";
import { CreateBox, type CreateBoxHandle } from "./CreateBox";
import { PresetGallery } from "./PresetGallery";
import { focusRing as focus } from "./ui";

/** Home's create panel plus the presets shelf under it (R2b · B3). The Presets chip scrolls to the shelf. */
export function HomeCreate({ planId, presets, credits, characters }: { planId: string | null; presets: string[]; credits: Record<string, number>; characters: CastChoice[] }) {
  const box = useRef<CreateBoxHandle>(null);
  const shelf = useRef<HTMLElement>(null);
  return (
    <>
      <div className="mx-auto w-full max-w-[980px]">
        <CreateBox
          ref={box}
          planId={planId}
          characters={characters}
          onPresets={() => shelf.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })}
        />
      </div>
      <section ref={shelf} id="presets" aria-labelledby="presets-h" className="flex scroll-mt-6 flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="presets-h" className="text-[17px] font-semibold tracking-[-0.01em]">
            Presets
          </h2>
          <Link href="/presets" className={`flex h-8 flex-none items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[13px] text-st-text-2 transition-colors hover:bg-st-hover hover:text-st-text ${focus}`}>
            See all
            <ArrowRight size={13} weight="bold" />
          </Link>
        </div>
        <PresetGallery ids={presets} credits={credits} planId={planId} layout="shelf" />
      </section>
    </>
  );
}

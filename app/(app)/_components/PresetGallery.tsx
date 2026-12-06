"use client";

import { useState } from "react";
import { presetById } from "@/lib/studio/presets";
import { PresetCard } from "./PresetCard";
import { PresetSheet } from "./PresetSheet";

/**
 * Preset cards that open the preset's sheet (R2b · B3): a horizontal shelf
 * on Home, a grid on /presets. Gets preset ids (the presets themselves hold
 * functions, so they come from the code here, not from the server).
 */
export function PresetGallery({ ids, credits, planId, layout, openId = null }: { ids: string[]; credits: Record<string, number>; planId: string | null; layout: "shelf" | "grid"; openId?: string | null }) {
  const [open, setOpen] = useState<string | null>(openId && ids.includes(openId) ? openId : null);
  const presets = ids.flatMap((id) => {
    const p = presetById(id);
    return p ? [p] : [];
  });
  const current = open ? presetById(open) : null;
  return (
    <>
      <ul className={layout === "shelf" ? "-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:-mx-10 lg:px-10" : "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5"}>
        {presets.map((p, i) => (
          <li key={p.id} className={layout === "shelf" ? "flex-none" : ""}>
            <PresetCard preset={p} index={i} credits={credits[p.id] ?? null} onOpen={() => setOpen(p.id)} wide={layout === "grid"} />
          </li>
        ))}
      </ul>
      {current ? <PresetSheet key={current.id} preset={current} planId={planId} credits={credits[current.id] ?? null} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

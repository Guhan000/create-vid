"use client";

import { clipTypeOf, mainTrack, type MainItem } from "@/lib/studio/timeline-edit";
import { filmstrip } from "@/lib/studio/frames";
import type { EdlClipType } from "@/lib/engine/edl-types";
import { focusRing } from "../../_components/ui";
import { PanelSection, useEditor } from "./context";
import { clock, usePlayhead } from "./playhead";

export const TYPE_LABEL: Record<EdlClipType, string> = { ai: "AI video", still: "Still", stock: "Stock", graphic: "Graphic", upload: "Upload" };

/** What a clip says: its narration, its first line, or its summary. */
export function clipText(item: MainItem, beats: { id: string; narration: string; lines: { speaker: string; text: string }[]; summary: string }[]): string {
  if (item.card) return item.card.template ? Object.values(item.card.template.props ?? {}).filter((v): v is string => typeof v === "string").join(" · ") : (item.card.text ?? "");
  const beatId = item.clip?.beatId;
  const b = beatId ? beats.find((x) => x.id === beatId) : null;
  if (!b) return item.clip?.label ?? "";
  if (b.narration) return b.narration;
  if (b.lines[0]) return `${b.lines[0].speaker}: ${b.lines[0].text}`;
  return b.summary;
}

export function Thumb({ item, className }: { item: MainItem; className?: string }) {
  const src = item.clip ? filmstrip(item.clip, 1, 200)[0] : undefined;
  return (
    <span className={`relative block overflow-hidden rounded-lg bg-st-hover ${className ?? ""}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      ) : (
        <span className="absolute inset-0 bg-[linear-gradient(150deg,var(--st-elevated),var(--st-active))]" />
      )}
    </span>
  );
}

/** Scenes (E3): one card per clip. Clicking a card jumps the preview to it. */
export function ScenesPanel() {
  const { tl, view, playhead, select, selected } = useEditor();
  const { frame } = usePlayhead(playhead);
  const now = frame / playhead.fps;
  const items = mainTrack(tl.edl);
  return (
    <PanelSection title={`${items.length} ${items.length === 1 ? "clip" : "clips"}`} aside={<span className="font-mono text-[12px] text-st-text-3">{clock(tl.edl.seconds)}</span>}>
      <ol className="flex flex-col gap-1">
        {items.map((item, i) => {
          const on = now >= item.from && now < item.from + item.length;
          const sel = selected.includes(item.id);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={(e) => {
                  playhead.seekSeconds(item.from);
                  select([item.id], e.shiftKey);
                }}
                className={`flex w-full items-start gap-3 rounded-xl p-2 text-left transition-colors ${focusRing} ${sel ? "bg-st-active" : on ? "bg-st-hover" : "hover:bg-st-hover"}`}
              >
                <Thumb item={item} className="aspect-video w-[72px] flex-none" />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-center gap-2 text-[12px] text-st-text-3">
                    <span className="font-mono">{i + 1}</span>
                    <span className="rounded-full border border-st-line px-2 py-px">{TYPE_LABEL[clipTypeOf(item)]}</span>
                    <span className="ml-auto font-mono">{item.length.toFixed(1)}s</span>
                  </span>
                  <span className="line-clamp-2 text-[13.5px] leading-snug text-st-text-2">{clipText(item, view.beats) || "No words"}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </PanelSection>
  );
}

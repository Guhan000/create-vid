"use client";

import { useState } from "react";
import type { EdlCaptionPosition, EdlCaptionSize, EdlCaptionStyle } from "@/lib/engine/edl-types";
import { editWord, hideCaptions, mainTrack, setCaptions } from "@/lib/studio/timeline-edit";
import { cn } from "@/lib/utils";
import { Segmented } from "../../_components/Segmented";
import { focusRing } from "../../_components/ui";
import { PanelSection, useEditor } from "./context";
import { field } from "./TextPanel";

export const STYLES: { id: EdlCaptionStyle; label: string; hint: string }[] = [
  { id: "word-pop", label: "Big words", hint: "1–3 bold words at a time, the spoken one in gold" },
  { id: "phrase", label: "Highlight", hint: "A short phrase with the spoken word highlighted" },
  { id: "subtitles", label: "Subtitles", hint: "Full sentences in a box" },
  { id: "none", label: "Off", hint: "No captions" },
];

/** Captions (E7): style, place, size, a word's spelling, and captions off over one clip. */
export function CaptionsPanel() {
  const { tl, playhead, select, selected } = useEditor();
  const edl = tl.edl;
  const items = mainTrack(edl);
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const off = edl.captions.style === "none";
  const hidden = new Set(edl.captions.hidden ?? []);

  const groups = items.map((it, n) => ({ it, n, words: edl.captions.words.map((w, i) => ({ w, i })).filter(({ w }) => (w.clipId ? w.clipId === it.id : w.start >= it.from && w.start < it.from + it.length)) })).filter((g) => g.words.length);

  const save = () => {
    if (editing === null) return;
    const w = edl.captions.words[editing];
    if (w && draft.trim() && draft.trim() !== w.text) tl.apply((e) => editWord(e, editing, draft));
    setEditing(null);
  };

  return (
    <>
      <PanelSection title="Style">
        <div className="grid grid-cols-2 gap-1.5">
          {STYLES.map((s) => {
            const on = edl.captions.style === s.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                onClick={() => tl.apply((e) => setCaptions(e, { style: s.id }))}
                className={`flex flex-col gap-0.5 rounded-xl border px-3 py-2 text-left ${focusRing} ${on ? "border-st-gold/70 bg-st-active" : "border-st-line hover:border-st-line-strong"}`}
              >
                <span className="text-[13.5px] text-st-text">{s.label}</span>
                <span className="text-[11.5px] leading-snug text-st-text-3">{s.hint}</span>
              </button>
            );
          })}
        </div>
      </PanelSection>

      {off ? null : (
        <PanelSection title="Place and size">
          <Segmented
            id="cap-pos"
            label="Where captions sit"
            size="sm"
            value={edl.captions.position ?? "bottom"}
            onChange={(v) => tl.apply((e) => setCaptions(e, { position: v as EdlCaptionPosition }))}
            items={[
              { id: "bottom", label: "Bottom" },
              { id: "middle", label: "Middle" },
              { id: "top", label: "Top" },
            ]}
          />
          <Segmented
            id="cap-size"
            label="Caption size"
            size="sm"
            value={edl.captions.size ?? "m"}
            onChange={(v) => tl.apply((e) => setCaptions(e, { size: v as EdlCaptionSize }))}
            items={[
              { id: "s", label: "Small" },
              { id: "m", label: "Medium" },
              { id: "l", label: "Large" },
            ]}
          />
        </PanelSection>
      )}

      {off ? null : (
        <PanelSection title="Words">
          <p className="text-[12px] text-st-text-3">Click a word to fix its spelling. Its timing stays.</p>
          {!groups.length ? <p className="text-[13px] text-st-text-3">No caption words yet. Re-voice a line in Voice to make them.</p> : null}
          {groups.map(({ it, n, words }) => {
            const isHidden = hidden.has(it.id);
            return (
              <div key={it.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[12px] text-st-text-3">
                  <span>Clip {n + 1}</span>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input type="checkbox" checked={!isHidden} onChange={(e) => tl.apply((x) => hideCaptions(x, it.id, !e.target.checked))} className="accent-[var(--st-gold)]" />
                    Show here
                  </label>
                </div>
                <div className={`flex flex-wrap gap-1 ${isHidden ? "opacity-40" : ""}`}>
                  {words.map(({ w, i }) =>
                    editing === i ? (
                      <input
                        key={i}
                        autoFocus
                        aria-label="Caption word"
                        value={draft}
                        maxLength={40}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={save}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") save();
                          if (e.key === "Escape") setEditing(null);
                        }}
                        className={cn(field, "w-28 px-1.5 py-0.5 text-[13px]")}
                      />
                    ) : (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          playhead.pause();
                          playhead.seekSeconds(w.start);
                          select([`w${i}`]);
                          setEditing(i);
                          setDraft(w.text);
                        }}
                        className={`rounded-md px-1.5 py-0.5 text-[13px] ${focusRing} ${selected.includes(`w${i}`) ? "bg-st-gold/25 text-st-text" : "text-st-text-2 hover:bg-st-hover hover:text-st-text"}`}
                      >
                        {w.text}
                      </button>
                    ),
                  )}
                </div>
              </div>
            );
          })}
        </PanelSection>
      )}
    </>
  );
}

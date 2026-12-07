"use client";

import { useState } from "react";
import { SpeakerSimpleHigh, SpeakerSimpleSlash } from "@phosphor-icons/react";
import { STUDIO_MUSIC_MOODS } from "@/lib/studio/catalog";
import { clipTypeOf, mainTrack, setClipVolume, setFadeOut, setMusic } from "@/lib/studio/timeline-edit";
import { cn } from "@/lib/utils";
import { btnGhost, focusRing } from "../../_components/ui";
import { PanelSection, useEditor } from "./context";
import { TYPE_LABEL } from "./ScenesPanel";
import { field } from "./TextPanel";

/** A slider that changes the timeline when you let go, so dragging it is one undo step. */
export function CommitSlider({ label, value, onCommit, max = 1, disabled }: { label: string; value: number; onCommit: (v: number) => void; max?: number; disabled?: boolean }) {
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? value;
  const commit = () => {
    if (draft !== null && draft !== value) onCommit(draft);
    setDraft(null);
  };
  return (
    <label className="flex items-center gap-3 text-[12.5px] text-st-text-2">
      <span className="w-24 flex-none">{label}</span>
      <input
        type="range"
        min={0}
        max={max}
        step={0.01}
        value={shown}
        disabled={disabled}
        onChange={(e) => setDraft(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        className="h-1 flex-1 accent-[var(--st-gold)] disabled:opacity-40"
      />
      <span className="w-9 text-right font-mono text-[11.5px] text-st-text-3">{Math.round(shown * 100)}%</span>
    </label>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-5 w-9 flex-none rounded-full transition-colors ${focusRing} ${on ? "bg-st-gold" : "bg-st-active"}`}
    >
      <span className={`absolute top-0.5 size-4 rounded-full transition-[left] ${on ? "left-[18px] bg-st-ink" : "left-0.5 bg-st-text-3"}`} />
    </button>
  );
}

/** Audio (E7): music mood, volume and dip; each clip's own sound; fade out at the end. */
export function AudioPanel({ musicOnly }: { musicOnly?: boolean } = {}) {
  const { tl } = useEditor();
  const edl = tl.edl;
  const track = edl.audio.find((a) => a.kind === "music");
  const clips = mainTrack(edl).filter((i) => i.clip && i.clip.kind !== "image" && i.clip.src);
  const remake = edl.music.remake;

  return (
    <>
      <PanelSection title="Music">
        <label className="flex flex-col gap-1.5 text-[12.5px] text-st-text-2">
          Mood
          <select aria-label="Music mood" value={remake ?? ""} onChange={(e) => tl.apply((x) => setMusic(x, { remake: e.target.value || null }))} className={cn(field, "py-1.5")}>
            <option value="">{track ? "Keep the current track" : "No music"}</option>
            {STUDIO_MUSIC_MOODS.map((m) => (
              <option key={m} value={m}>
                New track: {m}
              </option>
            ))}
          </select>
        </label>
        {remake ? <p className="text-[12px] text-st-text-3">A new {remake.toLowerCase()} track is made when you export. Until then the preview plays the current one.</p> : null}
        <CommitSlider label="Volume" value={edl.music.level} disabled={!track && !remake} onCommit={(v) => tl.apply((x) => setMusic(x, { level: v }))} />
        <CommitSlider
          label="Dip under voices"
          value={Math.max(0, edl.music.level - edl.music.ducked)}
          max={Math.max(0.01, edl.music.level)}
          disabled={!track && !remake}
          onCommit={(v) => tl.apply((x) => setMusic(x, { ducked: Math.max(0, x.music.level - v) }))}
        />
      </PanelSection>

      {musicOnly ? null : (
        <>
          <PanelSection title="Clip sound">
            {clips.length ? (
              <ul className="flex flex-col gap-2">
                {clips.map((it) => {
                  const n = mainTrack(edl).indexOf(it);
                  const v = it.clip!.volume;
                  return (
                    <li key={it.id} className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={v > 0 ? `Mute clip ${n + 1}` : `Unmute clip ${n + 1}`}
                        onClick={() => tl.apply((x) => setClipVolume(x, it.id, v > 0 ? 0 : 1))}
                        className={cn(btnGhost, "size-8 flex-none px-0")}
                      >
                        {v > 0 ? <SpeakerSimpleHigh size={15} weight="fill" /> : <SpeakerSimpleSlash size={15} weight="fill" className="text-st-text-3" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <CommitSlider label={`Clip ${n + 1} · ${TYPE_LABEL[clipTypeOf(it)]}`} value={v} onCommit={(x) => tl.apply((e) => setClipVolume(e, it.id, x))} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-[13px] text-st-text-3">No clip has its own sound.</p>
            )}
          </PanelSection>

          <PanelSection title="Ending" aside={<Switch label="Fade out at the end" on={Boolean(edl.fadeOut)} onChange={(on) => tl.apply((x) => setFadeOut(x, on))} />}>
            <p className="text-[13px] text-st-text-2">Fade the picture and sound out over the last second.</p>
          </PanelSection>
        </>
      )}
    </>
  );
}

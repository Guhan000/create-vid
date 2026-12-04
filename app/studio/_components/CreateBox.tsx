"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as Popover from "@radix-ui/react-dropdown-menu";
import { ArrowUp, CaretDown, Check, Image as ImageIcon, LockSimple, X } from "@phosphor-icons/react";
import {
  STUDIO_ASPECTS,
  STUDIO_ENTRIES,
  STUDIO_FORMATS,
  STUDIO_LENGTHS,
  STUDIO_TIERS,
  tierUnlocked,
  type StudioAspect,
  type StudioEntry,
  type StudioFormat,
  type StudioLength,
  type StudioTier,
} from "@/lib/studio/catalog";
import { readDefaults } from "@/lib/studio/defaults";

const IDEAS: Record<StudioEntry, string[]> = {
  anything: ["A detective cat solves a heist in a neon city", "Two rival chefs fall in love during a blackout", "A tiny robot learns to paint the sunrise"],
  presets: ["Pick a trend below, then add your twist", "Turn my pet into a movie hero", "A what-if story about the moon disappearing"],
  series: ["A family of dragons running a bakery, episode one", "A heist crew of grandmas, six episodes", "A ghost who haunts a startup office"],
};

const reducedQuery = "(prefers-reduced-motion: reduce)";
function subscribeReduced(cb: () => void) {
  const m = window.matchMedia(reducedQuery);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}

/** Cycles placeholder ideas with a light typing effect (static when motion is reduced). */
function useTypewriter(lines: string[], paused: boolean) {
  const reduced = useSyncExternalStore(subscribeReduced, () => window.matchMedia(reducedQuery).matches, () => true);
  const [typed, setTyped] = useState<{ lines: string[]; text: string }>({ lines, text: lines[0] ?? "" });
  useEffect(() => {
    if (paused || reduced) return;
    let line = 0;
    let i = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const full = lines[line] ?? "";
      i += deleting ? -1 : 1;
      setTyped({ lines, text: full.slice(0, i) });
      let wait = deleting ? 22 : 42;
      if (!deleting && i >= full.length) {
        deleting = true;
        wait = 2200;
      } else if (deleting && i <= 0) {
        deleting = false;
        line = (line + 1) % lines.length;
        wait = 300;
      }
      timer = setTimeout(tick, wait);
    };
    timer = setTimeout(tick, 600);
    return () => clearTimeout(timer);
  }, [lines, paused, reduced]);
  return reduced || typed.lines !== lines ? (lines[0] ?? "") : typed.text;
}

function Chip<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: readonly { id: T; label: string; hint?: string; locked?: boolean }[];
  onChange: (v: T) => void;
  disabled?: (id: T) => boolean;
}) {
  const current = options.find((o) => o.id === value);
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`${label}: ${current?.label ?? value}`}
          className="flex h-8 items-center gap-1.5 rounded-full border border-st-line px-3 text-[13px] text-st-text-2 transition-colors hover:border-st-line-strong hover:text-st-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60 data-[state=open]:border-st-line-strong data-[state=open]:text-st-text"
        >
          {current?.label}
          {current?.hint ? <span className="text-st-text-3">· {current.hint}</span> : null}
          <CaretDown size={12} weight="bold" className="text-st-text-3" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={8} className="studio-root z-50 min-w-44 rounded-xl border border-st-line bg-st-elevated p-1.5 text-[14px] shadow-xl">
          <Popover.Label className="px-2.5 pb-1 pt-1.5 text-[11px] uppercase tracking-[0.12em] text-st-text-3">{label}</Popover.Label>
          {options.map((o) => {
            const off = disabled?.(o.id) ?? false;
            return (
              <Popover.Item
                key={o.id}
                disabled={off}
                onSelect={() => onChange(o.id)}
                className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-st-text outline-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-st-hover data-[disabled]:text-st-text-3"
              >
                <span className="flex-1">
                  {o.label}
                  {o.hint ? <span className="text-st-text-3"> · {o.hint}</span> : null}
                </span>
                {off ? <LockSimple size={14} weight="light" /> : o.id === value ? <Check size={14} className="text-st-gold" /> : null}
              </Popover.Item>
            );
          })}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function CreateBox({ planId }: { planId: string | null }) {
  const [entry, setEntry] = useState<StudioEntry>("anything");
  const [prompt, setPrompt] = useState("");
  const [format, setFormat] = useState<StudioFormat>("auto");
  const [length, setLength] = useState<StudioLength>("30");
  const [aspect, setAspect] = useState<StudioAspect>("9:16");
  const [tier, setTier] = useState<StudioTier>("better");
  const [refs, setRefs] = useState<{ name: string; url: string }[]>([]);
  const [note, setNote] = useState<string | null>(null);
  // Saved defaults from Settings (browser storage), applied once after mount.
  useEffect(() => {
    const d = readDefaults();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from localStorage
    setLength(d.length);
    setAspect(d.aspect);
    setTier(tierUnlocked(d.tier, planId) ? d.tier : "better");
  }, [planId]);
  const fileRef = useRef<HTMLInputElement>(null);
  const placeholder = useTypewriter(IDEAS[entry], prompt.length > 0);

  const refsNow = useRef(refs);
  useEffect(() => {
    refsNow.current = refs;
  }, [refs]);
  useEffect(() => () => refsNow.current.forEach((r) => URL.revokeObjectURL(r.url)), []);

  function addRefs(files: FileList | null) {
    if (!files) return;
    const next = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, 4 - refs.length)
      .map((f) => ({ name: f.name, url: URL.createObjectURL(f) }));
    setRefs((r) => [...r, ...next]);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim()) return;
    // R1a connects this to the planner; until then nothing is generated or charged.
    setNote("Generation connects in the next build step.");
  }

  const tiers = STUDIO_TIERS.map((t) => ({ id: t.id, label: t.label, hint: t.model }));

  return (
    <form onSubmit={submit} className="w-full">
      <div role="radiogroup" aria-label="Start from" className="mx-auto mb-4 flex w-fit gap-1 rounded-full border border-st-line p-1">
        {STUDIO_ENTRIES.map((e) => (
          <button
            key={e.id}
            type="button"
            role="radio"
            aria-checked={entry === e.id}
            onClick={() => setEntry(e.id)}
            className={`h-8 rounded-full px-4 text-[13px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60 ${
              entry === e.id ? "bg-st-text text-st-bg" : "text-st-text-2 hover:text-st-text"
            }`}
          >
            {e.label}
          </button>
        ))}
      </div>

      <div className="st-conic-edge rounded-[22px] p-3 shadow-[0_30px_80px_rgba(0,0,0,0.45)] sm:p-4">
        <label htmlFor="studio-prompt" className="sr-only">
          Describe your video
        </label>
        <textarea
          id="studio-prompt"
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value);
            setNote(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit(e);
          }}
          rows={3}
          placeholder={placeholder}
          className="block min-h-24 w-full resize-none bg-transparent px-1.5 py-1 text-[17px] leading-relaxed text-st-text outline-none placeholder:text-st-text-3"
        />

        {refs.length ? (
          <ul className="mb-2 flex gap-2 px-1.5" aria-label="References">
            {refs.map((r) => (
              <li key={r.url} className="group relative size-14 overflow-hidden rounded-lg border border-st-line">
                {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
                <img src={r.url} alt={r.name} className="size-full object-cover" />
                <button
                  type="button"
                  aria-label={`Remove ${r.name}`}
                  onClick={() => {
                    URL.revokeObjectURL(r.url);
                    setRefs((all) => all.filter((x) => x.url !== r.url));
                  }}
                  className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-st-bg/80 text-st-text opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
                >
                  <X size={11} weight="bold" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-wrap items-center gap-1.5">
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addRefs(e.target.files)} />
          <button
            type="button"
            aria-label="Add reference images"
            disabled={refs.length >= 4}
            onClick={() => fileRef.current?.click()}
            className="grid size-8 place-items-center rounded-full border border-st-line text-st-text-2 transition-colors hover:border-st-line-strong hover:text-st-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60 disabled:opacity-40"
          >
            <ImageIcon size={16} weight="light" />
          </button>
          <Chip label="Format" value={format} options={STUDIO_FORMATS} onChange={setFormat} />
          <Chip label="Length" value={length} options={STUDIO_LENGTHS} onChange={setLength} />
          <Chip label="Aspect" value={aspect} options={STUDIO_ASPECTS} onChange={setAspect} />
          <Chip label="Model" value={tier} options={tiers} onChange={setTier} disabled={(id) => !tierUnlocked(id, planId)} />
          <button
            type="submit"
            aria-label="Create"
            disabled={!prompt.trim()}
            className="ml-auto grid size-10 place-items-center rounded-full bg-st-text text-st-bg transition-[opacity,transform] duration-200 hover:opacity-90 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60 disabled:opacity-30"
          >
            <ArrowUp size={18} weight="bold" />
          </button>
        </div>
      </div>
      <p role="status" className="mt-3 min-h-5 text-center text-[13px] text-st-text-3">
        {note}
      </p>
    </form>
  );
}

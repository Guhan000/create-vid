"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import {
  CaretDown,
  Check,
  Crown,
  FilmSlate,
  FilmStrip,
  type Icon,
  Lightning,
  LockSimple,
  MagicWand,
  MaskHappy,
  MicrophoneStage,
  Palette,
  Plus,
  Sparkle,
  StarFour,
  TelevisionSimple,
  Timer,
  VideoCamera,
  X,
} from "@phosphor-icons/react";
import {
  STUDIO_ASPECTS,
  STUDIO_ENTRIES,
  STUDIO_FORMATS,
  STUDIO_LENGTHS,
  STUDIO_LOOKS,
  STUDIO_TIERS,
  estimateCredits,
  tierUnlocked,
  type StudioAspect,
  type StudioEntry,
  type StudioFormat,
  type StudioLength,
  type StudioLook,
  type StudioTier,
} from "@/lib/studio/catalog";
import { readDefaults } from "@/lib/studio/defaults";

const IDEAS: Record<StudioEntry, string[]> = {
  anything: ["A detective cat solves a heist in a neon city", "Two rival chefs fall in love during a blackout", "A tiny robot learns to paint the sunrise"],
  presets: ["Pick a preset below, then add your twist", "Turn my pet into a movie hero", "A what-if story about the moon disappearing"],
  series: ["A family of dragons running a bakery, episode one", "A heist crew of grandmas, six episodes", "A ghost who haunts a startup office"],
};

const ENTRY_ICONS: Record<StudioEntry, Icon> = { anything: Sparkle, presets: MagicWand, series: FilmSlate };
const FORMAT_ICONS: Record<StudioFormat, Icon> = { auto: Sparkle, clip: VideoCamera, drama: MaskHappy, narrated: MicrophoneStage, episode: TelevisionSimple, film: FilmStrip };
const TIER_ICONS: Record<StudioTier, Icon> = { good: Lightning, better: StarFour, best: Crown };
/** Tile colors for the setting cards (flat, one hue each). */
const TINT = { refs: "#2A2A2F", format: "#6B55D6", look: "#C9406F" };

const SUGGESTIONS: { label: string; icon: Icon; format: StudioFormat; prompt: string }[] = [
  { label: "Micro drama", icon: MaskHappy, format: "drama", prompt: "A micro drama: a bride discovers her groom's twin brother at the wedding" },
  { label: "Pet as a hero", icon: Sparkle, format: "clip", prompt: "My dog as the hero of an epic action movie trailer" },
  { label: "What if…", icon: MicrophoneStage, format: "narrated", prompt: "What if humans could hibernate through winter?" },
  { label: "Horror short", icon: FilmStrip, format: "drama", prompt: "A babysitter hears the baby monitor whisper her name" },
  { label: "Product ad", icon: VideoCamera, format: "clip", prompt: "A cinematic commercial for a minimalist watch, slow reveal" },
];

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

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/80";
const menuPanel = "studio-root z-[30] min-w-52 rounded-xl bg-st-elevated p-1 text-[14px] shadow-[0_16px_40px_rgba(0,0,0,0.55)]";

function AspectGlyph({ aspect, size = 14 }: { aspect: string; size?: number }) {
  const [w, h] = aspect.split(":").map(Number);
  const scale = size / Math.max(w, h);
  return <span aria-hidden style={{ width: w * scale, height: h * scale }} className="rounded-[2px] border-[1.5px] border-current" />;
}

type Option<T> = { id: T; label: string; hint?: string; icon?: React.ReactNode };

function OptionMenu<T extends string>({ label, value, options, onChange, locked, children }: { label: string; value: T; options: readonly Option<T>[]; onChange: (v: T) => void; locked?: (id: T) => boolean; children: React.ReactElement }) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>{children}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="start" sideOffset={6} className={menuPanel}>
          <Menu.Label className="px-2.5 py-1.5 text-[12px] text-st-text-3">{label}</Menu.Label>
          {options.map((o) => {
            const off = locked?.(o.id) ?? false;
            const on = o.id === value;
            return (
              <Menu.Item
                key={o.id}
                disabled={off}
                onSelect={() => onChange(o.id)}
                className={`flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 outline-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-st-hover data-[disabled]:opacity-45 ${on ? "text-st-text" : "text-st-text-2"}`}
              >
                {o.icon ? <span className="grid w-4 place-items-center text-st-text-3">{o.icon}</span> : null}
                <span className="flex-1 truncate">
                  {o.label}
                  {o.hint ? <span className="text-st-text-3"> {o.hint}</span> : null}
                </span>
                {off ? <LockSimple size={14} /> : on ? <Check size={14} weight="bold" className="text-st-gold" /> : null}
              </Menu.Item>
            );
          })}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** A setting card: colored tile, small mono label, the current value. */
const cardClass = `flex h-[52px] min-w-[150px] flex-1 items-center gap-2.5 rounded-xl bg-st-hover px-2 text-left transition-colors duration-150 hover:bg-st-active data-[state=open]:bg-st-active ${focus}`;
function CardBody({ tint, tile, label, value }: { tint: string; tile: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <>
      <span style={{ backgroundColor: tint }} className="grid size-9 flex-none place-items-center overflow-hidden rounded-lg text-white">
        {tile}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-mono text-[10.5px] text-st-text-3">{label}</span>
        <span className="truncate text-[14px] leading-tight text-st-text">{value}</span>
      </span>
    </>
  );
}

/** A compact toolbar pill under the prompt. */
const pillClass = `flex h-8 flex-none items-center gap-1.5 rounded-lg bg-st-hover px-2.5 text-[13px] text-st-text transition-colors duration-150 hover:bg-st-active data-[state=open]:bg-st-active ${focus}`;

export type CreateBoxHandle = { usePreset: (prompt: string, format: StudioFormat) => void };

export const CreateBox = forwardRef<CreateBoxHandle, { planId: string | null }>(function CreateBox({ planId }, ref) {
  const [entry, setEntry] = useState<StudioEntry>("anything");
  const [prompt, setPrompt] = useState("");
  const [format, setFormat] = useState<StudioFormat>("auto");
  const [look, setLook] = useState<StudioLook>("auto");
  const [length, setLength] = useState<StudioLength>("30");
  const [aspect, setAspect] = useState<StudioAspect>("9:16");
  const [tier, setTier] = useState<StudioTier>("better");
  const [refs, setRefs] = useState<{ name: string; url: string }[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const placeholder = useTypewriter(IDEAS[entry], prompt.length > 0);

  function fill(p: string, f: StudioFormat) {
    setPrompt(p);
    setFormat(f);
    setNote(null);
    textRef.current?.focus();
  }

  useImperativeHandle(ref, () => ({
    usePreset(p, f) {
      setEntry("presets");
      fill(p, f);
    },
  }));

  // Saved defaults from Settings (browser storage), applied once after mount.
  useEffect(() => {
    const d = readDefaults();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from localStorage
    setLength(d.length);
    setAspect(d.aspect);
    setTier(tierUnlocked(d.tier, planId) ? d.tier : "better");
  }, [planId]);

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
    if (!prompt.trim()) {
      textRef.current?.focus();
      return;
    }
    // R1a connects this to the planner; until then nothing is generated or charged.
    setNote("Generation connects in the next build step.");
  }

  const cost = estimateCredits(tier, length);
  const tierInfo = STUDIO_TIERS.find((t) => t.id === tier) ?? STUDIO_TIERS[1];
  const TierIcon = TIER_ICONS[tier];
  const FormatIcon = FORMAT_ICONS[format];

  return (
    <form onSubmit={submit} className="w-full">
      <div className="flex flex-col gap-2 sm:flex-row">
        {/* Start from */}
        <div role="radiogroup" aria-label="Start from" className="flex gap-1 rounded-2xl bg-st-elevated p-1 sm:w-[76px] sm:flex-col">
          {STUDIO_ENTRIES.map((e) => {
            const I = ENTRY_ICONS[e.id];
            const on = entry === e.id;
            return (
              <button
                key={e.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setEntry(e.id)}
                className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11.5px] transition-colors duration-150 ${focus} ${on ? "bg-st-active text-st-text" : "text-st-text-3 hover:bg-st-hover hover:text-st-text"}`}
              >
                <I size={18} weight={on ? "fill" : "regular"} />
                {e.id === "series" ? "Series" : e.label}
              </button>
            );
          })}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2 rounded-[20px] bg-st-elevated p-2">
          {/* Setting cards */}
          <div className="-mx-0.5 flex gap-2 overflow-x-auto px-0.5 [scrollbar-width:none]">
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addRefs(e.target.files)} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={refs.length >= 4} aria-label={`References, ${refs.length} of 4. Add images`} className={`${cardClass} disabled:cursor-default`}>
              <CardBody
                tint={TINT.refs}
                label="References"
                value={<span className="font-mono">{refs.length}/4</span>}
                tile={
                  refs[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- local preview
                    <img src={refs[0].url} alt="" className="size-full object-cover" />
                  ) : (
                    <Plus size={16} weight="bold" />
                  )
                }
              />
            </button>
            <OptionMenu
              label="Format"
              value={format}
              onChange={setFormat}
              options={STUDIO_FORMATS.map((f) => {
                const I = FORMAT_ICONS[f.id];
                return { ...f, icon: <I size={15} /> };
              })}
            >
              <button type="button" aria-label={`Format: ${format}`} className={cardClass}>
                <CardBody tint={TINT.format} tile={<FormatIcon size={17} weight="fill" />} label="Format" value={STUDIO_FORMATS.find((f) => f.id === format)?.label} />
              </button>
            </OptionMenu>
            <OptionMenu label="Look" value={look} onChange={setLook} options={STUDIO_LOOKS}>
              <button type="button" aria-label={`Look: ${look}`} className={cardClass}>
                <CardBody tint={TINT.look} tile={<Palette size={17} weight="fill" />} label="Look" value={STUDIO_LOOKS.find((l) => l.id === look)?.label} />
              </button>
            </OptionMenu>
          </div>

          {/* Prompt + Generate */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex min-w-0 flex-1 flex-col">
              <label htmlFor="studio-prompt" className="sr-only">
                Describe your video
              </label>
              <textarea
                id="studio-prompt"
                ref={textRef}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  setNote(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit(e);
                }}
                rows={2}
                placeholder={placeholder}
                className="block min-h-[64px] w-full resize-none bg-transparent px-2 pt-2 text-[15.5px] leading-relaxed text-st-text outline-none placeholder:text-st-text-3"
              />
              <div className="-mx-0.5 flex items-center gap-1.5 overflow-x-auto px-0.5 pt-1 [scrollbar-width:none]">
                {refs.map((r) => (
                  <span key={r.url} className="group relative size-8 flex-none overflow-hidden rounded-lg">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
                    <img src={r.url} alt={r.name} className="size-full object-cover" />
                    <button
                      type="button"
                      aria-label={`Remove ${r.name}`}
                      onClick={() => {
                        URL.revokeObjectURL(r.url);
                        setRefs((all) => all.filter((x) => x.url !== r.url));
                      }}
                      className="absolute inset-0 grid place-items-center bg-black/60 text-white opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
                    >
                      <X size={12} weight="bold" />
                    </button>
                  </span>
                ))}
                <OptionMenu
                  label="Model"
                  value={tier}
                  onChange={setTier}
                  locked={(id) => !tierUnlocked(id, planId)}
                  options={STUDIO_TIERS.map((t) => {
                    const I = TIER_ICONS[t.id];
                    return { id: t.id, label: `${t.label} · ${t.model}`, hint: t.resolution, icon: <I size={15} /> };
                  })}
                >
                  <button type="button" className={pillClass}>
                    <TierIcon size={14} weight="fill" className="text-st-gold" />
                    {tierInfo.model}
                    <CaretDown size={11} className="text-st-text-3" />
                  </button>
                </OptionMenu>
                <OptionMenu label="Aspect" value={aspect} onChange={setAspect} options={STUDIO_ASPECTS.map((a) => ({ ...a, icon: <AspectGlyph aspect={a.id} size={13} /> }))}>
                  <button type="button" className={pillClass}>
                    <AspectGlyph aspect={aspect} />
                    <span className="font-mono text-[12.5px]">{aspect}</span>
                  </button>
                </OptionMenu>
                <OptionMenu label="Length" value={length} onChange={setLength} options={STUDIO_LENGTHS}>
                  <button type="button" className={pillClass}>
                    <Timer size={14} />
                    <span className="font-mono text-[12.5px]">{STUDIO_LENGTHS.find((l) => l.id === length)?.label}</span>
                  </button>
                </OptionMenu>
                <span className="hidden flex-none pl-1 font-mono text-[11.5px] text-st-text-3 lg:inline">{tierInfo.resolution}</span>
              </div>
            </div>

            <button
              type="submit"
              className={`flex h-12 flex-none items-center justify-center gap-3 rounded-xl bg-st-gold px-5 text-st-ink transition-colors duration-150 hover:bg-st-gold-hover active:bg-st-gold sm:h-auto sm:min-h-[104px] sm:w-[128px] sm:flex-col sm:gap-1 ${focus}`}
            >
              <span className="font-st-display text-[14px] font-extrabold uppercase tracking-[0.02em]">Generate</span>
              <span className="flex items-center gap-1 font-mono text-[12.5px]">
                <Sparkle size={11} weight="fill" />
                {cost.toLocaleString()}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Suggestions */}
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((s) => {
          const I = s.icon;
          return (
            <button
              key={s.label}
              type="button"
              onClick={() => fill(s.prompt, s.format)}
              className={`flex h-8 items-center gap-1.5 rounded-full bg-st-elevated px-3 text-[13px] text-st-text-2 transition-colors duration-150 hover:bg-st-hover hover:text-st-text ${focus}`}
            >
              <I size={14} className="text-st-text-3" />
              {s.label}
            </button>
          );
        })}
      </div>

      <p role="status" className="mt-3 min-h-5 text-center text-[13px] text-st-text-2">
        {note}
      </p>
    </form>
  );
});

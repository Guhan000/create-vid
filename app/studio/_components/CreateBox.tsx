"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import {
  ArrowRight,
  Check,
  Crown,
  FilmSlate,
  FilmStrip,
  ImageSquare,
  type Icon,
  Lightning,
  LockSimple,
  MagicWand,
  MaskHappy,
  MicrophoneStage,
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
  STUDIO_TIERS,
  estimateCredits,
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

const ENTRY_ICONS: Record<StudioEntry, Icon> = { anything: Sparkle, presets: MagicWand, series: FilmSlate };
const FORMAT_ICONS: Record<StudioFormat, Icon> = { auto: Sparkle, clip: VideoCamera, drama: MaskHappy, narrated: MicrophoneStage, episode: TelevisionSimple, film: FilmStrip };
const TIER_ICONS: Record<StudioTier, Icon> = { good: Lightning, better: StarFour, best: Crown };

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

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/70";

function AspectGlyph({ aspect }: { aspect: string }) {
  const [w, h] = aspect.split(":").map(Number);
  const scale = 18 / Math.max(w, h);
  return <span aria-hidden style={{ width: w * scale, height: h * scale }} className="rounded-[3px] border-[1.5px] border-current" />;
}

const cardBase = `st-raised group flex h-[58px] min-w-[138px] flex-1 items-center gap-3 rounded-2xl px-2.5 text-left transition-[border-color,box-shadow] duration-200 hover:border-st-line-strong ${focus}`;

function CardText({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-st-text-3">{label}</span>
      <span className="truncate text-[14.5px] font-medium text-st-text">{children}</span>
    </span>
  );
}

/** One labeled option card (mono label over the value) that opens a menu. */
function OptionCard<T extends string>({
  label,
  value,
  options,
  onChange,
  locked,
  visual,
  showHint,
}: {
  label: string;
  value: T;
  options: readonly { id: T; label: string; hint?: string; icon?: React.ReactNode }[];
  onChange: (v: T) => void;
  locked?: (id: T) => boolean;
  visual: React.ReactNode;
  /** Show the first part of the hint beside the value (the model name on the Model card). */
  showHint?: boolean;
}) {
  const current = options.find((o) => o.id === value);
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <button type="button" aria-label={`${label}: ${current?.label ?? value}`} className={`${cardBase} ${showHint ? "min-w-[178px]" : ""} data-[state=open]:border-st-gold/40 data-[state=open]:shadow-st-glow-soft`}>
          <span className="st-tile size-9 flex-none text-st-text group-data-[state=open]:text-st-gold">{visual}</span>
          <CardText label={label}>
            {current?.label}
            {showHint && current?.hint ? <span className="font-normal text-st-text-2"> · {current.hint.split(" · ")[0]}</span> : null}
          </CardText>
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="start" sideOffset={8} className="studio-root z-[30] min-w-60 rounded-2xl border border-st-line bg-st-elevated p-1.5 text-[14px] shadow-2xl">
          <Menu.Label className="px-2.5 pb-1.5 pt-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-st-text-3">{label}</Menu.Label>
          {options.map((o) => {
            const off = locked?.(o.id) ?? false;
            const on = o.id === value;
            return (
              <Menu.Item
                key={o.id}
                disabled={off}
                onSelect={() => onChange(o.id)}
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 outline-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-st-hover data-[disabled]:opacity-45 ${on ? "text-st-text" : "text-st-text-2"}`}
              >
                {o.icon ? <span className={`st-tile size-7 flex-none ${on ? "st-tile-gold" : ""}`}>{o.icon}</span> : null}
                <span className="flex-1">
                  {o.label}
                  {o.hint ? <span className="text-st-text-3"> · {o.hint}</span> : null}
                </span>
                {off ? <LockSimple size={14} weight="duotone" /> : on ? <Check size={15} weight="bold" className="text-st-gold" /> : null}
              </Menu.Item>
            );
          })}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

export type CreateBoxHandle = { usePreset: (prompt: string, format: StudioFormat) => void };

export const CreateBox = forwardRef<CreateBoxHandle, { planId: string | null }>(function CreateBox({ planId }, ref) {
  const [entry, setEntry] = useState<StudioEntry>("anything");
  const [prompt, setPrompt] = useState("");
  const [format, setFormat] = useState<StudioFormat>("auto");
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
    if (!prompt.trim()) return;
    // R1a connects this to the planner; until then nothing is generated or charged.
    setNote("Generation connects in the next build step.");
  }

  const cost = estimateCredits(tier, length);
  const tierInfo = STUDIO_TIERS.find((t) => t.id === tier) ?? STUDIO_TIERS[1];
  const TierIcon = TIER_ICONS[tier];
  const FormatIcon = FORMAT_ICONS[format];

  return (
    <form onSubmit={submit} className="w-full">
      <div className="st-conic-edge relative rounded-[30px] p-2 shadow-[0_40px_120px_-40px_rgba(217,178,90,0.35),0_30px_80px_-30px_rgba(0,0,0,0.9)]">
        <div className="flex flex-col gap-2 sm:flex-row">
          {/* Start from */}
          <div role="radiogroup" aria-label="Start from" className="flex gap-1.5 rounded-[22px] bg-st-bg/60 p-1.5 sm:w-[84px] sm:flex-col">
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
                  className={`flex flex-1 flex-col items-center justify-center gap-1.5 rounded-[16px] px-1 py-2.5 text-[11.5px] leading-tight transition-[background-color,box-shadow,color] duration-200 ${focus} ${
                    on ? "st-nav-active" : "text-st-text-3 hover:bg-st-elevated/70 hover:text-st-text"
                  }`}
                >
                  <I size={20} weight={on ? "fill" : "duotone"} className={on ? "text-st-gold" : ""} />
                  <span className="text-center">{e.id === "series" ? "Series" : e.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {/* Options */}
            <div className="-mx-0.5 flex gap-2 overflow-x-auto px-0.5 pb-0.5 [scrollbar-width:none]">
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addRefs(e.target.files)} />
              <button type="button" onClick={() => fileRef.current?.click()} disabled={refs.length >= 4} aria-label={`References: ${refs.length} of 4. Add images`} className={`${cardBase} disabled:opacity-60`}>
                <span className="st-tile size-9 flex-none overflow-hidden text-st-text">
                  {refs[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- local preview
                    <img src={refs[0].url} alt="" className="size-full object-cover" />
                  ) : (
                    <Plus size={17} weight="bold" />
                  )}
                </span>
                <CardText label="References">
                  <span className="font-mono">{refs.length}/4</span>
                </CardText>
              </button>
              <OptionCard
                label="Format"
                value={format}
                onChange={setFormat}
                visual={<FormatIcon size={18} weight="duotone" />}
                options={STUDIO_FORMATS.map((f) => {
                  const I = FORMAT_ICONS[f.id];
                  return { ...f, icon: <I size={15} weight="duotone" /> };
                })}
              />
              <OptionCard label="Length" value={length} onChange={setLength} visual={<Timer size={18} weight="duotone" />} options={STUDIO_LENGTHS} />
              <OptionCard label="Aspect" value={aspect} onChange={setAspect} visual={<AspectGlyph aspect={aspect} />} options={STUDIO_ASPECTS.map((a) => ({ ...a, icon: <AspectGlyph aspect={a.id} /> }))} />
              <OptionCard
                label="Model"
                showHint
                value={tier}
                onChange={setTier}
                locked={(id) => !tierUnlocked(id, planId)}
                visual={<TierIcon size={18} weight="duotone" />}
                options={STUDIO_TIERS.map((t) => {
                  const I = TIER_ICONS[t.id];
                  return { id: t.id, label: t.label, hint: `${t.model} · ${t.resolution}`, icon: <I size={15} weight="duotone" /> };
                })}
              />
            </div>

            {/* Prompt + Generate */}
            <div className="flex flex-col gap-2 rounded-[22px] border border-st-line bg-st-bg/70 p-2 sm:flex-row">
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
                  rows={3}
                  placeholder={placeholder}
                  className="block min-h-[92px] w-full resize-none bg-transparent px-3 pt-2.5 text-[16.5px] leading-relaxed text-st-text outline-none placeholder:text-st-text-3"
                />
                <div className="flex items-center gap-1.5 px-1.5 pb-1">
                  <button
                    type="button"
                    aria-label="Add reference images"
                    disabled={refs.length >= 4}
                    onClick={() => fileRef.current?.click()}
                    className={`grid size-8 place-items-center rounded-full border border-st-line text-st-text-2 transition-colors hover:border-st-line-strong hover:text-st-text disabled:opacity-40 ${focus}`}
                  >
                    <ImageSquare size={16} weight="duotone" />
                  </button>
                  {refs.map((r) => (
                    <span key={r.url} className="group relative size-8 overflow-hidden rounded-lg ring-1 ring-st-line-strong">
                      {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
                      <img src={r.url} alt={r.name} className="size-full object-cover" />
                      <button
                        type="button"
                        aria-label={`Remove ${r.name}`}
                        onClick={() => {
                          URL.revokeObjectURL(r.url);
                          setRefs((all) => all.filter((x) => x.url !== r.url));
                        }}
                        className="absolute inset-0 grid place-items-center bg-black/60 text-st-text opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
                      >
                        <X size={12} weight="bold" />
                      </button>
                    </span>
                  ))}
                  <span className="ml-auto hidden font-mono text-[11px] text-st-text-3 sm:block">
                    {tierInfo.model} · {tierInfo.resolution}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={!prompt.trim()}
                className={`st-gold-btn flex h-14 flex-none flex-row items-center justify-center gap-3 rounded-[18px] px-5 sm:h-auto sm:w-[136px] sm:flex-col sm:gap-1.5 ${focus}`}
              >
                <span className="flex items-center gap-1.5 font-st-display text-[13px] font-extrabold uppercase tracking-[0.06em] [font-stretch:112%]">
                  Generate
                  <ArrowRight size={14} weight="bold" />
                </span>
                <span className="flex items-center gap-1 font-mono text-[12.5px] font-medium opacity-80">
                  <Sparkle size={12} weight="fill" />
                  {cost.toLocaleString()}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Suggestions */}
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((s) => {
          const I = s.icon;
          return (
            <button
              key={s.label}
              type="button"
              onClick={() => fill(s.prompt, s.format)}
              className={`flex h-9 items-center gap-2 rounded-full border border-dashed border-st-line-strong bg-st-surface/60 px-3.5 text-[13px] text-st-text-2 transition-colors hover:border-st-gold/50 hover:text-st-text ${focus}`}
            >
              <I size={15} weight="duotone" className="text-st-gold" />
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

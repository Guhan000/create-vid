"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  CaretDown,
  ChartBar,
  Check,
  CircleNotch,
  Coins,
  Crown,
  FilmSlate,
  FilmStrip,
  Ghost,
  type Icon,
  ImageSquare,
  Images,
  Lightning,
  ClosedCaptioning,
  MagicWand,
  MusicNotes,
  MaskHappy,
  MicrophoneStage,
  Package,
  Palette,
  PawPrint,
  Presentation,
  Question,
  Sparkle,
  StarFour,
  TelevisionSimple,
  Timer,
  UsersThree,
  VideoCamera,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import {
  STUDIO_ASPECTS,
  STUDIO_ENTRIES,
  STUDIO_FORMATS,
  STUDIO_LENGTHS,
  STUDIO_CAPTIONS,
  STUDIO_LOOKS,
  STUDIO_VISUALS,
  STUDIO_TIERS,
  LONG_FORMATS,
  LONG_MIN_PLAN,
  LONG_MINUTES,
  LONG_TIERS,
  OVERHEAD_CREDITS_PER_SECOND,
  planAtLeast,
  tierUnlocked,
  type LongMinutes,
  type StudioAspect,
  type StudioCaption,
  type StudioEntry,
  type StudioFormat,
  type StudioLength,
  type StudioLook,
  type StudioVisuals,
  type StudioTier,
} from "@/lib/studio/catalog";
import { readDefaults } from "@/lib/studio/defaults";
import type { EngineScriptCheck } from "@/lib/studio/engine-client";
import type { RemixSeed } from "@/lib/studio/share";
import { checkScriptAction, createEpisodeAction, rewriteScriptAction } from "../make/actions";
import { CastMenu, type CastChoice } from "./CastMenu";
import { OptionMenu } from "./OptionMenu";
import { focusRing as focus } from "./ui";
import { uploadStudioImage } from "./upload";

const IDEAS: Record<StudioEntry, string[]> = {
  anything: ["A detective cat solves a heist in a neon city", "Two rival chefs fall in love during a blackout", "A tiny robot learns to paint the sunrise"],
  presets: ["Pick a preset below, then add your twist", "Turn my pet into a movie hero", "A what-if story about the moon disappearing"],
  series: ["A family of dragons running a bakery, episode one", "A heist crew of grandmas, six episodes", "A ghost who haunts a startup office"],
};

const ENTRY_ICONS: Record<StudioEntry, Icon> = { anything: Sparkle, presets: MagicWand, series: FilmSlate };
const FORMAT_ICONS: Record<StudioFormat, Icon> = { auto: Sparkle, clip: VideoCamera, drama: MaskHappy, narrated: MicrophoneStage, explainer: Presentation, motion: ChartBar, episode: TelevisionSimple, film: FilmStrip };
const TIER_ICONS: Record<StudioTier, Icon> = { good: Lightning, better: StarFour, best: Crown };
const MAX_REFS = 4;

const SUGGESTIONS: { label: string; icon: Icon; format: StudioFormat; prompt: string }[] = [
  { label: "Micro drama", icon: MaskHappy, format: "drama", prompt: "A micro drama: a bride discovers her groom's twin brother at the wedding" },
  { label: "Pet as a hero", icon: PawPrint, format: "clip", prompt: "My dog as the hero of an epic action movie trailer" },
  { label: "What if…", icon: Question, format: "narrated", prompt: "What if humans could hibernate through winter?" },
  { label: "Horror short", icon: Ghost, format: "drama", prompt: "A babysitter hears the baby monitor whisper her name" },
  { label: "Product ad", icon: Package, format: "clip", prompt: "A cinematic commercial for a minimalist watch, slow reveal" },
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


function AspectGlyph({ aspect, size = 14 }: { aspect: string; size?: number }) {
  const [w, h] = aspect.split(":").map(Number);
  const scale = size / Math.max(w, h);
  return <span aria-hidden style={{ width: w * scale, height: h * scale }} className="flex-none rounded-[2px] border-[1.5px] border-current" />;
}

/** A setting card: filled icon, small mono label, the current value. */
const cardClass = `group flex h-[54px] min-w-[156px] flex-1 items-center gap-3 rounded-xl border border-st-line bg-st-hover px-3 text-left transition-colors duration-150 hover:border-st-line-strong hover:bg-st-active data-[state=open]:border-st-line-strong data-[state=open]:bg-st-active ${focus}`;
function CardBody({ icon, label, value, caret = true }: { icon: React.ReactNode; label: string; value: React.ReactNode; caret?: boolean }) {
  return (
    <>
      <span className="grid size-7 flex-none place-items-center text-st-text-2 transition-colors group-hover:text-st-text">{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-mono text-[10.5px] text-st-text-3">{label}</span>
        <span className="truncate text-[14px] leading-tight text-st-text">{value}</span>
      </span>
      {caret ? <CaretDown size={12} weight="bold" className="flex-none text-st-text-3" /> : null}
    </>
  );
}

/** A compact toolbar pill under the prompt. */
const pillClass = `flex h-8 flex-none items-center gap-1.5 rounded-lg border border-st-line bg-st-hover px-2.5 text-[13px] text-st-text transition-colors duration-150 hover:border-st-line-strong hover:bg-st-active data-[state=open]:bg-st-active ${focus}`;

export type CreateBoxHandle = { usePreset: (prompt: string, format: StudioFormat) => void };

type Ref = { name: string; url: string; key?: string; uploading: boolean };

export const CreateBox = forwardRef<
  CreateBoxHandle,
  {
    planId: string | null;
    /** The Presets chip: show the preset shelf (Home). */ onPresets?: () => void;
    /** Saved characters for the Cast pill (R3). */ characters?: CastChoice[];
    /** "Make one like this" (R4 · W3): a shared video's settings, and its idea if shared. */ seed?: RemixSeed | null;
  }
>(function CreateBox({ planId, onPresets, characters = [], seed = null }, ref) {
  const reduce = useReducedMotion();
  const router = useRouter();
  const [entry, setEntry] = useState<StudioEntry>("anything");
  const [mode, setMode] = useState<"idea" | "script">(seed?.idea?.mode ?? "idea");
  const [prompt, setPrompt] = useState(seed?.idea?.text ?? "");
  const [busy, setBusy] = useState<null | "create" | "check" | "rewrite">(null);
  const [check, setCheck] = useState<EngineScriptCheck | null>(null);
  const [format, setFormat] = useState<StudioFormat>(seed?.format ?? "auto");
  const [look, setLook] = useState<StudioLook>(seed?.look ?? "auto");
  const [length, setLength] = useState<StudioLength>(seed?.length ?? "30");
  const [aspect, setAspect] = useState<StudioAspect>(seed?.aspect ?? "9:16");
  const [tier, setTier] = useState<StudioTier>(seed?.tier ?? "better");
  const [music, setMusic] = useState(seed?.music ?? true);
  const [captions, setCaptions] = useState<StudioCaption>(seed?.captionStyle ?? "auto");
  const [visuals, setVisuals] = useState<StudioVisuals>(seed?.visuals ?? "auto");
  // R7: a 3–10 min video's minutes (L-D2), Pro and above (L-D1).
  const [longMinutes, setLongMinutes] = useState<LongMinutes>(seed?.longMinutes ?? 3);
  const longLocked = !planAtLeast(planId, LONG_MIN_PLAN);
  const long = length === "long";
  const [castIds, setCastIds] = useState<string[]>([]);
  const [refs, setRefs] = useState<Ref[]>([]);
  const [drag, setDrag] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const placeholder = useTypewriter(IDEAS[entry], prompt.length > 0);

  /** R7: at 3–10 min only some formats and Good or Better are offered (L-D4, L-D6); Good is the default there. */
  function pickLength(v: StudioLength) {
    setLength(v);
    if (v !== "long") return;
    if (!(LONG_FORMATS as readonly string[]).includes(format)) setFormat("auto");
    setTier("good");
    if (format === "explainer" && visuals === "auto") setVisuals("graphics");
  }

  /** R7 · L-D5: a long explainer starts on Graphics & stock. */
  function pickFormat(f: StudioFormat) {
    setFormat(f);
    if (long && f === "explainer" && visuals === "auto") setVisuals("graphics");
  }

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
  // A seed from "Make one like this" wins over them.
  const seeded = Boolean(seed);
  useEffect(() => {
    if (seeded) return;
    const d = readDefaults();
    // A saved 3–10 min default only applies on Pro and above; long videos start on Good.
    const longOk = planAtLeast(planId, LONG_MIN_PLAN);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from localStorage
    setLength(d.length === "long" && !longOk ? "90" : d.length);
    setAspect(d.aspect);
    setTier(d.length === "long" && longOk ? "good" : tierUnlocked(d.tier, planId) ? d.tier : "better");
  }, [planId, seeded]);

  const refsNow = useRef(refs);
  useEffect(() => {
    refsNow.current = refs;
  }, [refs]);
  useEffect(() => () => refsNow.current.forEach((r) => URL.revokeObjectURL(r.url)), []);

  function addRefs(files: FileList | null) {
    if (!files) return;
    const picked = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, MAX_REFS - refs.length);
    for (const file of picked) {
      const local: Ref = { name: file.name, url: URL.createObjectURL(file), uploading: true };
      setRefs((r) => [...r, local]);
      uploadStudioImage(file)
        .then((up) => setRefs((r) => r.map((x) => (x.url === local.url ? { ...x, key: up.key, uploading: false } : x))))
        .catch((err: unknown) => {
          URL.revokeObjectURL(local.url);
          setRefs((r) => r.filter((x) => x.url !== local.url));
          setNote(err instanceof Error ? err.message : "Couldn't upload that image.");
        });
    }
  }

  const uploading = refs.some((r) => r.uploading);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim()) {
      textRef.current?.focus();
      return;
    }
    if (busy || uploading) return;
    setBusy("create");
    setNote(null);
    const r = await createEpisodeAction({ mode, text: prompt, format, look, length, aspect, tier, music, captionStyle: captions, visuals, refs: refs.flatMap((x) => (x.key ? [x.key] : [])), ...(castIds.length ? { castIds } : {}), ...(long ? { longMinutes } : {}) });
    if (!r.ok) {
      setBusy(null);
      setNote(r.error);
      return;
    }
    router.push(`/make/${r.id}`);
  }

  const seconds = long ? longMinutes * 60 : Number(length);
  const scriptBrief = () => ({ text: prompt, targetSeconds: seconds, format, look, aspect, tier });

  async function runCheck() {
    if (!prompt.trim() || busy) return;
    setBusy("check");
    setNote(null);
    const r = await checkScriptAction(scriptBrief());
    setBusy(null);
    if (!r.ok) setNote(r.error);
    else setCheck(r.check);
  }

  async function runRewrite() {
    if (!prompt.trim() || busy) return;
    setBusy("rewrite");
    const r = await rewriteScriptAction(scriptBrief());
    setBusy(null);
    if (!r.ok) {
      setNote(r.error);
      return;
    }
    setPrompt(r.rewrite.script);
    setCheck(null);
  }

  const tierInfo = STUDIO_TIERS.find((t) => t.id === tier) ?? STUDIO_TIERS[1];
  const cost = Math.round(tierInfo.creditsPerSecond * seconds) + OVERHEAD_CREDITS_PER_SECOND * seconds;
  const TierIcon = TIER_ICONS[tier];
  const FormatIcon = FORMAT_ICONS[format];
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 520, damping: 42 };

  return (
    <form onSubmit={submit} className="w-full">
      <div className="flex flex-col gap-2.5 sm:flex-row">
        {/* Start from */}
        <div role="radiogroup" aria-label="Start from" className="flex gap-1 rounded-[20px] border border-st-line bg-st-elevated p-1.5 sm:w-[84px] sm:flex-col">
          {STUDIO_ENTRIES.map((e) => {
            const I = ENTRY_ICONS[e.id];
            const on = entry === e.id;
            return (
              <button
                key={e.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setEntry(e.id);
                  if (e.id === "presets") onPresets?.();
                }}
                className={`relative flex flex-1 flex-col items-center justify-center gap-1.5 rounded-[14px] py-2.5 text-[11.5px] transition-colors duration-150 ${focus} ${on ? "text-st-text" : "text-st-text-3 hover:text-st-text"}`}
              >
                {on ? <motion.span layoutId="st-entry" transition={spring} className="absolute inset-0 rounded-[14px] border border-st-line-strong bg-st-active" /> : null}
                <I size={20} weight="fill" className={`relative ${on ? "text-st-gold" : ""}`} />
                <span className="relative">{e.id === "series" ? "Series" : e.label}</span>
              </button>
            );
          })}
        </div>

        {/* Panel */}
        <div
          data-drag={drag}
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes("Files")) return;
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            addRefs(e.dataTransfer.files);
          }}
          className="st-beam flex min-w-0 flex-1 flex-col gap-2.5 rounded-[22px] border border-st-line bg-st-elevated p-2.5"
        >
          {drag ? (
            <div className="pointer-events-none absolute inset-1.5 z-10 grid place-items-center rounded-[18px] bg-st-elevated/90 text-[14px] text-st-text">
              <span className="flex items-center gap-2">
                <ImageSquare size={20} weight="fill" className="text-st-gold" />
                Drop images to use as references
              </span>
            </div>
          ) : null}

          {/* Setting cards */}
          <div className="-mx-0.5 flex gap-2 overflow-x-auto px-0.5 [scrollbar-width:none]">
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addRefs(e.target.files)} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={refs.length >= MAX_REFS} aria-label={`References, ${refs.length} of ${MAX_REFS}. Add images`} className={`${cardClass} disabled:cursor-default`}>
              <CardBody
                caret={false}
                label="References"
                value={refs.length ? `${refs.length} of ${MAX_REFS}` : "Add images"}
                icon={
                  refs.length ? (
                    <span className="flex -space-x-2.5">
                      {refs.slice(0, 3).map((r) => (
                        // eslint-disable-next-line @next/next/no-img-element -- local preview
                        <img key={r.url} src={r.url} alt="" className="size-7 rounded-md object-cover ring-2 ring-st-hover" />
                      ))}
                    </span>
                  ) : (
                    <ImageSquare size={22} weight="fill" />
                  )
                }
              />
            </button>
            <OptionMenu
              label="Format"
              value={format}
              onChange={pickFormat}
              options={STUDIO_FORMATS.filter((f) => !long || (LONG_FORMATS as readonly string[]).includes(f.id)).map((f) => {
                const I = FORMAT_ICONS[f.id];
                return { ...f, icon: <I size={15} weight="fill" /> };
              })}
            >
              <button type="button" aria-label={`Format: ${format}`} className={cardClass}>
                <CardBody icon={<FormatIcon size={22} weight="fill" />} label="Format" value={STUDIO_FORMATS.find((f) => f.id === format)?.label} />
              </button>
            </OptionMenu>
            <OptionMenu label="Look" value={look} onChange={setLook} options={STUDIO_LOOKS}>
              <button type="button" aria-label={`Look: ${look}`} className={cardClass}>
                <CardBody icon={<Palette size={22} weight="fill" />} label="Look" value={STUDIO_LOOKS.find((l) => l.id === look)?.label} />
              </button>
            </OptionMenu>
          </div>

          {/* Prompt + Generate */}
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="flex min-w-0 flex-1 flex-col rounded-xl px-1">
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
                  setCheck(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit(e);
                }}
                rows={mode === "script" ? 5 : 2}
                maxLength={mode === "script" ? 20000 : 2000}
                placeholder={mode === "script" ? "Paste your script: scenes, lines, timings. It's kept word for word." : placeholder}
                className="block min-h-[68px] w-full resize-none bg-transparent px-1.5 pt-2 text-[16px] leading-relaxed text-st-text outline-none placeholder:text-st-text-3"
              />
              <div className="-mx-0.5 flex items-center gap-1.5 overflow-x-auto px-0.5 pb-0.5 pt-1.5 [scrollbar-width:none]">
                <div role="radiogroup" aria-label="Input" className="flex h-8 flex-none items-center gap-0.5 rounded-lg border border-st-line bg-st-hover p-0.5">
                  {(["idea", "script"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={mode === m}
                      onClick={() => {
                        setMode(m);
                        setCheck(null);
                      }}
                      className={`h-full rounded-md px-2.5 text-[13px] capitalize transition-colors duration-150 ${focus} ${mode === m ? "bg-st-active text-st-text" : "text-st-text-3 hover:text-st-text"}`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                {refs.map((r) => (
                  <span key={r.url} className="group relative size-8 flex-none overflow-hidden rounded-lg border border-st-line">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
                    <img src={r.url} alt={r.name} className="size-full object-cover" />
                    {r.uploading ? (
                      <span className="absolute inset-0 grid place-items-center bg-black/60">
                        <CircleNotch size={12} weight="bold" className="animate-spin text-white motion-reduce:animate-none" />
                      </span>
                    ) : null}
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
                  options={STUDIO_TIERS.filter((t) => !long || (LONG_TIERS as readonly string[]).includes(t.id)).map((t) => {
                    const I = TIER_ICONS[t.id];
                    return { id: t.id, label: `${t.label} · ${t.model}`, hint: t.resolution, icon: <I size={15} weight="fill" /> };
                  })}
                >
                  <button type="button" className={pillClass}>
                    <TierIcon size={14} weight="fill" className="text-st-gold" />
                    {tierInfo.model}
                    <span className="font-mono text-[11.5px] text-st-text-3">{tierInfo.resolution}</span>
                    <CaretDown size={11} weight="bold" className="text-st-text-3" />
                  </button>
                </OptionMenu>
                <OptionMenu label="Aspect" value={aspect} onChange={setAspect} options={STUDIO_ASPECTS.map((a) => ({ ...a, icon: <AspectGlyph aspect={a.id} size={13} /> }))}>
                  <button type="button" className={pillClass}>
                    <AspectGlyph aspect={aspect} />
                    <span className="font-mono text-[12.5px]">{aspect}</span>
                  </button>
                </OptionMenu>
                <OptionMenu
                  label="Length"
                  value={length}
                  onChange={pickLength}
                  locked={(id) => id === "long" && longLocked}
                  options={STUDIO_LENGTHS.map((l) => (l.id === "long" && longLocked ? { ...l, hint: "Pro plan or higher" } : l))}
                >
                  <button type="button" className={pillClass}>
                    <Timer size={14} weight="fill" className="text-st-text-2" />
                    <span className="font-mono text-[12.5px]">{long ? `${longMinutes} min` : STUDIO_LENGTHS.find((l) => l.id === length)?.label}</span>
                  </button>
                </OptionMenu>
                {long ? (
                  <OptionMenu
                    label="Long video"
                    value={String(longMinutes)}
                    onChange={(v) => setLongMinutes(Number(v) as LongMinutes)}
                    options={LONG_MINUTES.map((m) => ({ id: String(m), label: `${m} minutes`, hint: m === 3 ? "3 chapters" : m === 5 ? "5 chapters" : "8 chapters" }))}
                  >
                    <button type="button" aria-label={`Long video: ${longMinutes} minutes`} className={pillClass}>
                      <FilmStrip size={14} weight="fill" className="text-st-gold" />
                      <span className="font-mono text-[12.5px]">{longMinutes} min</span>
                      <CaretDown size={11} weight="bold" className="text-st-text-3" />
                    </button>
                  </OptionMenu>
                ) : null}
                <OptionMenu label="Captions" value={captions} onChange={setCaptions} options={STUDIO_CAPTIONS} stacked>
                  <button type="button" className={`${pillClass} ${captions === "none" ? "text-st-text-3" : ""}`}>
                    <ClosedCaptioning size={14} weight="fill" className={captions === "none" ? "text-st-text-3" : "text-st-text-2"} />
                    <span className={captions === "none" ? "line-through decoration-st-text-3" : ""}>{captions === "auto" || captions === "none" ? "Captions" : STUDIO_CAPTIONS.find((c) => c.id === captions)?.label}</span>
                  </button>
                </OptionMenu>
                <OptionMenu label="Visuals" value={visuals} onChange={setVisuals} options={STUDIO_VISUALS} stacked>
                  <button type="button" className={pillClass}>
                    <Images size={14} weight="fill" className="text-st-text-2" />
                    {visuals === "auto" ? "Visuals" : STUDIO_VISUALS.find((v) => v.id === visuals)?.label}
                  </button>
                </OptionMenu>
                <CastMenu characters={characters} value={castIds} onChange={setCastIds}>
                  <button type="button" className={pillClass}>
                    {(() => {
                      const picked = characters.filter((c) => castIds.includes(c.id));
                      const faces = picked.filter((c) => c.faceUrl).slice(0, 3);
                      return faces.length ? (
                        <span className="flex -space-x-1.5">
                          {faces.map((c) => (
                            // eslint-disable-next-line @next/next/no-img-element -- R2 media
                            <img key={c.id} src={c.faceUrl!} alt="" className="size-5 rounded-full object-cover ring-2 ring-st-hover" />
                          ))}
                        </span>
                      ) : (
                        <UsersThree size={14} weight="fill" className={picked.length ? "text-st-gold" : "text-st-text-2"} />
                      );
                    })()}
                    {castIds.length === 1 ? (characters.find((c) => c.id === castIds[0])?.name ?? "Cast") : castIds.length ? `Cast · ${castIds.length}` : "Cast"}
                  </button>
                </CastMenu>
                <button type="button" aria-pressed={music} onClick={() => setMusic((m) => !m)} className={`${pillClass} ${music ? "" : "text-st-text-3"}`}>
                  <MusicNotes size={14} weight="fill" className={music ? "text-st-text-2" : "text-st-text-3"} />
                  <span className={music ? "" : "line-through decoration-st-text-3"}>Music</span>
                </button>
                {mode === "script" ? (
                  <button type="button" disabled={!prompt.trim() || busy !== null} onClick={() => void runCheck()} className={`${pillClass} disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-st-hover`}>
                    {busy === "check" ? <CircleNotch size={14} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <MagicWand size={14} weight="fill" className="text-st-text-2" />}
                    Check
                  </button>
                ) : null}
                <span className="ml-auto hidden flex-none pl-2 font-mono text-[11.5px] text-st-text-3 lg:inline">⌘ ↵</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy !== null || uploading}
              aria-busy={busy === "create"}
              className={`st-shine disabled:cursor-wait disabled:opacity-70 flex h-12 flex-none items-center justify-center gap-3 rounded-2xl bg-st-gold px-5 text-st-ink transition-colors duration-150 hover:bg-st-gold-hover sm:h-auto sm:min-h-[108px] sm:w-[132px] sm:flex-col sm:gap-1.5 ${focus}`}
            >
              <span className="flex items-center gap-2 font-st-display text-[14px] font-extrabold uppercase tracking-[0.03em]">
                {busy === "create" ? <CircleNotch size={15} weight="bold" className="animate-spin motion-reduce:animate-none" /> : null}
                Generate
              </span>
              <span className="flex items-center gap-1 font-mono text-[12.5px]">
                <Coins size={13} weight="fill" />
                {cost.toLocaleString()}
              </span>
            </button>
          </div>
        </div>
      </div>

      {check ? (
        <div className="mt-3 flex flex-col gap-3 rounded-2xl border border-st-line bg-st-elevated p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-[14px] text-st-text">
              {check.verdict === "good" ? <Check size={15} weight="bold" className="text-st-success" /> : <WarningCircle size={16} weight="fill" className={check.verdict === "needs_work" ? "text-st-danger" : "text-st-gold"} />}
              {check.summary}
            </span>
            <span className="flex items-center gap-2">
              <span className="font-mono text-[12px] text-st-text-3">
                {Math.round(check.speechSeconds)}s of lines · {check.targetSeconds}s
              </span>
              {check.verdict !== "good" && check.reviewed ? (
                <button type="button" disabled={busy !== null} onClick={() => void runRewrite()} className={`${pillClass} disabled:opacity-45`}>
                  {busy === "rewrite" ? <CircleNotch size={14} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <MagicWand size={14} weight="fill" className="text-st-gold" />}
                  Fix it
                </button>
              ) : null}
            </span>
          </div>
          {check.issues.length ? (
            <ul className="flex flex-col gap-2 border-t border-st-line pt-3">
              {check.issues.slice(0, 6).map((i, k) => (
                <li key={k} className="flex gap-2 text-[13.5px] leading-snug">
                  <span className={`mt-1.5 size-1.5 flex-none rounded-full ${i.severity === "blocker" ? "bg-st-danger" : i.severity === "warning" ? "bg-st-gold" : "bg-st-text-3"}`} />
                  <span className="text-st-text-2">
                    <span className="text-st-text">{i.problem}</span> {i.fix}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {/* Suggestions */}
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((s, i) => {
          const I = s.icon;
          return (
            <button
              key={s.label}
              type="button"
              style={{ "--i": i } as React.CSSProperties}
              onClick={() => fill(s.prompt, s.format)}
              className={`st-rise group flex h-8 items-center gap-1.5 rounded-full border border-st-line bg-st-elevated px-3 text-[13px] text-st-text-2 transition-colors duration-150 hover:border-st-line-strong hover:bg-st-hover hover:text-st-text ${focus}`}
            >
              <I size={14} weight="fill" className="text-st-text-3 transition-colors group-hover:text-st-gold" />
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

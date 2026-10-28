"use client";

import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Button } from "../../ui/Button";
import { SegmentedControl } from "../../ui/SegmentedControl";
import {
  DEMO_TEXT,
  HomeCard,
  HomeSkeleton,
  MobileCard,
  MockPage,
  SearchRow,
  SearchSkeleton,
  ShortsSkeleton,
  ShortsTile,
  UpNextRow,
  UpNextSkeleton,
  type CardText,
  type ThumbLook,
  type ThumbSource,
} from "./YouTubeMock";
import { trackGoal } from "@/lib/analytics/track";
import { SURFACES, THUMB_FORMATS, TITLE_LIMIT, checkThumbnail, parseDuration, type CheckLevel, type SurfaceId, type ThumbFormatId } from "@/lib/content/thumbnails";
import type { MockTheme } from "@/lib/tools/youtube-mock";
import { cn } from "@/lib/utils";
import { Check, ImagePlus, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Variant = { id: number; url: string; name: string; width: number; height: number; bytes: number; type: string };
type View = SurfaceId | "compare" | "shelf";

const MAX_VARIANTS = 3;
const LETTERS = ["A", "B", "C"];
const FORMATS: { value: ThumbFormatId; label: string }[] = [
  { value: "video", label: "Video · 16:9" },
  { value: "short", label: "Short · 9:16" },
];
const THEMES: { value: MockTheme; label: string }[] = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
];
const LEVEL_STYLE: Record<CheckLevel, string> = {
  pass: "bg-cv-success/15 text-cv-success",
  warn: "bg-cv-warning/15 text-cv-warning",
  fail: "bg-cv-danger/15 text-cv-danger",
};
const surface = (id: SurfaceId) => SURFACES.find((s) => s.id === id)!;

let nextId = 1;

export function ThumbnailPreviewTool(): React.ReactElement {
  const [format, setFormat] = useState<ThumbFormatId>("video");
  const [variants, setVariants] = useState<Variant[]>([]);
  const [active, setActive] = useState(0);
  const [view, setView] = useState<View>("home");
  const [theme, setTheme] = useState<MockTheme>("dark");
  const [blur, setBlur] = useState(false);
  const [gray, setGray] = useState(false);
  const [title, setTitle] = useState(DEMO_TEXT.title);
  const [channel, setChannel] = useState(DEMO_TEXT.channel);
  const [durationText, setDurationText] = useState(DEMO_TEXT.duration ?? "");
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);

  // Object URLs live until the variant is removed or the page closes.
  useEffect(() => {
    const live = urls.current;
    return () => live.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  // A newly added thumbnail becomes the one on show.
  const count = variants.length;
  const lastCount = useRef(0);
  useEffect(() => {
    if (count > lastCount.current) setActive(count - 1);
    lastCount.current = count;
  }, [count]);

  function addFiles(list: FileList | null | undefined): void {
    const files = Array.from(list ?? []).filter((f) => f.type.startsWith("image/"));
    const room = MAX_VARIANTS - variants.length;
    files.slice(0, room).forEach((file) => {
      const url = URL.createObjectURL(file);
      urls.current.push(url);
      const img = new Image();
      img.onload = () => {
        const item: Variant = { id: nextId++, url, name: file.name, width: img.naturalWidth, height: img.naturalHeight, bytes: file.size, type: file.type };
        setVariants((v) => (v.length >= MAX_VARIANTS ? v : [...v, item]));
      };
      img.onerror = () => URL.revokeObjectURL(url);
      img.src = url;
    });
    if (files.length) trackGoal("tool_generate", { tool: "thumbnail_preview", count: String(Math.min(files.length, room)) });
  }

  function remove(index: number): void {
    const v = variants[index];
    URL.revokeObjectURL(v.url);
    urls.current = urls.current.filter((u) => u !== v.url);
    const next = variants.filter((_, i) => i !== index);
    setVariants(next);
    setActive((a) => Math.max(0, Math.min(a > index ? a - 1 : a, next.length - 1)));
    if (next.length < 2 && view === "compare") setView(format === "short" ? "shelf" : "home");
  }

  function chooseFormat(f: ThumbFormatId): void {
    setFormat(f);
    setView(f === "short" ? "shelf" : "home");
    trackGoal("tool_option", { tool: "thumbnail_preview", format: f });
  }

  const vertical = format === "short";
  const current = variants[active];
  const src: ThumbSource = current ? { kind: "image", url: current.url, alt: `Your thumbnail ${LETTERS[active]}: ${current.name}` } : { kind: "demo" };
  const duration = parseDuration(durationText);
  const text: CardText = { title: title.trim() || "Untitled video", channel: channel.trim() || "Your channel", meta: DEMO_TEXT.meta, duration };
  const look: ThumbLook = { blur, gray };
  const checks = current ? checkThumbnail(current, format) : [];
  const fails = checks.filter((c) => c.level === "fail").length;
  const warns = checks.filter((c) => c.level === "warn").length;

  const views: { value: View; label: string }[] = vertical
    ? [{ value: "shelf", label: "Shorts shelf" }]
    : [
        ...SURFACES.map((s) => ({ value: s.id as View, label: s.name })),
        ...(variants.length > 1 ? [{ value: "compare" as View, label: "Compare" }] : []),
      ];
  const viewNote =
    view === "compare"
      ? "Every option side by side, at Home and Up next size."
      : view === "shelf"
        ? "About 200 px wide on a laptop's Home page. The Shorts feed itself shows no thumbnail."
        : `${surface(view).note} Shown at about ${surface(view).width} px wide.`;

  const sources: ThumbSource[] = variants.map((v, i) => ({ kind: "image", url: v.url, alt: `Thumbnail ${LETTERS[i]}: ${v.name}` }));

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      {/* Preview */}
      <section aria-label="Preview" className="flex min-w-0 flex-col gap-4 bg-cv-bg-deep p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl<View> aria-label="Where it appears" size="sm" value={view} onChange={setView} options={views} />
          <SegmentedControl<MockTheme> aria-label="YouTube theme" size="sm" value={theme} onChange={setTheme} options={THEMES} />
        </div>

        <MockPage theme={theme} className="overflow-hidden rounded-lg border border-cv-border p-4 sm:p-5 lg:min-h-[340px]">
          {view === "home" ? (
            <div className="flex gap-4">
              <HomeCard src={src} text={text} look={look} width={surface("home").width} />
              <HomeSkeleton width={surface("home").width} />
            </div>
          ) : view === "search" ? (
            <div className="flex flex-col gap-5">
              <SearchRow src={src} text={text} look={look} width={surface("search").width} />
              <SearchSkeleton width={surface("search").width} />
            </div>
          ) : view === "upnext" ? (
            <div className="flex max-w-[400px] flex-col gap-3">
              <UpNextSkeleton width={surface("upnext").width} />
              <UpNextRow src={src} text={text} look={look} width={surface("upnext").width} />
              <UpNextSkeleton width={surface("upnext").width} />
              <UpNextSkeleton width={surface("upnext").width} />
            </div>
          ) : view === "mobile" ? (
            <div className="mx-auto flex w-full max-w-[390px] flex-col gap-5 overflow-hidden rounded-xl border border-cv-border py-3">
              <MobileCard src={src} text={text} look={look} />
              <span className="mx-3 block h-24 rounded-md" style={{ background: "var(--yt-skeleton)" }} aria-hidden />
            </div>
          ) : view === "shelf" ? (
            <div className="flex gap-3">
              <ShortsTile src={src} text={text} look={look} />
              <ShortsSkeleton />
              <ShortsSkeleton />
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <div className="flex flex-wrap gap-4">
                {sources.map((s, i) => (
                  <div key={variants[i].id} className="flex flex-col gap-2">
                    <span className="text-caption font-semibold text-[color:var(--yt-text-2)]">{LETTERS[i]}</span>
                    <HomeCard src={s} text={text} look={look} width={240} />
                  </div>
                ))}
              </div>
              <div className="flex flex-col gap-3">
                {sources.map((s, i) => (
                  <UpNextRow key={variants[i].id} src={s} text={{ ...text, title: `${LETTERS[i]} · ${text.title}` }} look={look} width={surface("upnext").width} />
                ))}
              </div>
            </div>
          )}
        </MockPage>

        <p className="text-caption leading-relaxed text-cv-text-tertiary">{viewNote} Sizes are approximate: YouTube fits its grid to the window.</p>

        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-body text-cv-text-secondary">
            <input type="checkbox" checked={blur} onChange={(e) => setBlur(e.target.checked)} className="size-4 accent-cv-accent" />
            Squint test (blur)
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-body text-cv-text-secondary">
            <input type="checkbox" checked={gray} onChange={(e) => setGray(e.target.checked)} className="size-4 accent-cv-accent" />
            Black and white
          </label>
        </div>
      </section>

      {/* Controls and checks */}
      <section aria-label="Thumbnail and title" className="flex min-w-0 flex-col gap-6 border-t border-cv-border p-5 sm:p-6 lg:border-l lg:border-t-0">
        <div className="flex flex-col gap-3">
          <p className="text-label font-medium text-cv-text-primary">Format</p>
          <SegmentedControl<ThumbFormatId> aria-label="Format" value={format} onChange={chooseFormat} options={FORMATS} className="self-start" />
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-label font-medium text-cv-text-primary">Your thumbnails</p>
            <span className="text-caption text-cv-text-tertiary">
              {variants.length} of {MAX_VARIANTS}
            </span>
          </div>
          <div
            className={cn("grid grid-cols-3 gap-2 rounded-lg transition-shadow duration-base ease-cv", dragOver && "ring-2 ring-cv-accent ring-offset-4 ring-offset-cv-bg-surface")}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              addFiles(e.dataTransfer.files);
            }}
          >
            {variants.map((v, i) => (
              <div key={v.id} className="relative">
                <button
                  type="button"
                  onClick={() => setActive(i)}
                  aria-pressed={active === i}
                  aria-label={`Show thumbnail ${LETTERS[i]}, ${v.name}`}
                  className={cn(
                    "relative block w-full overflow-hidden rounded-md border-2 bg-cv-bg-deep transition-colors duration-fast ease-cv",
                    vertical ? "aspect-[9/16]" : "aspect-video",
                    active === i ? "border-cv-accent" : "border-cv-border hover:border-cv-border-strong",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- local object URL, never optimized */}
                  <img src={v.url} alt="" className="absolute inset-0 size-full object-cover" draggable={false} />
                  <span className="absolute left-1 top-1 rounded-xs bg-cv-bg-deep/85 px-1.5 font-mono text-caption font-semibold text-cv-text-primary">{LETTERS[i]}</span>
                </button>
                <button
                  type="button"
                  onClick={() => remove(i)}
                  aria-label={`Remove thumbnail ${LETTERS[i]}`}
                  className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full border border-cv-border-strong bg-cv-bg-elevated text-cv-text-secondary hover:text-cv-text-primary"
                >
                  <X className="size-3" strokeWidth={2.5} aria-hidden />
                </button>
              </div>
            ))}
            {variants.length < MAX_VARIANTS ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-cv-border-strong px-2 text-center text-cv-text-tertiary transition-colors duration-fast ease-cv hover:border-cv-accent hover:text-cv-text-secondary",
                  vertical ? "aspect-[9/16]" : "aspect-video",
                  variants.length === 0 && "col-span-3 aspect-auto py-6",
                )}
              >
                <ImagePlus className="size-5" aria-hidden />
                <span className="text-label font-medium">{variants.length ? "Add another" : "Drop thumbnails here or browse"}</span>
                {variants.length === 0 ? <span className="text-caption">Up to three JPG or PNG files. They stay on your device.</span> : null}
              </button>
            ) : null}
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="flex items-baseline justify-between gap-2 text-label font-medium text-cv-text-primary">
              Title
              <span className={cn("font-mono text-caption tabular-nums", title.length > TITLE_LIMIT ? "text-cv-danger" : "text-cv-text-tertiary")}>
                {title.length}/{TITLE_LIMIT}
              </span>
            </span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 rounded-md border border-cv-border-strong bg-cv-bg-deep px-3 text-body text-cv-text-primary outline-none transition-colors duration-fast ease-cv focus:border-cv-accent"
            />
          </label>
          <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-label font-medium text-cv-text-primary">Channel</span>
              <input
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="h-10 min-w-0 rounded-md border border-cv-border-strong bg-cv-bg-deep px-3 text-body text-cv-text-primary outline-none transition-colors duration-fast ease-cv focus:border-cv-accent"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-label font-medium text-cv-text-primary">Length</span>
              <input
                value={durationText}
                onChange={(e) => setDurationText(e.target.value)}
                placeholder="8:42"
                inputMode="numeric"
                disabled={vertical}
                aria-invalid={!vertical && durationText !== "" && !duration}
                className="h-10 min-w-0 rounded-md border border-cv-border-strong bg-cv-bg-deep px-3 font-mono text-body tabular-nums text-cv-text-primary outline-none transition-colors duration-fast ease-cv focus:border-cv-accent disabled:opacity-45 aria-[invalid=true]:border-cv-danger"
              />
            </label>
          </div>
          <p className="text-caption leading-relaxed text-cv-text-tertiary">
            {vertical
              ? "Shorts tiles show no length badge."
              : "The length badge covers the bottom-right corner of almost every video thumbnail. Keep faces and words out of it."}
          </p>
        </div>

        <div className="flex flex-col gap-3 border-t border-dashed border-cv-border-strong pt-5" aria-live="polite">
          {current ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-display text-2xl font-bold tracking-tight text-cv-text-primary">
                  {fails ? `${fails} problem${fails > 1 ? "s" : ""} to fix` : warns ? "Uploads, with a catch" : "Ready for YouTube"}
                </p>
                <span className="font-mono text-caption tabular-nums text-cv-text-tertiary">
                  {LETTERS[active]} · {current.width} × {current.height}
                </span>
              </div>
              <ul className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
                {checks.map((c) => (
                  <li key={c.id} className="flex items-start gap-3 py-3">
                    <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full", LEVEL_STYLE[c.level])}>
                      {c.level === "pass" ? (
                        <Check className="size-3.5" strokeWidth={3} aria-hidden />
                      ) : c.level === "warn" ? (
                        <TriangleAlert className="size-3" strokeWidth={2.5} aria-hidden />
                      ) : (
                        <X className="size-3.5" strokeWidth={3} aria-hidden />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-body font-semibold text-cv-text-primary">
                        {c.label}
                        <span className="sr-only">{c.level === "pass" ? ": passes" : c.level === "warn" ? ": warning" : ": problem"}</span>
                      </p>
                      <p className="text-caption leading-relaxed text-cv-text-secondary">{c.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="flex flex-col gap-2 rounded-md border border-cv-border bg-cv-bg-deep p-4">
              <p className="text-body font-semibold text-cv-text-primary">Checked against YouTube&apos;s rules</p>
              <p className="text-caption leading-relaxed text-cv-text-secondary">
                Add a thumbnail and it&apos;s checked for shape ({THUMB_FORMATS[format].ratioLabel}), size ({THUMB_FORMATS[format].recommended.w} × {THUMB_FORMATS[format].recommended.h}{" "}
                recommended), file size and format. The preview shows a sample until then.
              </p>
            </div>
          )}
          {variants.length ? (
            <Button variant="ghost" size="sm" className="self-start" onClick={() => fileRef.current?.click()} disabled={variants.length >= MAX_VARIANTS}>
              {variants.length >= MAX_VARIANTS ? "Three is YouTube's test limit" : "Add an option to compare"}
            </Button>
          ) : null}
        </div>
      </section>

      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "thumbnail_preview" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Need the video behind the thumbnail?</p>
          <p className="mt-1 text-body text-cv-text-secondary">
            Give CreatVid a topic and get a scripted, voiced video with captions and a visual for every line, in 16:9 or 9:16. Schedule it straight to YouTube.
          </p>
        </div>
        <ModeGenerateButton href="/dashboard/create/faceless" size="md">
          Make a video
        </ModeGenerateButton>
      </div>
    </div>
  );
}

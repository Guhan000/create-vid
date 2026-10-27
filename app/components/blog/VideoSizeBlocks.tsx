import { SafeZoneFrame, rectStyle } from "../tools/safe-zone/SafeZoneFrame";
import { COMBINED_NOTCH, COMBINED_SAFE, EXPORT_SETTINGS, FRAME, GRID_CROP, LENGTH_BANDS, SPEC_SHEET, SPEC_TIMELINE, type SafePlatformId } from "@/lib/content/video-specs";
import { cn } from "@/lib/utils";

// MDX blocks for "Vertical Video Size for TikTok, Reels & Shorts". Registered
// in mdx-components.tsx. Every number comes from lib/content/video-specs.ts,
// shared with the safe zone checker. Divs instead of lists and tables, so
// .cv-prose list and table styles never reach them.

const LABEL = "font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary";
const APPS: { id: SafePlatformId; name: string; dot: string }[] = [
  { id: "tiktok", name: "TikTok", dot: "bg-cv-channel-tiktok" },
  { id: "instagram", name: "Instagram Reels", dot: "bg-cv-channel-instagram" },
  { id: "youtube", name: "YouTube Shorts", dot: "bg-cv-channel-youtube" },
];
const n = (x: number): string => Math.round(x).toLocaleString("en-US");

function AppName({ id }: { id: SafePlatformId }): React.ReactElement {
  const app = APPS.find((a) => a.id === id)!;
  return (
    <span className="flex items-center gap-2 text-body font-semibold text-cv-text-primary">
      <span className={cn("size-2 shrink-0 rounded-full", app.dot)} aria-hidden />
      {app.name}
    </span>
  );
}

/* ── Spec sheet ──────────────────────────────────────────────────────── */

export function SpecSheet(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <div className="grid min-w-[640px] grid-cols-[8.5rem_repeat(3,minmax(0,1fr))]">
          <div className="border-b border-cv-border bg-cv-bg-elevated" />
          {APPS.map((a) => (
            <div key={a.id} className="border-b border-l border-cv-border bg-cv-bg-elevated px-4 py-3">
              <AppName id={a.id} />
            </div>
          ))}
          {SPEC_SHEET.map((row, i) => (
            <div key={row.label} className="contents">
              <div className={cn("px-4 py-3", i && "border-t border-cv-border", LABEL)}>{row.label}</div>
              {APPS.map((a) => (
                <div key={a.id} className={cn("border-l border-cv-border px-4 py-3 text-body text-cv-text-secondary", i && "border-t", i < 2 && "font-mono text-cv-text-primary")}>
                  {row[a.id]}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        From each company&apos;s help and ad spec pages, checked October 2026. TikTok and Instagram don&apos;t publish a file size limit for regular posts; the figures in brackets are their ad limits.
      </figcaption>
    </figure>
  );
}

/* ── One frame, every line that matters ──────────────────────────────── */

export function FrameMap(): React.ReactElement {
  const s = COMBINED_SAFE;
  const notch = COMBINED_NOTCH!;
  const rows = [
    { swatch: "border-2 border-dashed border-cv-accent", title: `Safe on all three: ${n(s.w)} × ${n(s.h)}`, body: `From ${n(s.x)} px across and ${n(s.y)} px down. Text, faces and logos go here.` },
    { swatch: "bg-cv-danger/40", title: `TikTok's buttons: ${n(notch.w)} × ${n(notch.h)}`, body: `The bottom-right corner of the safe box, from ${n(notch.y)} px down. Keep it free of anything wide.` },
    { swatch: "border-2 border-cv-text-primary/80", title: `Instagram grid: ${n(GRID_CROP.w)} × ${n(GRID_CROP.h)}`, body: `The 3:4 crop your profile shows, from ${n(GRID_CROP.y)} to ${n(GRID_CROP.y + GRID_CROP.h)} px down. The safe box sits inside it.` },
    { swatch: "bg-cv-danger/25", title: "Covered by at least one app", body: "Fine for background and motion, wrong for anything people need to read." },
  ];
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 items-center gap-8 rounded-xl border border-cv-border bg-cv-bg-elevated p-5 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:p-8">
        <div className="relative mx-auto w-full max-w-[15rem]">
          <SafeZoneFrame view="all" labels={false} gridCrop className="bg-gradient-to-b from-cv-bg-card to-cv-bg-deep">
            <span className="absolute inset-x-0 top-1 text-center font-mono text-caption text-cv-text-tertiary">{FRAME.w} px</span>
          </SafeZoneFrame>
          <span className="pointer-events-none absolute flex items-center justify-center text-center font-mono text-caption font-semibold text-cv-accent" style={rectStyle(s)}>
            {n(s.w)} × {n(s.h)}
          </span>
        </div>
        <div className="flex flex-col divide-y divide-cv-border">
          {rows.map((r) => (
            <div key={r.title} className="flex gap-3 py-3 first:pt-0 last:pb-0">
              <span className={cn("mt-1 size-4 shrink-0 rounded-xs", r.swatch)} aria-hidden />
              <div className="min-w-0">
                <p className="text-body font-semibold text-cv-text-primary">{r.title}</p>
                <p className="text-caption leading-relaxed text-cv-text-secondary">{r.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        A 1080 × 1920 frame with the tightest edge from TikTok&apos;s, Meta&apos;s and Google&apos;s published safe zones. Check your own frames with the safe zone checker below.
      </figcaption>
    </figure>
  );
}

/* ── What each length means on each app ──────────────────────────────── */

export function LengthBands(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-3">
        {LENGTH_BANDS.map((b) => (
          <div key={b.id} className="flex flex-col gap-4 bg-cv-bg-surface p-5">
            <span className="font-display text-2xl font-bold tracking-tight text-cv-text-primary">{b.label}</span>
            {APPS.map((a) => (
              <div key={a.id} className="flex flex-col gap-1">
                <span className={LABEL}>{a.name}</span>
                <span className="text-body text-cv-text-secondary">{b[a.id]}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Lengths from YouTube&apos;s three-minute Shorts help page, Instagram&apos;s January 2025 change and TikTok&apos;s Creator Rewards terms. A length that suits all three: 61 seconds to 3 minutes.
      </figcaption>
    </figure>
  );
}

/* ── Export settings ─────────────────────────────────────────────────── */

export function ExportSettings(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        <div className="flex items-baseline justify-between gap-3 border-b border-cv-border bg-cv-bg-elevated px-5 py-3">
          <span className="text-body font-semibold text-cv-text-primary">One master file</span>
          <span className={LABEL}>TikTok · Reels · Shorts</span>
        </div>
        <div className="flex flex-col divide-y divide-cv-border">
          {EXPORT_SETTINGS.map((e) => (
            <div key={e.label} className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-[8rem_12rem_minmax(0,1fr)] sm:gap-4">
              <span className={LABEL}>{e.label}</span>
              <span className="font-mono text-body font-semibold text-cv-text-primary">{e.value}</span>
              <span className="text-caption leading-relaxed text-cv-text-secondary">{e.why}</span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        The numbers are YouTube&apos;s recommended upload settings; TikTok and Instagram don&apos;t publish theirs for regular posts and re-encode every upload.
      </figcaption>
    </figure>
  );
}

/* ── What changed ────────────────────────────────────────────────────── */

const APP_DOT: Record<string, string> = { TikTok: "bg-cv-channel-tiktok", Instagram: "bg-cv-channel-instagram", YouTube: "bg-cv-channel-youtube" };

export function SpecTimeline(): React.ReactElement {
  return (
    <div className="flex flex-col border-l border-cv-border-strong pl-6">
      {SPEC_TIMELINE.map((t) => (
        <div key={t.date + t.app} className="relative flex flex-col gap-1 pb-6 last:pb-0">
          <span className={cn("absolute -left-[1.83rem] top-1.5 size-2.5 rounded-full ring-4 ring-cv-bg-deep", APP_DOT[t.app])} aria-hidden />
          <span className={LABEL}>
            {new Date(`${t.date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })} · {t.app}
          </span>
          <span className="text-body-lg font-semibold text-cv-text-primary">{t.title}</span>
          <span className="text-body text-cv-text-secondary">{t.body}</span>
        </div>
      ))}
    </div>
  );
}

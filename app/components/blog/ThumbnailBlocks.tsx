import { MockPage, Thumb } from "../tools/thumbnail/YouTubeMock";
import { CTR_TYPICAL, FILE_LIMITS, IMPRESSION_RULE, SURFACES, THUMB_FORMATS, THUMB_TIMELINE } from "@/lib/content/thumbnails";
import { cn } from "@/lib/utils";

// MDX blocks for "YouTube Thumbnail Size". Registered in mdx-components.tsx.
// Every number comes from lib/content/thumbnails.ts, shared with the
// thumbnail preview tool. Divs instead of lists and tables, so .cv-prose list
// and table styles never reach them.

const LABEL = "font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary";
const n = (x: number): string => String(x); // pixel sizes, written like YouTube does: 3840 × 2160
const V = THUMB_FORMATS.video;
const S = THUMB_FORMATS.short;

/* ── Spec sheet ──────────────────────────────────────────────────────── */

const SPEC_COLS = ["Video", "Short", "Podcast playlist"] as const;
const SPEC_ROWS: { label: string; cells: [string, string, string]; mono?: boolean }[] = [
  { label: "Recommended", cells: [`${n(V.recommended.w)} × ${n(V.recommended.h)}`, `${n(S.recommended.w)} × ${n(S.recommended.h)}`, "Square, as large as possible"], mono: true },
  { label: "Shape", cells: [V.ratioLabel, S.ratioLabel, "1:1"], mono: true },
  { label: "Minimum", cells: [`${V.min.px} px wide`, `${S.min.px} px tall`, "Not stated"] },
  { label: "File size", cells: [`${FILE_LIMITS.desktopMb} MB on a computer, ${FILE_LIMITS.mobileMb} MB on a phone`, `${FILE_LIMITS.desktopMb} MB (computer only)`, `${FILE_LIMITS.desktopMb} MB on a computer, ${FILE_LIMITS.mobilePodcastMb} MB on a phone`] },
  { label: "Format", cells: ["JPG or PNG", "JPG or PNG", "JPG or PNG"] },
  { label: "Upload from", cells: ["YouTube Studio or the app", "YouTube Studio on a computer", "YouTube Studio or the app"] },
];

export function ThumbSpecs(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <div className="grid min-w-[640px] grid-cols-[8rem_repeat(3,minmax(0,1fr))]">
          <div className="border-b border-cv-border bg-cv-bg-elevated" />
          {SPEC_COLS.map((c) => (
            <div key={c} className="border-b border-l border-cv-border bg-cv-bg-elevated px-4 py-3 text-body font-semibold text-cv-text-primary">
              {c}
            </div>
          ))}
          {SPEC_ROWS.map((row, i) => (
            <div key={row.label} className="contents">
              <div className={cn("px-4 py-3", i && "border-t border-cv-border", LABEL)}>{row.label}</div>
              {row.cells.map((c, j) => (
                <div key={j} className={cn("border-l border-cv-border px-4 py-3 text-body", i && "border-t", row.mono ? "font-mono text-cv-text-primary" : "text-cv-text-secondary")}>
                  {c}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        From YouTube&apos;s &quot;Add custom thumbnails&quot; help page, checked October 2026. Every custom thumbnail needs a verified account.
      </figcaption>
    </figure>
  );
}

/* ── The same thumbnail at the sizes viewers see it ──────────────────── */

export function ThumbSizes(): React.ReactElement {
  const order = ["mobile", "home", "upnext"] as const;
  return (
    <figure className="flex flex-col gap-3">
      <MockPage theme="dark" className="flex flex-col divide-y divide-cv-border overflow-hidden rounded-xl border border-cv-border">
        {order.map((id) => {
          const s = SURFACES.find((x) => x.id === id)!;
          return (
            <div key={id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5">
              <div className="flex w-36 shrink-0 flex-col gap-0.5">
                <span className="text-body font-semibold text-cv-text-primary">{s.name}</span>
                <span className="font-mono text-caption text-cv-text-tertiary">~{s.width} px wide</span>
              </div>
              <div className="max-w-full" style={{ width: s.width }}>
                <Thumb src={{ kind: "demo" }} duration="8:42" radius={id === "mobile" ? "rounded-md" : "rounded-lg"} />
              </div>
            </div>
          );
        })}
      </MockPage>
      <figcaption className="text-caption text-cv-text-tertiary">
        One thumbnail at roughly the width YouTube shows it on a phone, on a laptop&apos;s Home page and in the Up next column. Approximate: YouTube sizes its grid to the screen.
      </figcaption>
    </figure>
  );
}

/* ── Vertical videos and the 4:5 swap ────────────────────────────────── */

export function VerticalSwap(): React.ReactElement {
  const cols = [
    { title: "YouTube shows an auto-made 4:5 frame", places: ["Home", "Explore", "Subscriptions"], tone: "border-cv-danger/40 bg-cv-danger/10", aspect: "aspect-[4/5]" },
    { title: "Your 16:9 thumbnail still shows", places: ["The watch feed", "Watch history", "Computers and TVs"], tone: "border-cv-success/40 bg-cv-success/10", aspect: "aspect-video" },
  ];
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2">
        {cols.map((c) => (
          <div key={c.title} className="flex gap-4 bg-cv-bg-surface p-5">
            <span className={cn("w-14 shrink-0 self-start rounded-sm border-2", c.tone, c.aspect)} aria-hidden />
            <div className="flex min-w-0 flex-col gap-2">
              <span className="text-body font-semibold text-cv-text-primary">{c.title}</span>
              <div className="flex flex-wrap gap-1.5">
                {c.places.map((p) => (
                  <span key={p} className="rounded-full border border-cv-border px-2.5 py-0.5 text-caption text-cv-text-secondary">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        What happens to a 16:9 custom thumbnail on a vertical video, per YouTube&apos;s help page. Upload a 9:16 thumbnail and it shows everywhere.
      </figcaption>
    </figure>
  );
}

/* ── Reading click-through rate ──────────────────────────────────────── */

export function CtrRange(): React.ReactElement {
  const MAX = 16;
  const pct = (x: number): string => `${(x / MAX) * 100}%`;
  const rows = [
    { k: "Counts as an impression", v: `A thumbnail on screen for more than ${IMPRESSION_RULE.seconds} second with at least ${IMPRESSION_RULE.visiblePct}% of it visible, on YouTube itself.` },
    { k: "Lower is normal when", v: "The video gets a lot of impressions, for example when it's shown on the Home page." },
    { k: "Higher is normal when", v: "Most of its impressions come from sources like your channel page." },
    { k: "Swings more when", v: "The video or channel is under a week old, or the video has fewer than 100 views." },
    { k: "A warning sign", v: "A high click-through rate with low average view duration. YouTube's own test for clickbait." },
  ];
  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-col gap-6 rounded-xl border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-2">
          <div className="relative h-10 rounded-md bg-cv-bg-elevated">
            <div className="absolute inset-y-0 rounded-md border border-cv-accent/50 bg-cv-accent-wash" style={{ left: pct(CTR_TYPICAL.low), width: pct(CTR_TYPICAL.high - CTR_TYPICAL.low) }} />
            <span className="absolute inset-y-0 flex items-center text-label font-semibold text-cv-text-primary" style={{ left: pct(CTR_TYPICAL.low), width: pct(CTR_TYPICAL.high - CTR_TYPICAL.low) }}>
              <span className="w-full text-center">Half of all channels and videos</span>
            </span>
          </div>
          <div className="relative h-4 font-mono text-caption tabular-nums text-cv-text-tertiary">
            {[0, CTR_TYPICAL.low, CTR_TYPICAL.high, 15].map((x) => (
              <span key={x} className="absolute -translate-x-1/2" style={{ left: pct(x) }}>
                {x}%
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-col divide-y divide-cv-border border-t border-cv-border">
          {rows.map((r) => (
            <div key={r.k} className="grid grid-cols-1 gap-1 py-3 last:pb-0 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
              <span className="text-body font-semibold text-cv-text-primary">{r.k}</span>
              <span className="text-body text-cv-text-secondary">{r.v}</span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Impressions click-through rate, from YouTube&apos;s impressions help pages. The {CTR_TYPICAL.low}–{CTR_TYPICAL.high}% band is YouTube&apos;s figure, not a target.
      </figcaption>
    </figure>
  );
}

/* ── What changed ────────────────────────────────────────────────────── */

export function ThumbTimeline(): React.ReactElement {
  return (
    <div className="flex flex-col border-l border-cv-border-strong pl-6">
      {THUMB_TIMELINE.map((t) => (
        <div key={t.date} className="relative flex flex-col gap-1 pb-6 last:pb-0">
          <span className="absolute -left-[1.83rem] top-1.5 size-2.5 rounded-full bg-cv-channel-youtube ring-4 ring-cv-bg-deep" aria-hidden />
          <span className={LABEL}>{new Date(`${t.date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })}</span>
          <span className="text-body-lg font-semibold text-cv-text-primary">{t.title}</span>
          <span className="text-body text-cv-text-secondary">{t.body}</span>
          <a href={t.source.url} target="_blank" rel="noopener noreferrer" className="w-fit text-caption text-cv-text-tertiary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary">
            {t.source.label}
          </a>
        </div>
      ))}
    </div>
  );
}

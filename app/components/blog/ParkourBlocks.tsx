// MDX blocks for the Minecraft parkour videos post. Registered in mdx-components.tsx.

/* ── What goes on top of the parkour ─────────────────────────────────── */

const FORMATS: { n: string; name: string; yours: string; layout: string; length: string }[] = [
  {
    n: "01",
    name: "Narrated story",
    yours: "The story, rewritten or original, and the narrator voice",
    layout: "Full screen, captions in the middle",
    length: "60–90s",
  },
  {
    n: "02",
    name: "Facts or myths",
    yours: "The facts you checked and the order you tell them in",
    layout: "Full screen, one fact per caption block",
    length: "30–45s",
  },
  {
    n: "03",
    name: "Would you rather / quiz",
    yours: "The questions, the countdown and the answer reveal",
    layout: "Question card on top, parkour below",
    length: "30–60s",
  },
  {
    n: "04",
    name: "Text story",
    yours: "The chat you wrote, frame by frame",
    layout: "Chat on top half, parkour on the bottom half",
    length: "30–60s",
  },
  {
    n: "05",
    name: "Your own clip, split screen",
    yours: "A moment from your own podcast, stream or long video",
    layout: "Your clip on top, parkour below",
    length: "20–60s",
  },
];

export function ParkourFormats(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <ol className="flex flex-col gap-3" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {FORMATS.map((f) => (
          // inline reset: .cv-prose li padding would otherwise win over utilities
          <li key={f.n} className="rounded-lg border border-cv-border bg-cv-bg-surface p-5" style={{ margin: 0 }}>
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-label font-semibold text-cv-accent">{f.n}</span>
              <span className="font-display text-xl font-bold tracking-tight text-cv-text-primary">{f.name}</span>
              <span className="ml-auto shrink-0 font-mono text-caption text-cv-text-tertiary">{f.length}</span>
            </div>
            <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-body sm:grid-cols-[7rem_minmax(0,1fr)]" style={{ margin: 0 }}>
              <dt className="text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">What&apos;s yours</dt>
              <dd className="text-cv-text-primary" style={{ margin: 0 }}>
                {f.yours}
              </dd>
              <dt className="text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">Layout</dt>
              <dd className="text-cv-text-secondary" style={{ margin: 0 }}>
                {f.layout}
              </dd>
            </dl>
          </li>
        ))}
      </ol>
      <figcaption className="text-caption text-cv-text-tertiary">
        Five things that work over parkour. In each one the &ldquo;what&apos;s yours&rdquo; line is the part viewers come for, and the part YouTube and Mojang look for when they decide whether a video added something.
      </figcaption>
    </figure>
  );
}

/* ── Crop math: landscape recording → 9:16 ───────────────────────────── */

const RECORDINGS: { name: string; w: number; h: number }[] = [
  { name: "1080p", w: 1920, h: 1080 },
  { name: "1440p", w: 2560, h: 1440 },
  { name: "4K", w: 3840, h: 2160 },
];

export function CropMath(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {RECORDINGS.map((r) => {
          const cropW = Math.round((r.h * 9) / 16);
          const scale = 1920 / r.h;
          const sharp = scale <= 1;
          return (
            <div key={r.name} className="flex flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-xl font-bold tracking-tight text-cv-text-primary">{r.name}</span>
                <span className="font-mono text-caption text-cv-text-tertiary">
                  {r.w}×{r.h}
                </span>
              </div>
              {/* the recording, with the 9:16 slice you keep */}
              <div className="relative w-full overflow-hidden rounded-md border border-cv-border bg-cv-bg-deep" style={{ aspectRatio: "16 / 9" }} aria-hidden>
                <div
                  className="absolute inset-y-0 border-x border-cv-accent bg-cv-bg-elevated"
                  style={{ left: `${((r.w - cropW) / 2 / r.w) * 100}%`, width: `${(cropW / r.w) * 100}%` }}
                />
              </div>
              <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-y-1 text-body" style={{ margin: 0 }}>
                <dt className="text-cv-text-secondary">9:16 slice</dt>
                <dd className="font-mono text-cv-text-primary" style={{ margin: 0 }}>
                  {cropW}×{r.h}
                </dd>
                <dt className="text-cv-text-secondary">To 1080×1920</dt>
                <dd className={`font-mono ${sharp ? "text-cv-success" : "text-cv-text-primary"}`} style={{ margin: 0 }}>
                  {sharp ? `shrink ${(1 / scale).toFixed(2)}×` : `stretch ${scale.toFixed(2)}×`}
                </dd>
              </dl>
            </div>
          );
        })}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Cropping a widescreen recording to vertical keeps only the middle 32% of each frame. From 1080p that slice has to be stretched 1.78× and looks soft; from 1440p it&apos;s usable; from 4K it&apos;s shrunk and stays sharp. Or skip the crop: set OBS to a 1080×1920 canvas and record vertical from the start.
      </figcaption>
    </figure>
  );
}

/* ── Three layouts, drawn as phone frames ────────────────────────────── */

type Zone = { label: string; top: number; height: number; kind: "parkour" | "content" | "captions" };

const LAYOUTS: { name: string; use: string; zones: Zone[] }[] = [
  {
    name: "Full screen",
    use: "Narrated stories and facts. The captions are the content.",
    zones: [
      { label: "Parkour", top: 0, height: 100, kind: "parkour" },
      { label: "Captions", top: 40, height: 14, kind: "captions" },
    ],
  },
  {
    name: "Split screen",
    use: "Your own clip, a quiz or a chat on top. Each half gets one job.",
    zones: [
      { label: "Your content", top: 0, height: 50, kind: "content" },
      { label: "Parkour", top: 50, height: 50, kind: "parkour" },
      { label: "Captions", top: 43, height: 14, kind: "captions" },
    ],
  },
  {
    name: "Card on top",
    use: "Story with a post card or question that stays for 2–3 seconds.",
    zones: [
      { label: "Parkour", top: 0, height: 100, kind: "parkour" },
      { label: "Card, first 3s", top: 14, height: 20, kind: "content" },
      { label: "Captions", top: 46, height: 12, kind: "captions" },
    ],
  },
];

const ZONE_CLASS: Record<Zone["kind"], string> = {
  parkour: "border-cv-border bg-cv-bg-elevated text-cv-text-tertiary",
  content: "border-cv-border-strong bg-cv-bg-surface text-cv-text-secondary",
  captions: "border-cv-accent bg-cv-bg-deep text-cv-accent",
};

export function ParkourLayouts(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {LAYOUTS.map((l) => (
          <div key={l.name} className="flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
            <div className="relative mx-auto w-[148px] overflow-hidden rounded-2xl border border-cv-border-strong bg-cv-bg-deep" style={{ aspectRatio: "9 / 16" }} aria-hidden>
              {l.zones.map((z) => (
                <div
                  key={z.label}
                  className={`absolute inset-x-0 flex justify-center border text-caption font-semibold ${z.height === 100 ? "items-end pb-16" : "items-center"} ${ZONE_CLASS[z.kind]}`}
                  style={{ top: `${z.top}%`, height: `${z.height}%`, ...(z.kind === "captions" ? { left: "10%", right: "10%", borderRadius: 6 } : {}) }}
                >
                  {z.label}
                </div>
              ))}
              {/* platform buttons and caption bar live here */}
              <div className="absolute inset-x-0 bottom-0 h-[18%] border-t border-dashed border-cv-border-strong" />
            </div>
            <div>
              <p className="font-semibold text-cv-text-primary">{l.name}</p>
              <p className="mt-1 text-body text-cv-text-secondary">{l.use}</p>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        The dashed line marks the bottom of the screen where the title, channel name and buttons sit on Shorts, TikTok and Reels. Keep captions and cards above it, and away from the right edge.
      </figcaption>
    </figure>
  );
}

import { cropPlan, fitPlan, pct } from "@/lib/content/aspect-ratios";
import { cn } from "@/lib/utils";

// MDX blocks for "How to Convert Horizontal Video to Vertical". Registered in
// mdx-components.tsx. Numbers come from lib/content/aspect-ratios.ts, the
// same math as the aspect ratio calculator. Divs instead of lists and tables,
// so .cv-prose list and table styles never reach them.

const LABEL = "font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary";
const HD = { w: 1920, h: 1080 };
const VERTICAL = { w: 1080, h: 1920 };
const CROP = cropPlan(HD, VERTICAL);
const FIT = fitPlan(HD, VERTICAL);

/** Two people in a wide shot: the host (center) and a guest (right). The crop examples show who survives. */
function WideScene({ host = true, guest = true, className }: { host?: boolean; guest?: boolean; className?: string }): React.ReactElement {
  return (
    <div className={cn("absolute inset-0 bg-gradient-to-b from-cv-bg-elevated to-cv-bg-deep", className)}>
      <div className="absolute inset-x-0 top-[68%] h-px bg-cv-border-strong" />
      {host ? (
        <>
          <div className="absolute left-[50%] top-[24%] h-[18%] w-[5.5%] -translate-x-1/2 rounded-full bg-cv-accent" />
          <div className="absolute left-[50%] top-[44%] h-[36%] w-[10%] -translate-x-1/2 rounded-t-full bg-cv-accent/80" />
        </>
      ) : null}
      {guest ? (
        <>
          <div className="absolute left-[80%] top-[28%] h-[16%] w-[5%] -translate-x-1/2 rounded-full bg-cv-text-secondary" />
          <div className="absolute left-[80%] top-[46%] h-[34%] w-[9%] -translate-x-1/2 rounded-t-full bg-cv-text-tertiary" />
        </>
      ) : null}
    </div>
  );
}

/** The wide scene placed inside a 9:16 phone so that the window [left, left + width] of it shows. */
function Window({ left }: { left: number }): React.ReactElement {
  const width = CROP.crop.w / HD.w; // 0.3167 of the wide frame
  return (
    <div className="absolute inset-y-0" style={{ width: `${100 / width}%`, left: `${(-left / width) * 100}%` }}>
      <WideScene />
    </div>
  );
}

function Phone({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <div className="relative w-[64px] shrink-0 overflow-hidden rounded-md border border-cv-border-strong bg-cv-bg-deep" style={{ aspectRatio: "9 / 16" }}>
      {children}
    </div>
  );
}

const W = CROP.crop.w / HD.w;

const METHODS: { name: string; result: React.ReactNode; keeps: string; costs: string; best: string }[] = [
  {
    name: "Center crop",
    result: <Window left={(1 - W) / 2} />,
    keeps: `Full screen, ${pct(CROP.kept)} of the picture`,
    costs: "Anything outside the middle third: here, the guest",
    best: "One person or thing, standing still in the middle",
  },
  {
    name: "Reframe (follow the subject)",
    result: <Window left={0.8 - W / 2} />,
    keeps: "Full screen, and whoever is talking",
    costs: "Time, or a paid feature to track it for you",
    best: "Interviews, podcasts, vlogs, sports",
  },
  {
    name: "Fit on a blurred copy",
    result: (
      <>
        <div className="absolute inset-0 scale-125 blur-sm brightness-75">
          <Window left={(1 - W) / 2} />
        </div>
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden" style={{ aspectRatio: "16 / 9" }}>
          <WideScene />
        </div>
      </>
    ),
    keeps: `The whole picture, on ${pct(FIT.screen)} of the screen`,
    costs: "Size: everything is a third as tall",
    best: "Wide shots, text and charts that can't be cut",
  },
  {
    name: "Stack (split screen)",
    result: (
      <>
        <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden border-b border-cv-bg-deep">
          <div className="absolute inset-y-0" style={{ width: "200%", left: "-55%" }}>
            <WideScene guest={false} />
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden">
          <div className="absolute inset-y-0" style={{ width: "200%", left: "-115%" }}>
            <WideScene host={false} />
          </div>
        </div>
      </>
    ),
    keeps: "Two parts of the frame, both large",
    costs: "Needs two crops and a layout per video",
    best: "Two people talking, gameplay with a facecam, tutorials",
  },
  {
    name: "Rebuild it vertical",
    result: (
      <div className="absolute inset-0 bg-gradient-to-b from-cv-bg-elevated to-cv-bg-deep">
        <div className="absolute inset-x-0 top-[70%] h-px bg-cv-border-strong" />
        <div className="absolute left-1/2 top-[30%] h-[14%] w-[22%] -translate-x-1/2 rounded-full bg-cv-accent" />
        <div className="absolute left-1/2 top-[46%] h-[30%] w-[44%] -translate-x-1/2 rounded-t-full bg-cv-accent/80" />
        <div className="absolute inset-x-[12%] top-[80%] h-[5%] rounded-xs bg-cv-text-primary/80" />
      </div>
    ),
    keeps: "Everything, framed for the phone",
    costs: "A new edit, a new render or a reshoot",
    best: "Anything you'll post vertically every week",
  },
];

export function ReframeMethods(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="flex items-center gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-4">
        <div className="relative w-[150px] shrink-0 overflow-hidden rounded-md border border-cv-border-strong" style={{ aspectRatio: "16 / 9" }} aria-hidden>
          <WideScene />
        </div>
        <div className="min-w-0">
          <span className={LABEL}>The original</span>
          <p className="mt-1 text-body text-cv-text-primary" style={{ margin: 0 }}>
            A 1920 × 1080 shot: the host in the middle, a guest on the right.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {METHODS.map((m) => (
          <div key={m.name} className="flex gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-4">
            <div aria-hidden>
              <Phone>{m.result}</Phone>
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-body font-semibold text-cv-text-primary">{m.name}</span>
              <span className="text-caption leading-relaxed text-cv-success">{m.keeps}</span>
              <span className="text-caption leading-relaxed text-cv-text-secondary">Costs: {m.costs}</span>
              <span className="text-caption leading-relaxed text-cv-text-tertiary">Best for: {m.best}</span>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">The same wide shot turned vertical five ways. Each phone is 9:16, the shape TikTok, Reels and Shorts play full screen.</figcaption>
    </figure>
  );
}

/** Crop keeps 31.7% of the picture; fit fills 31.7% of the screen. */
export function KeepOrScreen(): React.ReactElement {
  const rows = [
    { name: "Crop", a: "Picture kept", av: CROP.kept, b: "Screen filled", bv: 1 },
    { name: "Fit", a: "Picture kept", av: 1, b: "Screen filled", bv: FIT.screen },
  ];
  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-col divide-y divide-cv-border rounded-lg border border-cv-border bg-cv-bg-surface">
        {rows.map((r) => (
          <div key={r.name} className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-[6rem_minmax(0,1fr)_minmax(0,1fr)] sm:items-center sm:gap-6 sm:p-5">
            <span className="text-title font-semibold text-cv-text-primary">{r.name}</span>
            {[
              { k: r.a, v: r.av },
              { k: r.b, v: r.bv },
            ].map((x) => (
              <div key={x.k} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between">
                  <span className={LABEL}>{x.k}</span>
                  <span className={cn("font-mono text-body font-semibold tabular-nums", x.v < 1 ? "text-cv-warning" : "text-cv-success")}>{pct(x.v)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-cv-bg-elevated">
                  <div className={cn("h-full rounded-full", x.v < 1 ? "bg-cv-warning" : "bg-cv-success")} style={{ width: `${x.v * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        16:9 into 9:16. The crop window is {CROP.crop.w} × {CROP.crop.h} of a 1920 × 1080 frame; the fitted picture is {FIT.fg.w} × {FIT.fg.h} on a 1080 × 1920 screen. Either way, about
        two-thirds is gone.
      </figcaption>
    </figure>
  );
}

const CHOOSER: { video: string; method: string; why: string }[] = [
  { video: "Talking head, one person", method: "Center crop", why: "Faces sit near the middle; check the first and last few seconds for drift." },
  { video: "Podcast or interview, two people", method: "Reframe, or stack", why: "Cut to whoever speaks, or put one person in each half." },
  { video: "Gameplay with a facecam", method: "Stack", why: "Facecam on top, the action below, both big enough to read." },
  { video: "Screen recording or tutorial", method: "Stack, or crop per step", why: "Zoom into the part of the screen that matters for each step." },
  { video: "Landscape, drone or travel shot", method: "Fit on a blurred copy, or crop and pan", why: "Wide shots lose their point when cut to a third; a slow pan across them works." },
  { video: "Slides, charts, text on screen", method: "Rebuild", why: "Text shrunk to a third of the screen is unreadable on a phone." },
];

export function ReframeChooser(): React.ReactElement {
  return (
    <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
      <div className="grid min-w-[620px] grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,1.4fr)]">
        {["Your video", "Method", "Why"].map((h, i) => (
          <div key={h} className={cn("border-b border-cv-border bg-cv-bg-elevated px-4 py-3", i && "border-l", LABEL)}>
            {h}
          </div>
        ))}
        {CHOOSER.map((c, i) => (
          <div key={c.video} className="contents">
            <div className={cn("px-4 py-3 text-body font-medium text-cv-text-primary", i && "border-t border-cv-border")}>{c.video}</div>
            <div className={cn("border-l border-cv-border px-4 py-3 text-body font-semibold text-cv-accent", i && "border-t")}>{c.method}</div>
            <div className={cn("border-l border-cv-border px-4 py-3 text-body text-cv-text-secondary", i && "border-t")}>{c.why}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

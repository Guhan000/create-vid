import { cropPlan, fitPlan, pct } from "@/lib/content/aspect-ratios";

// Static snapshot of the calculator for /tools cards and blog embeds: a
// 1920 × 1080 frame with the 9:16 window a crop keeps, next to the numbers.
// Same math as the tool.

const SRC = { w: 1920, h: 1080 };
const TARGET = { w: 1080, h: 1920 };
const CROP = cropPlan(SRC, TARGET);
const FIT = fitPlan(SRC, TARGET);

export function AspectRatioPreview(): React.ReactElement {
  return (
    <div className="flex w-full max-w-[400px] items-center gap-5" aria-hidden>
      <div className="relative w-[170px] shrink-0 overflow-hidden rounded-md border border-cv-border-strong bg-gradient-to-b from-cv-bg-elevated to-cv-bg-deep" style={{ aspectRatio: "16 / 9" }}>
        <div className="absolute inset-x-0 top-[66%] h-px bg-cv-border-strong" />
        <div className="absolute left-1/2 top-[26%] h-[18%] w-[6%] -translate-x-1/2 rounded-full bg-cv-accent" />
        <div className="absolute left-1/2 top-[46%] h-[36%] w-[11%] -translate-x-1/2 rounded-t-full bg-cv-accent/80" />
        <div
          className="absolute inset-y-0 border-x-2 border-cv-accent shadow-[0_0_0_9999px_rgb(0_0_0/0.55)]"
          style={{ left: `${(CROP.crop.x / SRC.w) * 100}%`, width: `${(CROP.crop.w / SRC.w) * 100}%` }}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <span className="font-mono text-caption uppercase tracking-[0.08em] text-cv-text-tertiary">16:9 → 9:16</span>
        <div className="flex flex-col gap-0.5 border-t border-cv-border pt-2">
          <span className="text-body font-semibold text-cv-text-primary">Crop</span>
          <span className="text-caption text-cv-text-secondary">Keeps {pct(CROP.kept)} of the picture</span>
        </div>
        <div className="flex flex-col gap-0.5 border-t border-cv-border pt-2">
          <span className="text-body font-semibold text-cv-text-primary">Fit</span>
          <span className="text-caption text-cv-text-secondary">Fills {pct(FIT.screen)} of the screen</span>
        </div>
      </div>
    </div>
  );
}

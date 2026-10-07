import { MIX_PRESETS, REGIONS, blendedRpm, earnings, formatRpm, formatUsd, formatViews, normalizeMix } from "@/lib/content/shorts-pay";

// Static snapshot of the calculator's statement (1M views, mixed audience),
// used as preview art on /tools and in blog embeds. Same math as the tool.

const VIEWS = 1_000_000;
const MIX = MIX_PRESETS[1].mix;

export function CalculatorPreview(): React.ReactElement {
  const rpm = blendedRpm(MIX);
  const total = earnings(VIEWS, rpm);
  const norm = normalizeMix(MIX);
  return (
    <div className="w-full max-w-[400px] rounded-lg border border-cv-border-strong bg-cv-bg-deep p-5 shadow-lg" aria-hidden>
      <div className="flex justify-between border-b border-dashed border-cv-border-strong pb-3 font-mono text-caption uppercase tracking-[0.08em] text-cv-text-tertiary">
        <span>Shorts feed ads</span>
        <span>{formatViews(VIEWS)} views</span>
      </div>
      <div className="mt-4 text-label text-cv-text-secondary">You&apos;d likely earn</div>
      <div className="font-display text-5xl font-bold leading-none tracking-tight text-cv-accent tabular-nums">{formatUsd(total.mid)}</div>
      <div className="mt-4 flex flex-col gap-1.5 border-t border-dashed border-cv-border-strong pt-3">
        {REGIONS.slice(0, 3).map((r) => (
          <div key={r.id} className="flex items-baseline gap-2 text-caption">
            <span className="truncate text-cv-text-secondary">{r.label}</span>
            <span className="mb-1 min-w-3 flex-1 border-b border-dotted border-cv-border-strong" />
            <span className="font-mono tabular-nums text-cv-text-primary">{formatUsd(((VIEWS * norm[r.id]) / 100 / 1000) * r.rpm.mid)}</span>
          </div>
        ))}
        <div className="flex items-baseline gap-2 text-caption">
          <span className="font-semibold text-cv-text-primary">Blended RPM</span>
          <span className="mb-1 min-w-3 flex-1 border-b border-dotted border-cv-border-strong" />
          <span className="font-mono font-semibold tabular-nums text-cv-text-primary">{formatRpm(rpm.mid)}</span>
        </div>
      </div>
    </div>
  );
}

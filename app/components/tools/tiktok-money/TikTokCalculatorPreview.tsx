import { formatRpm, formatUsd, formatViews } from "@/lib/content/shorts-pay";
import { DEFAULT_QUALIFIED_PCT, SPLIT_PRESETS, normalizeSplit, programRpm, qualifiedViews, rewards, tiktokRpm } from "@/lib/content/tiktok-pay";

// Static snapshot of the calculator's statement (1M views, US + Europe,
// 80% on videos over a minute), used as preview art on /tools and in blog
// embeds. Same math as the tool.

const VIEWS = 1_000_000;
const LONG = 80;
const SPLIT = SPLIT_PRESETS[1].split;

export function TikTokCalculatorPreview(): React.ReactElement {
  const funnel = qualifiedViews(VIEWS, LONG, DEFAULT_QUALIFIED_PCT);
  const rpm = tiktokRpm(SPLIT);
  const total = rewards(funnel.qualified, rpm);
  const paid = funnel.qualified * (1 - normalizeSplit(SPLIT).other / 100);
  const rows = [
    { label: "Total views", value: formatViews(VIEWS) },
    { label: "On videos over 1 min", value: formatViews(funnel.longViews) },
    { label: "Qualified", value: formatViews(funnel.qualified) },
    { label: "From program countries", value: formatViews(paid) },
  ];
  return (
    <div className="w-full max-w-[400px] rounded-lg border border-cv-border-strong bg-cv-bg-deep p-5 shadow-lg" aria-hidden>
      <div className="flex justify-between border-b border-dashed border-cv-border-strong pb-3 font-mono text-caption uppercase tracking-[0.08em] text-cv-text-tertiary">
        <span>Creator Rewards</span>
        <span>{formatViews(VIEWS)} views</span>
      </div>
      <div className="mt-4 text-label text-cv-text-secondary">You&apos;d likely earn</div>
      <div className="font-display text-5xl font-bold leading-none tracking-tight text-cv-accent tabular-nums">{formatUsd(total.mid)}</div>
      <div className="mt-4 flex flex-col gap-1.5 border-t border-dashed border-cv-border-strong pt-3">
        {rows.map((r) => (
          <div key={r.label} className="flex items-baseline gap-2 text-caption">
            <span className="truncate text-cv-text-secondary">{r.label}</span>
            <span className="mb-1 min-w-3 flex-1 border-b border-dotted border-cv-border-strong" />
            <span className="font-mono tabular-nums text-cv-text-primary">{r.value}</span>
          </div>
        ))}
        <div className="flex items-baseline gap-2 text-caption">
          <span className="font-semibold text-cv-text-primary">RPM, program countries</span>
          <span className="mb-1 min-w-3 flex-1 border-b border-dotted border-cv-border-strong" />
          <span className="font-mono font-semibold tabular-nums text-cv-text-primary">{formatRpm(programRpm(SPLIT))}</span>
        </div>
      </div>
    </div>
  );
}

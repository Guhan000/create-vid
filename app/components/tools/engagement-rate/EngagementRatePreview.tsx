import { BASES, EXAMPLE, engagementRate, formatRate, sumCounts } from "@/lib/content/engagement-rates";

// Static snapshot of the calculator's result for the worked example (one
// TikTok video, three denominators), used as preview art on /tools and in
// blog embeds. Same math as the tool.

export function EngagementRatePreview(): React.ReactElement {
  const total = sumCounts(EXAMPLE.counts);
  const rows = [
    { basis: "views", denominator: EXAMPLE.views },
    { basis: "reach", denominator: EXAMPLE.reach },
    { basis: "followers", denominator: EXAMPLE.followers },
  ] as const;
  return (
    <div className="w-full max-w-[400px] rounded-lg border border-cv-border-strong bg-cv-bg-deep p-5 shadow-lg" aria-hidden>
      <div className="flex justify-between border-b border-dashed border-cv-border-strong pb-3 font-mono text-caption uppercase tracking-[0.08em] text-cv-text-tertiary">
        <span>Engagement rate</span>
        <span>{total.toLocaleString("en-US")} interactions</span>
      </div>
      <div className="mt-4 text-label text-cv-text-secondary">By views</div>
      <div className="font-display text-5xl font-bold leading-none tracking-tight text-cv-accent tabular-nums">{formatRate(engagementRate(total, EXAMPLE.views))}</div>
      <div className="mt-4 flex flex-col gap-1.5 border-t border-dashed border-cv-border-strong pt-3">
        {rows.map((r) => (
          <div key={r.basis} className="flex items-baseline gap-2 text-caption">
            <span className="truncate text-cv-text-secondary">
              {BASES.find((b) => b.id === r.basis)!.label} · {r.denominator.toLocaleString("en-US")}
            </span>
            <span className="mb-1 min-w-3 flex-1 border-b border-dotted border-cv-border-strong" />
            <span className="font-mono tabular-nums text-cv-text-primary">{formatRate(engagementRate(total, r.denominator))}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

"use client";

import type { CreditEstimate } from "@/lib/billing/credits";
import { cn } from "@/lib/utils";
import { CoinIcon } from "@/app/components/icons/BrandIcons";

export function CreditEstimateCard({
  estimate,
  compact = false,
}: {
  estimate: CreditEstimate;
  compact?: boolean;
}): React.ReactElement {
  return (
    <section
      className={cn(
        "rounded-lg border border-cv-border bg-cv-bg-surface",
        compact ? "p-3" : "p-4",
      )}
      aria-label="Estimated credits"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-caption font-medium text-cv-text-tertiary">
            Estimated credits
          </p>
          <p className="mt-1 flex items-center gap-2 font-mono text-2xl font-semibold tabular-nums text-cv-accent">
            <CoinIcon className="size-5" />
            {estimate.total.toLocaleString()}
          </p>
        </div>
        <span className="rounded-full border border-cv-border bg-cv-bg-deep/65 px-2.5 py-1 text-caption font-medium text-cv-text-secondary">
          before render
        </span>
      </div>
      <div className="mt-3 space-y-1.5">
        {estimate.lines.map((line) => (
          <div
            key={line.key}
            className="flex items-start justify-between gap-3 rounded-lg border border-cv-border bg-cv-bg-deep/40 px-2.5 py-2"
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-cv-text-primary">
                {line.label}
              </p>
              <p className="mt-0.5 line-clamp-2 text-caption text-cv-text-tertiary">
                {line.detail}
              </p>
            </div>
            <p className="shrink-0 font-mono text-xs font-semibold tabular-nums text-cv-accent">
              {line.credits}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

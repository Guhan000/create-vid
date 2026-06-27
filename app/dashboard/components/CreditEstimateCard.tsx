"use client";

import type { CreditEstimate } from "@/lib/billing/credits";
import { cn } from "@/lib/utils";
import { Coins } from "lucide-react";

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
        "rounded-xl border border-cv-border bg-cv-bg-surface/90",
        compact ? "p-3" : "p-4",
      )}
      aria-label="Estimated credits"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-cv-text-tertiary">
            Estimated credits
          </p>
          <p className="mt-1 flex items-center gap-2 text-2xl font-semibold text-cv-gold-bright">
            <Coins className="h-5 w-5" aria-hidden />
            {estimate.total.toLocaleString()}
          </p>
        </div>
        <span className="rounded-full border border-cv-border bg-cv-bg-deep/65 px-2.5 py-1 text-[11px] font-medium text-cv-text-secondary">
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
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-cv-text-tertiary">
                {line.detail}
              </p>
            </div>
            <p className="shrink-0 text-xs font-semibold tabular-nums text-cv-gold-bright">
              {line.credits}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

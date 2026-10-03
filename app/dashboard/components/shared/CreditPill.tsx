"use client";

import { useCreditBalance } from "@/app/dashboard/components/create/useCreditBalance";
import { cn } from "@/lib/utils";
import { CoinIcon } from "@/app/components/icons/BrandIcons";
import Link from "next/link";

/**
 * Live credit balance (from CreditBalanceProvider), linking to billing.
 * `fallback` is the server-rendered balance used until the provider has a value.
 */
export function CreditPill({
  fallback,
  className,
}: {
  fallback: number;
  className?: string;
}): React.ReactElement {
  const live = useCreditBalance();
  const credits = Math.max(0, Math.floor(live ?? fallback));

  return (
    <Link
      href="/dashboard/billing"
      aria-label={`${credits.toLocaleString()} credits. Open billing`}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border border-cv-border bg-cv-bg-surface px-3 font-mono text-label font-semibold tabular-nums text-cv-accent",
        "transition-colors duration-fast ease-cv hover:border-cv-border-strong",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
        className,
      )}
    >
      <CoinIcon className="size-4" />
      {credits.toLocaleString()}
    </Link>
  );
}

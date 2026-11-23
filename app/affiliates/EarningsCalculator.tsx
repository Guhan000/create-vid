"use client";

import { cn } from "@/lib/utils";
import { useId, useState } from "react";

export type CalculatorPlan = { id: string; name: string; monthlyPrice: number };

const MIN_REFERRALS = 1;
const MAX_REFERRALS = 200;
const DEFAULT_REFERRALS = 25;

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Monthly and yearly commission for N paying referrals on one plan. Example only. */
export function EarningsCalculator({
  plans,
  percent,
  defaultPlanId,
}: {
  plans: CalculatorPlan[];
  percent: number;
  defaultPlanId: string;
}): React.ReactElement {
  const [referrals, setReferrals] = useState(DEFAULT_REFERRALS);
  const [planId, setPlanId] = useState(defaultPlanId);
  const sliderId = useId();
  const plan = plans.find((p) => p.id === planId) ?? plans[0];
  const monthly = (referrals * plan.monthlyPrice * percent) / 100;

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-8 p-6 sm:p-8 lg:p-10">
        <div>
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor={sliderId} className="text-body font-semibold text-cv-text-primary">
              Paying customers you refer
            </label>
            <span className="font-mono text-section font-semibold tabular-nums text-cv-text-primary" aria-hidden>
              {referrals}
            </span>
          </div>
          <input
            id={sliderId}
            type="range"
            min={MIN_REFERRALS}
            max={MAX_REFERRALS}
            value={referrals}
            onChange={(e) => setReferrals(Number(e.target.value))}
            className="mt-4 h-11 w-full cursor-pointer accent-cv-accent"
          />
          <div className="flex justify-between text-caption text-cv-text-tertiary" aria-hidden>
            <span>{MIN_REFERRALS}</span>
            <span>{MAX_REFERRALS}</span>
          </div>
        </div>

        <fieldset>
          <legend className="text-body font-semibold text-cv-text-primary">Plan they choose</legend>
          <div className="mt-4 flex flex-wrap gap-2">
            {plans.map((p) => {
              const selected = p.id === plan.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setPlanId(p.id)}
                  className={cn(
                    "min-h-11 rounded-md border px-3.5 text-label font-semibold transition-colors duration-fast ease-cv",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-surface",
                    selected
                      ? "border-transparent bg-cv-accent text-cv-accent-ink"
                      : "border-cv-border-strong bg-cv-bg-elevated text-cv-text-secondary hover:text-cv-text-primary",
                  )}
                >
                  {p.name} <span className={selected ? "font-medium" : "font-normal text-cv-text-tertiary"}>${p.monthlyPrice}/mo</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>

      <div
        className="flex flex-col justify-center gap-6 border-t border-cv-border-strong bg-cv-bg-elevated p-6 sm:p-8 lg:border-l lg:border-t-0 lg:p-10"
        aria-live="polite"
      >
        <div>
          <p className="text-label text-cv-text-secondary">You earn every month</p>
          <p className="mt-1 font-display text-[clamp(2.5rem,3vw+1rem,3.5rem)] font-bold leading-none tracking-tight tabular-nums text-cv-accent">
            {usd.format(monthly)}
          </p>
        </div>
        <div>
          <p className="text-label text-cv-text-secondary">Every year</p>
          <p className="mt-1 font-display text-section font-semibold tabular-nums text-cv-text-primary">{usd.format(monthly * 12)}</p>
        </div>
        <p className="text-pretty text-caption text-cv-text-tertiary">
          Example at {percent}% of monthly plan prices. What you earn depends on how many people subscribe and how long they stay.
        </p>
      </div>
    </div>
  );
}

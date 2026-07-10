"use client";

import { LoginButton } from "../LoginButton";
import {
  getBillingPlan,
  getPlanCheckoutPath,
  type BillingInterval,
  type BillingPlanId,
} from "@/lib/billing/credits";
import { cn } from "@/lib/utils";
import { Check, Coins } from "lucide-react";
import { useState } from "react";

const pricingCards: {
  planIds: BillingPlanId[];
  title: string;
  description: string;
  featured?: boolean;
}[] = [
  {
    planIds: ["standard"],
    title: "Standard",
    description: "For creators testing weekly short-form ideas.",
  },
  {
    planIds: ["pro"],
    title: "Pro",
    description: "For channels publishing several videos every week.",
    featured: true,
  },
  {
    planIds: ["ultra_pro"],
    title: "Ultra Pro",
    description: "For heavy creators using premium AI video modes.",
  },
  {
    planIds: ["ultra_meter_1", "ultra_meter_2", "ultra_meter_3"],
    title: "Ultra Meter",
    description: "Metered scale for agencies and multi-channel teams.",
  },
];

function SubscribeButton({
  href,
  signedIn,
  children,
  primary = false,
}: {
  href: string;
  signedIn: boolean;
  children: React.ReactNode;
  primary?: boolean;
}): React.ReactElement {
  const className = primary
    ? "h-auto w-full rounded-[10px] border-0 bg-cv-accent px-3 py-3 text-sm font-semibold text-cv-accent-ink hover:brightness-[1.08] md:w-full dark:border-0 dark:hover:brightness-[1.08]"
    : "h-auto w-full rounded-[10px] border border-cv-border-strong bg-cv-bg-card px-3 py-2.5 text-[13px] font-semibold text-cv-text-primary hover:bg-cv-bg-card hover:brightness-125 md:w-full dark:border-cv-border-strong";

  if (signedIn) {
    return (
      <a
        href={href}
        className={`flex items-center justify-center transition ${className}`}
      >
        {children}
      </a>
    );
  }

  return (
    <LoginButton nextPath={href} className={className}>
      {children}
    </LoginButton>
  );
}

function IntervalToggle({
  interval,
  onChange,
}: {
  interval: BillingInterval;
  onChange: (interval: BillingInterval) => void;
}): React.ReactElement {
  return (
    <div
      className="inline-flex items-center rounded-full border border-cv-border bg-cv-bg-elevated p-[5px]"
      role="group"
      aria-label="Billing interval"
    >
      <button
        type="button"
        aria-pressed={interval === "monthly"}
        onClick={() => onChange("monthly")}
        className={cn(
          "rounded-full px-5 py-2 text-[13.5px] font-semibold transition-colors",
          interval === "monthly"
            ? "bg-cv-accent text-cv-accent-ink"
            : "text-cv-text-secondary hover:text-cv-text-primary",
        )}
      >
        Monthly
      </button>
      <button
        type="button"
        aria-pressed={interval === "yearly"}
        onClick={() => onChange("yearly")}
        className={cn(
          "flex items-center gap-2 rounded-full px-5 py-2 text-[13.5px] font-semibold transition-colors",
          interval === "yearly"
            ? "bg-cv-accent text-cv-accent-ink"
            : "text-cv-text-secondary hover:text-cv-text-primary",
        )}
      >
        Yearly
        <span
          className={cn(
            "rounded-full px-2 py-0.5 font-mono text-[10px] font-bold",
            interval === "yearly"
              ? "bg-cv-accent-ink/15 text-cv-accent-ink"
              : "bg-cv-gold-wash text-cv-accent",
          )}
        >
          SAVE ~20%
        </span>
      </button>
    </div>
  );
}

export function LandingPricing({
  signedIn,
}: {
  signedIn: boolean;
}): React.ReactElement {
  const [interval, setInterval] = useState<BillingInterval>("monthly");

  return (
    <section
      id="pricing"
      className="mx-auto max-w-[1240px] scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24 lg:px-10"
      aria-labelledby="pricing-heading"
    >
      <div className="mb-10 text-center sm:mb-12">
        <p className="mb-3.5 font-mono text-[11px] font-medium tracking-[0.14em] text-cv-accent">
          PRICING
        </p>
        <h2
          id="pricing-heading"
          className="font-display text-[clamp(1.9rem,4.5vw,2.6rem)] font-bold tracking-tight text-cv-text-primary"
        >
          Credits that stretch further
        </h2>
        <div className="mt-7">
          <IntervalToggle interval={interval} onChange={setInterval} />
        </div>
      </div>

      <ul className="grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-4">
        {pricingCards.map((card) => {
          const basePlan = getBillingPlan(card.planIds[0]);
          if (!basePlan) return null;
          const meterPlans = card.planIds
            .slice(1)
            .map((id) => getBillingPlan(id))
            .filter((plan): plan is NonNullable<typeof plan> => Boolean(plan));
          const price =
            interval === "monthly"
              ? basePlan.monthlyPrice
              : basePlan.annualMonthlyPrice;
          return (
            <li
              key={card.title}
              className={`relative flex flex-col rounded-[18px] border p-6 ${
                card.featured
                  ? "border-cv-accent bg-cv-gold-wash"
                  : "border-cv-border bg-cv-bg-elevated"
              }`}
            >
              {card.featured ? (
                <span className="absolute -top-[11px] left-6 rounded-md bg-cv-accent px-2.5 py-[5px] font-mono text-[10px] font-semibold tracking-[0.1em] text-cv-accent-ink">
                  MOST POPULAR
                </span>
              ) : null}
              <div className="text-[15px] font-semibold text-cv-text-primary">
                {card.title}
              </div>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="font-display text-[38px] font-bold tracking-tight text-cv-text-primary">
                  ${price}
                </span>
                <span className="text-sm text-cv-text-secondary">/mo</span>
              </div>
              <div className="mt-0.5 min-h-[17px] font-mono text-[11px] text-cv-text-tertiary">
                {interval === "yearly"
                  ? `billed yearly · $${(basePlan.annualMonthlyPrice * 12).toLocaleString()}/yr`
                  : "billed monthly"}
              </div>
              <p className="mt-2 min-h-[54px] text-[13.5px] leading-normal text-cv-text-secondary">
                {card.description}
              </p>

              <div className="mt-4 rounded-[12px] border border-cv-border bg-cv-bg-deep/55 p-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-cv-accent">
                  <Coins className="h-4 w-4" aria-hidden />
                  {basePlan.credits.toLocaleString()} credits/mo
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-cv-text-tertiary">
                  About {Math.floor(basePlan.credits / 125)} FLUX schnell 30s videos.
                </p>
              </div>

              {meterPlans.length > 0 ? (
                <div className="mt-4 space-y-2 rounded-[12px] border border-cv-border bg-cv-bg-card/50 p-3">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wide text-cv-text-tertiary">
                    Meter tiers
                  </p>
                  {meterPlans.map((plan) => (
                    <SubscribeButton
                      key={plan.id}
                      href={getPlanCheckoutPath(plan.id, interval)}
                      signedIn={signedIn}
                    >
                      $
                      {interval === "monthly"
                        ? plan.monthlyPrice
                        : plan.annualMonthlyPrice}
                      /mo · {plan.credits.toLocaleString()} credits
                    </SubscribeButton>
                  ))}
                </div>
              ) : null}

              <div className="my-5 h-px bg-cv-border" />
              <ul className="flex flex-1 flex-col gap-2.5 text-[13.5px] text-cv-text-primary">
                {[
                  "Voiceover, music, captions",
                  "Remotion render included",
                  "R2 storage included",
                ].map((feature) => (
                  <li key={feature} className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 shrink-0 text-cv-accent" aria-hidden />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6">
                <SubscribeButton
                  href={getPlanCheckoutPath(basePlan.id, interval)}
                  signedIn={signedIn}
                  primary
                >
                  Subscribe {interval === "monthly" ? "monthly" : "yearly"}
                </SubscribeButton>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

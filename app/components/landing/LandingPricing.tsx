"use client";

import { LoginButton } from "../LoginButton";
import { useSignedIn } from "./use-signed-in";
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
    description: "For creators posting weekly short-form ideas.",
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
    planIds: ["ultra_meter_1"],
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
    ? "h-auto w-full rounded-md border-0 bg-cv-accent px-3 py-3 text-sm font-semibold text-cv-accent-ink hover:brightness-[1.08] md:w-full dark:border-0 dark:hover:brightness-[1.08]"
    : "h-auto w-full rounded-md border border-cv-border-strong bg-cv-bg-card px-3 py-2.5 text-label font-semibold text-cv-text-primary hover:bg-cv-bg-card hover:brightness-125 md:w-full dark:border-cv-border-strong";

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
          "rounded-full px-5 py-2 text-label font-semibold transition-colors",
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
          "flex items-center gap-2 rounded-full px-5 py-2 text-label font-semibold transition-colors",
          interval === "yearly"
            ? "bg-cv-bg-card text-cv-text-primary shadow-[inset_0_0_0_1px_var(--cv-border-strong)]"
            : "text-cv-text-secondary hover:text-cv-text-primary",
        )}
      >
        Yearly
        <span
          className={cn(
            "rounded-full border border-cv-success/30 bg-cv-success/12 px-2 py-0.5 text-caption font-medium text-cv-success",
          )}
        >
          Save up to 18%
        </span>
      </button>
    </div>
  );
}

export function LandingPricing(): React.ReactElement {
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  // Display only: until the check finishes, the login button shows, and it
  // still sends a signed-in visitor to checkout. Checkout itself is behind the
  // middleware's server-side check.
  const signedIn = useSignedIn() === true;

  return (
    <section
      id="pricing"
      className="mx-auto max-w-page scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24 lg:px-10"
      aria-labelledby="pricing-heading"
    >
      <div className="mb-10 text-center sm:mb-12">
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
          const price =
            interval === "monthly"
              ? basePlan.monthlyPrice
              : basePlan.annualMonthlyPrice;
          return (
            <li
              key={card.title}
              className={`relative flex flex-col rounded-lg border p-6 transition duration-slow ease-cv hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
                card.featured
                  ? "border-cv-gold-muted bg-cv-accent-wash"
                  : "border-cv-border bg-cv-bg-elevated hover:border-cv-border-strong"
              }`}
            >
              {card.featured ? (
                <span className="absolute -top-[11px] left-6 inline-flex h-[22px] items-center rounded-full border border-cv-gold-muted bg-cv-bg-deep px-2.5 text-caption font-medium text-cv-accent">
                  Most popular
                </span>
              ) : null}
              <div className="text-body-lg font-semibold text-cv-text-primary">
                {card.title}
              </div>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="font-mono text-4xl font-semibold tabular-nums tracking-tight text-cv-text-primary">
                  ${price}
                </span>
                <span className="text-body text-cv-text-secondary">/mo</span>
              </div>
              <div className="mt-0.5 min-h-[17px] font-mono text-caption text-cv-text-tertiary">
                {interval === "yearly"
                  ? `billed yearly · $${(basePlan.annualMonthlyPrice * 12).toLocaleString()}/yr`
                  : "billed monthly"}
              </div>
              <p className="mt-2 min-h-[54px] text-label leading-normal text-cv-text-secondary">
                {card.description}
              </p>

              <div className="mt-4 rounded-md border border-cv-border bg-cv-bg-deep/50 p-3">
                <p className="flex items-center gap-2 text-body font-semibold text-cv-text-primary">
                  <Coins className="h-4 w-4 text-cv-accent" aria-hidden />
                  <span className="font-mono tabular-nums">{basePlan.credits.toLocaleString()}</span> credits/mo
                </p>
                <p className="mt-1 text-caption leading-relaxed text-cv-text-secondary">
                  About {Math.floor(basePlan.credits / 100)} short videos per month.
                </p>
              </div>

              <div className="my-5 h-px bg-cv-border" />
              <ul className="flex flex-1 flex-col gap-2.5 text-label text-cv-text-primary">
                {[
                  "Voiceover, music, captions",
                  "HD rendering included",
                  "Cloud storage for your videos",
                  "Auto-post to YouTube",
                  "Priority Support"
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
                  primary={card.featured}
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

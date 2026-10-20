"use client";

import { LoginButton } from "../LoginButton";
import { useSignedIn } from "./use-signed-in";
import {
  BillingIntervalToggle,
  PRICING_PLAN_IDS,
  PricingPlanCard,
  PricingPlanGrid,
  intervalSummary,
} from "../pricing/PricingPlans";
import {
  getBillingPlan,
  getPlanCheckoutPath,
  type BillingInterval,
} from "@/lib/billing/credits";
import { ArrowRight } from "lucide-react";
import { useState } from "react";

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
    ? "h-11 w-full gap-2 rounded-md border-0 bg-cv-accent px-3 text-body font-semibold text-cv-accent-ink hover:brightness-[1.08] md:w-full dark:border-0 dark:hover:brightness-[1.08]"
    : "h-11 w-full gap-2 rounded-md border border-cv-border-strong bg-cv-bg-card px-3 text-body font-semibold text-cv-text-primary hover:bg-cv-bg-card hover:brightness-125 md:w-full dark:border-cv-border-strong";

  if (signedIn) {
    return (
      <a
        href={href}
        className={`flex items-center justify-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent ${className}`}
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
      <div className="mx-auto mb-10 max-w-[640px] text-center sm:mb-12">
        <h2
          id="pricing-heading"
          className="font-display text-[clamp(1.9rem,4.5vw,2.6rem)] font-bold tracking-tight text-cv-text-primary [text-wrap:balance]"
        >
          Credits that stretch further
        </h2>
        <p className="mt-3 text-body-lg text-cv-text-secondary [text-wrap:balance]">
          One credit balance for every video format. Every plan includes every feature; you only choose how many credits you need.
        </p>
        <div className="mt-7 flex flex-col items-center gap-3">
          <BillingIntervalToggle interval={interval} onChange={setInterval} />
          <p className="text-label text-cv-text-tertiary" aria-live="polite">
            {intervalSummary(interval)}
          </p>
        </div>
      </div>

      <PricingPlanGrid>
        {PRICING_PLAN_IDS.map((planId) => {
          const plan = getBillingPlan(planId);
          if (!plan) return null;
          return (
            <PricingPlanCard
              key={planId}
              planId={planId}
              interval={interval}
              badge={plan.featured ? "popular" : null}
              interactive
              action={
                <SubscribeButton
                  href={getPlanCheckoutPath(plan.id, interval)}
                  signedIn={signedIn}
                  primary={plan.featured}
                >
                  {interval === "monthly" ? "Start monthly plan" : "Start yearly plan"}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </SubscribeButton>
              }
            />
          );
        })}
      </PricingPlanGrid>
    </section>
  );
}

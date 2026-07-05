import { LoginButton } from "../LoginButton";
import { getBillingPlan, getPlanCheckoutPath, type BillingPlanId } from "@/lib/billing/credits";
import { Check, Coins } from "lucide-react";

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
    planIds: ["ultra_pro", "ultra_meter_1", "ultra_meter_2", "ultra_meter_3"],
    title: "Ultra Pro",
    description: "Meter-based production for heavy creators, agencies, and multi-channel teams.",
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
    ? "h-auto w-full rounded-[10px] border-0 bg-cv-accent px-3 py-3 text-sm font-semibold text-cv-accent-ink hover:brightness-[1.08] dark:border-0 dark:hover:brightness-[1.08]"
    : "h-auto w-full rounded-[10px] border border-cv-border-strong bg-cv-bg-card px-3 py-2.5 text-[13px] font-semibold text-cv-text-primary hover:bg-cv-bg-card hover:brightness-125 dark:border-cv-border-strong";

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

export function LandingPricing({
  signedIn,
}: {
  signedIn: boolean;
}): React.ReactElement {
  return (
    <section
      id="pricing"
      className="mx-auto max-w-[1140px] scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24 lg:px-10"
      aria-labelledby="pricing-heading"
    >
      <div className="mb-12 text-center sm:mb-14">
        <p className="mb-3.5 font-mono text-[11px] font-medium tracking-[0.14em] text-cv-accent">
          PRICING
        </p>
        <h2
          id="pricing-heading"
          className="font-display text-[clamp(1.9rem,4.5vw,2.6rem)] font-bold tracking-tight text-cv-text-primary"
        >
          Credits that stretch further
        </h2>
      </div>

      <ul className="grid items-start gap-5 lg:grid-cols-3">
        {pricingCards.map((card) => {
          const basePlan = getBillingPlan(card.planIds[0]);
          if (!basePlan) return null;
          const meterPlans = card.planIds
            .slice(1)
            .map((id) => getBillingPlan(id))
            .filter((plan): plan is NonNullable<typeof plan> => Boolean(plan));
          return (
            <li
              key={card.title}
              className={`relative flex flex-col rounded-[18px] border p-7 ${
                card.featured
                  ? "border-cv-accent bg-cv-gold-wash"
                  : "border-cv-border bg-cv-bg-elevated"
              }`}
            >
              {card.featured ? (
                <span className="absolute -top-[11px] left-7 rounded-md bg-cv-accent px-2.5 py-[5px] font-mono text-[10px] font-semibold tracking-[0.1em] text-cv-accent-ink">
                  MOST POPULAR
                </span>
              ) : null}
              <div className="text-[15px] font-semibold text-cv-text-primary">
                {card.title}
              </div>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="font-display text-[40px] font-bold tracking-tight text-cv-text-primary">
                  ${basePlan.annualMonthlyPrice}
                </span>
                <span className="text-sm text-cv-text-secondary">/mo yearly</span>
              </div>
              <p className="mt-1.5 min-h-[38px] text-[13.5px] leading-normal text-cv-text-secondary">
                {card.description}
              </p>

              <div className="mt-5 rounded-[12px] border border-cv-border bg-cv-bg-deep/55 p-3">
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
                      href={getPlanCheckoutPath(plan.id, "yearly")}
                      signedIn={signedIn}
                    >
                      ${plan.annualMonthlyPrice}/mo · {plan.credits.toLocaleString()} credits
                    </SubscribeButton>
                  ))}
                </div>
              ) : null}

              <div className="my-[22px] h-px bg-cv-border" />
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

              <div className="mt-6 space-y-2">
                <SubscribeButton
                  href={getPlanCheckoutPath(basePlan.id, "yearly")}
                  signedIn={signedIn}
                  primary
                >
                  Subscribe yearly
                </SubscribeButton>
                <SubscribeButton
                  href={getPlanCheckoutPath(basePlan.id, "monthly")}
                  signedIn={signedIn}
                >
                  Monthly +$10
                </SubscribeButton>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

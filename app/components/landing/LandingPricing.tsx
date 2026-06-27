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
    ? "h-10 w-full rounded-full border-0 bg-cv-gold text-xs font-semibold text-cv-bg-deep shadow-[0_0_18px_var(--cv-gold-glow)] hover:bg-cv-gold-hover"
    : "h-9 w-full rounded-full border-cv-border-strong bg-transparent text-xs font-semibold text-cv-text-primary hover:bg-cv-gold-subtle";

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
      className="scroll-mt-24 border-b border-cv-border bg-cv-bg-surface py-16 sm:py-20 lg:py-24"
      aria-labelledby="pricing-heading"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2
            id="pricing-heading"
            className="text-3xl font-semibold tracking-tight text-cv-text-primary sm:text-4xl"
          >
            Credits that match real AI costs
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-cv-text-secondary">
            Each plan includes monthly credits. Ultra Pro uses meter tiers so
            larger teams can scale without separate plan clutter.
          </p>
        </div>

        <ul className="mt-14 grid gap-5 lg:grid-cols-3">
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
                className={`relative flex flex-col rounded-2xl border p-6 ${
                  card.featured
                    ? "border-cv-border-strong bg-cv-bg-card shadow-[0_0_0_1px_var(--cv-border-strong),0_24px_64px_-24px_rgba(0,0,0,0.55)]"
                    : "border-cv-border bg-cv-bg-elevated/50"
                }`}
              >
                {card.featured ? (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-cv-border-strong bg-cv-gold px-3 py-0.5 text-xs font-semibold text-cv-bg-deep">
                    Most popular
                  </span>
                ) : null}
                <h3 className="text-lg font-semibold text-cv-text-primary">
                  {card.title}
                </h3>
                <p className="mt-2 min-h-12 text-sm leading-relaxed text-cv-text-secondary">
                  {card.description}
                </p>
                <div className="mt-6">
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-semibold tracking-tight text-cv-text-primary">
                      ${basePlan.annualMonthlyPrice}
                    </span>
                    <span className="text-sm text-cv-text-tertiary">/mo yearly</span>
                  </div>
                  <p className="mt-1 text-xs text-cv-text-tertiary">
                    ${basePlan.monthlyPrice}/mo monthly
                  </p>
                </div>
                <div className="mt-5 rounded-xl border border-cv-border bg-cv-bg-deep/55 p-3">
                  <p className="flex items-center gap-2 text-sm font-semibold text-cv-gold-bright">
                    <Coins className="h-4 w-4" aria-hidden />
                    {basePlan.credits.toLocaleString()} credits/mo
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-cv-text-tertiary">
                    About {Math.floor(basePlan.credits / 125)} FLUX schnell 30s videos.
                  </p>
                </div>

                {meterPlans.length > 0 ? (
                  <div className="mt-4 space-y-2 rounded-xl border border-cv-border bg-cv-bg-elevated/35 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-cv-text-tertiary">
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

                <ul className="mt-5 flex flex-1 flex-col gap-2 text-sm text-cv-text-secondary">
                  {[
                    "Voiceover, music, captions",
                    "Remotion render included",
                    "R2 storage included",
                  ].map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-cv-gold"
                        aria-hidden
                      />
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
      </div>
    </section>
  );
}

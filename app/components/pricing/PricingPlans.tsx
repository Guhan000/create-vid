import {
  PUBLIC_BILLING_PLANS,
  estimateVideoCredits,
  getBillingPlan,
  planTermCredits,
  type BillingInterval,
  type BillingPlanId,
} from "@/lib/billing/credits";
import { NARRATION_LANGUAGE_COUNT_LABEL } from "@/lib/video-script/language-display";
import {
  CoinIcon,
  FacebookIcon,
  InstagramIcon,
  ThreadsIcon,
  TikTokIcon,
  YouTubeIcon,
} from "@/app/components/icons/BrandIcons";
import { cn } from "@/lib/utils";
import { BadgeCheck, Check, Clapperboard } from "lucide-react";

/* Presentation shared by the landing pricing section and /dashboard/billing.
   Prices, credits and video costs all come from lib/billing/credits.ts, so
   nothing here can drift from what checkout and the credit ledger charge. */

/** Every plan a new customer can buy, cheapest first. Legacy plans never appear. */
export const PRICING_PLAN_IDS: BillingPlanId[] = PUBLIC_BILLING_PLANS.map((plan) => plan.id);

/** The agency tier renders as a full-width row under the tier cards. */
const WIDE_PLAN_ID: BillingPlanId = "ultra_meter_1";

export function planTitle(planId: BillingPlanId): string {
  return planId === "ultra_meter_1" ? "Ultra Meter" : (getBillingPlan(planId)?.name ?? planId);
}

/** Largest yearly discount across plans, rounded (currently Standard, 18%). */
export const MAX_YEARLY_SAVINGS_PERCENT = Math.round(
  Math.max(...PUBLIC_BILLING_PLANS.map((plan) => 1 - plan.annualMonthlyPrice / plan.monthlyPrice)) * 100,
);

/** A 30s faceless moving-image video with voiceover and captions: the 100-credit minimum. */
const CREDITS_PER_FACELESS_VIDEO = estimateVideoCredits({
  pipelineVersion: 2,
  family: "faceless",
  videoType: "moving",
  imageQuality: "low",
  durationSeconds: 30,
  aspect: "9:16",
  hasVoiceover: true,
  hasMusic: false,
  hasCaptions: true,
}).total;

const AUTO_POST_PLATFORMS = [
  { label: "YouTube", Icon: YouTubeIcon, tone: "text-cv-channel-youtube" },
  { label: "TikTok", Icon: TikTokIcon, tone: "text-cv-channel-tiktok" },
  { label: "Instagram", Icon: InstagramIcon, tone: "text-cv-channel-instagram" },
  { label: "Facebook", Icon: FacebookIcon, tone: "text-cv-channel-facebook" },
  { label: "Threads", Icon: ThreadsIcon, tone: "text-cv-text-primary" },
] as const;

const PLAN_FEATURES = [
  `${NARRATION_LANGUAGE_COUNT_LABEL} language voiceover`,
  "Faceless, UGC, 3D character & gameplay",
  "AI Film & AI Clip (Seedance, Kling, Wan, Grok)",
  "Stock footage & Animated AI Scenes",
  "Voices, captions & music",
  "1080p, no watermark",
  "Commercial use rights",
  "Priority support",
];

export function BillingIntervalToggle({
  interval,
  onChange,
  className,
}: {
  interval: BillingInterval;
  onChange: (interval: BillingInterval) => void;
  className?: string;
}): React.ReactElement {
  return (
    <div
      className={cn("inline-flex items-center gap-1 rounded-full border border-cv-border bg-cv-bg-deep p-1", className)}
      role="group"
      aria-label="Billing interval"
    >
      {(["monthly", "yearly"] as const).map((value) => {
        const active = interval === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(value)}
            className={cn(
              "flex h-9 items-center gap-2 rounded-full px-4 text-label font-semibold transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent sm:px-5",
              active ? "bg-cv-accent text-cv-accent-ink" : "text-cv-text-secondary hover:text-cv-text-primary",
            )}
          >
            {value === "monthly" ? "Monthly" : "Yearly"}
            {value === "yearly" ? (
              <span
                className={cn(
                  "rounded-full px-1.5 py-px font-mono text-caption font-medium",
                  active ? "bg-cv-accent-ink/15 text-cv-accent-ink" : "bg-cv-success/12 text-cv-success",
                )}
              >
                −{MAX_YEARLY_SAVINGS_PERCENT}%
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** One-line description of what the selected interval means, shown under the toggle. */
export function intervalSummary(interval: BillingInterval): string {
  return interval === "monthly"
    ? "Pay month to month. Cancel anytime."
    : `Pay once for 12 months and save up to ${MAX_YEARLY_SAVINGS_PERCENT}%. All 12 months of credits arrive up front.`;
}

export type PricingCardBadge = "popular" | "current" | null;

export function PricingPlanCard({
  planId,
  interval,
  badge = null,
  action,
  note,
  interactive = false,
}: {
  planId: BillingPlanId;
  interval: BillingInterval;
  badge?: PricingCardBadge;
  /** The CTA: a checkout link on the landing page, a PaymentButton in billing. */
  action: React.ReactNode;
  /** Optional line under the CTA, e.g. the price of an upgrade; `null` keeps the space. */
  note?: React.ReactNode;
  interactive?: boolean;
}): React.ReactElement | null {
  const plan = getBillingPlan(planId);
  if (!plan) return null;
  const yearly = interval === "yearly";
  const price = yearly ? plan.annualMonthlyPrice : plan.monthlyPrice;
  // Monthly strikes the display anchor; yearly strikes the real monthly price, which the savings pill is measured against.
  const struckPrice = yearly ? plan.monthlyPrice : plan.compareAtMonthlyPrice;
  const yearlySavings = (plan.monthlyPrice - plan.annualMonthlyPrice) * 12;
  // Yearly grants all twelve months of credits at once, so the card shows the yearly total.
  const termCredits = planTermCredits(plan, interval);
  const videos = Math.floor(termCredits / CREDITS_PER_FACELESS_VIDEO);
  const current = badge === "current";
  const emphasized = current || plan.featured;
  // From xl up the agency row lays its sections out side by side.
  const wide = plan.id === WIDE_PLAN_ID;

  return (
    <li
      className={cn(
        "group/plan relative flex flex-col rounded-xl border p-5 sm:p-6",
        wide && "sm:col-span-2 xl:col-span-4 xl:grid xl:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] xl:items-start xl:gap-x-8",
        current
          ? "border-cv-gold-muted bg-cv-accent-wash"
          : emphasized
            ? "border-cv-gold-muted bg-cv-bg-elevated shadow-glow"
            : "border-cv-border bg-cv-bg-elevated",
        interactive &&
          "transition-[transform,border-color] duration-slow ease-cv hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        interactive && !emphasized && "hover:border-cv-border-strong",
      )}
    >
      {badge ? (
        <span className="absolute -top-[11px] left-5 inline-flex h-[22px] items-center gap-1 rounded-full border border-cv-gold-muted bg-cv-bg-deep px-2.5 text-caption font-medium text-cv-accent sm:left-6">
          {current ? <BadgeCheck className="h-3 w-3" aria-hidden /> : null}
          {current ? "Current plan" : "Most popular"}
        </span>
      ) : null}

      <div>
        <h3 className="text-section font-semibold text-cv-text-primary">{planTitle(plan.id)}</h3>
        <p className={cn("mt-1 text-label leading-normal text-cv-text-secondary [text-wrap:pretty]", !wide && "sm:min-h-[36px]")}>
          {plan.description}
        </p>
      </div>

      {/* Container query: the 4-up billing grid beside the sidebar leaves ~180px, too tight for the full-size price. */}
      <div className={cn("@container mt-5", wide && "xl:mt-0")}>
        <p className="flex items-baseline gap-1.5 whitespace-nowrap @[12rem]:gap-2">
          {struckPrice && struckPrice > price ? (
            <s className="font-mono text-body-lg tabular-nums text-cv-text-tertiary decoration-cv-text-tertiary decoration-[1.5px]">
              <span className="sr-only">Was </span>${struckPrice}
            </s>
          ) : null}
          <span className="font-mono text-4xl font-semibold @[12rem]:text-[2.5rem] leading-none tabular-nums tracking-tight text-cv-text-primary">
            <span className="sr-only">Now </span>${price}
          </span>
          <span className="text-body text-cv-text-secondary">/mo</span>
        </p>
        <p className="mt-2.5 flex min-h-[22px] flex-wrap items-center gap-x-2 gap-y-1 text-caption text-cv-text-tertiary">
          {yearly ? (
            <>
              <span>
                <span className="font-mono tabular-nums">${(plan.annualMonthlyPrice * 12).toLocaleString()}</span> billed yearly
              </span>
              {yearlySavings > 0 ? (
                <span className="rounded-full bg-cv-success/12 px-2 py-px font-medium text-cv-success">
                  Save <span className="font-mono tabular-nums">${yearlySavings.toLocaleString()}</span>
                </span>
              ) : null}
            </>
          ) : (
            <span>Billed monthly</span>
          )}
        </p>
      </div>

      {/* Credits, with the video equivalent revealed on hover/focus of the card.
          Touch screens have no hover, so they always show the equivalent. */}
      <div className={cn("@container mt-5 rounded-lg bg-cv-bg-deep/60 px-3.5 py-3 transition-colors duration-base ease-cv group-hover/plan:bg-cv-bg-deep", wide && "xl:mt-0")}>
        <p className="flex items-center gap-2 whitespace-nowrap text-body text-cv-text-secondary">
          <CoinIcon className="size-4 shrink-0" />
          <span className="font-mono font-semibold tabular-nums text-cv-text-primary">{termCredits.toLocaleString()}</span>
          {/* Six-digit yearly totals don't fit narrow 4-up cards with the word; the coin icon carries it there. */}
          <span className={cn(yearly && "@max-[13.5rem]:sr-only")}>credits</span>
          <span className="-ml-1 text-cv-text-tertiary">{yearly ? "/ yr" : "/ mo"}</span>
        </p>
        <p className="relative mt-1 h-4 text-caption">
          <span
            aria-hidden
            className="absolute inset-0 truncate text-cv-text-tertiary transition-opacity duration-base ease-cv group-hover/plan:opacity-0 group-focus-within/plan:opacity-0 motion-reduce:transition-none [@media(hover:none)]:opacity-0"
          >
            {yearly ? "All 12 months up front" : "Refills every month"}
          </span>
          <span className="absolute inset-0 flex translate-y-1 items-center gap-1.5 text-cv-text-secondary opacity-0 transition-[opacity,transform] duration-base ease-cv group-hover/plan:translate-y-0 group-hover/plan:opacity-100 group-focus-within/plan:translate-y-0 group-focus-within/plan:opacity-100 motion-reduce:translate-y-0 motion-reduce:transition-none [@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-100">
            <Clapperboard className="h-3 w-3 shrink-0 text-cv-accent" aria-hidden />
            <span className="truncate">
              Up to <span className="font-mono font-semibold tabular-nums text-cv-text-primary">{videos.toLocaleString()}</span>{" "}
              <span className={cn(yearly && "@max-[13.5rem]:sr-only")}>faceless </span>videos
            </span>
          </span>
        </p>
      </div>

      <div className={cn("mt-5", wide && "xl:mt-0")}>
        {action}
        {/* Passing `note={null}` still reserves the line, so feature lists align across cards. */}
        {note !== undefined ? <div className="mt-2 min-h-8 text-center text-caption text-cv-text-tertiary [text-wrap:balance]">{note}</div> : null}
      </div>

      <ul
        className={cn(
          "mt-6 flex flex-1 flex-col gap-2.5 border-t border-cv-border pt-5 text-body text-cv-text-primary xl:text-label",
          wide && "sm:grid sm:grid-cols-2 sm:gap-x-8 xl:col-span-4 xl:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))]",
        )}
      >
        {PLAN_FEATURES.map((feature) => (
          <li key={feature} className="flex items-start gap-2.5">
            <Check className="mt-[3px] h-3.5 w-3.5 shrink-0 text-cv-accent" aria-hidden />
            <span>{feature}</span>
          </li>
        ))}
        <li className="flex items-start gap-2.5">
          <Check className="mt-[3px] h-3.5 w-3.5 shrink-0 text-cv-accent" aria-hidden />
          <span className="min-w-0">
            Auto-post to {AUTO_POST_PLATFORMS.length} platforms
            <span className="sr-only">: {AUTO_POST_PLATFORMS.map((p) => p.label).join(", ")}</span>
            <span className="mt-2 flex items-center gap-1.5" aria-hidden>
              {AUTO_POST_PLATFORMS.map(({ label, Icon, tone }) => (
                <span
                  key={label}
                  title={label}
                  className="flex size-7 items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep/60"
                >
                  <Icon className={cn("size-3.5", tone)} />
                </span>
              ))}
            </span>
          </span>
        </li>
      </ul>
    </li>
  );
}

export function PricingPlanGrid({ children, className }: { children: React.ReactNode; className?: string }): React.ReactElement {
  return <ul className={cn("grid items-stretch gap-5 pt-3 sm:grid-cols-2 xl:grid-cols-4", className)}>{children}</ul>;
}

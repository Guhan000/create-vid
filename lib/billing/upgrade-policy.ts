import { getBillingPlan, planTermCredits, type BillingInterval } from "./credits";

export function upgradeOffer(from: string, to: string, currentInterval: BillingInterval, targetInterval: BillingInterval) {
  const current = getBillingPlan(from), target = getBillingPlan(to);
  if (!current || !target || target.legacy || target.credits <= current.credits) throw new Error("Only upgrades to a higher plan are allowed.");
  if (currentInterval !== targetInterval) throw new Error("Keep your current billing interval when upgrading.");
  const amount = currentInterval === "monthly"
    ? (target.monthlyPrice - current.monthlyPrice) * 100
    : (target.annualMonthlyPrice - current.annualMonthlyPrice) * 12 * 100;
  // Yearly terms hold twelve months of credits, so an upgrade adds twelve months of the difference.
  const extraCredits = planTermCredits(target, currentInterval) - planTermCredits(current, currentInterval);
  return { amount: Math.round(amount), extraCredits, target };
}

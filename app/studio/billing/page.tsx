import type { Metadata } from "next";
import { STUDIO_TIERS, tierUnlocked } from "@/lib/studio/catalog";
import { BillingView, type BillingPlanView, type HistoryRow } from "./BillingView";

export const metadata: Metadata = { title: "Billing" };

const ENDED = new Set(["cancelled", "expired", "failed"]);

export default async function BillingPage() {
  const [{ requireStudioUser }, { getStudioD1 }, { refreshAccount }, { billingStore }, { PUBLIC_BILLING_PLANS, BILLING_PLANS }, { userDb }, { TOPUP_UNIT_USD, TOPUP_UNIT_CREDITS }] =
    await Promise.all([
      import("@/lib/auth/session"),
      import("@/lib/db/runtime"),
      import("@/lib/credits/ledger"),
      import("@/lib/billing/store"),
      import("@/lib/billing/credits"),
      import("@/lib/db"),
      import("@/lib/billing/topup"),
    ]);
  const user = await requireStudioUser("/studio/billing");

  // Pull in anything Dodo confirmed whose webhook hasn't arrived yet (never
  // charges). A failure here only means the page may be a little behind.
  try {
    const { dodoConfig } = await import("@/lib/billing/dodo/config");
    dodoConfig();
    const [{ reconcileDodoBilling }, { reconcileDodoTopups }] = await Promise.all([import("@/lib/billing/dodo/service"), import("@/lib/billing/dodo/topups")]);
    await reconcileDodoBilling(user.id).catch((e: unknown) => console.error("Studio billing sync failed", e instanceof Error ? e.message : e));
    await reconcileDodoTopups(user.id).catch((e: unknown) => console.error("Studio top-up sync failed", e instanceof Error ? e.message : e));
  } catch (e) {
    console.error("Studio billing: Dodo not configured", e instanceof Error ? e.message : e);
  }

  const d1 = await getStudioD1();
  const store = billingStore();
  const [account, access, topup, history] = await Promise.all([
    refreshAccount(d1, user.id),
    store.billingAccess(user.id).catch(() => null),
    store.topupState(user.id).catch(() => null),
    userDb(d1, user.id).credits.history(50),
  ]);

  const active = Boolean(access?.status && !ENDED.has(access.status));
  const currentPlan = BILLING_PLANS.find((p) => p.id === account.plan_id) ?? null;
  const plans: BillingPlanView[] = PUBLIC_BILLING_PLANS.map((p) => ({
    id: p.id,
    name: p.name,
    monthly: p.monthlyPrice,
    yearlyMonthly: p.annualMonthlyPrice,
    credits: p.credits,
    featured: Boolean(p.featured),
    tiers: STUDIO_TIERS.map((t) => ({ label: t.label, model: t.model, included: tierUnlocked(t.id, p.id) })),
  }));
  const rows: HistoryRow[] = history.map((h) => ({ id: h.id, at: h.createdAt, amount: h.amount, balanceAfter: h.balanceAfter, description: h.description || h.source }));

  return (
    <BillingView
      balance={account.balance}
      planCredits={account.subscription_balance}
      current={
        currentPlan
          ? {
              id: currentPlan.id,
              name: currentPlan.name,
              interval: (account.billing_interval as "monthly" | "yearly" | null) ?? null,
              status: access?.status ?? null,
              renewsAt: access?.renewalAt ?? account.current_period_ends_at ?? null,
              cancelAtPeriodEnd: Boolean(access?.cancelAtPeriodEnd),
              blockedMessage: access?.blocked ? access.message ?? "Payment needs attention" : null,
            }
          : null
      }
      active={active}
      plans={plans}
      topup={{
        unitUsd: TOPUP_UNIT_USD,
        unitCredits: TOPUP_UNIT_CREDITS,
        maxUnits: topup?.eligible ? topup.maxUnitsNow : 0,
        message: topup && !topup.eligible ? topup.message : null,
      }}
      history={rows}
    />
  );
}

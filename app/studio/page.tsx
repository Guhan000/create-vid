import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isStudioAuth } from "@/lib/auth/backend";
import { StudioBillingPanel } from "./StudioBillingPanel";
import { StudioSignOut } from "./StudioSignOut";

export const metadata: Metadata = { title: "Studio", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Temporary Studio home (M2 login + M3 billing test panel): the signed-in
 * account, its D1 credits and billing state, and the Dodo actions. R1
 * replaces it with the real Studio home.
 */
export default async function StudioPage() {
  if (!isStudioAuth) notFound();
  const [{ requireStudioUser }, { getStudioD1 }, { refreshAccount }, { billingStore }, { PUBLIC_BILLING_PLANS }] = await Promise.all([
    import("@/lib/auth/session"), import("@/lib/db/runtime"), import("@/lib/credits/ledger"), import("@/lib/billing/store"), import("@/lib/billing/credits"),
  ]);
  const user = await requireStudioUser("/studio");

  // Same as the dashboard billing page: pull in anything Dodo confirmed whose
  // webhook hasn't arrived. Never charges; failures are shown, not thrown.
  const syncErrors: string[] = [];
  try {
    const { dodoConfig } = await import("@/lib/billing/dodo/config");
    dodoConfig();
    const [{ reconcileDodoBilling }, { reconcileDodoTopups }] = await Promise.all([import("@/lib/billing/dodo/service"), import("@/lib/billing/dodo/topups")]);
    await reconcileDodoBilling(user.id).catch((e: unknown) => syncErrors.push(`Billing sync: ${e instanceof Error ? e.message : "failed"}`));
    await reconcileDodoTopups(user.id).catch((e: unknown) => syncErrors.push(`Top-up sync: ${e instanceof Error ? e.message : "failed"}`));
  } catch (e) {
    syncErrors.push(`Dodo not configured: ${e instanceof Error ? e.message : "unknown"}`);
  }

  const store = billingStore();
  const [account, access, topup] = await Promise.all([
    refreshAccount(await getStudioD1(), user.id),
    store.billingAccess(user.id).catch(() => null),
    store.topupState(user.id).catch(() => null),
  ]);
  const plan = PUBLIC_BILLING_PLANS.find((p) => p.id === account.plan_id);
  const row = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between gap-6 border-b border-cv-border py-2">
      <dt className="text-cv-text-secondary">{label}</dt>
      <dd className="text-right font-medium tabular-nums">{value}</dd>
    </div>
  );
  const date = (v: string | null | undefined) => (v ? new Date(v).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "—");

  return (
    <main className="min-h-dvh bg-cv-bg-deep px-6 py-12 text-cv-text-primary">
      <div className="mx-auto flex max-w-xl flex-col gap-8">
        <header className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-title font-semibold">Studio</h1>
            <p className="text-body text-cv-text-secondary">{user.email}</p>
          </div>
          <StudioSignOut />
        </header>

        <section aria-labelledby="account-h">
          <h2 id="account-h" className="mb-2 text-label font-semibold uppercase tracking-wide text-cv-text-tertiary">Credits</h2>
          <dl className="text-body">
            {row("Balance", account.balance.toLocaleString())}
            {row("Plan credits (this period)", account.subscription_balance.toLocaleString())}
            {row("Plan", plan ? `${plan.name} · ${account.billing_interval ?? ""}` : account.plan_id ?? "None")}
            {row("Period ends", date(account.current_period_ends_at))}
          </dl>
        </section>

        <section aria-labelledby="billing-h">
          <h2 id="billing-h" className="mb-2 text-label font-semibold uppercase tracking-wide text-cv-text-tertiary">Billing</h2>
          <dl className="text-body">
            {row("Subscription", access?.status ? `${access.status}${access.cancelAtPeriodEnd ? " (cancels at period end)" : ""}` : "None")}
            {row("Generation", access ? (access.blocked ? access.message ?? "Blocked" : "Allowed") : "Unavailable")}
            {row("Renews", date(access?.renewalAt))}
            {row("Top-ups", topup ? (topup.eligible ? `Up to $${topup.maxUnitsNow * 50} now` : topup.message ?? "Unavailable") : "Unavailable")}
          </dl>
        </section>

        <StudioBillingPanel
          plans={PUBLIC_BILLING_PLANS.map(({ id, name, monthlyPrice, annualMonthlyPrice, credits }) => ({ id, name, monthlyPrice, annualMonthlyPrice, credits }))}
          subscribed={Boolean(access?.status && !["cancelled", "expired", "failed"].includes(access.status))}
          topupMaxUnits={topup?.eligible ? topup.maxUnitsNow : 0}
        />

        {syncErrors.length ? (
          <ul className="text-caption text-cv-text-tertiary">{syncErrors.map((e) => <li key={e}>{e}</li>)}</ul>
        ) : null}
        <p className="text-caption text-cv-text-tertiary">Temporary test panel. The Studio billing screen replaces it.</p>
      </div>
    </main>
  );
}

import { BILLING_PLANS, getPlanCheckoutPath } from "@/lib/billing/credits";
import { createClient } from "@/lib/supabase/server";
import type { CreditAccountRow } from "@/lib/types/database";
import { Coins, CreditCard } from "lucide-react";

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(iso));
}

export default async function BillingPage(): Promise<React.ReactElement> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const accountResult = user
    ? await supabase
        .from("credit_accounts")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle()
    : null;

  const account = (accountResult?.data ?? null) as CreditAccountRow | null;

  return (
    <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 border-b border-cv-border pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cv-text-tertiary">
              Billing
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-cv-text-primary">
              Credits
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-cv-text-secondary">
              Your current credit balance and active subscription plan.
            </p>
          </div>
        </div>

        <section className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="rounded-2xl border border-cv-border bg-cv-bg-surface/80 p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-cv-border bg-cv-gold-subtle text-cv-gold-bright">
                <Coins className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-cv-text-tertiary">
                  Available credits
                </p>
                <p className="text-3xl font-semibold text-cv-text-primary">
                  {(account?.balance ?? 0).toLocaleString()}
                </p>
              </div>
            </div>
            <dl className="mt-5 space-y-2 rounded-xl border border-cv-border bg-cv-bg-deep/45 p-3 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-cv-text-tertiary">Plan</dt>
                <dd className="font-medium text-cv-text-secondary">
                  {account?.plan_id ?? "No active plan"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-cv-text-tertiary">Interval</dt>
                <dd className="font-medium text-cv-text-secondary">
                  {account?.billing_interval ?? "-"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-cv-text-tertiary">Renews</dt>
                <dd className="text-right font-medium text-cv-text-secondary">
                  {formatDate(account?.current_period_ends_at ?? null)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-cv-border bg-cv-bg-surface/80 p-5">
            <div className="mb-4 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-cv-gold-bright" aria-hidden />
              <h2 className="text-sm font-semibold text-cv-text-primary">
                Upgrade or add credits
              </h2>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {BILLING_PLANS.map((plan) => (
                <a
                  key={plan.id}
                  href={getPlanCheckoutPath(plan.id, "yearly")}
                  className="rounded-xl border border-cv-border bg-cv-bg-elevated/40 p-4 transition hover:border-cv-border-strong hover:bg-cv-bg-elevated"
                >
                  <p className="text-sm font-semibold text-cv-text-primary">{plan.name}</p>
                  <p className="mt-1 text-xs text-cv-text-tertiary">
                    {plan.credits.toLocaleString()} credits/mo
                  </p>
                  <p className="mt-3 text-lg font-semibold text-cv-gold-bright">
                    ${plan.annualMonthlyPrice}/mo
                  </p>
                </a>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

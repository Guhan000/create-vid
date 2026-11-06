import { Avatar } from "@/app/components/ui/Avatar";
import { ButtonLink, buttonClasses } from "@/app/components/ui/Button";
import { PageContainer, PageHeader } from "@/app/components/ui/layout/Page";
import { getBillingPlan } from "@/lib/billing/credits";
import { getCreditAccount } from "@/lib/billing/server";
import { createClient } from "@/lib/supabase/server";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { PaymentButton } from "../billing/PaymentButton";

export const metadata: Metadata = {
  title: "Settings - CreatVid",
};

const PROVIDER_LABEL: Record<string, string> = { google: "Google", email: "Email and password", github: "GitHub", apple: "Apple" };

function formatMonthYear(iso: string | undefined): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
}

/**
 * One settings row: what it is (left), its value and action (right). Rows sit
 * on hairlines inside a group; no cards, no icon wells. Stacks on phones.
 */
function SettingRow({
  label,
  description,
  children,
  action,
}: {
  label: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="grid gap-3 py-5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-8">
      <dt className="min-w-0">
        <span className="text-body font-medium text-cv-text-primary">{label}</span>
        {description ? <p className="mt-0.5 text-pretty text-caption text-cv-text-tertiary">{description}</p> : null}
      </dt>
      <dd className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">{children}</div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </dd>
    </div>
  );
}

function SettingGroup({ title, children }: { title: string; children: React.ReactNode }): React.ReactElement {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">{title}</h2>
      <dl className="divide-y divide-cv-border border-y border-cv-border">{children}</dl>
    </section>
  );
}

export default async function AccountPage(): Promise<React.ReactElement> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const account = user ? await getCreditAccount(supabase, user.id) : null;
  const metadata = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const avatarUrl =
    [metadata.avatar_url, metadata.picture].find(
      (value): value is string => typeof value === "string" && value.trim() !== "",
    ) ?? null;
  const provider = typeof user?.app_metadata?.provider === "string" ? user.app_metadata.provider : null;
  const memberSince = formatMonthYear(user?.created_at);
  const plan = getBillingPlan(account?.plan_id ?? null);
  const balance = account?.balance ?? 0;

  return (
    <PageContainer width="form" className="gap-10">
      <PageHeader title="Settings" description="Your account, credits and subscription." />

      <SettingGroup title="Account">
        <SettingRow label="Profile" description={memberSince ? `Member since ${memberSince}` : undefined}>
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={user?.email ?? "?"} src={avatarUrl} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-body font-semibold text-cv-text-primary">{user?.email ?? "Signed out"}</p>
              <p className="text-caption text-cv-text-tertiary">CreatVid account</p>
            </div>
          </div>
        </SettingRow>
        {provider ? (
          <SettingRow label="Sign-in method">
            <p className="text-body text-cv-text-secondary">{PROVIDER_LABEL[provider] ?? provider}</p>
          </SettingRow>
        ) : null}
      </SettingGroup>

      <SettingGroup title="Credits and plan">
        <SettingRow
          label="Credits"
          description="Used by every video you generate."
          action={
            <ButtonLink href="/dashboard/billing" variant="ghost" size="sm" className="group -mx-3 sm:mx-0">
              {plan ? "Get more credits" : "View plans"}
              <ArrowRight className="transition-transform duration-fast ease-cv group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
            </ButtonLink>
          }
        >
          <p className="font-mono text-section font-semibold tabular-nums text-cv-accent">{balance.toLocaleString()}</p>
        </SettingRow>

        <SettingRow
          label="Subscription"
          description={account?.plan_id ? "Invoices, payment details and cancellation." : undefined}
          action={
            account?.plan_id ? (
              <PaymentButton
                portal
                label="Manage subscription"
                className={buttonClasses({ variant: "secondary", size: "sm", className: "w-full sm:w-auto" })}
              />
            ) : (
              <ButtonLink href="/dashboard/billing" size="sm" className="w-full sm:w-auto">
                Choose a plan
              </ButtonLink>
            )
          }
        >
          {account?.plan_id ? (
            <>
              <p className="text-body font-semibold text-cv-text-primary">
                {plan?.name ?? "Paid plan"}
                {account.billing_interval ? (
                  <span className="font-normal capitalize text-cv-text-tertiary"> · {account.billing_interval}</span>
                ) : null}
              </p>
              <p className="mt-0.5 max-w-[42ch] text-pretty text-caption text-cv-text-tertiary">
                A scheduled cancellation keeps paid access through the current billing term.
              </p>
            </>
          ) : (
            <p className="text-body text-cv-text-secondary">No active plan</p>
          )}
        </SettingRow>
      </SettingGroup>
    </PageContainer>
  );
}

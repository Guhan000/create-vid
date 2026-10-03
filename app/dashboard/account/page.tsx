import { Avatar } from "@/app/components/ui/Avatar";
import { Card } from "@/app/components/ui/Card";
import { buttonClasses } from "@/app/components/ui/Button";
import { PageContainer, PageHeader, Section } from "@/app/components/ui/layout/Page";
import { getCreditAccount } from "@/lib/billing/server";
import { createClient } from "@/lib/supabase/server";
import { CoinIcon } from "@/app/components/icons/BrandIcons";
import { CreditCard, Mail } from "lucide-react";
import type { Metadata } from "next";
import { PaymentButton } from "../billing/PaymentButton";

export const metadata: Metadata = {
  title: "Settings - CreatVid",
};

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

  return (
    <PageContainer width="form">
      <PageHeader title="Settings" description="Manage your workspace identity, credits, and subscription." />

      <Section title="Profile">
        <Card tone="surface" padding="none" className="divide-y divide-cv-border">
          <div className="flex items-center gap-4 p-5">
            <Avatar name={user?.email ?? "?"} src={avatarUrl} size="xl" />
            <div className="min-w-0">
              <p className="truncate text-body font-semibold text-cv-text-primary">
                {user?.email ?? "Signed out"}
              </p>
              <p className="text-caption text-cv-text-tertiary">CreatVid account</p>
            </div>
          </div>

          <dl className="grid sm:grid-cols-2 sm:divide-x sm:divide-cv-border">
            <div className="flex flex-col gap-2 p-5">
              <dt className="flex items-center gap-2 text-caption text-cv-text-tertiary">
                <Mail className="h-4 w-4" aria-hidden />
                Email
              </dt>
              <dd className="truncate text-body font-medium text-cv-text-primary">
                {user?.email ?? "-"}
              </dd>
            </div>
            <div className="flex flex-col gap-2 border-t border-cv-border p-5 sm:border-t-0">
              <dt className="flex items-center gap-2 text-caption text-cv-text-tertiary">
                <CoinIcon className="size-4" />
                Credits
              </dt>
              <dd className="font-mono text-stat font-semibold tabular-nums text-cv-accent">
                {(account?.balance ?? 0).toLocaleString()}
              </dd>
            </div>
          </dl>
        </Card>
      </Section>

      {account?.plan_id ? (
        <Section title="Subscription">
          <Card tone="surface" className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep text-cv-text-secondary">
                <CreditCard className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h3 className="font-sans text-title font-semibold text-cv-text-primary">
                  Cancellation and Manage Subscription
                </h3>
                <p className="mt-1 max-w-[60ch] text-body text-cv-text-secondary">
                  View invoices, update payment details, or schedule cancellation. A scheduled cancellation keeps your paid access active through the current billing term.
                </p>
              </div>
            </div>
            <PaymentButton
              portal
              label="Manage subscription"
              className={buttonClasses({ variant: "secondary", size: "md", className: "w-full sm:w-auto" })}
            />
          </Card>
        </Section>
      ) : null}
    </PageContainer>
  );
}

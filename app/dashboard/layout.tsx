import { DashboardShell } from "./components/DashboardShell";
import { BillingAccessBoundary } from "./components/BillingAccessBoundary";
import { getCreditAccount, getBillingAccess } from "@/lib/billing/server";
import { startServerTimer } from "@/lib/perf/server-timing";
import { getRequestAuth } from "@/lib/supabase/server";
import { resolvePipelineVersion } from "@/lib/video-workflow/pipeline-version";
import { aiModesEnabledFor } from "@/lib/video-workflow/ai-modes";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard - CreatVid",
  description: "Create and manage your CreatVid projects.",
  // Private app surface: keep it out of search results.
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}): Promise<React.ReactElement> {
  const timer = startServerTimer("dashboard/layout");
  const { supabase, user } = await timer.step("auth", getRequestAuth);
  timer.setUser(user?.id);

  const userEmail = user?.email ?? "-";
  const metadata = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const userAvatarUrl =
    [metadata.avatar_url, metadata.picture].find(
      (value): value is string => typeof value === "string" && value.trim() !== "",
    ) ?? null;
  // Independent reads (billing access never reads credit_accounts), so they run together.
  const [account, access] = user
    ? await Promise.all([
        timer.step("credits", () => getCreditAccount(supabase, user.id)),
        timer.step("billing_access", () => getBillingAccess(user.id)),
      ])
    : [null, { blocked: false }];
  const credits = account?.balance ?? 0;

  return (
    <DashboardShell
      userEmail={userEmail}
      userAvatarUrl={userAvatarUrl}
      credits={credits}
      isSubscribed={Boolean(account?.plan_id)}
      pipelineVersion={user ? resolvePipelineVersion(user.id) : 1}
      aiModesEnabled={aiModesEnabledFor(user?.id)}
    >
      <BillingAccessBoundary access={access}>{children}</BillingAccessBoundary>
    </DashboardShell>
  );
}

import { DashboardShell } from "./components/DashboardShell";
import { getCreditAccount } from "@/lib/billing/server";
import { createClient } from "@/lib/supabase/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard — CreatVid",
  description: "Create and manage your CreatVid projects.",
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}): Promise<React.ReactElement> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const userEmail = user?.email ?? "—";
  const account = user ? await getCreditAccount(supabase, user.id) : null;
  const credits = account?.balance ?? 0;

  return (
    <DashboardShell
      userEmail={userEmail}
      credits={credits}
      isSubscribed={Boolean(account?.plan_id)}
    >
      {children}
    </DashboardShell>
  );
}

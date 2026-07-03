import { CreateVideoTabs } from "../components/CreateVideoTabs";
import { createClient } from "@/lib/supabase/server";
import type { ReactElement, ReactNode } from "react";

export default async function DashboardCreateLayout({
  children,
}: {
  children: ReactNode;
}): Promise<ReactElement> {

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const userEmail = user?.email ?? "—";
  
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 sm:gap-4">
      <div className="shrink-0">
        <CreateVideoTabs userEmail={userEmail}/>
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

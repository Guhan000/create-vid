import { CreateVideoTabs } from "../components/CreateVideoTabs";
import type { ReactElement, ReactNode } from "react";

export default function DashboardCreateLayout({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-5 short:gap-3">
      <div className="shrink-0">
        <CreateVideoTabs />
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

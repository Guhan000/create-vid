import { Plus } from "lucide-react";
import Link from "next/link";
import { listMyVideoHistory } from "./actions";
import { HistoryGrid } from "./HistoryGrid";

export const dynamic = "force-dynamic";

export default async function HistoryPage(): Promise<React.ReactElement> {
  const items = await listMyVideoHistory();

  return (
    <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-cv-border pb-5">
        <div className="min-w-0">
          <h1 className="font-display text-[22px] font-bold tracking-tight text-cv-text-primary">
            History
          </h1>
          <p className="mt-1 text-[13px] text-cv-text-secondary">
            Every video you generate. Cards live-update while their pipeline is
            running.
          </p>
        </div>
        <Link
          href="/dashboard/create/faceless"
          className="inline-flex h-10 flex-none items-center gap-1.5 rounded-[10px] bg-cv-accent px-4 text-sm font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New video
        </Link>
      </header>

      <HistoryGrid initialItems={items} />
    </div>
  );
}

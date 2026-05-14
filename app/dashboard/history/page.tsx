import { listMyVideoHistory } from "./actions";
import { HistoryGrid } from "./HistoryGrid";

export const dynamic = "force-dynamic";

export default async function HistoryPage(): Promise<React.ReactElement> {
  const items = await listMyVideoHistory();
  const runningCount = items.filter((it) => it.status === "running").length;

  return (
    <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
      <header className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-cv-text-primary sm:text-3xl">
            History
          </h1>
          <p className="mt-1 text-sm text-cv-text-tertiary">
            Every video you generate. Cards live-update while their pipeline is
            running.
          </p>
        </div>
        {runningCount > 0 ? (
          <span className="inline-flex items-center gap-2 rounded-full border border-cv-border-strong bg-cv-bg-elevated/80 px-3 py-1 text-xs font-medium text-cv-gold-bright">
            <span className="relative inline-flex h-2 w-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-cv-gold-bright/60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-cv-gold-bright" />
            </span>
            {runningCount} generating
          </span>
        ) : null}
      </header>

      <HistoryGrid initialItems={items} />
    </div>
  );
}

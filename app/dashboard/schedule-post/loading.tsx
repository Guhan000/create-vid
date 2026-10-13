import { PageContainer } from "@/app/components/ui/layout/Page";
import { Skeleton } from "@/app/components/ui/Skeleton";

/** Mirrors SchedulePostDashboard: header → stat tiles → connected apps → calendar + history. */
export default function SchedulePostLoading(): React.ReactElement {
  return (
    <PageContainer>
      <div role="status" aria-label="Loading schedule" className="flex flex-col gap-6">
        <div className="flex flex-col gap-3 border-b border-cv-border pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <Skeleton className="h-10 w-32 rounded-md" />
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="rounded-lg border border-cv-border bg-cv-bg-surface px-4 py-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-2 h-7 w-10" />
              <Skeleton className="mt-2 h-3 w-28 max-w-full" />
            </div>
          ))}
        </div>

        <section className="rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-2 h-4 w-72 max-w-full" />
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="rounded-lg border border-cv-border bg-cv-bg-card p-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-10 rounded-md" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                </div>
                <Skeleton className="mt-4 h-8 w-full rounded-md" />
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <section className="rounded-lg border border-cv-border bg-cv-bg-surface p-4 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex flex-col gap-2">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-32" />
              </div>
              <Skeleton className="h-8 w-48 rounded-md" />
            </div>
            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-md border border-cv-border bg-cv-border">
              {Array.from({ length: 42 }, (_, i) => (
                <div key={i} className="min-h-16 bg-cv-bg-surface p-1.5 sm:min-h-28">
                  <Skeleton className="size-5 rounded-full" />
                  {i % 5 === 2 ? <Skeleton className="mt-2 h-5 w-full rounded-xs max-sm:hidden" /> : null}
                </div>
              ))}
            </div>
          </section>
          <section className="rounded-lg border border-cv-border bg-cv-bg-surface p-4 sm:p-6">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="mt-2 h-4 w-60 max-w-full" />
            <Skeleton className="mt-4 h-7 w-full rounded-md" />
            <div className="mt-4 flex flex-col gap-3">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="rounded-lg border border-cv-border bg-cv-bg-card p-3">
                  <div className="flex gap-3">
                    <Skeleton className="h-14 w-10 rounded-sm" />
                    <div className="flex flex-1 flex-col gap-2">
                      <Skeleton className="h-4 w-4/5" />
                      <Skeleton className="h-3 w-1/2" />
                      <Skeleton className="h-5 w-20 rounded-full" />
                    </div>
                  </div>
                  <Skeleton className="mt-3 h-6 w-2/3 rounded-full" />
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </PageContainer>
  );
}

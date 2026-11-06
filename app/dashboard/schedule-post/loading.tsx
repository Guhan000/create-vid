import { PageContainer } from "@/app/components/ui/layout/Page";
import { Skeleton } from "@/app/components/ui/Skeleton";

/** Mirrors SchedulePostDashboard: header + summary line → calendar, with Channels + History in the xl rail. */
export default function SchedulePostLoading(): React.ReactElement {
  return (
    <PageContainer>
      <div role="status" aria-label="Loading schedule" className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 border-b border-cv-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-8 w-36" />
            <Skeleton className="h-4 w-80 max-w-full" />
            <Skeleton className="mt-1.5 h-4 w-96 max-w-full" />
          </div>
          <Skeleton className="h-10 w-44 rounded-md" />
        </div>

        <div className="grid gap-x-10 gap-y-12 xl:grid-cols-[minmax(0,1fr)_380px] xl:grid-rows-[auto_1fr]">
          <section className="xl:col-start-2 xl:row-start-1">
            <Skeleton className="h-5 w-24" />
            <div className="mt-3 divide-y divide-cv-border border-y border-cv-border">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="flex items-center gap-3 py-3">
                  <Skeleton className="size-7 rounded-md" />
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                  {i < 2 ? <Skeleton className="h-8 w-20 rounded-md" /> : null}
                </div>
              ))}
            </div>
          </section>

          <section className="xl:col-start-1 xl:row-span-2 xl:row-start-1">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div className="flex flex-col gap-2">
                <Skeleton className="h-7 w-44" />
                <Skeleton className="h-3 w-56" />
              </div>
              <Skeleton className="h-8 w-56 rounded-md" />
            </div>
            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-md bg-cv-border shadow-[0_0_0_1px_var(--cv-border)]">
              {Array.from({ length: 42 }, (_, i) => (
                <div key={i} className="min-h-16 bg-cv-bg-surface p-1.5 sm:min-h-28">
                  <Skeleton className="size-5 rounded-full" />
                  {i % 5 === 2 ? <Skeleton className="mt-2 h-5 w-full rounded-xs max-sm:hidden" /> : null}
                </div>
              ))}
            </div>
          </section>

          <section className="xl:col-start-2 xl:row-start-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-3 h-7 w-full rounded-md" />
            <div className="mt-3 divide-y divide-cv-border border-y border-cv-border">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="py-3">
                  <div className="flex gap-3">
                    <Skeleton className="h-14 w-10 rounded-sm" />
                    <div className="flex flex-1 flex-col gap-2">
                      <Skeleton className="h-4 w-4/5" />
                      <Skeleton className="h-3 w-1/2" />
                      <Skeleton className="h-5 w-20 rounded-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </PageContainer>
  );
}

import { PageContainer } from "@/app/components/ui/layout/Page";
import { Skeleton } from "@/app/components/ui/Skeleton";
import { VideoTileGrid, VideoTileSkeleton } from "./components/shared/VideoTile";

/** Generic dashboard skeleton: page header + tile grid, matching PageHeader / VideoTileGrid geometry. */
export default function DashboardLoading(): React.ReactElement {
  return (
    <PageContainer>
      <div role="status" aria-label="Loading" className="flex flex-col gap-8">
        <div className="flex flex-col gap-2 border-b border-cv-border pb-5">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <VideoTileGrid>
          {Array.from({ length: 6 }, (_, i) => (
            <VideoTileSkeleton key={i} />
          ))}
        </VideoTileGrid>
      </div>
    </PageContainer>
  );
}

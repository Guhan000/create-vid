import type { Metadata } from "next";
import { FilmStrip } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "../_components/EmptyState";
import { PageHeader } from "../_components/PageHeader";
import { VideoTile } from "../_components/VideoTile";
import { pageWrap } from "../_components/ui";

export const metadata: Metadata = { title: "Series" };

/** Your series (R3 · C5). A finished video's **Make it a series** starts one. */
export default async function SeriesPage() {
  const [{ requireStudioUser }, { getStudioD1 }, { listSeries }, { r2PublicUrl }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/studio/series"),
    import("@/lib/studio/media"),
  ]);
  const user = await requireStudioUser("/series");
  const series = await listSeries(await getStudioD1(), user.id).catch(() => []);
  if (!series.length) {
    return <EmptyState icon={FilmStrip} title="Series" line="Make a video, then tap Make it a series. Every episode keeps the same characters, look and voices." action={{ href: "/home", label: "Start a story" }} />;
  }
  return (
    <div className={`${pageWrap} gap-8`}>
      <PageHeader title="Series" line="Stories in episodes, with the same cast every time." />
      <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
        {series.map((s, i) => (
          <li key={s.id}>
            <VideoTile index={i} href={`/series/${s.id}`} title={s.title} src={r2PublicUrl(s.coverKey)} meta={`${s.episodes} ${s.episodes === 1 ? "episode" : "episodes"}${s.ready < s.episodes ? ` · ${s.episodes - s.ready} in progress` : ""}`} />
          </li>
        ))}
      </ul>
    </div>
  );
}

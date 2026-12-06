import type { Metadata } from "next";
import Link from "next/link";
import { Plus, SquaresFour } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "../_components/EmptyState";
import { PageHeader } from "../_components/PageHeader";
import { Segmented } from "../_components/Segmented";
import { VideoTile } from "../_components/VideoTile";
import { btnPrimary, btnSecondary, pageWrap } from "../_components/ui";
import { familyLabel, formatDuration } from "@/lib/studio/labels";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Library" };

const PAGE = 24;

type Search = Promise<{ type?: string; page?: string }>;

export default async function LibraryPage({ searchParams }: { searchParams: Search }) {
  const { type, page: rawPage } = await searchParams;
  const page = Math.max(1, Number.parseInt(rawPage ?? "1", 10) || 1);
  const [{ requireStudioUser }, { getStudioD1 }, { userDb }, { r2PublicUrl }, { listEpisodes, finishedEpisodes }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/db"),
    import("@/lib/studio/media"),
    import("@/lib/studio/make-store"),
  ]);
  const user = await requireStudioUser("/library");
  const d1 = await getStudioD1();
  const db = userDb(d1, user.id);
  const [families, rows, episodes, finished] = await Promise.all([
    db.legacyVideos.families(),
    db.legacyVideos.latest(PAGE * page + 1, 0, type || undefined),
    type || page > 1 ? [] : listEpisodes(d1, user.id, 12).catch(() => []),
    type || page > 1 ? [] : finishedEpisodes(d1, user.id, 12).catch(() => []),
  ]);
  const outputOf = new Map(finished.map((e) => [e.id, r2PublicUrl(e.r2_key)]));
  const hasMore = rows.length > PAGE * page;
  const videos = rows.slice(0, PAGE * page);

  if (!videos.length && !episodes.length && !type) {
    return <EmptyState icon={SquaresFour} title="Library" line="Every video you make lands here, ready to download, edit or schedule." action={{ href: "/home", label: "Create a video" }} />;
  }

  const href = (t?: string, p?: number) => {
    const q = new URLSearchParams();
    if (t) q.set("type", t);
    if (p && p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `/library?${s}` : "/library";
  };

  return (
    <div className={`${pageWrap} gap-8`}>
      <PageHeader title="Library" line={`${videos.length}${hasMore ? "+" : ""} video${videos.length === 1 ? "" : "s"}${type ? ` · ${familyLabel(type)}` : ""}`}>
        <Link href="/home" className={btnPrimary}>
          <Plus size={16} weight="bold" />
          New video
        </Link>
      </PageHeader>

      {families.length > 1 ? (
        <Segmented
          id="library-filter"
          label="Filter by type"
          size="sm"
          value={type ?? ""}
          items={[{ id: "", label: "All", href: href() }, ...families.sort().map((f) => ({ id: f, label: familyLabel(f), href: href(f) }))]}
        />
      ) : null}

      {episodes.length ? (
        <ul aria-label="Studio videos" className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
          {episodes.map((e, i) => (
            <li key={e.id}>
              <VideoTile index={i} href={`/make/${e.id}`} title={e.title || e.input.split("\n")[0]?.slice(0, 60) || "Untitled"} src={outputOf.get(e.id) ?? null} meta={e.status === "rendering" ? "Rendering" : outputOf.get(e.id) ? "Studio" : "Plan"} />
            </li>
          ))}
        </ul>
      ) : null}

      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
        {videos.map((v, i) => (
          <li key={v.id}>
            <VideoTile
              index={i % PAGE}
              href={`/library/${v.id}`}
              title={v.title || v.prompt}
              src={r2PublicUrl(v.videoKey)}
              meta={[familyLabel(v.generatorFamily), formatDuration(v.durationSeconds)].filter(Boolean).join(" · ")}
            />
          </li>
        ))}
      </ul>

      {!videos.length ? <p className="py-10 text-center text-[14px] text-st-text-3">No {familyLabel(type ?? "")} videos yet.</p> : null}

      {hasMore ? (
        <Link href={href(type, page + 1)} scroll={false} className={cn(btnSecondary, `mx-auto px-6`)}>
          Load more
        </Link>
      ) : null}
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { SquaresFour } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "../_components/EmptyState";
import { VideoTile } from "../_components/VideoTile";
import { familyLabel } from "@/lib/studio/labels";

export const metadata: Metadata = { title: "Library" };

const PAGE = 24;

type Search = Promise<{ type?: string; page?: string }>;

export default async function LibraryPage({ searchParams }: { searchParams: Search }) {
  const { type, page: rawPage } = await searchParams;
  const page = Math.max(1, Number.parseInt(rawPage ?? "1", 10) || 1);
  const [{ requireStudioUser }, { getStudioD1 }, { userDb }, { r2PublicUrl }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/db"),
    import("@/lib/studio/media"),
  ]);
  const user = await requireStudioUser("/studio/library");
  const db = userDb(await getStudioD1(), user.id);
  const [families, rows] = await Promise.all([db.legacyVideos.families(), db.legacyVideos.latest(PAGE * page + 1, 0, type || undefined)]);
  const hasMore = rows.length > PAGE * page;
  const videos = rows.slice(0, PAGE * page);

  if (!videos.length && !type) return <EmptyState icon={SquaresFour} title="Library" line="Your videos land here." />;

  const chip = (active: boolean) =>
    `h-8 rounded-full px-3.5 text-[13px] leading-8 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60 ${
      active ? "bg-st-text text-st-bg" : "border border-st-line text-st-text-2 hover:border-st-line-strong hover:text-st-text"
    }`;
  const href = (t?: string, p?: number) => {
    const q = new URLSearchParams();
    if (t) q.set("type", t);
    if (p && p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `/studio/library?${s}` : "/studio/library";
  };

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 py-10 sm:px-8">
      <h1 className="font-st-serif text-[40px] leading-none">Library</h1>

      {families.length > 1 ? (
        <nav aria-label="Filter" className="flex flex-wrap gap-2">
          <Link href={href()} className={chip(!type)} aria-current={!type ? "page" : undefined}>
            All
          </Link>
          {families.sort().map((f) => (
            <Link key={f} href={href(f)} className={chip(type === f)} aria-current={type === f ? "page" : undefined}>
              {familyLabel(f)}
            </Link>
          ))}
        </nav>
      ) : null}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
        {videos.map((v) => (
          <li key={v.id}>
            <VideoTile href={`/studio/library/${v.id}`} title={v.title || v.prompt} src={r2PublicUrl(v.videoKey)} />
          </li>
        ))}
      </ul>

      {hasMore ? (
        <Link href={href(type, page + 1)} scroll={false} className="mx-auto h-10 rounded-full border border-st-line px-6 text-[14px] leading-10 text-st-text-2 transition-colors hover:border-st-line-strong hover:text-st-text">
          More
        </Link>
      ) : null}
    </div>
  );
}

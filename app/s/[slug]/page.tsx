import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { isStudioAuth } from "@/lib/auth/backend";
import { MadeWith, MakeOneLikeThis, watchMetadata, WatchFrame, WatchVideo } from "../../v/_components/watch";

export const dynamic = "force-dynamic";

const load = cache(async (slug: string) => {
  if (!isStudioAuth) return null;
  const [{ getStudioD1 }, { sharedSeries }] = await Promise.all([import("@/lib/db/runtime"), import("@/lib/studio/share")]);
  return sharedSeries(await getStudioD1(), slug);
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const s = await load(slug);
  if (!s) return { title: "Not found · CreatVid", robots: { index: false, follow: false } };
  const { previewFor } = await import("@/lib/studio/share");
  const n = s.episodes.length;
  return watchMetadata({ title: s.title, description: `A series in ${n} ${n === 1 ? "episode" : "episodes"}, made with CreatVid.`, image: previewFor(s.episodes[0].videoUrl), path: `/s/${slug}` });
}

/** The public series page (R4 · W1, W-D4): every finished episode, in order. */
export default async function SeriesWatchPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = await load(slug);
  if (!s) notFound();
  const n = s.episodes.length;
  return (
    <WatchFrame>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <h1 className="st-display text-[28px] leading-tight sm:text-[34px]">{s.title}</h1>
            <div className="flex items-center gap-3">
              <span className="font-mono text-[12px] text-st-text-3">
                {n} {n === 1 ? "episode" : "episodes"}
              </span>
              <MadeWith />
            </div>
          </div>
          <MakeOneLikeThis href={`/s/${slug}/remix`} />
        </div>
        <ol className={`grid gap-x-4 gap-y-8 ${s.aspect === "16:9" ? "sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"}`}>
          {s.episodes.map((e, i) => (
            <li key={e.number} className="flex flex-col gap-2.5">
              <WatchVideo src={e.videoUrl} poster={e.poster} aspect={s.aspect} title={e.title} priority={i === 0} />
              <p className="flex items-baseline gap-2 text-[14px]">
                <span className="font-mono text-[12px] text-st-gold">{String(e.number).padStart(2, "0")}</span>
                <span className="text-st-text">{e.title}</span>
              </p>
            </li>
          ))}
        </ol>
      </div>
    </WatchFrame>
  );
}

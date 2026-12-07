import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import { FilmSlate } from "@phosphor-icons/react/dist/ssr";
import { isStudioAuth } from "@/lib/auth/backend";
import { btnSecondary } from "../../(app)/_components/ui";
import { MadeWith, MakeOneLikeThis, watchMetadata, WatchFrame, WatchVideo } from "../_components/watch";

export const dynamic = "force-dynamic";

/** One read per request, shared by the metadata and the page. Unshared or unknown → null. */
const load = cache(async (slug: string) => {
  if (!isStudioAuth) return null;
  const [{ getStudioD1 }, { sharedVideo }] = await Promise.all([import("@/lib/db/runtime"), import("@/lib/studio/share")]);
  return sharedVideo(await getStudioD1(), slug);
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const v = await load(slug);
  if (!v) return { title: "Not found · CreatVid", robots: { index: false, follow: false } };
  const { previewFor } = await import("@/lib/studio/share");
  return watchMetadata({ title: v.title, description: "Made with CreatVid. Make one like this in a few minutes.", image: previewFor(v.videoUrl), path: `/v/${slug}` });
}

/** The public watch page for one video (R4 · W1, W-D4): the video, its title, Made with CreatVid, Make one like this, and the series. */
export default async function WatchPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const v = await load(slug);
  if (!v) notFound();
  return (
    <WatchFrame>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-10">
        <div className="min-w-0 lg:flex-1">
          <WatchVideo src={v.videoUrl} poster={v.poster} aspect={v.aspect} title={v.title} priority />
        </div>
        <div className="flex flex-col gap-4 lg:w-[320px] lg:flex-none lg:pt-4">
          <h1 className="st-display text-[26px] leading-tight sm:text-[30px]">{v.title}</h1>
          <MadeWith />
          <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col">
            <MakeOneLikeThis href={`/v/${slug}/remix`} />
            {v.series ? (
              <Link href={`/s/${v.series.slug}`} className={`${btnSecondary} h-11 px-5`}>
                <FilmSlate size={18} weight="fill" className="text-st-gold" />
                Watch the series
              </Link>
            ) : null}
          </div>
          <p className="text-[13px] text-st-text-3">Pick a story, a look and a length. CreatVid writes it, makes the clips and edits the video.</p>
        </div>
      </div>
    </WatchFrame>
  );
}

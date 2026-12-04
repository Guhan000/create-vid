import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { HeroReel } from "./_components/HeroReel";
import { HomeCreate } from "./_components/HomeCreate";
import { VideoTile } from "./_components/VideoTile";
import { HERO_REEL, PRESET_CARDS } from "@/lib/studio/showcase";

export const metadata: Metadata = { title: "Home" };

export default async function StudioHome() {
  const [{ requireStudioUser }, { getStudioD1 }, { userDb }, { r2PublicUrl }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/db"),
    import("@/lib/studio/media"),
  ]);
  const user = await requireStudioUser("/studio");
  const db = userDb(await getStudioD1(), user.id);
  const [account, recent] = await Promise.all([db.credits.account(), db.legacyVideos.latest(6)]);

  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-14 px-4 pb-16 pt-8 sm:px-8 sm:pt-12">
      <section className="flex flex-col items-center gap-7 overflow-x-clip">
        <HeroReel clips={HERO_REEL} />
        <h1 className="st-display text-center text-[34px] sm:text-[46px]">Direct your next story</h1>
      </section>

      <HomeCreate planId={account?.planId ?? null} presets={PRESET_CARDS} />

      {recent.length ? (
        <section aria-labelledby="recent-h" className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <h2 id="recent-h" className="text-[18px] font-semibold tracking-[-0.01em]">
              Your videos
            </h2>
            <Link href="/studio/library" className="flex flex-none items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-[13px] text-st-text-2 hover:text-st-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/80">
              Library
              <ArrowRight size={13} />
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {recent.map((v) => (
              <li key={v.id}>
                <VideoTile href={`/studio/library/${v.id}`} title={v.title || v.prompt} src={r2PublicUrl(v.videoKey)} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

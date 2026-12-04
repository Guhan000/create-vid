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
    <div className="st-grain relative isolate min-h-dvh overflow-hidden">
      <div aria-hidden className="st-ambient pointer-events-none absolute inset-x-0 top-0 -z-10 h-[1100px]" />
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-16 px-4 pb-20 pt-8 sm:px-8 sm:pt-12">
        <section className="flex flex-col items-center gap-8">
          <HeroReel clips={HERO_REEL} />
          <h1 className="st-display max-w-[16ch] text-center text-[40px] sm:text-[64px] lg:text-[72px]">
            Direct your next{" "}
            <span className="font-st-serif text-[1.08em] font-normal normal-case italic tracking-normal text-st-gold">story</span>
          </h1>
        </section>

        <HomeCreate planId={account?.planId ?? null} presets={PRESET_CARDS} />

        {recent.length ? (
          <section aria-labelledby="recent-h" className="flex flex-col gap-5">
            <div className="flex items-end justify-between gap-4">
              <h2 id="recent-h" className="st-display text-[26px] sm:text-[30px]">
                Your <span className="font-st-serif text-[1.15em] font-normal normal-case italic tracking-normal text-st-gold">recent</span> cuts
              </h2>
              <Link href="/studio/library" className="flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] text-st-text-2 hover:text-st-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/70">
                Library
                <ArrowRight size={13} weight="bold" />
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
    </div>
  );
}

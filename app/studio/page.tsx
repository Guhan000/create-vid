import type { Metadata } from "next";
import Link from "next/link";
import { CreateBox } from "./_components/CreateBox";
import { VideoTile } from "./_components/VideoTile";

export const metadata: Metadata = { title: "Home" };

const PRESET_SLOTS = 6;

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
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-16 px-4 pb-16 pt-14 sm:px-8 sm:pt-20">
      <section className="mx-auto flex w-full max-w-[760px] flex-col items-center gap-8">
        <h1 className="text-center font-st-serif text-[40px] leading-[1.05] tracking-[-0.01em] sm:text-[56px]">
          What&rsquo;s the <em className="text-st-gold">story</em> today?
        </h1>
        <CreateBox planId={account?.planId ?? null} />
      </section>

      <section aria-labelledby="presets-h" className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <h2 id="presets-h" className="font-st-serif text-[26px]">Presets</h2>
          <Link href="/studio/presets" className="rounded-md text-[13px] text-st-text-2 hover:text-st-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60">
            All
          </Link>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: PRESET_SLOTS }, (_, i) => (
            <li key={i} aria-hidden className="aspect-[9/16] rounded-2xl border border-dashed border-st-line bg-st-surface" />
          ))}
        </ul>
      </section>

      {recent.length ? (
        <section aria-labelledby="recent-h" className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between">
            <h2 id="recent-h" className="font-st-serif text-[26px]">Recent</h2>
            <Link href="/studio/library" className="rounded-md text-[13px] text-st-text-2 hover:text-st-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60">
              Library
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

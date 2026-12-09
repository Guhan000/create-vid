import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { HeroReel } from "../_components/HeroReel";
import { HomeCreate } from "../_components/HomeCreate";
import { VideoTile } from "../_components/VideoTile";
import { HERO_REEL } from "@/lib/studio/showcase";
import { familyLabel, formatDuration } from "@/lib/studio/labels";
import { pageWrap } from "../_components/ui";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ requireStudioUser }, { getStudioD1 }, { userDb }, { r2PublicUrl }, { presetRows }, { visiblePresets }, { presetCreditsFor }, { isLabUser }, { listCharacters }, share, { tierUnlocked, planAtLeast, LONG_MIN_PLAN }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/db"),
    import("@/lib/studio/media"),
    import("@/lib/studio/make-store"),
    import("@/lib/studio/presets"),
    import("@/lib/studio/preset-credits"),
    import("@/lib/studio/lab"),
    import("@/lib/studio/characters"),
    import("@/lib/studio/share"),
    import("@/lib/studio/catalog"),
  ]);
  const user = await requireStudioUser("/home");
  const d1 = await getStudioD1();
  const db = userDb(d1, user.id);
  const [account, recent, rows, saved] = await Promise.all([db.credits.account(), db.legacyVideos.latest(6), presetRows(d1).catch(() => []), listCharacters(d1, user.id).catch(() => [])]);
  // The Cast pill (R3 · C3): saved characters that are ready.
  const characters = saved.filter((c) => c.status === "ready").map((c) => ({ id: c.id, name: c.name, faceUrl: r2PublicUrl(c.headshotKey ?? c.photoKeys[0] ?? null) }));
  const presets = visiblePresets(rows).map((p) => p.id);
  const credits = await presetCreditsFor(presets, account?.planId ?? null, isLabUser(user.email));
  // "Make one like this" (R4 · W3): ?from=<slug>, or the cookie the remix link set before sign-up.
  const from = share.remixFrom((await searchParams).from, (await cookies()).get(share.REMIX_COOKIE)?.value);
  const raw = from ? await share.remixSeed(d1, from).catch(() => null) : null;
  const seed = raw ? share.seedForUser(raw, { tierOk: (t) => tierUnlocked(t, account?.planId ?? null), presets, longOk: planAtLeast(account?.planId ?? null, LONG_MIN_PLAN) }) : null;

  return (
    <div className={`${pageWrap} gap-16`}>
      <section className="flex flex-col items-center gap-8 overflow-x-clip pt-2">
        <HeroReel clips={HERO_REEL} />
        <h1 className="st-display text-center text-[34px] sm:text-[46px]">Direct your next story</h1>
      </section>

      <HomeCreate planId={account?.planId ?? null} presets={presets} credits={credits} characters={characters} seed={seed} clearFrom={Boolean(from)} />

      {recent.length ? (
        <section aria-labelledby="recent-h" className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <h2 id="recent-h" className="text-[17px] font-semibold tracking-[-0.01em]">
              Your videos
            </h2>
            <Link href="/library" className="flex h-8 flex-none items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[13px] text-st-text-2 transition-colors hover:bg-st-hover hover:text-st-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/80">
              Library
              <ArrowRight size={13} weight="bold" />
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
            {recent.map((v, i) => (
              <li key={v.id}>
                <VideoTile
                  index={i}
                  href={`/library/${v.id}`}
                  title={v.title || v.prompt}
                  src={r2PublicUrl(v.videoKey)}
                  meta={[familyLabel(v.generatorFamily), formatDuration(v.durationSeconds)].filter(Boolean).join(" · ")}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

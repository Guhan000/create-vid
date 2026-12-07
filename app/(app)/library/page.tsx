import type { Metadata } from "next";
import Link from "next/link";
import { PencilSimpleLine, Plus, SquaresFour } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "../_components/EmptyState";
import { ShareButton } from "../_components/Share";
import { PageHeader } from "../_components/PageHeader";
import { Segmented } from "../_components/Segmented";
import { VideoTile } from "../_components/VideoTile";
import { btnPrimary, btnSecondary, pageWrap } from "../_components/ui";
import { familyLabel, formatDuration } from "@/lib/studio/labels";
import { CharactersView, type CharacterCard, type CharacterPrices } from "./characters/CharactersView";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Library" };

const PAGE = 24;

type Search = Promise<{ type?: string; page?: string; tab?: string; archived?: string }>;

/** Videos | Characters (R3 · C2). */
function Tabs({ tab }: { tab: "videos" | "characters" }) {
  return <Segmented id="library-tab" label="Library" items={[{ id: "videos", label: "Videos", href: "/library" }, { id: "characters", label: "Characters", href: "/library?tab=characters" }]} value={tab} />;
}

async function CharactersTab({ showArchived }: { showArchived: boolean }) {
  const [{ requireStudioUser }, { getStudioD1 }, { r2PublicUrl }, C, { studioVoices }, { characterPrice }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/studio/media"),
    import("@/lib/studio/characters"),
    import("@/lib/studio/voices"),
    import("@/lib/engine/character-assets"),
  ]);
  const user = await requireStudioUser("/library?tab=characters");
  const d1 = await getStudioD1();
  const [list, archivedList, voices] = await Promise.all([C.listCharacters(d1, user.id, { archived: showArchived }), showArchived ? [] : C.listCharacters(d1, user.id, { archived: true }), studioVoices()]);
  const used = await C.usedIn(d1, user.id, list.map((c) => c.id));
  const voiceName = new Map(voices.map((v) => [v.id, v.name]));
  const cards: CharacterCard[] = list.map((c) => ({
    id: c.id,
    name: c.name,
    look: c.look,
    voiceId: c.voiceId,
    voiceName: c.voiceId ? (voiceName.get(c.voiceId) ?? "Voice") : null,
    faceUrl: r2PublicUrl(c.headshotKey ?? c.photoKeys[0] ?? null),
    sampleUrl: r2PublicUrl(c.voiceSampleKey),
    status: c.status,
    error: c.error,
    usedIn: used[c.id] ?? 0,
    archived: c.archived,
    source: c.source,
  }));
  const prices: CharacterPrices = {
    photosVoice: characterPrice({ photos: true, voice: true }),
    photos: characterPrice({ photos: true, voice: false }),
    lookVoice: characterPrice({ photos: false, voice: true }),
    look: characterPrice({ photos: false, voice: false }),
  };
  return <CharactersView characters={cards} archived={archivedList.length} voices={voices} prices={prices} showArchived={showArchived} />;
}

export default async function LibraryPage({ searchParams }: { searchParams: Search }) {
  const { type, page: rawPage, tab, archived } = await searchParams;
  if (tab === "characters") {
    return (
      <div className={`${pageWrap} gap-8`}>
        <PageHeader title="Library" line="Your videos and your cast." />
        <Tabs tab="characters" />
        <CharactersTab showArchived={archived === "1"} />
      </div>
    );
  }
  const page = Math.max(1, Number.parseInt(rawPage ?? "1", 10) || 1);
  const [{ requireStudioUser }, { getStudioD1 }, { userDb }, { r2PublicUrl }, { listEpisodes, finishedEpisodes }, { videoShares }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/db"),
    import("@/lib/studio/media"),
    import("@/lib/studio/make-store"),
    import("@/lib/studio/share"),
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
  const shares = await videoShares(d1, user.id, finished.map((e) => e.id)).catch(() => ({}) as Awaited<ReturnType<typeof videoShares>>);
  const hasMore = rows.length > PAGE * page;
  const videos = rows.slice(0, PAGE * page);

  if (!videos.length && !episodes.length && !type) {
    return (
      <div className={`${pageWrap} gap-2`}>
        <Tabs tab="videos" />
        <EmptyState icon={SquaresFour} title="Library" line="Every video you make lands here, ready to download, edit or schedule." action={{ href: "/home", label: "Create a video" }} />
      </div>
    );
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

      <Tabs tab="videos" />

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
            <li key={e.id} className="flex flex-col gap-1.5">
              <VideoTile index={i} href={`/make/${e.id}`} title={e.title || e.input.split("\n")[0]?.slice(0, 60) || "Untitled"} src={outputOf.get(e.id) ?? null} meta={e.status === "rendering" ? "Rendering" : outputOf.get(e.id) ? "Studio" : "Plan"} />
              {outputOf.get(e.id) && e.status !== "rendering" ? (
                <div className="flex items-center justify-between gap-1">
                  <Link href={`/studio/${e.id}`} className="flex w-fit items-center gap-1 px-0.5 text-[12.5px] text-st-text-2 hover:text-st-text">
                    <PencilSimpleLine size={13} weight="fill" className="text-st-gold" />
                    Open in editor
                  </Link>
                  <ShareButton kind="video" id={e.id} initial={shares[e.id]} align="right" className="h-7 gap-1 rounded-lg border-transparent bg-transparent px-1.5 text-[12.5px] text-st-text-2 hover:text-st-text" />
                </div>
              ) : null}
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

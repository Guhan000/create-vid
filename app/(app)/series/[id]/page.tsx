import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SeriesWorkspace, type WorkspaceCast } from "./SeriesWorkspace";

export const metadata: Metadata = { title: "Series" };

/** One series (R3 · C5): Episodes, Bible, Cast, Schedule. */
export default async function SeriesDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ requireStudioUser }, { getStudioD1 }, S, C, { r2PublicUrl }, { studioVoices }, { nextSlots }, { scheduleHref }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/studio/series"),
    import("@/lib/studio/characters"),
    import("@/lib/studio/media"),
    import("@/lib/studio/voices"),
    import("@/lib/engine/series"),
    import("@/lib/studio/schedule-link"),
  ]);
  const user = await requireStudioUser(`/series/${id}`);
  const d1 = await getStudioD1();
  const series = await S.loadSeries(d1, user.id, id);
  if (!series) notFound();
  const L = await import("@/lib/studio/long");
  const [chars, voices, slot, cutRow] = await Promise.all([
    Promise.all(series.castIds.map((c) => C.getCharacter(d1, user.id, c))),
    studioVoices().catch(() => []),
    S.nextReleaseSlot(d1, user.id, id).catch(() => null),
    L.projectCut(d1, user.id, id).catch(() => null),
  ]);
  // R7 · L3: the season cut, if it has been made (or is being made).
  const cut = cutRow ? await L.cutState(d1, user.id, cutRow.id).catch(() => null) : null;
  const voiceName = new Map(voices.map((v) => [v.id, v.name]));
  const cast: WorkspaceCast[] = chars.flatMap((c) =>
    c ? [{ id: c.id, name: c.name, look: c.look, faceUrl: r2PublicUrl(c.headshotKey ?? c.photoKeys[0] ?? null), voiceName: c.voiceId ? (voiceName.get(c.voiceId) ?? "Voice") : null, sampleUrl: r2PublicUrl(c.voiceSampleKey), archived: c.archived }] : [],
  );
  return (
    <SeriesWorkspace
      series={{ ...series, episodes: series.episodes.map((e) => ({ ...e, videoUrl: r2PublicUrl(e.outputKey), scheduleHref: e.status === "ready" ? scheduleHref(e.id, slot) : null })) }}
      cast={cast}
      upcoming={nextSlots(series.release, new Date(), 3).map((d) => d.toISOString())}
      seasonCut={{ initial: cut, scheduleHref: cut ? scheduleHref(cut.id, slot) : null }}
    />
  );
}

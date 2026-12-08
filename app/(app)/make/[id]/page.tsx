import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { MakeScreen, type MakeSeries } from "./MakeScreen";
import { LongScreen } from "./LongScreen";
import { scheduleHref } from "@/lib/studio/schedule-link";

export const metadata: Metadata = { title: "Make" };

/** Plan → Render → Result for one episode (R1a · A6). */
export default async function MakePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ run?: string }> }) {
  const [{ id }, { run }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ requireStudioUser }, { getStudioD1 }, { makeView }, { refreshAccount }, { isLabUser }, { projectPreset }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/studio/make-view"),
    import("@/lib/credits/ledger"),
    import("@/lib/studio/lab"),
    import("@/lib/studio/make-store"),
  ]);
  const user = await requireStudioUser(`/make/${id}`);
  const d1 = await getStudioD1();
  const lab = isLabUser(user.email);
  // R7: a season cut lives on its series page.
  const cutOf = await d1
    .prepare("SELECT e.kind, e.project_id, p.format FROM studio_episodes e JOIN studio_projects p ON p.id = e.project_id AND p.user_id = e.user_id WHERE e.id = ? AND e.user_id = ?")
    .bind(id, user.id)
    .first<{ kind: string; project_id: string; format: string }>();
  if (cutOf?.kind === "cut" && cutOf.format === "series") redirect(`/series/${cutOf.project_id}`);
  // R7 · L6: a long video's page is its outline and chapters.
  if (cutOf?.kind === "cut" && cutOf.format === "longform") {
    const { filmView } = await import("@/lib/studio/long");
    const [film, account] = await Promise.all([filmView(d1, user.id, id), refreshAccount(d1, user.id).catch(() => null)]);
    if (!film) notFound();
    return <LongScreen key={id} initial={film} balance={account?.balance ?? null} />;
  }
  const [view, account] = await Promise.all([makeView(d1, user.id, id, { runHint: run, withTotals: lab }), refreshAccount(d1, user.id).catch(() => null)]);
  if (!view) notFound();
  const presetId = await projectPreset(d1, user.id, view.episode.projectId).catch(() => null);
  return <MakeScreen key={id} initial={view} balance={account?.balance ?? null} lab={lab} presetId={presetId} series={await seriesOf(d1, user.id, id)} />;
}

/** R3: the episode's series, with a Schedule link at the next free release slot and the series' platforms. */
async function seriesOf(d1: D1Database, userId: string, episodeId: string): Promise<MakeSeries | null> {
  const { episodeSeries, nextReleaseSlot } = await import("@/lib/studio/series");
  const s = await episodeSeries(d1, userId, episodeId).catch(() => null);
  if (!s) return null;
  const slot = await nextReleaseSlot(d1, userId, s.id).catch(() => null);
  return { ...s, scheduleHref: scheduleHref(episodeId, slot) };
}

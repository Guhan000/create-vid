"use server";

/**
 * Series (R3 · C4–C6): Make it a series, write the next episode, edit the
 * bible, the release plan and the "Previously on…" switch. Nothing here
 * spends credits: an episode is planned and rendered on the Make page, the
 * same as any video.
 */
import { revalidatePath } from "next/cache";
import type { ReleasePlan, SeriesBible } from "@/lib/engine/series";
import type { SeriesSetup } from "@/lib/studio/series";

export type SeriesActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function session() {
  const [{ getStudioUser }, { getStudioD1 }] = await Promise.all([import("@/lib/auth/session"), import("@/lib/db/runtime")]);
  const user = await getStudioUser();
  if (!user) return null;
  return { user, d1: await getStudioD1() };
}

function fail(err: unknown, fallback: string): { ok: false; error: string } {
  console.error("[series]", fallback, err);
  return { ok: false, error: fallback };
}

/**
 * The setup sheet's contents: the fields from the video, and the bible
 * draft (D14) from the planner on the engine. When the engine can't be
 * reached, the draft is built from the plan in code, so the sheet still opens.
 */
export async function seriesSetupAction(episodeId: string): Promise<SeriesActionResult<{ setup: SeriesSetup; bible: SeriesBible; summary: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(episodeId)) return { ok: false, error: "Video not found." };
  try {
    const [{ seriesSetup }, { engine, engineConfigured }, { draftBible }, { parseEpisodePlan }] = await Promise.all([
      import("@/lib/studio/series"),
      import("@/lib/studio/engine-client"),
      import("@/lib/engine/series"),
      import("@/lib/engine/plan"),
    ]);
    const r = await seriesSetup(s.d1, s.user.id, episodeId);
    if (!r.ok) return r;
    if (engineConfigured()) {
      try {
        const d = await engine.seriesDraft(episodeId, s.user.id);
        return { ok: true, setup: r.setup, bible: d.bible, summary: d.summary };
      } catch (err) {
        console.warn("[series] draft from the engine failed; using the code draft", err);
      }
    }
    const row = await s.d1.prepare("SELECT plan FROM studio_episodes WHERE id = ? AND user_id = ?").bind(episodeId, s.user.id).first<{ plan: string }>();
    const d = await draftBible(parseEpisodePlan(JSON.parse(row?.plan ?? "{}")), null);
    return { ok: true, setup: r.setup, bible: d.bible, summary: d.summary };
  } catch (err) {
    return fail(err, "Couldn't open the series setup. Try again.");
  }
}

/** Make it a series (C4): the project becomes a series and this video episode 1. */
export async function makeSeriesAction(
  episodeId: string,
  raw: { title: string; episodeSeconds: number; release: ReleasePlan; previouslyOn: boolean; bible: SeriesBible; summary: string },
): Promise<SeriesActionResult<{ seriesId: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(episodeId)) return { ok: false, error: "Video not found." };
  try {
    const [{ checkSeriesInput, makeSeries }, { parseBible }] = await Promise.all([import("@/lib/studio/series"), import("@/lib/engine/series")]);
    const checked = checkSeriesInput(raw);
    if (!checked.ok) return checked;
    const r = await makeSeries(s.d1, s.user.id, episodeId, { ...checked, bible: parseBible(raw.bible), summary: typeof raw.summary === "string" ? raw.summary : "" });
    if (!r.ok) return r;
    revalidatePath("/series");
    revalidatePath("/library");
    return { ok: true, seriesId: r.seriesId };
  } catch (err) {
    return fail(err, "Couldn't make the series. Try again.");
  }
}

/** Write episode N (C5): a new episode with the series' settings; the Make page plans it next. */
export async function writeEpisodeAction(seriesId: string, direction: string): Promise<SeriesActionResult<{ id: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(seriesId)) return { ok: false, error: "Series not found." };
  try {
    const [{ writeEpisode }, { engineConfigured }] = await Promise.all([import("@/lib/studio/series"), import("@/lib/studio/engine-client")]);
    if (!engineConfigured()) return { ok: false, error: "Video making isn't switched on here yet." };
    const r = await writeEpisode(s.d1, s.user.id, seriesId, direction);
    if (!r.ok) return r;
    revalidatePath(`/series/${seriesId}`);
    return { ok: true, id: r.id };
  } catch (err) {
    return fail(err, "Couldn't start the episode. Try again.");
  }
}

export async function saveBibleAction(seriesId: string, bible: SeriesBible): Promise<SeriesActionResult> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(seriesId)) return { ok: false, error: "Series not found." };
  try {
    const { saveBible } = await import("@/lib/studio/series");
    if (!(await saveBible(s.d1, s.user.id, seriesId, bible))) return { ok: false, error: "Series not found." };
    revalidatePath(`/series/${seriesId}`);
    return { ok: true };
  } catch (err) {
    return fail(err, "Couldn't save the bible. Try again.");
  }
}

export async function saveReleaseAction(seriesId: string, release: ReleasePlan): Promise<SeriesActionResult<{ nextAt: string | null }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(seriesId)) return { ok: false, error: "Series not found." };
  try {
    const { saveReleasePlan } = await import("@/lib/studio/series");
    const r = await saveReleasePlan(s.d1, s.user.id, seriesId, release);
    if (!r.ok) return r;
    revalidatePath(`/series/${seriesId}`);
    return { ok: true, nextAt: r.nextAt };
  } catch (err) {
    return fail(err, "Couldn't save the schedule. Try again.");
  }
}

export async function previouslyOnAction(seriesId: string, on: boolean): Promise<SeriesActionResult> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(seriesId)) return { ok: false, error: "Series not found." };
  try {
    const { setPreviouslyOn } = await import("@/lib/studio/series");
    if (!(await setPreviouslyOn(s.d1, s.user.id, seriesId, on))) return { ok: false, error: "Series not found." };
    revalidatePath(`/series/${seriesId}`);
    return { ok: true };
  } catch (err) {
    return fail(err, "Couldn't save that. Try again.");
  }
}

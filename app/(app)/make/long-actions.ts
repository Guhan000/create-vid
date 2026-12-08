"use server";

/**
 * Long videos (R7): the season cut (L3), putting a cut together again, and
 * the cut's state for polling. Long videos need Pro or higher (L-D1),
 * checked here on the server; the engine holds the credits and refunds what
 * fails. Every query is scoped to the signed-in user.
 */
import { revalidatePath } from "next/cache";
import type { CutState, FilmView, SeasonCutInput, SeasonCutSheet } from "@/lib/studio/long";

export type LongActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string; needCredits?: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function session() {
  const [{ getStudioUser }, { getStudioD1 }] = await Promise.all([import("@/lib/auth/session"), import("@/lib/db/runtime")]);
  const user = await getStudioUser();
  if (!user) return null;
  return { user, d1: await getStudioD1() };
}

function fail(err: unknown, fallback: string): { ok: false; error: string } {
  const name = err instanceof Error ? err.name : "";
  if (name === "EngineUnavailable" || name === "EngineRefused") return { ok: false, error: (err as Error).message };
  console.error("[long]", fallback, err);
  return { ok: false, error: fallback };
}

/** The account, and the Pro lock (L-D1) with the lab exemption. */
async function gate(s: NonNullable<Awaited<ReturnType<typeof session>>>) {
  const [{ refreshAccount }, { isLabUser }, { longBlocked }] = await Promise.all([import("@/lib/credits/ledger"), import("@/lib/studio/lab"), import("@/lib/studio/make")]);
  const account = await refreshAccount(s.d1, s.user.id).catch(() => null);
  return { account, blocked: longBlocked(account?.plan_id, isLabUser(s.user.email)) };
}

/**
 * Per-user limits on the planner calls (the outline, each chapter). A long
 * video plans up to 8 chapters in a row, so its limit is looser than a
 * short video's (6 plans in 10 minutes).
 */
async function limit(kind: "outline" | "chapter", userId: string): Promise<string | null> {
  const { consumeRateLimitBuckets } = await import("@/lib/tools/rate-limit");
  const caps = kind === "outline" ? { burst: 6, day: 40 } : { burst: 24, day: 200 };
  try {
    const r = await consumeRateLimitBuckets([
      { key: `studio-${kind}:burst:${userId}`, limit: caps.burst, window_seconds: 600 },
      { key: `studio-${kind}:day:${userId}`, limit: caps.day, window_seconds: 86_400 },
    ]);
    return r.allowed ? null : "You've done that a lot in a short time. Try again in a few minutes.";
  } catch {
    return "Studio is busy right now. Try again in a minute.";
  }
}

/** Claims the cut and starts the join on the engine; puts the cut back when the engine can't start it. */
async function start(s: NonNullable<Awaited<ReturnType<typeof session>>>, cutId: string, need: number, balance: number): Promise<LongActionResult<{ cutId: string; runId: string }>> {
  if (balance < need) return { ok: false, error: `This needs ${need.toLocaleString("en-US")} credits; you have ${balance.toLocaleString("en-US")}.`, needCredits: need };
  const [store, { newRunId }, { startCut }] = await Promise.all([import("@/lib/studio/make-store"), import("@/lib/studio/make"), import("@/lib/studio/long")]);
  if (!(await store.claimRender(s.d1, s.user.id, cutId))) return { ok: false, error: "This video is already being put together." };
  const runId = newRunId();
  try {
    await startCut(cutId, s.user.id, runId);
  } catch (err) {
    const out = await store.latestOutput(s.d1, s.user.id, cutId);
    await store.settleStuck(s.d1, s.user.id, cutId, out ? "ready" : "planned");
    return fail(err, "Couldn't start putting it together. Try again.");
  }
  return { ok: true, cutId, runId };
}

/** The Make the season cut sheet's contents (L3). */
export async function seasonCutSheetAction(seriesId: string): Promise<LongActionResult<SeasonCutSheet & { locked: string | null }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(seriesId)) return { ok: false, error: "Series not found." };
  const { seasonCutSheet } = await import("@/lib/studio/long");
  const [sheet, g] = await Promise.all([seasonCutSheet(s.d1, s.user.id, seriesId), gate(s)]);
  return sheet.ok ? { ...sheet, locked: g.blocked } : sheet;
}

/** Make the season cut (L3), or Make it again (L-D17): the picked episodes joined, at the assembly rate. */
export async function makeSeasonCutAction(seriesId: string, input: SeasonCutInput): Promise<LongActionResult<{ cutId: string; runId: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(seriesId)) return { ok: false, error: "Series not found." };
  const [{ prepareSeasonCut }, { engineConfigured }] = await Promise.all([import("@/lib/studio/long"), import("@/lib/studio/engine-client")]);
  if (!engineConfigured()) return { ok: false, error: "Video making isn't switched on here yet." };
  try {
    const g = await gate(s);
    if (g.blocked) return { ok: false, error: g.blocked };
    const prepared = await prepareSeasonCut(s.d1, s.user.id, seriesId, input);
    if (!prepared.ok) return prepared;
    const r = await start(s, prepared.cutId, prepared.credits, g.account?.balance ?? 0);
    if (r.ok) revalidatePath(`/series/${seriesId}`);
    return r;
  } catch (err) {
    return fail(err, "Couldn't make the season cut. Try again.");
  }
}

/** Put together again (L6, L-D14): after editing a chapter, the cut is joined again from the chapters as they are now. */
export async function putTogetherAction(cutId: string): Promise<LongActionResult<{ cutId: string; runId: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(cutId)) return { ok: false, error: "Video not found." };
  const [{ cutPrice }, { engineConfigured }] = await Promise.all([import("@/lib/studio/long"), import("@/lib/studio/engine-client")]);
  if (!engineConfigured()) return { ok: false, error: "Video making isn't switched on here yet." };
  try {
    const g = await gate(s);
    if (g.blocked) return { ok: false, error: g.blocked };
    const price = await cutPrice(s.d1, s.user.id, cutId);
    if (!price.ok) return price;
    const r = await start(s, cutId, price.credits, g.account?.balance ?? 0);
    if (r.ok) revalidatePath(`/make/${cutId}`);
    return r;
  } catch (err) {
    return fail(err, "Couldn't start putting it together. Try again.");
  }
}

/** The cut's state, polled while it is being put together. */
export async function cutStateAction(cutId: string, runId?: string): Promise<LongActionResult<{ cut: CutState }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(cutId)) return { ok: false, error: "Video not found." };
  const { cutState } = await import("@/lib/studio/long");
  const cut = await cutState(s.d1, s.user.id, cutId, runId);
  return cut ? { ok: true, cut } : { ok: false, error: "Video not found." };
}

// ------------------------------------------------------------- long video (L4)
/** The long video's page: its outline, chapters, credits and total. */
export async function filmViewAction(cutId: string): Promise<LongActionResult<{ film: FilmView }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(cutId)) return { ok: false, error: "Video not found." };
  const { filmView } = await import("@/lib/studio/long");
  const film = await filmView(s.d1, s.user.id, cutId);
  return film ? { ok: true, film } : { ok: false, error: "Video not found." };
}

/**
 * The outline pass (L-D7): writes the outline and the chapters. With
 * `outline` (the user's edit, L6) it is checked and saved; without, the
 * planner writes it (again).
 */
export async function writeOutlineAction(cutId: string, outline?: unknown): Promise<LongActionResult<{ film: FilmView; replan: string[]; warnings: string[] }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(cutId)) return { ok: false, error: "Video not found." };
  const [{ engine, engineConfigured }, { filmView }] = await Promise.all([import("@/lib/studio/engine-client"), import("@/lib/studio/long")]);
  if (!engineConfigured()) return { ok: false, error: "Video making isn't switched on here yet." };
  try {
    const g = await gate(s);
    if (g.blocked) return { ok: false, error: g.blocked };
    // An edit costs nothing; only a new outline from the planner counts toward the limit.
    if (outline === undefined) {
      const limited = await limit("outline", s.user.id);
      if (limited) return { ok: false, error: limited };
    }
    const saved = await engine.outline(cutId, s.user.id, outline);
    const film = await filmView(s.d1, s.user.id, cutId);
    if (!film) return { ok: false, error: "Video not found." };
    revalidatePath(`/make/${cutId}`);
    return { ok: true, film, replan: saved.chapters.filter((c) => c.replan).map((c) => c.id), warnings: saved.warnings };
  } catch (err) {
    return fail(err, "Couldn't write the outline. Try again.");
  }
}

/** Plans one chapter (L4): the page plans them in order, so each one gets the chapter before. */
export async function planChapterAction(chapterId: string): Promise<LongActionResult> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(chapterId)) return { ok: false, error: "Chapter not found." };
  const [{ engine }, store, { castPhotos }] = await Promise.all([import("@/lib/studio/engine-client"), import("@/lib/studio/make-store"), import("@/lib/studio/make")]);
  const ep = await store.loadEpisode(s.d1, s.user.id, chapterId);
  if (!ep || ep.kind !== "chapter") return { ok: false, error: "Chapter not found." };
  if (ep.status === "rendering") return { ok: false, error: "This chapter is being made. Plan it again when it's done." };
  try {
    const g = await gate(s);
    if (g.blocked) return { ok: false, error: g.blocked };
    const limited = await limit("chapter", s.user.id);
    if (limited) return { ok: false, error: limited };
    await engine.plan(chapterId, s.user.id);
    // The Create box images become chapter 1's cast photos; later chapters carry them over.
    if (ep.refs.length) {
      const fresh = await store.loadEpisode(s.d1, s.user.id, chapterId);
      if (fresh?.plan) await store.savePlanOnly(s.d1, s.user.id, chapterId, castPhotos(fresh.plan, ep.refs));
    }
    return { ok: true };
  } catch (err) {
    return fail(err, "Couldn't plan that chapter. Try again.");
  }
}

// ------------------------------------------------------------- Make all (L5)
/**
 * Make all (L-D9): checks the Pro lock, the tier, and that the balance
 * covers the whole estimate, then the engine makes the chapters not made
 * yet (2 at a time, each with its own holds) and joins them.
 */
export async function makeAllAction(cutId: string): Promise<LongActionResult<{ cutId: string; runId: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(cutId)) return { ok: false, error: "Video not found." };
  const [{ filmView, makeAllCheck, startFilm }, { engineConfigured }, store, { newRunId }] = await Promise.all([
    import("@/lib/studio/long"),
    import("@/lib/studio/engine-client"),
    import("@/lib/studio/make-store"),
    import("@/lib/studio/make"),
  ]);
  if (!engineConfigured()) return { ok: false, error: "Video making isn't switched on here yet." };
  try {
    const g = await gate(s);
    if (g.blocked) return { ok: false, error: g.blocked };
    const film = await filmView(s.d1, s.user.id, cutId);
    if (!film) return { ok: false, error: "Video not found." };
    const check = makeAllCheck(film, g.account?.balance ?? 0);
    if (!check.ok) return check;
    if (!(await store.claimRender(s.d1, s.user.id, cutId))) return { ok: false, error: "This video is already being made." };
    const runId = newRunId();
    try {
      await startFilm(cutId, s.user.id, runId);
    } catch (err) {
      const out = await store.latestOutput(s.d1, s.user.id, cutId);
      await store.settleStuck(s.d1, s.user.id, cutId, out ? "ready" : "planned");
      return fail(err, "Couldn't start making the video. Try again.");
    }
    revalidatePath(`/make/${cutId}`);
    return { ok: true, cutId, runId };
  } catch (err) {
    return fail(err, "Couldn't start making the video. Try again.");
  }
}

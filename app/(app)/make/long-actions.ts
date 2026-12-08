"use server";

/**
 * Long videos (R7): the season cut (L3), putting a cut together again, and
 * the cut's state for polling. Long videos need Pro or higher (L-D1),
 * checked here on the server; the engine holds the credits and refunds what
 * fails. Every query is scoped to the signed-in user.
 */
import { revalidatePath } from "next/cache";
import type { CutState, SeasonCutInput, SeasonCutSheet } from "@/lib/studio/long";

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

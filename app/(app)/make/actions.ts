"use server";

/**
 * Make page actions (R1a · A6): create an episode from the Create box, plan
 * it, edit the plan, render, regenerate one clip, check a script. The
 * engine Worker plans and renders; these check the user, the input, limits
 * and credits first. Nothing here spends credits itself: the engine holds
 * them per clip and refunds what fails.
 */
import { revalidatePath } from "next/cache";
import type { CreateBrief, PlanEdits } from "@/lib/studio/make";
import type { EngineScriptCheck, EngineScriptRewrite } from "@/lib/studio/engine-client";

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string; needCredits?: number };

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
  console.error("[make]", fallback, err);
  return { ok: false, error: fallback };
}

/** Per-user limits on the calls that cost us money (the planner, the script review). */
async function limit(kind: "plan" | "script", userId: string): Promise<string | null> {
  const { consumeRateLimitBuckets } = await import("@/lib/tools/rate-limit");
  const caps = kind === "plan" ? { burst: 6, day: 60 } : { burst: 10, day: 80 };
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

/** Create box → a new episode (status draft). The Make page plans it next. */
export async function createEpisodeAction(raw: Partial<CreateBrief>): Promise<ActionResult<{ id: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in to make a video." };
  const [{ checkBrief, tierBlocked, longBlocked }, { createEpisode, hiddenPresets }, { engineConfigured }, { refreshAccount }, { isLabUser }] = await Promise.all([
    import("@/lib/studio/make"),
    import("@/lib/studio/make-store"),
    import("@/lib/studio/engine-client"),
    import("@/lib/credits/ledger"),
    import("@/lib/studio/lab"),
  ]);
  if (!engineConfigured()) return { ok: false, error: "Video making isn't switched on here yet." };
  try {
    const account = await refreshAccount(s.d1, s.user.id).catch(() => null);
    const lab = isLabUser(s.user.email);
    // A preset that starts on Best drops to Better below Pro; a tier the user picked is checked as always.
    const checked = checkBrief(s.user.id, raw, {
      tierOk: (tier) => !tierBlocked(tier, account?.plan_id, lab),
      // R7 · L-D1: long videos are Pro and above, checked here as well as in the Create box.
      longOk: !longBlocked(account?.plan_id, lab),
      ...(raw.presetId ? { hiddenPresets: await hiddenPresets(s.d1).catch(() => new Set<string>()) } : {}),
    });
    if (!checked.ok) return checked;
    const blocked = tierBlocked(checked.brief.tier, account?.plan_id, lab);
    if (blocked) return { ok: false, error: blocked };
    // Saved characters (R3 · C3): only the user's own, saved and ready.
    if (checked.brief.castIds?.length) {
      const { charactersById } = await import("@/lib/studio/characters");
      const found = await charactersById(s.d1, s.user.id, checked.brief.castIds);
      if (found.length !== checked.brief.castIds.length) return { ok: false, error: "A character you picked isn't ready yet or isn't in your library. Pick again." };
    }
    return { ok: true, id: await createEpisode(s.d1, s.user.id, checked.brief) };
  } catch (err) {
    return fail(err, "Couldn't start that video. Try again.");
  }
}

/** Runs the planner and saves the plan. The Create box images become the cast's photos. */
export async function planEpisodeAction(id: string): Promise<ActionResult> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Episode not found." };
  const [{ engine }, store, { castPhotos }] = await Promise.all([import("@/lib/studio/engine-client"), import("@/lib/studio/make-store"), import("@/lib/studio/make")]);
  const ep = await store.loadEpisode(s.d1, s.user.id, id);
  if (!ep) return { ok: false, error: "Episode not found." };
  if (ep.status === "rendering") return { ok: false, error: "This video is rendering. Plan again when it's done." };
  const limited = await limit("plan", s.user.id);
  if (limited) return { ok: false, error: limited };
  try {
    await engine.plan(id, s.user.id);
    if (ep.refs.length) {
      const fresh = await store.loadEpisode(s.d1, s.user.id, id);
      if (fresh?.plan) await store.savePlanOnly(s.d1, s.user.id, id, castPhotos(fresh.plan, ep.refs));
    }
    revalidatePath(`/make/${id}`);
    return { ok: true };
  } catch (err) {
    return fail(err, "Couldn't plan that video. Try again.");
  }
}

/** Saves Plan-screen edits. Clips whose action, lines or characters changed are marked to make again. */
export async function savePlanAction(id: string, edits: PlanEdits): Promise<ActionResult<{ nextCredits: number; remade: string[] }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Episode not found." };
  const [store, { applyPlanEdits }] = await Promise.all([import("@/lib/studio/make-store"), import("@/lib/studio/make")]);
  const ep = await store.loadEpisode(s.d1, s.user.id, id);
  if (!ep?.plan) return { ok: false, error: "Plan this video first." };
  if (ep.status === "rendering") return { ok: false, error: "This video is rendering. Edit it when it's done." };
  let applied: ReturnType<typeof applyPlanEdits>;
  try {
    applied = applyPlanEdits(ep.plan, edits, s.user.id);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? `That edit doesn't fit the plan: ${err.message}` : "That edit doesn't fit the plan." };
  }
  const shots = (await store.loadShots(s.d1, s.user.id, id)).map((sh) => (applied.remake.includes(sh.beat_id) ? { ...sh, status: "planned" } : sh));
  const nextCredits = store.nextRunCredits(applied.plan, shots, process.env.R2_PUBLIC_BASE_URL ?? "");
  if (!applied.changed) return { ok: true, nextCredits, remade: [] };
  const saved = await store.savePlan(s.d1, s.user.id, id, applied.plan, nextCredits, applied.remake);
  if (!saved) return { ok: false, error: "This video started rendering. Edit it when it's done." };
  revalidatePath(`/make/${id}`);
  return { ok: true, nextCredits, remade: applied.remake };
}

/** Starts a run: clips not made yet, then voice, music and the final video. */
export async function renderAction(id: string, opts: { remake?: string; keepEdits?: boolean } = {}): Promise<ActionResult<{ runId: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Episode not found." };
  const [{ engine }, store, { newRunId, tierBlocked }, { refreshAccount }, { isLabUser }] = await Promise.all([
    import("@/lib/studio/engine-client"),
    import("@/lib/studio/make-store"),
    import("@/lib/studio/make"),
    import("@/lib/credits/ledger"),
    import("@/lib/studio/lab"),
  ]);
  const ep = await store.loadEpisode(s.d1, s.user.id, id);
  if (!ep?.plan) return { ok: false, error: "Plan this video first." };
  if (ep.status === "rendering") return { ok: false, error: "This video is already rendering." };
  if (opts.remake && !ep.plan.beats.some((b) => b.id === opts.remake && b.source === "ai_video")) return { ok: false, error: "That clip isn't in the plan." };

  let shots = await store.loadShots(s.d1, s.user.id, id);
  if (opts.remake) shots = shots.map((sh) => (sh.beat_id === opts.remake ? { ...sh, status: "planned" } : sh));
  const need = store.nextRunCredits(ep.plan, shots, process.env.R2_PUBLIC_BASE_URL ?? "");
  const account = await refreshAccount(s.d1, s.user.id).catch(() => null);
  // The tier is checked again here: a plan can change after the video was made.
  const blocked = tierBlocked(ep.tier, account?.plan_id, isLabUser(s.user.email));
  if (blocked) return { ok: false, error: blocked };
  if (!account || account.balance < need) {
    return { ok: false, error: `This needs ${need.toLocaleString("en-US")} credits; you have ${(account?.balance ?? 0).toLocaleString("en-US")}.`, needCredits: need };
  }
  if (!(await store.claimRender(s.d1, s.user.id, id))) return { ok: false, error: "This video is already rendering." };
  if (opts.remake) await store.remakeBeats(s.d1, s.user.id, id, [opts.remake]);
  const runId = newRunId();
  try {
    // R4 · E-D3: an edited timeline is kept unless the user chose to start over.
    await engine.start(id, s.user.id, runId, { keepEdits: opts.keepEdits !== false });
  } catch (err) {
    // Back to where it was: nothing started.
    await store.settleStuck(s.d1, s.user.id, id, ep.status === "ready" || ep.status === "failed" ? ep.status : "planned");
    return fail(err, "Couldn't start the render. Try again.");
  }
  revalidatePath(`/make/${id}`);
  return { ok: true, runId };
}

type ScriptInput = { text: string; targetSeconds: number; format?: string; look?: string; aspect?: string; tier?: string };

function scriptBrief(input: ScriptInput): ScriptInput | null {
  const text = typeof input.text === "string" ? input.text.trim() : "";
  const seconds = Number(input.targetSeconds);
  if (!text || text.length > 20_000 || !(seconds >= 5 && seconds <= 3600)) return null;
  return { text, targetSeconds: Math.round(seconds), format: input.format, look: input.look, aspect: input.aspect, tier: input.tier };
}

/** Free rule checks, plus the model's review when the planner is live. */
export async function checkScriptAction(input: ScriptInput): Promise<ActionResult<{ check: EngineScriptCheck }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  const brief = scriptBrief(input);
  if (!brief) return { ok: false, error: "Paste a script first (up to 20,000 characters)." };
  const limited = await limit("script", s.user.id);
  if (limited) return { ok: false, error: limited };
  try {
    const { engine } = await import("@/lib/studio/engine-client");
    return { ok: true, check: await engine.checkScript(brief) };
  } catch (err) {
    return fail(err, "Couldn't check the script. Try again.");
  }
}

/** The model rewrites the script to fix what the check found (keeps the user's story). */
export async function rewriteScriptAction(input: ScriptInput): Promise<ActionResult<{ rewrite: EngineScriptRewrite }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  const brief = scriptBrief(input);
  if (!brief) return { ok: false, error: "Paste a script first (up to 20,000 characters)." };
  const limited = await limit("script", s.user.id);
  if (limited) return { ok: false, error: limited };
  try {
    const { engine } = await import("@/lib/studio/engine-client");
    return { ok: true, rewrite: await engine.rewriteScript(brief) };
  } catch (err) {
    return fail(err, "Couldn't rewrite the script. Try again.");
  }
}

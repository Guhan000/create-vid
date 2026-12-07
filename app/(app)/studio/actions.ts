"use server";

/**
 * Editor actions (R4 · E2). Saving checks the timeline (parseEdl: the
 * user's own media only) and its version. Anything that spends credits
 * checks the balance first and goes through the engine, which holds the
 * credits and settles or refunds them: Export (assembly credits only),
 * Re-voice (its own small hold), Make again and new AI clips or stills
 * (a render that keeps the timeline edits).
 */
import { revalidatePath } from "next/cache";
import type { Edl } from "@/lib/engine/edl-types";
import type { EngineStockMatch } from "@/lib/studio/engine-client";
import type { ClipVersion, EditorBeat } from "@/lib/studio/editor";
import type { ShareState } from "@/lib/studio/share";
import { renderAction } from "../make/actions";

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string; conflict?: boolean; needCredits?: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function session() {
  const [{ getStudioUser }, { getStudioD1 }] = await Promise.all([import("@/lib/auth/session"), import("@/lib/db/runtime")]);
  const user = await getStudioUser();
  if (!user) return null;
  return { user, d1: await getStudioD1() };
}

function fail(err: unknown, fallback: string): { ok: false; error: string } {
  const name = err instanceof Error ? err.name : "";
  if (name === "EngineUnavailable" || name === "EngineRefused" || name === "EdlEditError" || name === "EdlRefused") return { ok: false, error: (err as Error).message };
  console.error("[studio editor]", fallback, err);
  return { ok: false, error: fallback };
}

async function balanceOf(d1: D1Database, userId: string): Promise<number> {
  const { refreshAccount } = await import("@/lib/credits/ledger");
  return (await refreshAccount(d1, userId).catch(() => null))?.balance ?? 0;
}

async function limited(userId: string, kind: "stock" | "revoice"): Promise<string | null> {
  const { consumeRateLimitBuckets } = await import("@/lib/tools/rate-limit");
  try {
    const r = await consumeRateLimitBuckets([
      { key: `studio-${kind}:burst:${userId}`, limit: kind === "stock" ? 30 : 20, window_seconds: 600 },
      { key: `studio-${kind}:day:${userId}`, limit: kind === "stock" ? 300 : 200, window_seconds: 86_400 },
    ]);
    return r.allowed ? null : "You've done that a lot in a short time. Try again in a few minutes.";
  } catch {
    return "Studio is busy right now. Try again in a minute.";
  }
}

/** Autosave (E-D12): refused when the timeline changed elsewhere (another tab, a render that swapped a clip in). */
export async function saveTimelineAction(id: string, edl: Edl, baseVersion: number): Promise<ActionResult<{ version: number }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Video not found." };
  const { saveTimeline } = await import("@/lib/studio/editor");
  const r = await saveTimeline(s.d1, s.user.id, id, edl, baseVersion);
  if (!r.ok) return r.conflict ? { ok: false, conflict: true, error: "Changed elsewhere, reload." } : { ok: false, error: r.error };
  // The title lives on the episode too (Library, Schedule).
  if (typeof edl.title === "string" && edl.title.trim()) {
    await s.d1.prepare("UPDATE studio_episodes SET title = ?, updated_at = ? WHERE id = ? AND user_id = ? AND title <> ?").bind(edl.title.trim().slice(0, 120), new Date().toISOString(), id, s.user.id, edl.title.trim().slice(0, 120)).run();
  }
  return { ok: true, version: r.version };
}

/** The latest saved timeline (after a conflict, or after the engine changed it). */
export async function reloadTimelineAction(id: string): Promise<ActionResult<{ edl: Edl; version: number }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Video not found." };
  const [{ timelineRow }, { normalizeEdl }, { loadEpisode }] = await Promise.all([import("@/lib/studio/editor"), import("@/lib/studio/timeline-edit"), import("@/lib/studio/make-store")]);
  const [row, ep] = await Promise.all([timelineRow(s.d1, s.user.id, id), loadEpisode(s.d1, s.user.id, id)]);
  if (!row) return { ok: false, error: "This video has no timeline yet." };
  return { ok: true, edl: normalizeEdl(row.edl, ep?.plan), version: row.version };
}

/** The clips' words, takes and prices as they are now (after a new clip, a pick or a remake). */
export async function editorBeatsAction(id: string): Promise<ActionResult<{ beats: EditorBeat[]; versions: Record<string, ClipVersion[]>; output: string | null }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Video not found." };
  const { editorView } = await import("@/lib/studio/editor");
  const v = await editorView(s.d1, s.user.id, id);
  if (!v) return { ok: false, error: "Video not found." };
  return { ok: true, beats: v.beats, versions: v.versions, output: v.output };
}

/** Versions (free): another take of an AI clip becomes the selected one. The editor swaps it into the clip's slot. */
export async function pickVersionAction(id: string, beatId: string, versionId: string): Promise<ActionResult<{ url: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id) || !UUID.test(versionId) || !/^[A-Za-z0-9_-]{1,40}$/.test(beatId)) return { ok: false, error: "That version isn't there any more." };
  const { selectVersion } = await import("@/lib/studio/editor");
  const url = await selectVersion(s.d1, s.user.id, id, beatId, versionId);
  return url ? { ok: true, url } : { ok: false, error: "That version isn't there any more." };
}

/** Export (E8): saves first (the editor does), then puts the timeline together. Only the assembly credits are held. */
export async function exportAction(id: string): Promise<ActionResult<{ runId: string; credits: number }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Video not found." };
  const [{ engine, engineConfigured }, store, { timelineRow, exportPrice }, { newRunId }] = await Promise.all([
    import("@/lib/studio/engine-client"),
    import("@/lib/studio/make-store"),
    import("@/lib/studio/editor"),
    import("@/lib/studio/make"),
  ]);
  if (!engineConfigured()) return { ok: false, error: "Video making isn't switched on here yet." };
  const ep = await store.loadEpisode(s.d1, s.user.id, id);
  const row = await timelineRow(s.d1, s.user.id, id);
  if (!ep || !row) return { ok: false, error: "This video isn't ready to export yet." };
  if (ep.status === "rendering") return { ok: false, error: "This video is already being made." };
  const credits = exportPrice(row.edl);
  const balance = await balanceOf(s.d1, s.user.id);
  if (balance < credits) return { ok: false, error: `Export needs ${credits.toLocaleString("en-US")} credits; you have ${balance.toLocaleString("en-US")}.`, needCredits: credits };
  if (!(await store.claimRender(s.d1, s.user.id, id))) return { ok: false, error: "This video is already being made." };
  const runId = `x${newRunId().slice(1)}`;
  try {
    await engine.exportTimeline(id, s.user.id, runId);
  } catch (err) {
    await store.settleStuck(s.d1, s.user.id, id, ep.status === "ready" || ep.status === "failed" ? ep.status : "ready");
    return fail(err, "Couldn't start the export. Try again.");
  }
  revalidatePath(`/studio/${id}`);
  return { ok: true, runId, credits };
}

/**
 * Re-voice (E-D7): new audio for narration lines, with captions remade from
 * them. With `voiceId`, every line given takes that voice and it becomes
 * the narrator for later runs. Applied to the saved timeline at `baseVersion`.
 */
export async function revoiceAction(id: string, req: { lines: { id: string; text: string }[]; voiceId?: string; baseVersion: number }): Promise<ActionResult<{ edl: Edl; version: number; credits: number }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Video not found." };
  const [{ engine, engineConfigured }, store, ed, T, { newRunId }] = await Promise.all([
    import("@/lib/studio/engine-client"),
    import("@/lib/studio/make-store"),
    import("@/lib/studio/editor"),
    import("@/lib/studio/timeline-edit"),
    import("@/lib/studio/make"),
  ]);
  if (!engineConfigured()) return { ok: false, error: "Video making isn't switched on here yet." };
  const lim = await limited(s.user.id, "revoice");
  if (lim) return { ok: false, error: lim };
  const [ep, row] = await Promise.all([store.loadEpisode(s.d1, s.user.id, id), ed.timelineRow(s.d1, s.user.id, id)]);
  if (!ep || !row) return { ok: false, error: "This video has no timeline yet." };
  if (row.version !== req.baseVersion) return { ok: false, conflict: true, error: "Changed elsewhere, reload." };
  let edl = T.normalizeEdl(row.edl, ep.plan);
  const lines = (Array.isArray(req.lines) ? req.lines : []).flatMap((l) => {
    const a = edl.audio.find((x) => x.id === l?.id && x.kind === "narration");
    const text = typeof l?.text === "string" ? l.text.trim().replace(/\s+/g, " ") : "";
    return a && text && text.length <= 1000 ? [{ id: a.id, text }] : [];
  });
  if (!lines.length || lines.length !== req.lines.length) return { ok: false, error: "Those lines aren't on the timeline any more." };
  const voiceId = req.voiceId?.trim() || ep.plan?.narration?.voiceId || edl.audio.find((a) => a.id === lines[0].id)?.voiceId;
  if (!voiceId || !/^[A-Za-z0-9_-]{1,80}$/.test(voiceId)) return { ok: false, error: "Pick a narrator voice first." };
  const credits = ed.revoicePrice(lines.map((l) => l.text));
  const balance = await balanceOf(s.d1, s.user.id);
  if (balance < credits) return { ok: false, error: `Re-voice needs ${credits} credits; you have ${balance.toLocaleString("en-US")}.`, needCredits: credits };
  try {
    const out = await engine.revoice({ episodeId: id, userId: s.user.id, runId: newRunId(), voiceId, languageCode: ep.plan?.language, lines });
    for (const l of out.lines) edl = T.replaceNarration(edl, l.id, l);
    const saved = await ed.saveTimeline(s.d1, s.user.id, id, edl, req.baseVersion);
    if (!saved.ok) return saved.conflict ? { ok: false, conflict: true, error: "Changed elsewhere, reload. The new voice was made; re-voice again to use it." } : { ok: false, error: saved.error };
    if (ep.plan && req.voiceId && ep.plan.narration && ep.plan.narration.voiceId !== voiceId) {
      // The new narrator is kept for later runs, and each line's new words go into the plan.
      const beats = ep.plan.beats.map((b) => {
        const l = lines.find((x) => x.id === `${b.id}-narration`);
        return l ? { ...b, narration: l.text } : b;
      });
      await store.savePlanOnly(s.d1, s.user.id, id, { ...ep.plan, beats, narration: { ...ep.plan.narration, voiceId } });
    } else if (ep.plan) {
      const beats = ep.plan.beats.map((b) => {
        const l = lines.find((x) => x.id === `${b.id}-narration`);
        return l ? { ...b, narration: l.text } : b;
      });
      await store.savePlanOnly(s.d1, s.user.id, id, { ...ep.plan, beats });
    }
    return { ok: true, edl, version: saved.version, credits: out.credits };
  } catch (err) {
    return fail(err, "Couldn't re-voice that line. Try again.");
  }
}

/** Stock search (free). */
export async function stockSearchAction(query: string, aspect: string, seconds: number): Promise<ActionResult<{ matches: EngineStockMatch[] }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  const q = typeof query === "string" ? query.trim().slice(0, 80) : "";
  if (!q) return { ok: false, error: "Type what to look for." };
  const lim = await limited(s.user.id, "stock");
  if (lim) return { ok: false, error: lim };
  try {
    const { engine } = await import("@/lib/studio/engine-client");
    return { ok: true, matches: (await engine.stockSearch(q, aspect, seconds)).matches };
  } catch (err) {
    return fail(err, "Couldn't search stock clips. Try again.");
  }
}

/** A picked stock clip is copied into the user's media first, so the timeline may use it. */
export async function stockPickAction(match: EngineStockMatch): Promise<ActionResult<{ src: string; seconds: number }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  const lim = await limited(s.user.id, "stock");
  if (lim) return { ok: false, error: lim };
  try {
    const { engine } = await import("@/lib/studio/engine-client");
    const out = await engine.stockCopy(s.user.id, match);
    return { ok: true, src: out.src, seconds: out.seconds };
  } catch (err) {
    return fail(err, "Couldn't add that clip. Try again.");
  }
}

/**
 * An AI clip or an animated still added between two clips (E-D8): a new
 * beat in the plan (it costs credits only when made) and a placeholder in
 * the timeline at `index`. "Make it" then renders it into that slot.
 */
export async function addPlannedClipAction(id: string, req: { kind: "ai" | "still"; text: string; seconds: number; index: number; baseVersion: number }): Promise<ActionResult<{ edl: Edl; version: number; beatId: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Video not found." };
  const text = typeof req.text === "string" ? req.text.trim().replace(/\s+/g, " ") : "";
  if (!text || text.length > 500) return { ok: false, error: "Describe the clip in up to 500 characters." };
  const [store, ed, T, { switchClipType }] = await Promise.all([import("@/lib/studio/make-store"), import("@/lib/studio/editor"), import("@/lib/studio/timeline-edit"), import("@/lib/studio/clip-edit")]);
  const [ep, row] = await Promise.all([store.loadEpisode(s.d1, s.user.id, id), ed.timelineRow(s.d1, s.user.id, id)]);
  if (!ep?.plan || !row) return { ok: false, error: "This video has no timeline yet." };
  if (ep.status === "rendering") return { ok: false, error: "This video is being made. Add clips when it's done." };
  if (row.version !== req.baseVersion) return { ok: false, conflict: true, error: "Changed elsewhere, reload." };
  try {
    const beatId = ed.newBeatId(ep.plan);
    const seconds = Math.min(15, Math.max(3, Math.round(Number(req.seconds) || 5)));
    const still = { id: beatId, seconds, source: "still" as const, motion: "push-in" as const, prompt: text, summary: text, castIds: [], dialogue: [], overlays: [] };
    const beat = req.kind === "ai" ? switchClipType(ep.plan, still, "ai_video") : still;
    let edl = T.normalizeEdl(row.edl, ep.plan);
    const plan = ed.planWithNewBeat(ep.plan, beat);
    edl = T.addClip(edl, req.index, req.kind === "ai" ? { kind: "ai", beatId, seconds: beat.seconds, label: text } : { kind: "still", src: null, seconds, beatId, label: text }, beatId);
    const saved = await ed.saveTimeline(s.d1, s.user.id, id, edl, req.baseVersion);
    if (!saved.ok) return saved.conflict ? { ok: false, conflict: true, error: "Changed elsewhere, reload." } : { ok: false, error: saved.error };
    await store.savePlan(s.d1, s.user.id, id, plan, store.nextRunCredits(plan, await store.loadShots(s.d1, s.user.id, id), process.env.R2_PUBLIC_BASE_URL ?? ""), []);
    return { ok: true, edl, version: saved.version, beatId };
  } catch (err) {
    return fail(err, "Couldn't add that clip. Try again.");
  }
}

/**
 * Make again (clip or picture credits, price shown first): a render that
 * makes this clip again, keeps the edits, and swaps it into its slot (E-D3).
 * Also makes any planned clip that isn't made yet.
 */
export async function makeAgainAction(id: string, beatId: string): Promise<ActionResult<{ runId: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Video not found." };
  const [store, ed] = await Promise.all([import("@/lib/studio/make-store"), import("@/lib/studio/editor")]);
  const ep = await store.loadEpisode(s.d1, s.user.id, id);
  const beat = ep?.plan?.beats.find((b) => b.id === beatId);
  if (!ep?.plan || !beat || (beat.source !== "ai_video" && beat.source !== "still")) return { ok: false, error: "Only AI clips and pictures can be made again." };
  if (ep.status === "rendering") return { ok: false, error: "This video is already being made." };
  if (beat.source === "still") {
    await store.savePlanOnly(s.d1, s.user.id, id, ed.withStillRemade(ep.plan, beatId));
    return renderAction(id, { keepEdits: true });
  }
  const made = (await store.loadShots(s.d1, s.user.id, id)).some((sh) => sh.beat_id === beatId && sh.status === "ready");
  return renderAction(id, made ? { remake: beatId, keepEdits: true } : { keepEdits: true });
}

/** A line a character speaks: new words mean the clip is made again with them (E-D7: a new voice under an old mouth would break lip-sync). */
export async function remakeWithLineAction(id: string, beatId: string, lineIndex: number, text: string): Promise<ActionResult<{ runId: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Video not found." };
  const [store, { applyPlanEdits }] = await Promise.all([import("@/lib/studio/make-store"), import("@/lib/studio/make")]);
  const ep = await store.loadEpisode(s.d1, s.user.id, id);
  const beat = ep?.plan?.beats.find((b) => b.id === beatId);
  const t = typeof text === "string" ? text.trim() : "";
  if (!ep?.plan || !beat || !beat.dialogue[lineIndex]) return { ok: false, error: "That line isn't in the video any more." };
  if (!t || t.length > 300) return { ok: false, error: "A line needs 1 to 300 characters." };
  if (ep.status === "rendering") return { ok: false, error: "This video is already being made." };
  const dialogue = beat.dialogue.map((l, i) => (i === lineIndex ? t : l.text));
  const applied = applyPlanEdits(ep.plan, { beats: [{ id: beatId, dialogue }] }, s.user.id);
  if (applied.changed) {
    const ok = await store.savePlan(s.d1, s.user.id, id, applied.plan, ep.estimateCredits, []);
    if (!ok) return { ok: false, error: "This video is already being made." };
  }
  return renderAction(id, { remake: beatId, keepEdits: true });
}

/** What re-voicing these lines costs (shown before anything is spent). */
export async function revoicePriceAction(texts: string[]): Promise<ActionResult<{ credits: number }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!Array.isArray(texts) || !texts.length || texts.length > 60) return { ok: false, error: "Pick 1 to 60 lines." };
  const { revoicePrice } = await import("@/lib/studio/editor");
  return { ok: true, credits: revoicePrice(texts.map((t) => String(t).slice(0, 1000))) };
}

/** The narrator voices, with previews (no TTS call to browse). */
export async function voicesAction(): Promise<ActionResult<{ voices: { id: string; name: string; hint: string; previewUrl: string }[] }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  const { studioVoices } = await import("@/lib/studio/voices");
  return { ok: true, voices: await studioVoices().catch(() => []) };
}

/** Share (W2): a video's public link and Share my idea. Only a finished video can be shared. */
export async function shareVideoAction(id: string, patch: { shared?: boolean; idea?: boolean }): Promise<ActionResult<{ share: ShareState }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Video not found." };
  const clean = { ...(typeof patch?.shared === "boolean" ? { shared: patch.shared } : {}), ...(typeof patch?.idea === "boolean" ? { idea: patch.idea } : {}) };
  try {
    const { setVideoShare } = await import("@/lib/studio/share");
    const r = await setVideoShare(s.d1, s.user.id, id, clean);
    if (r.ok) revalidatePath("/library");
    return r;
  } catch (err) {
    return fail(err, "Couldn't change sharing. Try again.");
  }
}

/** Share (W2): a series page with its finished episodes. */
export async function shareSeriesAction(id: string, shared: boolean): Promise<ActionResult<{ share: ShareState }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id) || typeof shared !== "boolean") return { ok: false, error: "Series not found." };
  try {
    const { setSeriesShare } = await import("@/lib/studio/share");
    return await setSeriesShare(s.d1, s.user.id, id, shared);
  } catch (err) {
    return fail(err, "Couldn't change sharing. Try again.");
  }
}

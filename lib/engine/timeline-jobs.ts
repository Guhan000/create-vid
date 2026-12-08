/**
 * The editor's engine jobs (R4 · E2):
 * - export: put the stored (edited) timeline together on Lambda. Only the
 *   assembly credits per second are held, settled when the video exists,
 *   refunded when it doesn't (E-D10). A new music mood is made first, inside
 *   the same hold.
 * - re-voice: new narration audio for some lines (TTS with word timings),
 *   under its own small hold (E-D7).
 * - stock: search (free; the mock returns the fixture) and copy a picked
 *   clip into the user's R2 prefix, so the timeline may use it.
 * - the edited-timeline swap for a full render (E-D3).
 */
import { refundCredits, reserveCredits, settleCredits } from "@/lib/credits/ledger";
import { wordsFromAlignment, type TimedWord } from "@/lib/audio/elevenlabs";
import { seedFrom } from "@/lib/providers/adapters/shared";
import { assemblyCredits, revoiceCredits } from "./credits";
import type { Edl } from "./edl-types";
import { iso, type EngineDeps, type StepLike } from "./episode-jobs";
import { musicPrompt, runAssembly, STUDIO_CREDIT_SOURCE, storeAudio } from "./episode-media";
import { mediaUrl } from "./media";
import { setEpisodeStatus } from "./store";
import type { StockCandidate } from "./stock";
import { mainTrack, normalizeEdl, setMusic, swapClipSource } from "../studio/timeline-edit";

export type ExportInput = { kind: "export"; episodeId: string; userId: string; runId: string };
export type ExportOutcome = { status: "ready" | "failed"; message?: string; output?: string; creditsCharged: number; costUsd: number; warnings: string[]; beats: [] };

const errText = (err: unknown) => (err instanceof Error ? err.message : String(err)).slice(0, 300);

/** Seconds billed for an export: the main track (the end card is free, as in a render). */
export function exportSeconds(edl: Pick<Edl, "clips" | "cards" | "seconds">): number {
  const end = edl.cards.find((c) => c.kind === "end");
  return Math.max(0, Math.round((edl.seconds - (end?.seconds ?? 0)) * 1000) / 1000);
}

export const exportCredits = (edl: Pick<Edl, "clips" | "cards" | "seconds">) => assemblyCredits([exportSeconds(edl)]);

type Timeline = { edl: Edl; version: number; edited: boolean };

export async function loadTimeline(d1: D1Database, episodeId: string, userId: string): Promise<Timeline | null> {
  const row = await d1.prepare("SELECT edl, version, edited FROM studio_timeline WHERE episode_id = ? AND user_id = ?").bind(episodeId, userId).first<{ edl: string; version: number; edited: number }>();
  if (!row) return null;
  try {
    const edl = JSON.parse(row.edl) as Edl;
    return edl && Array.isArray(edl.clips) ? { edl, version: row.version, edited: Boolean(row.edited) } : null;
  } catch {
    return null;
  }
}

export async function saveEngineTimeline(d1: D1Database, episodeId: string, userId: string, edl: Edl, at: string, edited?: boolean): Promise<void> {
  await d1
    .prepare(
      `INSERT INTO studio_timeline (id, user_id, episode_id, edl, version, updated_at, edited) VALUES (?, ?, ?, ?, 1, ?, ?)
       ON CONFLICT (episode_id) DO UPDATE SET edl = excluded.edl, version = studio_timeline.version + 1, updated_at = excluded.updated_at,
         edited = CASE WHEN ? IS NULL THEN studio_timeline.edited ELSE excluded.edited END`,
    )
    .bind(crypto.randomUUID(), userId, episodeId, JSON.stringify(edl), at, edited ? 1 : 0, edited === undefined ? null : edited ? 1 : 0)
    .run();
}

/**
 * E-D3: a full render on an edited timeline. Each edited clip whose beat
 * has a new picture in `built` (made in this run, or another version)
 * takes it in its own slot; everything else stays as edited.
 */
export function swapRemade(edited: Edl, built: Edl): Edl {
  let edl = normalizeEdl(edited);
  for (const item of mainTrack(edl)) {
    const c = item.clip;
    if (!c?.beatId) continue;
    const fresh = built.clips.find((b) => b.id === c.beatId || b.beatId === c.beatId);
    if (!fresh?.src || fresh.src === c.src) continue;
    edl = swapClipSource(edl, c.id, {
      src: fresh.src,
      kind: fresh.kind === "image" ? "image" : "video",
      sourceSeconds: fresh.sourceSeconds ?? fresh.seconds,
      ...(fresh.layer ? { layer: fresh.layer } : {}),
      ...(fresh.motion ? { motion: fresh.motion } : {}),
      ...(fresh.type ? { type: fresh.type } : {}),
    });
  }
  return edl;
}

/**
 * The EDL step of a full render: the fresh timeline, or (edited and kept)
 * the edited one with the remade clips swapped in. Saved before assembly.
 */
export async function timelineForRun(deps: EngineDeps, input: { episodeId: string; userId: string; keepEdits?: boolean }, built: Edl): Promise<Edl> {
  const stored = await loadTimeline(deps.d1, input.episodeId, input.userId);
  if (stored?.edited && input.keepEdits !== false) {
    const swapped = swapRemade(stored.edl, built);
    await saveEngineTimeline(deps.d1, input.episodeId, input.userId, swapped, iso(deps));
    return swapped;
  }
  await saveEngineTimeline(deps.d1, input.episodeId, input.userId, built, iso(deps), false);
  return built;
}

async function renderStatus(d1: D1Database, renderId: string, userId: string): Promise<string | null> {
  return (await d1.prepare("SELECT status FROM renders WHERE id = ? AND user_id = ?").bind(renderId, userId).first<{ status: string }>())?.status ?? null;
}

async function hasOutput(d1: D1Database, episodeId: string, userId: string, except: string): Promise<boolean> {
  return Boolean(
    await d1.prepare("SELECT 1 AS x FROM renders WHERE episode_id = ? AND user_id = ? AND kind = 'episode' AND status = 'succeeded' AND r2_key IS NOT NULL AND id <> ?").bind(episodeId, userId, except).first(),
  );
}

/** Export (E8): the stored timeline → one MP4, holding only the assembly credits. */
export async function runExport(step: StepLike, deps: EngineDeps, input: ExportInput): Promise<ExportOutcome> {
  const renderId = `${input.episodeId}:${input.runId}:assembly`;
  const fail = (message: string): ExportOutcome => ({ status: "failed", message, creditsCharged: 0, costUsd: 0, warnings: [], beats: [] });
  const held = await step.do("export hold", async () => {
    const { d1 } = deps;
    const timeline = await loadTimeline(d1, input.episodeId, input.userId);
    const back = async () => setEpisodeStatus(d1, input.episodeId, input.userId, (await hasOutput(d1, input.episodeId, input.userId, renderId)) ? "ready" : "failed", {}, deps.now);
    if (!timeline) {
      await back();
      return { ok: false as const, message: "This video has no timeline yet." };
    }
    const credits = exportCredits(timeline.edl);
    const status = await renderStatus(d1, renderId, input.userId);
    if (status && status !== "queued") return { ok: true as const, credits };
    await d1
      .prepare("INSERT OR IGNORE INTO renders (id, user_id, episode_id, kind, status, duration_s, credits_reserved, charge_ref) VALUES (?, ?, ?, 'episode', 'queued', ?, ?, ?)")
      .bind(renderId, input.userId, input.episodeId, exportSeconds(timeline.edl), credits, renderId)
      .run();
    const res = await reserveCredits(d1, { userId: input.userId, reference: renderId, amount: credits, source: STUDIO_CREDIT_SOURCE, lines: [{ export: true, seconds: exportSeconds(timeline.edl) }] }, { now: deps.now?.() });
    if (!res.ok) {
      await d1.prepare("UPDATE renders SET status = 'cancelled', error = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(res.error ?? "Not enough credits", iso(deps), renderId, input.userId).run();
      await back();
      return { ok: false as const, message: res.error ?? "Not enough credits." };
    }
    await d1.prepare("UPDATE renders SET status = 'running', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'queued'").bind(iso(deps), renderId, input.userId).run();
    return { ok: true as const, credits };
  });
  if (!held.ok) return fail(held.message);

  // A new music mood is made inside the export (the assembly overhead covers it).
  const prepared = await step.do("export music", async () => {
    const timeline = (await loadTimeline(deps.d1, input.episodeId, input.userId))!;
    const mood = timeline.edl.music.remake;
    if (!mood) return { edl: timeline.edl, warning: null as string | null };
    const ep = await deps.d1.prepare("SELECT look FROM studio_episodes WHERE id = ? AND user_id = ?").bind(input.episodeId, input.userId).first<{ look: string }>();
    const prompt = musicPrompt({ musicMood: mood, look: ep?.look && ep.look !== "auto" ? ep.look : "cinematic", format: "video" });
    if (!prompt || !deps.audio) {
      return { edl: setMusic(timeline.edl, { remake: null }), warning: deps.audio ? null : "No new music: ELEVENLABS_API_KEY is not set." };
    }
    const key = `studio/${input.userId}/episodes/${input.episodeId}/music-${input.runId}.mp3`;
    try {
      const out = await deps.audio.music({ prompt, seconds: Math.ceil(timeline.edl.seconds) + 3 });
      await storeAudio(deps, out.audio, key);
      const edl = setMusic(timeline.edl, { src: mediaUrl(deps.mediaBaseUrl, key) });
      await saveEngineTimeline(deps.d1, input.episodeId, input.userId, edl, iso(deps));
      return { edl, warning: null };
    } catch (err) {
      return { edl: setMusic(timeline.edl, { remake: null }), warning: `Kept the old music: ${errText(err)}` };
    }
  });
  const assembled = await runAssembly(step, deps, input, prepared.edl, renderId);

  return step.do("export finish", async () => {
    const { d1 } = deps;
    const at = iso(deps);
    if (assembled.ok) {
      if ((await renderStatus(d1, renderId, input.userId)) !== "succeeded") {
        await settleCredits(d1, { userId: input.userId, reference: renderId, source: STUDIO_CREDIT_SOURCE }, { now: deps.now?.() });
        await d1
          .prepare("UPDATE renders SET status = 'succeeded', r2_key = ?, credits_charged = credits_reserved, error = NULL, updated_at = ?, finished_at = ? WHERE id = ? AND user_id = ?")
          .bind(assembled.key, at, at, renderId, input.userId)
          .run();
        await d1.prepare("UPDATE render_jobs SET status = 'succeeded', finished_at = ?, updated_at = ? WHERE render_id = ? AND user_id = ? AND status = 'running'").bind(at, at, renderId, input.userId).run();
      }
      await setEpisodeStatus(d1, input.episodeId, input.userId, "ready", {}, deps.now);
      return { status: "ready" as const, output: assembled.key, creditsCharged: held.credits, costUsd: 0, warnings: prepared.warning ? [prepared.warning] : [], beats: [] as [] };
    }
    if (!["succeeded", "failed", "cancelled"].includes((await renderStatus(d1, renderId, input.userId)) ?? "")) {
      await refundCredits(d1, { userId: input.userId, reference: renderId, reason: assembled.message.slice(0, 300), source: STUDIO_CREDIT_SOURCE }, { now: deps.now?.() });
      await d1.prepare("UPDATE renders SET status = 'cancelled', error = ?, updated_at = ?, finished_at = ? WHERE id = ? AND user_id = ?").bind(assembled.message, at, at, renderId, input.userId).run();
      await d1.prepare("UPDATE render_jobs SET status = 'failed', error = ?, finished_at = ?, updated_at = ? WHERE render_id = ? AND user_id = ? AND status = 'running'").bind(assembled.message, at, at, renderId, input.userId).run();
    }
    // A failed export leaves the last good video in place.
    await setEpisodeStatus(d1, input.episodeId, input.userId, (await hasOutput(d1, input.episodeId, input.userId, renderId)) ? "ready" : "failed", {}, deps.now);
    return { status: "failed" as const, message: assembled.message, creditsCharged: 0, costUsd: 0, warnings: prepared.warning ? [prepared.warning] : [], beats: [] as [] };
  });
}

// ------------------------------------------------------------------- re-voice
export type RevoiceInput = { episodeId: string; userId: string; runId: string; voiceId: string; languageCode?: string; lines: { id: string; text: string }[] };
export type RevoicedLine = { id: string; src: string; duration: number; words: TimedWord[]; text: string; voiceId: string };
export type RevoiceOutcome = { ok: true; lines: RevoicedLine[]; credits: number } | { ok: false; message: string; status: number };

export const REVOICE_MAX_LINES = 60;
export const REVOICE_MAX_CHARS = 1000;

/** Narration lines spoken again in one voice, under one hold: all made and settled, or none and refunded. */
export async function revoiceLines(deps: EngineDeps, input: RevoiceInput): Promise<RevoiceOutcome> {
  const { d1 } = deps;
  if (!deps.audio) return { ok: false, message: "Voices can't be made here yet (ELEVENLABS_API_KEY).", status: 409 };
  const lines = input.lines.map((l) => ({ id: l.id, text: l.text.trim() })).filter((l) => l.text);
  if (!lines.length || lines.length > REVOICE_MAX_LINES || lines.some((l) => l.text.length > REVOICE_MAX_CHARS || !/^[A-Za-z0-9:_-]{1,80}$/.test(l.id))) {
    return { ok: false, message: `Re-voice 1 to ${REVOICE_MAX_LINES} lines of up to ${REVOICE_MAX_CHARS} characters.`, status: 400 };
  }
  const owns = await d1.prepare("SELECT 1 AS x FROM studio_episodes WHERE id = ? AND user_id = ?").bind(input.episodeId, input.userId).first();
  if (!owns) return { ok: false, message: "Video not found.", status: 404 };
  const credits = lines.reduce((s, l) => s + revoiceCredits(l.text), 0);
  const renderId = `${input.episodeId}:${input.runId}:revoice`;
  if (await renderStatus(d1, renderId, input.userId)) return { ok: false, message: "That re-voice already ran.", status: 409 };
  await d1.prepare("INSERT INTO renders (id, user_id, episode_id, kind, status, credits_reserved, charge_ref) VALUES (?, ?, ?, 'audio', 'running', ?, ?)").bind(renderId, input.userId, input.episodeId, credits, renderId).run();
  const hold = await reserveCredits(d1, { userId: input.userId, reference: renderId, amount: credits, source: STUDIO_CREDIT_SOURCE, lines: lines.map((l) => ({ revoice: l.id, chars: l.text.length })) }, { now: deps.now?.() });
  if (!hold.ok) {
    await d1.prepare("UPDATE renders SET status = 'cancelled', error = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(hold.error ?? "Not enough credits", iso(deps), renderId, input.userId).run();
    return { ok: false, message: hold.error ?? "Not enough credits.", status: 402 };
  }
  const made: RevoicedLine[] = [];
  let cost = 0;
  try {
    for (const l of lines) {
      const out = await deps.audio.speech({ voiceId: input.voiceId, text: l.text, languageCode: input.languageCode, seed: seedFrom(`${input.episodeId}:${l.id}:${input.runId}`) });
      const key = `studio/${input.userId}/episodes/${input.episodeId}/lines/${l.id.replace(/[^a-z0-9-]/gi, "-")}-${input.runId}.mp3`;
      await storeAudio(deps, out.audio, key);
      cost += out.costUsd;
      const words = out.alignment ? wordsFromAlignment(out.alignment) : [];
      made.push({ id: l.id, src: mediaUrl(deps.mediaBaseUrl, key), duration: Math.round((out.seconds || words.at(-1)?.end || 1) * 1000) / 1000, words, text: l.text, voiceId: input.voiceId });
    }
  } catch (err) {
    const message = `Re-voice failed: ${errText(err)}`;
    await refundCredits(d1, { userId: input.userId, reference: renderId, reason: message.slice(0, 300), source: STUDIO_CREDIT_SOURCE }, { now: deps.now?.() });
    await d1.prepare("UPDATE renders SET status = 'failed', error = ?, updated_at = ?, finished_at = ? WHERE id = ? AND user_id = ?").bind(message, iso(deps), iso(deps), renderId, input.userId).run();
    return { ok: false, message, status: 502 };
  }
  await settleCredits(d1, { userId: input.userId, reference: renderId, source: STUDIO_CREDIT_SOURCE }, { now: deps.now?.() });
  await d1
    .prepare("UPDATE renders SET status = 'succeeded', credits_charged = credits_reserved, updated_at = ?, finished_at = ? WHERE id = ? AND user_id = ?")
    .bind(iso(deps), iso(deps), renderId, input.userId)
    .run();
  // Provider spend on record (mock: $0, so the daily cap never moves).
  await d1
    .prepare(
      `INSERT INTO render_jobs (id, user_id, render_id, provider, model, status, attempt, estimate_usd, cost_usd, request, created_at, updated_at, finished_at)
       VALUES (?, ?, ?, ?, 'narration', 'succeeded', 1, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(crypto.randomUUID(), input.userId, renderId, deps.audio.id, cost, cost, JSON.stringify({ voiceId: input.voiceId, lines: lines.map((l) => l.id) }), iso(deps), iso(deps), iso(deps))
    .run();
  return { ok: true, lines: made, credits };
}

// ---------------------------------------------------------------------- stock
export type StockMatch = Pick<StockCandidate, "provider" | "sourceId" | "sourceUrl" | "downloadUrl" | "seconds" | "width" | "height" | "author">;

/** Hosts a picked stock clip may be copied from (the sites' own file hosts, and the fixture). */
export function stockHostAllowed(url: string, fixtureBase: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:") return false;
  if (fixtureBase && url.startsWith(`${fixtureBase.replace(/\/+$/, "")}/`)) return true;
  return ["videos.pexels.com", "player.vimeo.com", "cdn.pixabay.com"].includes(u.hostname);
}

/** Copies a picked stock clip into the user's prefix (streamed). Returns its URL for the timeline. */
export async function copyStock(deps: EngineDeps, input: { userId: string; match: StockMatch }, fixtureBase: string): Promise<{ ok: true; src: string; seconds: number } | { ok: false; message: string }> {
  const m = input.match;
  if (!stockHostAllowed(m.downloadUrl, fixtureBase)) return { ok: false, message: "That clip isn't from a stock site we use." };
  if (!/^[a-z]{2,12}$/.test(m.provider) || !/^[A-Za-z0-9_-]{1,40}$/.test(m.sourceId)) return { ok: false, message: "That clip has a bad id." };
  const key = `studio/${input.userId}/stock/${m.provider}-${m.sourceId}.mp4`;
  try {
    await deps.copy({ url: m.downloadUrl, key, contentType: "video/mp4" });
  } catch (err) {
    return { ok: false, message: `Couldn't copy that clip: ${errText(err)}` };
  }
  return { ok: true, src: mediaUrl(deps.mediaBaseUrl, key), seconds: Math.max(0.5, Number(m.seconds) || 5) };
}

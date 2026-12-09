/**
 * Make all (R7 · L5, L-D9): the Workflow payload `kind: "film"`
 * (POST /films/start), on the long video's cut (instance `ep-<cut>-<run>`,
 * polled like a cut). It runs the chapters that aren't made yet, each as
 * its own episode run (its own instance `ep-<chapter>-<run>` and its own
 * holds), then the join (L2).
 *
 * - The first chapter goes alone while no chapter is made yet, so the cast
 *   pictures and voices exist before the others start; then 2 at a time.
 *   A chapter that brings in a character no made chapter has yet waits
 *   while another chapter with that character is being made, so the
 *   character gets one picture and one voice.
 * - Between rounds the Workflow sleeps and reads D1 again.
 * - A chapter that fails stops new starts; the ones already running finish
 *   and are kept. Make all again makes only what's missing.
 * Every statement carries user_id.
 */
import { releaseCut, runCut } from "./cut";
import type { EngineDeps, StepLike } from "./episode-jobs";
import { iso } from "./episode-jobs";
import type { ExportOutcome } from "./timeline-jobs";

export type FilmInput = { kind: "film"; episodeId: string; userId: string; runId: string };

/** Chapters made at once (L-D9). */
export const FILM_PARALLEL = 2;
/** Seconds between rounds, and the most rounds (5 hours). */
export const FILM_POLL_SECONDS = 60;
export const FILM_MAX_ROUNDS = 300;

type ChapterRow = { id: string; number: number; status: string; output: number; plan: string };
type Round = { started: string[]; done: string[]; failed: { number: number; message: string } | null; allReady: boolean };

const OUTPUT = "EXISTS (SELECT 1 FROM renders r WHERE r.episode_id = e.id AND r.user_id = e.user_id AND r.kind = 'episode' AND r.status = 'succeeded' AND r.r2_key IS NOT NULL)";

async function chapters(d1: D1Database, userId: string, projectId: string): Promise<ChapterRow[]> {
  const { results } = await d1
    .prepare(`SELECT e.id, e.number, e.status, e.plan, ${OUTPUT} AS output FROM studio_episodes e WHERE e.project_id = ? AND e.user_id = ? AND e.kind = 'chapter' ORDER BY e.number`)
    .bind(projectId, userId)
    .all<ChapterRow>();
  return results;
}

const made = (c: ChapterRow) => c.status === "ready" && Boolean(c.output);

/** The chapter's own characters (not saved ones, which keep their library pictures), by name. */
export function castNames(planJson: string): string[] {
  try {
    const plan = JSON.parse(planJson || "{}") as { cast?: unknown };
    if (!Array.isArray(plan.cast)) return [];
    return plan.cast.flatMap((c) => (c && typeof c === "object" && typeof (c as { name?: unknown }).name === "string" && !(c as { savedId?: unknown }).savedId ? [(c as { name: string }).name.trim().toLowerCase()] : [])).filter(Boolean);
  } catch {
    return [];
  }
}

const failedOutcome = (message: string): ExportOutcome => ({ status: "failed", message, creditsCharged: 0, costUsd: 0, warnings: [], beats: [] });

/**
 * One round: chapters this run started that stopped are done (made, or
 * failed); then, unless one failed, the next ones start up to the limit.
 * `started` and `done` are what earlier rounds returned.
 */
async function round(deps: EngineDeps, input: FilmInput, projectId: string, started: string[], done: string[]): Promise<Round> {
  const rows = await chapters(deps.d1, input.userId, projectId);
  const nowDone: string[] = [];
  let failed: Round["failed"] = null;
  for (const c of rows) {
    if (!started.includes(c.id) || done.includes(c.id)) continue;
    let row = c;
    // A run that ended without settling its chapter (it stopped early): put the chapter back.
    if (row.status === "rendering" && deps.runState) {
      const state = await deps.runState(c.id, input.runId).catch(() => null);
      if (state === "complete" || state === "errored" || state === "terminated") {
        const status = row.output ? "ready" : "failed";
        await deps.d1.prepare("UPDATE studio_episodes SET status = ?, updated_at = ? WHERE id = ? AND user_id = ? AND status = 'rendering'").bind(status, iso(deps), c.id, input.userId).run();
        row = { ...row, status };
      }
    }
    if (row.status === "rendering") continue;
    nowDone.push(c.id);
    if (!made(row) && !failed) failed = { number: c.number, message: `Chapter ${c.number} wasn't made. Open it to see why, then Make all again.` };
  }
  const allDone = [...done, ...nowDone];
  const inFlight = started.filter((id) => !allDone.includes(id));
  const newStarts: string[] = [];
  if (!failed) {
    const anyMade = rows.some(made);
    const room = (anyMade ? FILM_PARALLEL : 1) - inFlight.length;
    // Characters a made chapter already has pictures and voices for.
    const known = new Set(rows.filter(made).flatMap((c) => castNames(c.plan)));
    const fresh = (c: ChapterRow) => castNames(c.plan).filter((n) => !known.has(n));
    const busy = new Set(rows.filter((c) => inFlight.includes(c.id) || c.status === "rendering").flatMap(fresh));
    // Chapters not made and not started by this run; one being made elsewhere (its own page) is waited for.
    const next = rows.filter((c) => !made(c) && !started.includes(c.id));
    for (const c of next) {
      if (newStarts.length >= room) break;
      if (c.status === "rendering") continue;
      // A new character being made by another chapter right now: wait for it.
      if (fresh(c).some((n) => busy.has(n))) continue;
      const claimed = await deps.d1
        .prepare("UPDATE studio_episodes SET status = 'rendering', updated_at = ? WHERE id = ? AND user_id = ? AND kind = 'chapter' AND status IN ('planned', 'ready', 'failed')")
        .bind(iso(deps), c.id, input.userId)
        .run();
      if (!claimed.meta.changes) continue;
      try {
        if (!deps.startChapter) throw new Error("Chapters can't be started here.");
        await deps.startChapter(c.id, input.userId, input.runId);
        newStarts.push(c.id);
        for (const n of fresh(c)) busy.add(n);
      } catch (err) {
        await deps.d1.prepare("UPDATE studio_episodes SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(c.status, iso(deps), c.id, input.userId).run();
        failed = { number: c.number, message: `Chapter ${c.number} couldn't start (${err instanceof Error ? err.message : String(err)}). Make all again.` };
        break;
      }
    }
  }
  const after = await chapters(deps.d1, input.userId, projectId);
  return { started: newStarts, done: nowDone, failed, allReady: after.length > 0 && after.every(made) };
}

/** Make all: the chapters not made yet, 2 at a time, then the join. */
export async function runFilm(step: StepLike, deps: EngineDeps, input: FilmInput): Promise<ExportOutcome> {
  const src = await step.do("film", async () => {
    const cut = await deps.d1
      .prepare(
        `SELECT e.project_id, e.kind, p.format FROM studio_episodes e JOIN studio_projects p ON p.id = e.project_id AND p.user_id = e.user_id WHERE e.id = ? AND e.user_id = ?`,
      )
      .bind(input.episodeId, input.userId)
      .first<{ project_id: string; kind: string; format: string }>();
    if (!cut || cut.kind !== "cut" || cut.format !== "longform") return { ok: false as const, message: "That long video isn't there any more." };
    const rows = await chapters(deps.d1, input.userId, cut.project_id);
    if (!rows.length) return { ok: false as const, message: "Write the outline first." };
    const unplanned = rows.find((c) => c.status === "draft");
    if (unplanned) return { ok: false as const, message: `Plan chapter ${unplanned.number} first.` };
    return { ok: true as const, projectId: cut.project_id };
  });
  if (!src.ok) {
    await step.do("release", async () => {
      await releaseCut(deps, input.episodeId, input.userId);
      return { released: true };
    });
    return failedOutcome(src.message);
  }

  const started: string[] = [];
  const done: string[] = [];
  let failed: Round["failed"] = null;
  let ready = false;
  for (let k = 0; k < FILM_MAX_ROUNDS; k++) {
    const r = await step.do(`round-${k}`, () => round(deps, input, src.projectId, started, done));
    started.push(...r.started);
    done.push(...r.done);
    failed = failed ?? r.failed;
    if (r.allReady) {
      ready = true;
      break;
    }
    // After a failure, wait for the chapters already running, then stop.
    if (failed && started.every((id) => done.includes(id))) break;
    await step.sleep(`wait-${k}`, FILM_POLL_SECONDS);
  }
  if (!ready) {
    await step.do("release", async () => {
      await releaseCut(deps, input.episodeId, input.userId);
      return { released: true };
    });
    return failedOutcome(failed?.message ?? "Making the chapters took too long. Make all again to pick up where it stopped.");
  }
  return runCut(step, deps, { kind: "cut", episodeId: input.episodeId, userId: input.userId, runId: input.runId });
}

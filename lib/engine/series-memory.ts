/**
 * Series memory on the engine (R3 · C4–C5): the bible draft for the
 * "Make it a series" sheet, and, after a series episode is ready, its
 * summary and the bible's update (version + 1). The planner model writes
 * them when it is live; otherwise code does, at $0. Every statement
 * carries user_id.
 */
import type { LlmClient } from "@/lib/llm/gemini";
import { parseEpisodePlan, type EpisodePlan } from "./plan";
import { draftBible, parseBible, updateBible, type BibleResult } from "./series";

type EpisodeRow = { plan: string; number: number; summary: string; status: string; project_id: string; format: string };

async function episodeRow(d1: D1Database, userId: string, episodeId: string): Promise<EpisodeRow | null> {
  return d1
    .prepare(
      `SELECT e.plan, e.number, e.summary, e.status, e.project_id, p.format FROM studio_episodes e
       JOIN studio_projects p ON p.id = e.project_id AND p.user_id = e.user_id WHERE e.id = ? AND e.user_id = ?`,
    )
    .bind(episodeId, userId)
    .first<EpisodeRow>();
}

const planOf = (raw: string): EpisodePlan | null => {
  try {
    return parseEpisodePlan(JSON.parse(raw));
  } catch {
    return null;
  }
};

/** The bible draft and episode 1's summary, for the setup sheet (D14). Nothing is saved here. */
export async function seriesDraft(d1: D1Database, llm: LlmClient | null, input: { episodeId: string; userId: string }): Promise<BibleResult | null> {
  const ep = await episodeRow(d1, input.userId, input.episodeId);
  const plan = ep ? planOf(ep.plan) : null;
  if (!plan) return null;
  return draftBible(plan, llm);
}

/**
 * After a series episode is ready: write its summary and bring the bible
 * up to date. Runs once per episode (an episode with a summary is
 * skipped), so a replay or a re-render changes nothing.
 */
export async function recordEpisodeMemory(d1: D1Database, llm: LlmClient | null, input: { episodeId: string; userId: string }, now = new Date()): Promise<{ updated: boolean; costUsd: number }> {
  const ep = await episodeRow(d1, input.userId, input.episodeId);
  if (!ep || ep.format !== "series" || ep.status !== "ready" || ep.summary.trim()) return { updated: false, costUsd: 0 };
  const plan = planOf(ep.plan);
  if (!plan) return { updated: false, costUsd: 0 };
  const row = await d1
    .prepare("SELECT characters, world, plot_so_far, open_threads FROM studio_series_bible WHERE project_id = ? AND user_id = ?")
    .bind(ep.project_id, input.userId)
    .first<{ characters: string; world: string; plot_so_far: string; open_threads: string }>();
  const json = (s: string) => {
    try {
      return JSON.parse(s);
    } catch {
      return null;
    }
  };
  const at = now.toISOString();
  const result = row
    ? await updateBible(parseBible({ characters: json(row.characters), world: json(row.world), plotSoFar: row.plot_so_far, openThreads: json(row.open_threads) }), plan, ep.number, llm)
    : await draftBible(plan, llm);
  const b = result.bible;
  await d1.batch([
    d1.prepare("UPDATE studio_episodes SET summary = ?, updated_at = ? WHERE id = ? AND user_id = ? AND summary = ''").bind(result.summary, at, input.episodeId, input.userId),
    d1
      .prepare(
        `INSERT INTO studio_series_bible (id, user_id, project_id, characters, world, plot_so_far, open_threads, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
         ON CONFLICT (project_id) DO UPDATE SET characters = excluded.characters, world = excluded.world, plot_so_far = excluded.plot_so_far, open_threads = excluded.open_threads, version = studio_series_bible.version + 1, updated_at = excluded.updated_at`,
      )
      .bind(crypto.randomUUID(), input.userId, ep.project_id, JSON.stringify(b.characters), JSON.stringify(b.world), b.plotSoFar, JSON.stringify(b.openThreads), at),
  ]);
  return { updated: true, costUsd: result.costUsd };
}

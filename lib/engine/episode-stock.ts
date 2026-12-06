/**
 * Stock clips for an episode (R2a · A3), before the render is prepared:
 *
 *   stock find      stock beats that have no clip yet
 *   stock <beat>    search (planner's query, then keywords), pick the best
 *                   clip of the right shape and length, stream it into R2
 *   stock save      the plan keeps the clip; a beat with nothing found (or a
 *                   copy that failed) becomes an animated still, with a note
 *
 * Search and copy cost nothing, so stock clips have no credit hold; only the
 * assembly's per-second hold covers them (D18). Steps run one after another
 * so a video never uses the same stock clip twice.
 */
import { iso, type EngineDeps, type StepLike } from "./episode-jobs";
import { parseEpisodePlan, type EpisodePlan, type PlanBeat, type PlanStock } from "./plan";
import { orientationFor, stockQueries } from "./stock";
import { loadEpisode } from "./store";

type RunInput = { episodeId: string; userId: string; runId: string };

export type StockTodo = { beatId: string; queries: string[]; orientation: NonNullable<PlanStock["orientation"]>; seconds: number; aspect: string };
export type StockResult = { beatId: string; ok: true; stock: PlanStock } | { beatId: string; ok: false; query: string; reason: string };

/** Stock beats still to find, with the queries to try. */
export function stockTodo(plan: EpisodePlan): StockTodo[] {
  return plan.beats
    .filter((b) => b.source === "stock" && !b.stock?.key)
    .map((b) => ({
      beatId: b.id,
      queries: stockQueries({ query: b.stock?.query, summary: b.summary, narration: b.narration, prompt: b.prompt, title: plan.title }),
      orientation: b.stock?.orientation ?? orientationFor(plan.aspect),
      seconds: b.seconds,
      aspect: plan.aspect,
    }));
}

/** The plan with the search results in: found clips kept, the rest turned into stills (with a note each). */
export function applyStock(plan: EpisodePlan, results: StockResult[]): EpisodePlan {
  const notes = [...(plan.notes ?? [])];
  const beats = plan.beats.map((b, i): PlanBeat => {
    const r = results.find((x) => x.beatId === b.id);
    if (!r || b.source !== "stock" || b.stock?.key) return b;
    if (r.ok) return { ...b, stock: r.stock };
    const { stock: _stock, ...rest } = b;
    void _stock;
    const note = `Clip ${i + 1} is an animated still: ${r.reason}`;
    if (!notes.includes(note)) notes.push(note);
    return { ...rest, source: "still", motion: "push-in" };
  });
  return { ...plan, beats, ...(notes.length ? { notes } : {}) };
}

async function loadPlan(deps: EngineDeps, input: RunInput): Promise<EpisodePlan | null> {
  const episode = await loadEpisode(deps.d1, input.episodeId, input.userId);
  if (!episode) return null;
  try {
    return parseEpisodePlan(JSON.parse(episode.plan));
  } catch {
    // prepare reports a broken plan.
    return null;
  }
}

async function findOne(deps: EngineDeps, input: RunInput, todo: StockTodo, exclude: Set<string>): Promise<StockResult> {
  const query = todo.queries[0] ?? "";
  if (!deps.stock) return { beatId: todo.beatId, ok: false, query, reason: "stock footage isn't set up on the engine." };
  if (!todo.queries.length) return { beatId: todo.beatId, ok: false, query, reason: "the clip has no words to search stock footage with." };
  for (const q of todo.queries) {
    const found = await deps.stock.find({ query: q, aspect: todo.aspect, orientation: todo.orientation, seconds: todo.seconds, exclude });
    if (!found) continue;
    const key = `studio/${input.userId}/episodes/${input.episodeId}/${todo.beatId}/stock-${input.runId}.mp4`;
    try {
      await deps.copy({ url: found.downloadUrl, key, contentType: "video/mp4" });
    } catch (err) {
      return { beatId: todo.beatId, ok: false, query: q, reason: `the stock clip for "${q}" could not be copied (${(err instanceof Error ? err.message : String(err)).slice(0, 120)}).` };
    }
    return {
      beatId: todo.beatId,
      ok: true,
      stock: {
        query: q,
        orientation: todo.orientation,
        key,
        seconds: found.seconds,
        provider: found.provider,
        clipId: `${found.provider}:${found.sourceId}`,
        sourceUrl: found.sourceUrl,
        ...(found.author ? { author: found.author } : {}),
      },
    };
  }
  return { beatId: todo.beatId, ok: false, query, reason: `no stock clip matched "${query}".` };
}

/** Finds and copies this run's stock clips, then saves the plan. Safe to replay. */
export async function runStock(step: StepLike, deps: EngineDeps, input: RunInput): Promise<void> {
  const todo = await step.do("stock find", async () => {
    const plan = await loadPlan(deps, input);
    if (!plan) return { list: [] as StockTodo[], used: [] as string[] };
    const used = plan.beats.flatMap((b) => (b.stock?.clipId ? [b.stock.clipId] : []));
    return { list: stockTodo(plan), used };
  });
  if (!todo.list.length) return;
  const exclude = new Set(todo.used);
  const results: StockResult[] = [];
  for (const item of todo.list) {
    const r = await step.do(`stock ${item.beatId}`, () => findOne(deps, input, item, exclude));
    if (r.ok && r.stock.clipId) exclude.add(r.stock.clipId);
    results.push(r);
  }
  await step.do("stock save", async () => {
    const plan = await loadPlan(deps, input);
    if (!plan) return false;
    await deps.d1
      .prepare("UPDATE studio_episodes SET plan = ?, updated_at = ? WHERE id = ? AND user_id = ?")
      .bind(JSON.stringify(applyStock(plan, results)), iso(deps), input.episodeId, input.userId)
      .run();
    return true;
  });
}

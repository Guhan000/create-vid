/**
 * A long video on the engine (R7 · L4): the outline pass and what it
 * writes. POST /films/outline runs it for the long video's cut episode
 * (kind 'cut', number 0, L-D10):
 * - the outline (the planner model's, the user's edit, or the code one)
 *   is saved on the project
 * - one chapter episode per outline chapter (kind 'chapter', number 1…n)
 *   with its brief, length and the video's settings; a chapter whose
 *   summary and length didn't change keeps its plan and clips, one that
 *   changed is planned again, extra ones are removed
 * - the bible (R3) from the outline, and the music mood locked for every
 *   chapter (L-D8)
 * Every statement carries user_id. A chapter that is being made blocks it.
 */
import type { LlmClient } from "@/lib/llm/gemini";
import { charactersById } from "@/lib/studio/characters";
import { LOOK_STYLES } from "./planner-prompts";
import { chapterBrief, draftOutline, fitLengths, outlineBible, parseOutline, scriptParts, type LongKind, type Outline } from "./outline";
import { savedCastIds } from "./plan-episode";

export type FilmLong = { kind: LongKind; minutes: number };

type CutRow = {
  id: string;
  project_id: string;
  kind: string;
  status: string;
  input_mode: string;
  input: string;
  tier: string;
  look: string;
  aspect: string;
  language: string;
  caption_style: string;
  script: string;
  format: string;
  long: string | null;
  music: number | null;
  saved_cast: string | null;
  outline: string;
};

type ChapterRow = { id: string; number: number; status: string };

export class FilmRefused extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "FilmRefused";
  }
}

/** style_lock.long, checked. */
export function parseLong(raw: unknown): FilmLong | null {
  let v = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch {
      return null;
    }
  }
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const minutes = Number(o.minutes);
  if (o.kind !== "film" && o.kind !== "explainer") return null;
  return { kind: o.kind, minutes: [3, 5, 10].includes(minutes) ? minutes : 3 };
}

const jsonOf = (v: string | null | undefined): unknown => {
  try {
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
};

/** The long video's cut row with its project's settings. */
export async function loadFilmCut(d1: D1Database, cutId: string, userId: string): Promise<(CutRow & { longSettings: FilmLong }) | null> {
  const row = await d1
    .prepare(
      `SELECT e.id, e.project_id, e.kind, e.status, e.input_mode, e.input, e.tier, e.look, e.aspect, e.language, e.caption_style, e.script, p.format,
              json_extract(p.style_lock, '$.long') AS long, json_extract(p.style_lock, '$.music') AS music, json_extract(p.style_lock, '$.cast') AS saved_cast, p.outline
       FROM studio_episodes e JOIN studio_projects p ON p.id = e.project_id AND p.user_id = e.user_id WHERE e.id = ? AND e.user_id = ?`,
    )
    .bind(cutId, userId)
    .first<CutRow>();
  if (!row || row.kind !== "cut" || row.format !== "longform") return null;
  const longSettings = parseLong(row.long);
  return longSettings ? { ...row, longSettings } : null;
}

export type OutlineSaved = { outline: Outline; chapters: { id: string; number: number; replan: boolean }[]; costUsd: number; fallback: boolean; warnings: string[] };

/**
 * Writes the outline: the model's (or code's) when `edited` is absent, else
 * the user's edit, checked and fitted to the video's length.
 */
export async function writeOutline(deps: { d1: D1Database; llm: LlmClient | null; now?: () => Date }, input: { cutId: string; userId: string; edited?: unknown }): Promise<OutlineSaved> {
  const { d1 } = deps;
  const cut = await loadFilmCut(d1, input.cutId, input.userId);
  if (!cut) throw new FilmRefused("That long video isn't there any more.", 404);
  const { results: existing } = await d1
    .prepare("SELECT id, number, status FROM studio_episodes WHERE project_id = ? AND user_id = ? AND kind = 'chapter' ORDER BY number")
    .bind(cut.project_id, input.userId)
    .all<ChapterRow>();
  if (cut.status === "rendering" || existing.some((c) => c.status === "rendering")) throw new FilmRefused("Part of this video is being made. Change the outline when it finishes.", 409);
  if (!cut.input.trim()) throw new FilmRefused(cut.input_mode === "script" ? "Write the script first." : "Describe the idea first.", 400);

  const { minutes, kind } = cut.longSettings;
  let outline: Outline | null;
  let costUsd = 0;
  let fallback = false;
  let warnings: string[] = [];
  if (input.edited !== undefined) {
    outline = parseOutline(input.edited, { kind, minutes });
    if (!outline) throw new FilmRefused("A long video needs 3 to 8 chapters, each with a summary.", 400);
    outline = { ...outline, kind, minutes, chapters: fitLengths(outline.chapters, minutes) };
  } else {
    const saved = await charactersById(d1, input.userId, savedCastIds(cut.saved_cast));
    const r = await draftOutline(
      { mode: cut.input_mode === "script" ? "script" : "idea", text: cut.input, kind, minutes, format: kind === "explainer" ? "explainer" : "film", look: cut.look, savedCast: saved.map((c) => ({ name: c.name, look: c.look })) },
      deps.llm,
    );
    ({ outline, costUsd, fallback, warnings } = r);
  }

  const before = parseOutline(jsonOf(cut.outline), { kind, minutes });
  const at = (deps.now?.() ?? new Date()).toISOString();
  const parts = cut.input_mode === "script" ? scriptParts(cut.input, outline.chapters.length) : [];
  const refs = (jsonOf(cut.script) as { refs?: unknown } | null)?.refs;
  const stmts: D1PreparedStatement[] = [];
  const chapters: OutlineSaved["chapters"] = [];
  outline.chapters.forEach((c, i) => {
    const number = i + 1;
    const row = existing.find((r) => r.number === number);
    const was = before?.chapters[i];
    const same = Boolean(row && was && was.summary === c.summary && was.seconds === c.seconds && was.ending === c.ending);
    const brief = cut.input_mode === "script" ? (parts[i] ?? parts[parts.length - 1] ?? c.summary) : chapterBrief(outline!, i);
    const mode = cut.input_mode === "script" ? "script" : "idea";
    if (row && same) {
      stmts.push(d1.prepare("UPDATE studio_episodes SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(c.title, at, row.id, input.userId));
      chapters.push({ id: row.id, number, replan: false });
    } else if (row) {
      // Planned again: its old clips aren't kept (a new plan's beat ids may repeat the old ones).
      stmts.push(
        d1
          .prepare("UPDATE studio_episodes SET title = ?, input_mode = ?, input = ?, target_seconds = ?, plan = '{}', status = 'draft', estimate_credits = 0, updated_at = ? WHERE id = ? AND user_id = ? AND status <> 'rendering'")
          .bind(c.title, mode, brief, c.seconds, at, row.id, input.userId),
        d1.prepare("UPDATE studio_shots SET status = 'planned', updated_at = ? WHERE episode_id = ? AND user_id = ?").bind(at, row.id, input.userId),
      );
      chapters.push({ id: row.id, number, replan: true });
    } else {
      const id = crypto.randomUUID();
      stmts.push(
        d1
          .prepare(
            `INSERT INTO studio_episodes (id, user_id, project_id, number, kind, title, input_mode, input, script, target_seconds, status, tier, look, caption_style, aspect, language, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'chapter', ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(id, input.userId, cut.project_id, number, c.title, mode, brief, JSON.stringify(number === 1 && Array.isArray(refs) ? { refs } : {}), c.seconds, cut.tier, cut.look, cut.caption_style, cut.aspect, cut.language || "en", at, at),
      );
      chapters.push({ id, number, replan: true });
    }
  });
  for (const r of existing) if (r.number > outline.chapters.length) stmts.push(d1.prepare("DELETE FROM studio_episodes WHERE id = ? AND user_id = ? AND kind = 'chapter' AND status <> 'rendering'").bind(r.id, input.userId));

  const bible = outlineBible(outline, LOOK_STYLES[cut.look] ?? "");
  const mood = cut.music === 0 ? null : (outline.musicMood ?? null);
  stmts.push(
    d1
      .prepare(
        `UPDATE studio_projects SET outline = ?, title = ?, style_lock = CASE WHEN ? IS NULL THEN style_lock ELSE json_set(style_lock, '$.musicMood', ?) END, updated_at = ? WHERE id = ? AND user_id = ?`,
      )
      .bind(JSON.stringify(outline), outline.title, mood, mood, at, cut.project_id, input.userId),
    d1
      .prepare(
        `INSERT INTO studio_series_bible (id, user_id, project_id, characters, world, plot_so_far, open_threads, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
         ON CONFLICT (project_id) DO UPDATE SET characters = excluded.characters, world = excluded.world, plot_so_far = excluded.plot_so_far, open_threads = excluded.open_threads, version = studio_series_bible.version + 1, updated_at = excluded.updated_at`,
      )
      .bind(crypto.randomUUID(), input.userId, cut.project_id, JSON.stringify(bible.characters), JSON.stringify(bible.world), bible.plotSoFar, JSON.stringify(bible.openThreads), at),
    d1
      .prepare("UPDATE studio_episodes SET title = ?, target_seconds = ?, status = CASE WHEN status = 'draft' THEN 'planned' ELSE status END, updated_at = ? WHERE id = ? AND user_id = ? AND status <> 'rendering'")
      .bind(outline.title, outline.chapters.reduce((a, c) => a + c.seconds, 0), at, cut.id, input.userId),
  );
  await d1.batch(stmts);
  return { outline, chapters, costUsd, fallback, warnings };
}

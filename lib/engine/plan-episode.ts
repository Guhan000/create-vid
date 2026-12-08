/**
 * Plan an episode and save it (R1a · A3): reads the episode's Idea or Script
 * and settings, runs the planner, and stores the EpisodePlan, the title,
 * the credit estimate and status "planned". Every statement carries user_id.
 */
import type { LlmClient } from "@/lib/llm/gemini";
import type { Aspect, VideoModelId } from "@/lib/providers/types";
import { cutoutReady } from "@/lib/providers/catalog";
import { billedAsset, planAssets } from "./assets";
import { assemblyCredits, creditsForRequest } from "./credits";
import { beatRequest } from "./beat-request";
import { parseEpisodePlan, type EngineTier, type EpisodePlan } from "./plan";
import { planEpisode, settleMusic, type PlanResult } from "./planner";
import { presetById, presetChoices, presetRecipe } from "@/lib/studio/presets";
import { charactersById, type SavedCharacter } from "@/lib/studio/characters";
import { speechSeconds } from "./brief";
import { sampleLine } from "./character-assets";
import { fallbackSummary, parseBible, seriesContext, withPreviously, type SeriesBible } from "./series";
import { chapterContext, chapterRule, lockToChapters, parseOutline } from "./outline";

const ASPECTS = ["9:16", "16:9", "1:1", "4:5", "3:4", "4:3", "21:9"];
const TIERS = ["good", "better", "best"];

type EpisodeBrief = {
  input_mode: string;
  input: string;
  target_seconds: number;
  status: string;
  tier: string;
  look: string;
  aspect: string;
  language: string;
  caption_style: string;
  number: number;
  project_id: string;
  format: string;
  /** Create box music switch (style_lock.music); null = on. */
  music: number | null;
  /** Create box Visuals (style_lock.visuals, R2a · D3); null = auto. */
  visuals: string | null;
  /** R2b: the preset (studio_projects.source_preset), its chips, music mood and voice (style_lock). */
  source_preset: string | null;
  preset_choices: string | null;
  music_mood: string | null;
  voice: string | null;
  /** R3: saved characters picked in the Cast pill (style_lock.cast). */
  saved_cast: string | null;
  /** R3: the project's own format ('series' for a series) and title, and the "Previously on…" switch. */
  project_format: string;
  project_title: string;
  previously_on: number | null;
  /** R7: episode, chapter or cut, and a long video's outline (studio_projects.outline). */
  kind: string;
  outline: string;
};

/** Up to 4 saved characters per video (R3 · C3). */
export const MAX_SAVED_CAST = 4;

/** The Cast pill's ids from style_lock.cast, checked (ids only; ownership is checked by the query). */
export function savedCastIds(raw: unknown): string[] {
  let v = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((x): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x)))].slice(0, MAX_SAVED_CAST);
}

export type PlanSaved = Omit<PlanResult, "brief"> & { estimateCredits: number };

export class PlanRefused extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "PlanRefused";
  }
}

/**
 * Image credits for the animated stills a run would make (R2a · A5): the
 * same assets and prices the engine holds. A still already made is kept, so
 * it costs nothing again. Stock and graphics cost no more than assembly (D18).
 */
export function stillCredits(plan: EpisodePlan, mediaBaseUrl: string): number {
  if (!plan.beats.some((b) => b.source === "still")) return 0;
  const { assets } = planAssets(plan, { userId: "estimate", episodeId: "estimate", runId: "estimate", mediaBaseUrl, cutout: cutoutReady() });
  return assets.filter(billedAsset).reduce((sum, a) => sum + creditsForRequest(a.request), 0);
}

/** Credits a render would hold: every AI video beat, the stills, plus the assembly overhead (the same formula the render uses). */
export function planCredits(plan: EpisodePlan, mediaBaseUrl: string): number {
  const beats = plan.beats.filter((b) => b.source === "ai_video").reduce((sum, b) => sum + creditsForRequest(beatRequest(plan, b, mediaBaseUrl)), 0);
  return beats + stillCredits(plan, mediaBaseUrl) + assemblyCredits(plan.beats.map((b) => b.seconds));
}

/**
 * Credits the next run holds: the AI video beats that aren't ready yet
 * (already-made clips are kept), stills not made yet, plus the assembly overhead, which every run
 * pays because it puts the whole video together again.
 */
export function pendingCredits(plan: EpisodePlan, readyBeatIds: Iterable<string>, mediaBaseUrl: string): number {
  const ready = new Set(readyBeatIds);
  const beats = plan.beats.filter((b) => b.source === "ai_video" && !ready.has(b.id)).reduce((sum, b) => sum + creditsForRequest(beatRequest(plan, b, mediaBaseUrl)), 0);
  return beats + stillCredits(plan, mediaBaseUrl) + assemblyCredits(plan.beats.map((b) => b.seconds));
}

/** Characters from the previous episode keep their reference images and voice (matched by name). */
export function carryCast(plan: EpisodePlan, previous: EpisodePlan | null): EpisodePlan {
  if (!previous) return plan;
  const byName = new Map(previous.cast.map((c) => [c.name.trim().toLowerCase(), c]));
  return {
    ...plan,
    cast: plan.cast.map((c) => {
      const p = byName.get(c.name.trim().toLowerCase());
      if (!p) return c;
      return {
        ...c,
        ...(p.refs ? { refs: p.refs } : {}),
        ...(p.voiceId ? { voiceId: p.voiceId } : {}),
        ...(p.voiceSample ? { voiceSample: p.voiceSample, ...(p.voiceSampleSeconds ? { voiceSampleSeconds: p.voiceSampleSeconds } : {}) } : {}),
      };
    }),
    ...(plan.narration && previous.narration?.voiceId && !plan.narration.voiceId ? { narration: { ...plan.narration, voiceId: previous.narration.voiceId } } : {}),
  };
}

/**
 * Saved characters keep their library pictures and voice (R3 · C3): the
 * plan's cast member with a `savedId` gets the character's photo,
 * headshot, full body, voice and voice sample, so the assets step makes no
 * new sheet. The library wins over an earlier episode's references.
 */
export function savedCastRefs(plan: EpisodePlan, characters: SavedCharacter[]): EpisodePlan {
  if (!characters.length) return plan;
  const byId = new Map(characters.map((c) => [c.id, c]));
  return {
    ...plan,
    cast: plan.cast.map((c) => {
      const saved = c.savedId ? byId.get(c.savedId) : undefined;
      if (!saved) return c;
      const refs = {
        ...(saved.photoKeys[0] ? { photo: saved.photoKeys[0] } : {}),
        ...(saved.headshotKey ? { headshot: saved.headshotKey } : {}),
        ...(saved.fullBodyKey ? { fullBody: saved.fullBodyKey } : {}),
      };
      const { refs: _r, voiceId: _v, voiceSample: _s, voiceSampleSeconds: _ss, sheetKey: _k, ...rest } = c;
      void _r;
      void _v;
      void _s;
      void _ss;
      void _k;
      return {
        ...rest,
        name: saved.name,
        look: saved.look.trim() || c.look,
        ...(Object.keys(refs).length ? { refs } : {}),
        ...(saved.voiceId ? { voiceId: saved.voiceId } : {}),
        ...(saved.voiceId && saved.voiceSampleKey ? { voiceSample: saved.voiceSampleKey, voiceSampleSeconds: Math.round(speechSeconds(sampleLine(saved.name), "narration")) } : {}),
      };
    }),
  };
}

export async function planAndSaveEpisode(
  deps: { d1: D1Database; llm: LlmClient | null; mediaBaseUrl: string; now?: () => Date },
  input: { episodeId: string; userId: string; videoModel?: VideoModelId },
): Promise<PlanSaved> {
  const { d1 } = deps;
  const ep = await d1
    .prepare(
      `SELECT e.input_mode, e.input, e.target_seconds, e.status, e.tier, e.look, e.aspect, e.language, e.caption_style, e.number, e.project_id,
              COALESCE(json_extract(p.style_lock, '$.format'), p.format) AS format,
              json_extract(p.style_lock, '$.music') AS music,
              json_extract(p.style_lock, '$.visuals') AS visuals,
              p.source_preset,
              json_extract(p.style_lock, '$.preset.choices') AS preset_choices,
              json_extract(p.style_lock, '$.musicMood') AS music_mood,
              json_extract(p.style_lock, '$.voice') AS voice,
              json_extract(p.style_lock, '$.cast') AS saved_cast,
              p.format AS project_format, p.title AS project_title,
              json_extract(p.style_lock, '$.previouslyOn') AS previously_on,
              e.kind, p.outline
       FROM studio_episodes e JOIN studio_projects p ON p.id = e.project_id AND p.user_id = e.user_id
       WHERE e.id = ? AND e.user_id = ?`,
    )
    .bind(input.episodeId, input.userId)
    .first<EpisodeBrief>();
  if (!ep) throw new PlanRefused("Episode not found.", 404);
  if (ep.status === "rendering") throw new PlanRefused("This episode is rendering; plan again when it finishes.", 409);
  if (ep.kind === "cut") throw new PlanRefused("A long video is planned chapter by chapter from its outline.", 409);
  if (!ep.input.trim()) throw new PlanRefused(ep.input_mode === "script" ? "Write the script first." : "Describe the idea first.", 400);

  // A series episode continues the one before it.
  let previous: string | undefined;
  let previousPlan: EpisodePlan | null = null;
  let previousSummary = "";
  if (ep.number > 1) {
    const prev = await d1
      .prepare("SELECT plan, title, summary FROM studio_episodes WHERE project_id = ? AND user_id = ? AND number = ?")
      .bind(ep.project_id, input.userId, ep.number - 1)
      .first<{ plan: string; title: string; summary: string }>();
    try {
      const p = prev ? parseEpisodePlan(JSON.parse(prev.plan)) : null;
      previousPlan = p;
      previousSummary = prev?.summary ?? "";
      if (p) previous = JSON.stringify({ title: p.title, story: p.story, look: p.look, cast: p.cast.map((c) => ({ name: c.name, look: c.look, voice: c.voice })), beats: p.beats.map((b) => b.summary).filter(Boolean) }).slice(0, 6000);
    } catch {
      previous = undefined;
    }
    // R3 · C5: a series gets its bible, the last episode's summary and final moment, and the open threads.
    if (ep.project_format === "series") {
      const b = await d1
        .prepare("SELECT characters, world, plot_so_far, open_threads FROM studio_series_bible WHERE project_id = ? AND user_id = ?")
        .bind(ep.project_id, input.userId)
        .first<{ characters: string; world: string; plot_so_far: string; open_threads: string }>();
      const json = (v: string) => {
        try {
          return JSON.parse(v);
        } catch {
          return null;
        }
      };
      const bible = b ? parseBible({ characters: json(b.characters), world: json(b.world), plotSoFar: b.plot_so_far, openThreads: json(b.open_threads) }) : null;
      previous = seriesContext({ title: ep.project_title, number: ep.number, bible, last: prev ? { title: prev.title, summary: previousSummary, plan: previousPlan } : null });
    }
  }

  // R7 · L-D7: a long video's chapter gets the bible, the outline, and the chapter before's summary and ending.
  let chapter: string | undefined;
  let earlierChapters: EpisodePlan[] = [];
  if (ep.kind === "chapter" && ep.project_format === "longform") {
    const outline = parseOutline(jsonOf(ep.outline));
    if (outline) {
      const bible = await loadBible(d1, ep.project_id, input.userId);
      const before = ep.number > 1 ? { title: "", plan: previousPlan } : null;
      previous = chapterContext({ outline, number: ep.number, bible, before });
      chapter = chapterRule(outline.kind, ep.number, outline.chapters.length);
    }
    earlierChapters = await chapterPlans(d1, input.userId, ep.project_id, { below: ep.number });
  }

  // A preset's recipe goes to the planner; its music mood and voice win over the planner's picks.
  const preset = presetById(ep.source_preset);
  let choices: Record<string, unknown> = {};
  try {
    choices = ep.preset_choices ? (JSON.parse(ep.preset_choices) as Record<string, unknown>) : {};
  } catch {
    choices = {};
  }
  // Saved characters from the Cast pill: the user's own, ready ones only.
  const savedCast = await charactersById(d1, input.userId, savedCastIds(ep.saved_cast));
  const result = await planEpisode(
    {
      mode: ep.input_mode === "script" ? "script" : "idea",
      text: ep.input,
      targetSeconds: ep.target_seconds,
      format: ep.format,
      look: ep.look,
      aspect: (ASPECTS.includes(ep.aspect) ? ep.aspect : "9:16") as Aspect,
      language: ep.language || "en",
      tier: (TIERS.includes(ep.tier) ? ep.tier : "better") as EngineTier,
      ...(input.videoModel ? { videoModel: input.videoModel } : {}),
      captionStyle: ep.caption_style,
      visuals: ep.visuals ?? "auto",
      ...(previous ? { previous } : {}),
      ...(chapter ? { chapter } : {}),
      ...(preset ? { recipe: presetRecipe(preset, presetChoices(preset, choices)) } : {}),
      ...(ep.music_mood ? { musicMood: ep.music_mood } : {}),
      ...(ep.voice === "none" || ep.voice === "narrator" ? { voice: ep.voice } : {}),
      ...(savedCast.length ? { savedCast: savedCast.map((c) => ({ savedId: c.id, name: c.name, look: c.look })) } : {}),
    },
    deps.llm,
  );
  // R7 · L-D8: a chapter keeps the earlier chapters' look (when the user left it on Auto), cast and narrator.
  const carried = lockToChapters(carryCast(result.plan, previousPlan), earlierChapters, { look: ep.look === "auto" });
  result.plan = settleMusic(savedCastRefs(carried, savedCast), ep.music !== 0);
  // R3 · C6: "Previously on…" before episode 2+, when the series has it on.
  if (ep.project_format === "series" && ep.number > 1 && ep.previously_on === 1) {
    result.plan = parseEpisodePlan(withPreviously(result.plan, ep.project_title, previousSummary || (previousPlan ? fallbackSummary(previousPlan) : "")));
  }
  const estimateCredits = planCredits(result.plan, deps.mediaBaseUrl);
  const at = (deps.now?.() ?? new Date()).toISOString();
  const saved = await d1
    .prepare(
      `UPDATE studio_episodes SET plan = ?, title = CASE WHEN title = '' THEN ? ELSE title END, status = 'planned', estimate_credits = ?, updated_at = ?
       WHERE id = ? AND user_id = ? AND status <> 'rendering'`,
    )
    .bind(JSON.stringify(result.plan), result.plan.title.slice(0, 120), estimateCredits, at, input.episodeId, input.userId)
    .run();
  if (!saved.meta.changes) throw new PlanRefused("This episode started rendering while it was being planned.", 409);
  const { brief: _brief, ...rest } = result;
  void _brief;
  return { ...rest, estimateCredits };
}

const jsonOf = (v: string | null | undefined): unknown => {
  try {
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
};

/** The project's bible (R3), or null. */
export async function loadBible(d1: D1Database, projectId: string, userId: string): Promise<SeriesBible | null> {
  const b = await d1
    .prepare("SELECT characters, world, plot_so_far, open_threads FROM studio_series_bible WHERE project_id = ? AND user_id = ?")
    .bind(projectId, userId)
    .first<{ characters: string; world: string; plot_so_far: string; open_threads: string }>();
  return b ? parseBible({ characters: jsonOf(b.characters), world: jsonOf(b.world), plotSoFar: b.plot_so_far, openThreads: jsonOf(b.open_threads) }) : null;
}

/** A long video's chapter plans in order (R7): those numbered below `below`, or all but `except`. */
export async function chapterPlans(d1: D1Database, userId: string, projectId: string, opts: { below?: number; except?: string }): Promise<EpisodePlan[]> {
  const { results } = await d1
    .prepare("SELECT id, number, plan FROM studio_episodes WHERE project_id = ? AND user_id = ? AND kind = 'chapter' ORDER BY number")
    .bind(projectId, userId)
    .all<{ id: string; number: number; plan: string }>();
  const plans: EpisodePlan[] = [];
  for (const r of results) {
    if ((opts.below !== undefined && r.number >= opts.below) || r.id === opts.except) continue;
    try {
      const p = parseEpisodePlan(JSON.parse(r.plan));
      if (p.beats.length) plans.push(p);
    } catch {
      // A chapter not planned yet.
    }
  }
  return plans;
}

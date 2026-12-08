/**
 * The planner (R1a · A3): brief → EpisodePlan.
 *
 * 1. lib/engine/brief.ts reads the user's own rules in code (timing, scene
 *    count, cut length, total length, narration angle) and numbers a
 *    script's lines.
 * 2. Pass 1 (Gemini 4 Hydrogen, thinking high) reasons about the brief and
 *    writes the story: cast, places, look, lines, beats. In Script mode it
 *    only stages the user's lines.
 * 3. Code fixes the story to the user's rules: beat count and timing, every
 *    spoken line once, in order, word for word.
 * 4. Pass 2 turns each beat into camera shots, sound, a first frame and
 *    overlays.
 * 5. Code fits the shots to the exact seconds and cut length, groups them
 *    into clips the model can render (within its min–max seconds; a user's
 *    part is never split across clips unless it is longer than the model
 *    allows), and writes each clip's prompt in its model's syntax.
 *
 * It never fails on a bad model reply: each pass is retried once, then a
 * plan is built from the brief alone (the same path runs with no model, in
 * mock mode, at $0).
 */
import type { Aspect, VideoModelId } from "@/lib/providers/types";
import { VIDEO_MODELS } from "@/lib/providers/catalog";
import { LlmError, type LlmClient, type LlmJsonRequest } from "@/lib/llm/gemini";
import { readBrief, speechSeconds, type Brief, type BriefMode, type ScriptLine } from "./brief";
import {
  parseEpisodePlan,
  PlanError,
  tierModel,
  type EngineTier,
  type EpisodePlan,
  type FrameSpec,
  type PlanBeat,
  type PlanCast,
  type PlanLine,
  type PlanNarration,
  type PlanOverlay,
  type PlanPlace,
} from "./plan";
import { allowedTypes, fallbackGraphic, motionFor, settleClipType, type ClipType } from "./clip-types";
import { composeVideoPrompt } from "./prompting";
import { BOLD_COLORS, TEMPLATE_THEMES, type BoldColor, type TemplateTheme } from "./templates";
import {
  LOOK_STYLES,
  MUSIC_MOODS,
  SHOTS_SCHEMA,
  STORY_SCHEMA,
  shotsSystem,
  shotsUser,
  storySystem,
  storyUser,
  type PlannerSettings,
} from "./planner-prompts";

export type PlanInput = {
  mode: BriefMode;
  text: string;
  /** The length picker's value; the user's own words override it. */
  targetSeconds: number;
  format: string;
  look: string;
  aspect: Aspect;
  language: string;
  tier: EngineTier;
  videoModel?: VideoModelId;
  captionStyle: string;
  /** What the clips are made of (R2a · D3): auto, ai_video, stills, graphics. */
  visuals?: string;
  previous?: string;
  /** R7: a long video's chapter rule; `previous` then holds the outline, the bible and the chapter before. */
  chapter?: string;
  /** R2b: a preset's recipe for the story and shots passes. */
  recipe?: string;
  /** R2b: a preset's music mood (wins over the planner's). */
  musicMood?: string;
  /** R2b: "none" plans a video with no voice at all (no narration, no lines). */
  voice?: "narrator" | "none";
  /** R3: characters the user picked from their library (the Cast pill), in order. Kept with their exact names and looks. */
  savedCast?: SavedCastInput[];
};

/** A saved character as the planner sees it (R3 · C3). `savedId` is its studio_cast id. */
export type SavedCastInput = { savedId: string; name: string; look: string };

export type PlanResult = {
  plan: EpisodePlan;
  brief: Brief;
  costUsd: number;
  /** True when the plan was built without the model (mock mode or two bad replies). */
  fallback: boolean;
  /** The model's reasoning (pass 1 analysis), kept for the lab and the Plan screen. */
  analysis?: unknown;
  warnings: string[];
};

// ------------------------------------------------------------------ internals
type Line = { id: string; kind: "dialogue" | "narration"; speaker?: string; text: string; delivery?: string };
type StoryBeat = {
  summary: string;
  seconds: number;
  placeId?: string;
  castIds: string[];
  lineIds: string[];
  onScreenText?: string;
  action?: string;
  /** The planner's pick (R2a · A4); code settles it against the format and the user's Visuals. */
  clipType?: string;
  stockQuery?: string;
  motion?: string;
  graphic?: { id: string; props: unknown };
};
type Story = {
  title: string;
  logline?: string;
  hook?: string;
  ending?: string;
  look: string;
  musicMood?: string;
  narration: PlanNarration;
  cast: PlanCast[];
  places: PlanPlace[];
  lines: Line[];
  beats: StoryBeat[];
  endCardText?: string;
  graphics?: { theme: TemplateTheme; color?: BoldColor };
  analysis?: unknown;
};
type ShotDraft = { seconds: number; framing: string; camera: string; action: string; lineIds: string[] };
type BeatDraft = { shots: ShotDraft[]; sound?: string; frame?: FrameSpec; overlays: PlanOverlay[]; sensitive: boolean; startsFrom?: string; endsOn?: string; sameMoment?: boolean };

/** Actions that should happen once: a clip that opens on one again likely repeats the previous clip. */
const ENTRANCE = /\b(enter(s|ing)?|walk(s|ing)? (in|into|through)|come(s)? in|step(s|ping)? (in|into|inside)|open(s|ing)? the door|arriv(es|ing)|burst(s|ing)? in)\b/i;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max = 1200) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const list = (v: unknown) => (Array.isArray(v) ? v : []);
const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_+|_+$/g, "").slice(0, 24) || "x";

function uniqueId(base: string, used: Set<string>): string {
  let id = base;
  for (let i = 2; used.has(id); i++) id = `${base}_${i}`;
  used.add(id);
  return id;
}

/**
 * Whole numbers summing to `total`, shared by weight, each at least its min
 * (pure; tested). Items whose share falls below their min are held at the
 * min and the rest is shared again, so mins don't skew the others.
 */
export function apportion(total: number, weights: number[], mins: number[]): number[] {
  const n = weights.length;
  if (!n) return [];
  let floor = mins.map((m) => Math.max(0, Math.floor(m)));
  const minSum = floor.reduce((a, b) => a + b, 0);
  if (minSum > total) floor = floor.map((m) => Math.floor((m * total) / minSum));
  const w = weights.map((x) => (x > 0 ? x : 1));
  const fixed = new Set<number>();
  let ideal: number[] = [];
  for (;;) {
    const left = total - [...fixed].reduce((a, i) => a + floor[i], 0);
    const wSum = w.reduce((a, x, i) => (fixed.has(i) ? a : a + x), 0);
    ideal = w.map((x, i) => (fixed.has(i) ? floor[i] : (left * x) / wSum));
    const low = ideal.findIndex((v, i) => !fixed.has(i) && v < floor[i]);
    if (low < 0) break;
    fixed.add(low);
  }
  const out = ideal.map((v) => Math.floor(v));
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = ideal.map((v, i) => ({ i, r: v - Math.floor(v) })).filter((x) => !fixed.has(x.i)).sort((a, b) => b.r - a.r || a.i - b.i);
  for (let k = 0; left > 0 && order.length; k = (k + 1) % order.length, left--) out[order[k].i]++;
  return out;
}

// ------------------------------------------------------------------ pass 1 reader
function resolveSpeaker(name: string | undefined, cast: PlanCast[]): string | undefined {
  if (!name) return undefined;
  const n = name.trim().toLowerCase();
  return cast.find((c) => c.id.toLowerCase() === n || c.name.toLowerCase() === n)?.id ?? cast.find((c) => c.name.toLowerCase().split(/\s+/)[0] === n)?.id;
}

function scriptSpoken(brief: Brief): ScriptLine[] {
  return (brief.script?.lines ?? []).filter((l) => l.kind !== "action");
}

function readStory(raw: unknown, brief: Brief, s: PlannerSettings): Story {
  if (!isObj(raw)) throw new PlanError("story: not an object");
  const used = new Set<string>();
  const castIdMap = new Map<string, string>();
  const cast: PlanCast[] = list(raw.cast).filter(isObj).filter((c) => str(c.name) || str(c.id)).slice(0, 24).map((c) => {
    const id = uniqueId(slug(str(c.id) || str(c.name)), used);
    castIdMap.set(str(c.id).toLowerCase(), id);
    return { id, name: str(c.name, 80) || str(c.id, 80), look: str(c.look, 600), ...(str(c.voice) ? { voice: str(c.voice, 300) } : {}) };
  });
  const mapCast = (id: string) => castIdMap.get(id.toLowerCase()) ?? resolveSpeaker(id, cast);
  const placeUsed = new Set<string>();
  const placeIdMap = new Map<string, string>();
  const places: PlanPlace[] = list(raw.places).filter(isObj).filter((p) => str(p.id) || str(p.look)).slice(0, 12).map((p, i) => {
    const id = uniqueId(slug(str(p.id) || `place_${i + 1}`), placeUsed);
    placeIdMap.set(str(p.id).toLowerCase(), id);
    return { id, look: str(p.look, 600) };
  });

  // Lines: the script's own (word for word) in Script mode, else the model's.
  const lineIdMap = new Map<string, string>();
  let lines: Line[];
  if (brief.mode === "script") {
    lines = scriptSpoken(brief).map((l) => {
      let speaker: string | undefined;
      if (l.kind === "dialogue") {
        speaker = resolveSpeaker(l.speaker, cast);
        if (!speaker && l.speaker) {
          const id = uniqueId(slug(l.speaker), used);
          cast.push({ id, name: l.speaker, look: "" });
          speaker = id;
        }
      }
      lineIdMap.set(l.id.toLowerCase(), l.id);
      return { id: l.id, kind: l.kind as Line["kind"], ...(speaker ? { speaker } : l.kind === "dialogue" ? { speaker: "Someone" } : {}), text: l.text, ...(l.delivery ? { delivery: l.delivery } : {}) };
    });
  } else {
    const lineUsed = new Set<string>();
    lines = list(raw.lines).filter(isObj).filter((l) => str(l.text)).map((l) => {
      const kind = l.kind === "narration" ? "narration" : "dialogue";
      const id = uniqueId(/^L\d+$/i.test(str(l.id)) ? str(l.id).toUpperCase() : `L${lineUsed.size + 1}`, lineUsed);
      lineIdMap.set(str(l.id).toLowerCase(), id);
      const speaker = kind === "dialogue" ? mapCast(str(l.speaker)) ?? (str(l.speaker, 80) || "Someone") : undefined;
      return { id, kind, ...(speaker ? { speaker } : {}), text: str(l.text, 600), ...(str(l.delivery) ? { delivery: str(l.delivery, 120) } : {}) };
    });
  }

  const beats: StoryBeat[] = list(raw.beats).filter(isObj).slice(0, 400).map((b) => ({
    summary: str(b.summary, 900),
    seconds: Math.max(1, Math.round(Number(b.seconds) || 10)),
    ...(placeIdMap.get(str(b.placeId).toLowerCase()) ? { placeId: placeIdMap.get(str(b.placeId).toLowerCase()) } : {}),
    castIds: list(b.castIds).map((x) => mapCast(String(x))).filter((x): x is string => Boolean(x)),
    lineIds: list(b.lineIds).map((x) => lineIdMap.get(String(x).toLowerCase())).filter((x): x is string => Boolean(x)),
    ...(str(b.onScreenText) ? { onScreenText: str(b.onScreenText, 300) } : {}),
    ...(str(b.clipType) ? { clipType: str(b.clipType, 20) } : {}),
    ...(str(b.stockQuery) ? { stockQuery: str(b.stockQuery, 100) } : {}),
    ...(str(b.motion) ? { motion: str(b.motion, 20) } : {}),
    ...(isObj(b.graphic) && typeof b.graphic.id === "string" ? { graphic: { id: b.graphic.id, props: b.graphic.props } } : {}),
  }));
  if (!beats.length) throw new PlanError("story: no beats");
  if (brief.mode === "idea" && !lines.length && beats.every((b) => !b.summary)) throw new PlanError("story: empty");

  const n = isObj(raw.narration) ? raw.narration : {};
  const modelNarration: PlanNarration = {
    voice: n.voice === "narrator" || lines.some((l) => l.kind === "narration") ? "narrator" : "none",
    ...(n.person === "first" || n.person === "second" || n.person === "third" ? { person: n.person } : {}),
    ...(n.pronoun === "he" || n.pronoun === "she" || n.pronoun === "they" ? { pronoun: n.pronoun } : {}),
    ...(str(n.voiceStyle) ? { voiceStyle: str(n.voiceStyle, 300) } : {}),
    ...(mapCast(str(n.castId)) ? { castId: mapCast(str(n.castId)) } : {}),
  };
  const a = isObj(raw.analysis) ? raw.analysis : undefined;
  const mood = matchMood(str(raw.musicMood));
  const theme = TEMPLATE_THEMES.find((t) => t === str(raw.graphicsTheme));
  const color = str(raw.graphicsColor) in BOLD_COLORS ? (str(raw.graphicsColor) as BoldColor) : undefined;
  return {
    title: str(raw.title, 120),
    ...(str(raw.logline) ? { logline: str(raw.logline, 500) } : {}),
    ...(a && str(a.hook) ? { hook: str(a.hook, 400) } : {}),
    ...(a && str(a.payoff) ? { ending: str(a.payoff, 400) } : {}),
    look: LOOK_STYLES[s.look] ?? (str(raw.look, 400) || LOOK_STYLES.cinematic),
    ...(mood ? { musicMood: mood } : {}),
    narration: mergeNarration(brief, modelNarration),
    cast,
    places,
    lines,
    beats,
    ...(str(raw.endCardText) ? { endCardText: str(raw.endCardText, 200) } : {}),
    ...(theme ? { graphics: { theme, ...(theme === "bold" ? { color: color ?? "blue" } : {}) } } : {}),
    ...(a ? { analysis: a } : {}),
  };
}

/** The user's narration rule wins; the model fills in the voice. */
function mergeNarration(brief: Brief, model: PlanNarration): PlanNarration {
  const u = brief.narration;
  if (!u) return model;
  if (u.voice === "none") return { voice: "none" };
  return {
    voice: "narrator",
    ...(u.person ?? model.person ? { person: u.person ?? model.person } : {}),
    ...(u.pronoun ?? (u.person ? undefined : model.pronoun) ? { pronoun: u.pronoun ?? model.pronoun } : {}),
    ...(model.voiceStyle ? { voiceStyle: model.voiceStyle } : {}),
    ...((u.person ?? model.person) === "first" && model.castId ? { castId: model.castId } : {}),
  };
}

// ------------------------------------------------------------------ story fixes (code)
/** Story beats match the user's parts or scene count, and carry every spoken line once, in order. */
function fixStoryBeats(story: Story, brief: Brief): StoryBeat[] {
  let beats = story.beats.map((b) => ({ ...b, lineIds: [...b.lineIds] }));
  const script = brief.script;
  const structured = script && script.scenes.length > 1 && script.scenes.some((sc) => sc.heading || sc.from !== undefined);
  const spoken = new Set(story.lines.map((l) => l.id));
  if (structured && script) {
    // The script's own scenes are the beats; the model's summaries are kept by position.
    beats = script.scenes.map((sc, i) => {
      const action = sc.lineIds.map((id) => script.lines.find((l) => l.id === id)).filter((l) => l?.kind === "action").map((l) => l!.text).join(" ");
      const m = story.beats[i];
      return {
        summary: m?.summary || action || sc.heading || "",
        seconds: m?.seconds ?? 10,
        ...(m?.placeId ? { placeId: m.placeId } : {}),
        castIds: m?.castIds ?? [],
        lineIds: sc.lineIds.filter((id) => spoken.has(id)),
        ...(m?.onScreenText ? { onScreenText: m.onScreenText } : {}),
        ...(action ? { action } : {}),
        ...(m?.clipType ? { clipType: m.clipType } : {}),
        ...(m?.stockQuery ? { stockQuery: m.stockQuery } : {}),
        ...(m?.motion ? { motion: m.motion } : {}),
        ...(m?.graphic ? { graphic: m.graphic } : {}),
      };
    });
  } else {
    const want = brief.sections.length || brief.sceneCount || 0;
    if (want) {
      while (beats.length > want) {
        let k = 0;
        for (let i = 1; i < beats.length - 1; i++) if (beats[i].seconds + beats[i + 1].seconds < beats[k].seconds + beats[k + 1].seconds) k = i;
        const [a, b] = [beats[k], beats[k + 1]];
        beats.splice(k, 2, { ...a, summary: `${a.summary} ${b.summary}`.trim(), seconds: a.seconds + b.seconds, castIds: [...new Set([...a.castIds, ...b.castIds])], lineIds: [...a.lineIds, ...b.lineIds], ...(a.onScreenText || b.onScreenText ? { onScreenText: [a.onScreenText, b.onScreenText].filter(Boolean).join(" ") } : {}) });
      }
      while (beats.length < want) {
        let k = 0;
        for (let i = 1; i < beats.length; i++) if (beats[i].seconds > beats[k].seconds) k = i;
        const b = beats[k];
        const half = Math.ceil(b.lineIds.length / 2);
        const section = brief.sections[k + 1]?.text;
        beats.splice(k, 1, { ...b, seconds: Math.ceil(b.seconds / 2), lineIds: b.lineIds.slice(0, half) }, { ...b, summary: section || b.summary, seconds: Math.floor(b.seconds / 2) || 1, lineIds: b.lineIds.slice(half) });
      }
      // A timed part's own words always describe its beat.
      brief.sections.forEach((sec, i) => {
        if (sec.text && beats[i] && !beats[i].summary) beats[i].summary = sec.text;
      });
    }
  }
  // Every spoken line exactly once, in order: a line keeps the model's beat
  // unless that breaks the order; a missing line joins its previous line's beat.
  const where = new Map<string, number>();
  beats.forEach((b, i) => b.lineIds.forEach((id) => (where.has(id) ? null : where.set(id, i))));
  let current = 0;
  const assigned = beats.map(() => [] as string[]);
  for (const line of story.lines) {
    const at = where.get(line.id);
    current = at === undefined ? current : Math.max(current, at);
    assigned[current].push(line.id);
  }
  return beats.map((b, i) => ({ ...b, lineIds: assigned[i] }));
}

function lineNeed(story: Story, ids: string[]): number {
  let need = 0;
  for (const id of ids) {
    const l = story.lines.find((x) => x.id === id);
    if (l) need += speechSeconds(l.text, l.kind) + (l.kind === "dialogue" ? 0.4 : 0);
  }
  return need;
}

/** Seconds per story beat: the user's timing exactly, else the model's shares fitted to the length. */
function storySeconds(story: Story, beats: StoryBeat[], brief: Brief): number[] {
  if (brief.sections.length && beats.length === brief.sections.length) {
    const ends = brief.sections.map((s) => Math.round(s.to));
    return ends.map((e, i) => Math.max(1, e - (i ? ends[i - 1] : 0)));
  }
  const script = brief.script;
  if (script && beats.length === script.scenes.length && script.scenes.every((sc) => sc.from !== undefined)) {
    return script.scenes.map((sc) => Math.max(1, Math.round(sc.to! - sc.from!)));
  }
  const needs = beats.map((b) => Math.ceil(lineNeed(story, b.lineIds.filter((id) => story.lines.find((l) => l.id === id)?.kind === "dialogue")) + (b.lineIds.length ? 1.5 : 0)));
  const mins = needs.map((n) => Math.max(2, n));
  const weights = beats.map((b) => Math.max(b.seconds, 1));
  // With a cut length, beats are whole multiples of it, so every cut lands on time.
  const cut = brief.cutSeconds;
  if (cut && Number.isInteger(cut) && brief.targetSeconds % cut === 0 && brief.targetSeconds / cut >= beats.length) {
    return apportion(brief.targetSeconds / cut, weights, mins.map((m) => Math.ceil(m / cut))).map((u) => u * cut);
  }
  return apportion(brief.targetSeconds, weights, mins);
}

// ------------------------------------------------------------------ pass 2 reader
function readShots(raw: unknown, count: number): BeatDraft[] {
  if (!isObj(raw) || !Array.isArray(raw.beats)) throw new PlanError("shots: no beats list");
  const out: (BeatDraft | undefined)[] = new Array(count).fill(undefined);
  raw.beats.filter(isObj).forEach((b, pos) => {
    const idx = Number.isInteger(b.index) && (b.index as number) >= 0 && (b.index as number) < count ? (b.index as number) : pos;
    if (idx >= count || out[idx]) return;
    const shots = list(b.shots).filter(isObj).filter((sh) => str(sh.action)).map((sh) => ({
      seconds: Math.max(0.5, Number(sh.seconds) || 3),
      framing: str(sh.framing, 120),
      camera: str(sh.camera, 200),
      action: str(sh.action, 700),
      lineIds: list(sh.lineIds).map(String),
    }));
    const f = isObj(b.frame) ? b.frame : null;
    const frame: FrameSpec | undefined = f && str(f.scene)
      ? {
          scene: str(f.scene, 900),
          subjects: list(f.subjects).filter(isObj).filter((x) => str(x.description)).slice(0, 4).map((x) => ({
            description: str(x.description, 500),
            ...(str(x.castId) ? { castId: str(x.castId, 40) } : {}),
            ...(str(x.pose) ? { pose: str(x.pose, 200) } : {}),
            ...(str(x.expression) ? { expression: str(x.expression, 120) } : {}),
            ...(str(x.position) ? { position: str(x.position, 120) } : {}),
          })),
          ...Object.fromEntries((["lighting", "palette", "mood", "background", "composition"] as const).flatMap((k) => (str(f[k]) ? [[k, str(f[k], 400)]] : []))),
          ...(isObj(f.camera) ? { camera: Object.fromEntries((["angle", "lens", "focus"] as const).flatMap((k) => (str((f.camera as Obj)[k]) ? [[k, str((f.camera as Obj)[k], 120)]] : []))) } : {}),
        }
      : undefined;
    const kinds: PlanOverlay["kind"][] = ["phone", "chat", "counter", "title", "lower_third", "caption_card"];
    out[idx] = {
      shots,
      ...(str(b.sound) ? { sound: str(b.sound, 400) } : {}),
      ...(frame ? { frame } : {}),
      overlays: list(b.overlays).filter(isObj).filter((o) => str(o.text) && kinds.includes(o.kind as PlanOverlay["kind"])).map((o) => ({
        kind: o.kind as PlanOverlay["kind"],
        text: str(o.text, 300),
        at: Math.max(0, Number(o.at) || 0),
        until: Math.max(0, Number(o.until) || 0),
      })),
      sensitive: b.sensitive === true,
      ...(str(b.startsFrom) ? { startsFrom: str(b.startsFrom, 500) } : {}),
      ...(str(b.endsOn) ? { endsOn: str(b.endsOn, 500) } : {}),
      ...(b.sameMoment === true ? { sameMoment: true } : {}),
    };
  });
  if (out.filter(Boolean).length < Math.ceil(count / 2)) throw new PlanError("shots: most beats missing");
  return out.map((d) => d ?? { shots: [], overlays: [], sensitive: false });
}

// ------------------------------------------------------------------ shots and clips (code)
type Shot = { scene: number; sceneAt: number; seconds: number; framing: string; camera: string; action: string; lineIds: string[] };

/** One scene's shots with whole seconds summing to `seconds`, at the user's cut length if given. */
function fitShots(draft: BeatDraft, beat: StoryBeat, seconds: number, cut: number | null, dialogueIds: string[]): Omit<Shot, "scene" | "sceneAt">[] {
  let shots: ShotDraft[] = draft.shots.length ? draft.shots.map((s) => ({ ...s, lineIds: [...s.lineIds] })) : [{ seconds, framing: "medium wide shot", camera: "slow push-in", action: beat.action || beat.summary || "The scene unfolds.", lineIds: [] }];
  const want = cut ? Math.max(1, Math.round(seconds / cut)) : Math.min(shots.length, seconds);
  while (shots.length > want) {
    let k = 0;
    for (let i = 1; i < shots.length - 1; i++) if (shots[i].seconds + shots[i + 1].seconds < shots[k].seconds + shots[k + 1].seconds) k = i;
    const [a, b] = [shots[k], shots[k + 1]];
    shots.splice(k, 2, { ...a, seconds: a.seconds + b.seconds, action: `${a.action.replace(/[.\s]+$/, "")}, then ${b.action.replace(/^./, (c) => c.toLowerCase())}`, lineIds: [...a.lineIds, ...b.lineIds] });
  }
  const closer = ["close-up", "medium shot", "over-the-shoulder", "wide shot", "low-angle shot", "insert close-up"];
  while (shots.length < want) {
    let k = 0;
    for (let i = 1; i < shots.length; i++) if (shots[i].seconds > shots[k].seconds) k = i;
    const s = shots[k];
    shots.splice(k, 1, { ...s, seconds: s.seconds / 2 }, { ...s, seconds: s.seconds / 2, framing: closer[(k + shots.length) % closer.length], camera: "locked-off", action: `${s.action.replace(/[.\s]+$/, "")}, seen from a new angle`, lineIds: [] });
  }
  const lengths = cut ? apportion(seconds, shots.map(() => 1), shots.map(() => 1)) : apportion(seconds, shots.map((s) => s.seconds), shots.map(() => Math.min(2, Math.floor(seconds / shots.length))));
  shots = shots.map((s, i) => ({ ...s, seconds: lengths[i] })).filter((s) => s.seconds > 0);
  // Dialogue: each of the scene's lines once, in order, in the model's shot when it kept the order.
  const where = new Map<string, number>();
  shots.forEach((s, i) => s.lineIds.forEach((id) => (where.has(id) ? null : where.set(id, i))));
  let current = 0;
  const assigned = shots.map(() => [] as string[]);
  for (const id of dialogueIds) {
    const at = where.get(id);
    current = at === undefined ? current : Math.max(current, at);
    assigned[current].push(id);
  }
  return shots.map((s, i) => ({ seconds: s.seconds, framing: s.framing, camera: s.camera, action: s.action, lineIds: assigned[i] }));
}

/** Clips the model can render: a scene stays whole when it fits, long ones split near 15 s, short ones join a neighbour. */
function groupClips(scenes: Shot[][], min: number, max: number, warnings: string[]): Shot[][] {
  const cap = Math.min(max, 15);
  let clips: Shot[][] = [];
  for (const shots of scenes) {
    // A single shot longer than the model allows is split into continuing pieces.
    const pieces: Shot[] = [];
    for (const s of shots) {
      if (s.seconds <= max) {
        pieces.push(s);
        continue;
      }
      const k = Math.ceil(s.seconds / cap);
      let at = s.sceneAt;
      apportion(s.seconds, new Array(k).fill(1), new Array(k).fill(1)).forEach((len, j) => {
        pieces.push({ ...s, sceneAt: at, seconds: len, lineIds: j === 0 ? s.lineIds : [], action: j === 0 ? s.action : `${s.action.replace(/[.\s]+$/, "")} (continues)` });
        at += len;
      });
    }
    const total = pieces.reduce((a, s) => a + s.seconds, 0);
    if (total <= max) {
      clips.push(pieces);
      continue;
    }
    const k = Math.ceil(total / cap);
    const goal = total / k;
    let cur: Shot[] = [];
    let curLen = 0;
    let done = 0;
    let made = 0;
    for (const p of pieces) {
      if (cur.length && (curLen + p.seconds > max || (done + curLen >= goal * (made + 1) - p.seconds / 2 && curLen >= min))) {
        clips.push(cur);
        made++;
        done += curLen;
        cur = [];
        curLen = 0;
      }
      cur.push(p);
      curLen += p.seconds;
    }
    if (cur.length) clips.push(cur);
  }
  // Too-short clips join a neighbour (their cut then happens inside the clip).
  const len = (c: Shot[]) => c.reduce((a, s) => a + s.seconds, 0);
  for (let changed = true; changed; ) {
    changed = false;
    for (let i = 0; i < clips.length; i++) {
      if (len(clips[i]) >= min) continue;
      const next = clips[i + 1];
      const prev = clips[i - 1];
      const nextOk = next && len(clips[i]) + len(next) <= max;
      const prevOk = prev && len(clips[i]) + len(prev) <= max;
      if (nextOk && (!prevOk || len(next) <= len(prev))) clips.splice(i, 2, [...clips[i], ...next]);
      else if (prevOk) clips.splice(i - 1, 2, [...prev, ...clips[i]]);
      else continue;
      changed = true;
      break;
    }
  }
  clips = clips.map((c) => {
    const l = len(c);
    if (l >= min) return c;
    warnings.push(`A ${l} s part was lengthened to ${min} s, the shortest clip the model makes.`);
    const last = c[c.length - 1];
    return [...c.slice(0, -1), { ...last, seconds: last.seconds + (min - l) }];
  });
  return clips;
}

// ------------------------------------------------------------------ fallback (no model)
/** The idea without the user's production directions (cuts, length, narration), for model-free plans. */
export function stripDirections(text: string): string {
  return text
    .replace(/[,;]?\s*\b(?:with\s+)?(?:quick\s+|fast\s+|hard\s+)?\d{1,2}(?:\.\d)?\s*-?\s*(?:s|secs?|seconds?)\s+(?:cuts?|shots|clips)\b/gi, "")
    .replace(/[,;]?\s*\bcut\s+every\s+[^,.;]*/gi, "")
    .replace(/[,;]?\s*\b(?:in|with)\s+(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:scenes?|parts?|clips?)\b/gi, "")
    .replace(/[,;]?\s*\b(?:narrated|told|narrate\s+it|written)\s+(?:in|as|with|from)\s+[^,.;]*/gi, "")
    .replace(/[,;]?\s*\b(?:first|second|third)[- ]person(?:\s+narration)?\b/gi, "")
    .replace(/[,;]?\s*\b(?:a\s+)?\d{1,4}\s*-?\s*(?:s|secs?|seconds?|mins?|minutes?)\s+(?:long\s+)?(?=video|film|clip|reel|short)/gi, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;!?])/g, "$1")
    .trim();
}

function fallbackStory(brief: Brief, s: PlannerSettings): Story {
  const look = LOOK_STYLES[s.look] ?? LOOK_STYLES.cinematic;
  const narration: PlanNarration = brief.narration ? mergeNarration(brief, { voice: "none" }) : { voice: scriptSpoken(brief).some((l) => l.kind === "narration") ? "narrator" : "none" };
  if (brief.mode === "script" && brief.script) {
    const raw = { cast: [] as Obj[], places: [], beats: brief.script.scenes.map((sc) => ({ summary: "", seconds: 10, castIds: [], lineIds: sc.lineIds })) };
    const story = readStory({ ...raw, title: "", look }, brief, s);
    return { ...story, narration };
  }
  const k = brief.sections.length || brief.sceneCount || Math.max(1, Math.round(brief.targetSeconds / 10));
  const idea = stripDirections(brief.text).slice(0, 500) || brief.text.slice(0, 500);
  const beats = Array.from({ length: k }, (_, i) => ({
    summary: brief.sections[i]?.text || (k > 1 ? `${idea} (part ${i + 1} of ${k})` : idea),
    seconds: Math.max(1, Math.round(brief.targetSeconds / k)),
    castIds: [],
    lineIds: [],
  }));
  return { title: brief.text.split(/[.!?\n]/)[0].slice(0, 60), look, narration, cast: [], places: [], lines: [], beats };
}

// ------------------------------------------------------------------ model calls
async function askJson<T>(llm: LlmClient, req: LlmJsonRequest, read: (raw: unknown) => T, warnings: string[], cost: { usd: number }): Promise<T | null> {
  let note = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await llm.json(note ? { ...req, user: `${req.user}\n\n${note}` } : req);
      cost.usd += res.costUsd;
      return read(res.value);
    } catch (err) {
      const kind = err instanceof LlmError || (err as { name?: string })?.name === "LlmError" ? (err as LlmError).kind : null;
      if (kind === "config" || kind === "http" || kind === "blocked") {
        warnings.push(kind === "blocked" ? "The planner wouldn't write this brief; a basic plan was made instead." : `Planner unavailable (${String((err as Error).message).slice(0, 120)}); a basic plan was made instead.`);
        return null;
      }
      const msg = err instanceof Error ? err.message : String(err);
      note = `Your previous reply could not be used (${msg.slice(0, 200)}). Reply again with complete JSON that matches the schema.`;
    }
  }
  warnings.push(`The planner's ${req.task} reply was unusable twice; a simpler version was used.`);
  return null;
}

export function plannerSettings(input: PlanInput): PlannerSettings {
  const model = tierModel({ tier: input.tier, videoModel: input.videoModel });
  const spec = VIDEO_MODELS[model.id];
  return {
    format: input.format,
    look: input.look,
    aspect: input.aspect,
    language: input.language,
    tier: input.tier,
    model: model.id,
    modelMin: spec.minSeconds,
    modelMax: spec.maxSeconds,
    captionStyle: input.captionStyle,
    visuals: input.visuals ?? "auto",
    ...(input.previous ? { previous: input.previous } : {}),
    ...(input.chapter ? { chapter: input.chapter } : {}),
    ...(input.recipe ? { recipe: input.recipe } : {}),
    ...(input.savedCast?.length ? { savedCast: input.savedCast.map((c) => ({ name: c.name, look: c.look })) } : {}),
  };
}

/**
 * Saved characters in the story (R3 · C3): each keeps its exact name and
 * look and carries its `savedId`. One the story already has (by name or
 * first name) is that cast member; one it left out is added and joins the
 * scenes with nobody in them (or the first scene when every scene has
 * someone), so a picked character is always on screen.
 */
function withSavedCast(story: Story, saved: SavedCastInput[]): Story {
  if (!saved.length) return story;
  const cast = story.cast.map((c) => ({ ...c }));
  const used = new Set(cast.map((c) => c.id));
  for (const s of saved) {
    const first = s.name.trim().split(/\s+/)[0] ?? "";
    const id = resolveSpeaker(s.name, cast) ?? resolveSpeaker(first, cast);
    const hit = id ? cast.find((c) => c.id === id && !c.savedId) : undefined;
    if (hit) {
      hit.name = s.name;
      if (s.look.trim()) hit.look = s.look;
      hit.savedId = s.savedId;
      continue;
    }
    const newId = uniqueId(slug(s.name), used);
    cast.push({ id: newId, name: s.name, look: s.look, savedId: s.savedId });
  }
  const inBeats = new Set(story.beats.flatMap((b) => b.castIds));
  const missing = cast.filter((c) => c.savedId && !inBeats.has(c.id)).map((c) => c.id);
  if (!missing.length || !story.beats.length) return { ...story, cast };
  const empty = story.beats.some((b) => !b.castIds.length);
  const beats = story.beats.map((b, i) => (empty ? !b.castIds.length : i === 0) ? { ...b, castIds: [...b.castIds, ...missing] } : b);
  return { ...story, cast, beats };
}

// ------------------------------------------------------------------ assemble
/** A mood from the model's words: exact, else the first listed mood it names ("dark suspense score" → Suspense). */
export function matchMood(text: string): (typeof MUSIC_MOODS)[number] | undefined {
  const t = text.trim().toLowerCase();
  if (!t) return undefined;
  return MUSIC_MOODS.find((m) => m.toLowerCase() === t) ?? MUSIC_MOODS.find((m) => t.includes(m.toLowerCase()));
}

/** The mood when the planner gave none (or none we know), by format. */
export function defaultMood(format: string): (typeof MUSIC_MOODS)[number] {
  if (format === "explainer") return "Inspirational";
  if (format === "motion") return "Action";
  return format === "drama" ? "Dramatic" : "Cinematic";
}

/** Music switch from the Create box: off drops the mood; on makes sure there is one. */
export function settleMusic<P extends { format: string; musicMood?: string }>(plan: P, on: boolean): P {
  if (!on) {
    const { musicMood: _drop, ...rest } = plan;
    void _drop;
    return rest as P;
  }
  return plan.musicMood?.trim() ? plan : { ...plan, musicMood: defaultMood(plan.format) };
}

/** A video with no voice (a preset's "none"): narration and lines go; the words on screen carry it. */
export function silent<P extends { narration?: EpisodePlan["narration"]; beats: PlanBeat[] }>(plan: P): P {
  return {
    ...plan,
    narration: { voice: "none" },
    beats: plan.beats.map((b) => {
      const { narration: _n, ...rest } = b;
      void _n;
      return { ...rest, dialogue: [] };
    }),
  };
}

export async function planEpisode(input: PlanInput, llm: LlmClient | null): Promise<PlanResult> {
  const brief = readBrief({ mode: input.mode, text: input.text, pickerSeconds: input.targetSeconds });
  if (!brief.text) throw new PlanError(input.mode === "script" ? "The script is empty." : "The idea is empty.");
  const s = plannerSettings(input);
  const warnings: string[] = [];
  const cost = { usd: 0 };

  let story: Story | null = null;
  if (llm) {
    story = await askJson(
      llm,
      { task: "story", system: storySystem(brief, s), user: storyUser(brief, brief.script), schema: STORY_SCHEMA, temperature: input.mode === "script" ? 0.5 : 0.9, thinking: "high" },
      (raw) => readStory(raw, brief, s),
      warnings,
      cost,
    );
  }
  const fallback = !story;
  if (!story) story = fallbackStory(brief, s);
  story = withSavedCast(story, input.savedCast ?? []);
  const beats = fixStoryBeats(story, brief);
  const seconds = storySeconds(story, beats, brief);
  // Each scene's clip type: the planner's pick, settled against the format, the user's Visuals and who speaks.
  const spokenIn = (b: StoryBeat) => b.lineIds.some((id) => story!.lines.find((l) => l.id === id)?.kind === "dialogue");
  const types: ClipType[] = beats.map((b, i) => settleClipType(b.clipType, { format: input.format, visuals: s.visuals, index: i, hasDialogue: spokenIn(b), hasCast: b.castIds.length > 0 }));

  let drafts: BeatDraft[] | null = null;
  if (llm && !fallback) {
    const storyForShots = {
      look: story.look,
      cast: story.cast,
      places: story.places,
      lines: story.lines,
      beats: beats.map((b, i) => ({ index: i, clipType: types[i], seconds: seconds[i], summary: b.summary, placeId: b.placeId, castIds: b.castIds, lineIds: b.lineIds, onScreenText: b.onScreenText })),
    };
    drafts = await askJson(
      llm,
      { task: "shots", system: shotsSystem(brief, s, story.look), user: shotsUser(storyForShots, seconds), schema: SHOTS_SCHEMA, temperature: 0.7, thinking: "high" },
      (raw) => readShots(raw, beats.length),
      warnings,
      cost,
    );
  }
  if (!drafts) drafts = beats.map(() => ({ shots: [], overlays: [], sensitive: false }));

  // Scenes → shots with exact seconds → clips.
  const lineById = new Map(story.lines.map((l) => [l.id, l]));
  const sceneShots: Shot[][] = beats.map((b, i) => {
    const dialogueIds = b.lineIds.filter((id) => lineById.get(id)?.kind === "dialogue");
    let at = 0;
    return fitShots(drafts![i], b, seconds[i], brief.cutSeconds, dialogueIds).map((sh) => {
      const shot = { ...sh, scene: i, sceneAt: at };
      at += sh.seconds;
      return shot;
    });
  });
  // AI video scenes next to each other are grouped into clips the model can make; every other scene is its own clip.
  const units: { type: ClipType; shots: Shot[] }[] = [];
  let run: Shot[][] = [];
  const stillOk = allowedTypes(input.format, s.visuals).includes("still");
  const flush = () => {
    if (!run.length) return;
    const runSeconds = run.flat().reduce((a, sh) => a + sh.seconds, 0);
    // Too short for the video model with nobody speaking: a still says it as well.
    if (runSeconds < s.modelMin && stillOk && run.every((sc) => sc.every((sh) => !sh.lineIds.length))) {
      for (const sc of run) units.push({ type: "still", shots: [{ ...sc[0], seconds: sc.reduce((a, sh) => a + sh.seconds, 0) }] });
    } else {
      for (const c of groupClips(run, s.modelMin, s.modelMax, warnings)) units.push({ type: "ai_video", shots: c });
    }
    run = [];
  };
  sceneShots.forEach((shots, i) => {
    if (types[i] === "ai_video") {
      run.push(shots);
      return;
    }
    flush();
    // A long still or stock scene is cut into pieces of about 8 s, so the picture keeps changing.
    const total = shots.reduce((a, sh) => a + sh.seconds, 0);
    const parts = types[i] !== "graphic" && total > 12 ? Math.ceil(total / 8) : 1;
    let at = 0;
    for (const len of apportion(total, new Array(parts).fill(1), new Array(parts).fill(1))) {
      units.push({ type: types[i], shots: [{ ...shots[0], sceneAt: at, seconds: len, lineIds: [] }] });
      at += len;
    }
  });
  flush();
  const clips = units.map((u) => u.shots);
  const clipsOfScene = beats.map((_, i) => clips.map((c, k) => (c.some((sh) => sh.scene === i) ? k : -1)).filter((k) => k >= 0));
  const model = VIDEO_MODELS[s.model];
  const mode = model.modes.includes("text") ? "text" : "frame";

  const planBase: Omit<EpisodePlan, "beats"> = {
    version: 1,
    title: story.title || brief.text.split(/[.!?\n]/)[0].slice(0, 60),
    format: input.format,
    look: story.look,
    aspect: input.aspect,
    language: input.language,
    targetSeconds: Math.max(5, sceneShots.flat().reduce((a, sh) => a + sh.seconds, 0)),
    tier: input.tier,
    ...(input.videoModel ? { videoModel: input.videoModel } : {}),
    captionStyle: input.captionStyle,
    ...(matchMood(input.musicMood ?? "") ? { musicMood: matchMood(input.musicMood ?? "") } : story.musicMood ? { musicMood: story.musicMood } : {}),
    ...(story.endCardText ? { endCard: { text: story.endCardText } } : {}),
    narration: story.narration,
    ...(story.graphics ? { graphics: story.graphics } : {}),
    ...(story.logline || story.hook || story.ending ? { story: { ...(story.logline ? { logline: story.logline } : {}), ...(story.hook ? { hook: story.hook } : {}), ...(story.ending ? { ending: story.ending } : {}) } } : {}),
    cast: story.cast,
    places: story.places,
  };

  const castIds = new Set(story.cast.map((c) => c.id));
  /** A still, stock or graphic clip: no shots or dialogue; narration and overlays as for any clip. */
  const otherBeat = (k: number, type: Exclude<ClipType, "ai_video">, clip: Shot[], scenesIn: number[], narration: string[], overlays: PlanOverlay[], frame: FrameSpec | undefined): PlanBeat => {
    const scene = beats[clip[0].scene];
    const seconds = clip.reduce((a, sh) => a + sh.seconds, 0);
    const summary = [...new Set(scenesIn.map((i) => beats[i].summary).filter(Boolean))].join(" / ").slice(0, 900);
    const base = { id: `b${k + 1}`, seconds, prompt: summary, summary, dialogue: [], ...(narration.length ? { narration: narration.join(" ") } : {}), ...(scene.placeId ? { placeId: scene.placeId } : {}) };
    if (type === "still") {
      return { ...base, source: "still", motion: motionFor(scene.motion, k), castIds: scene.castIds.filter((id) => castIds.has(id)), overlays, ...(frame ? { frame } : {}), ...(scenesIn.some((i) => drafts![i].sensitive) ? { sensitive: true } : {}) };
    }
    if (type === "stock") return { ...base, source: "stock", stock: { query: scene.stockQuery ?? "" }, castIds: [], overlays };
    const graphic = scene.graphic ?? fallbackGraphic(k, { title: story!.title || brief.text.split(/[.!?\n]/)[0], summary: scene.summary, narration: narration.join(" ") });
    return { ...base, source: "template", template: graphic as PlanBeat["template"], castIds: [], overlays: overlays.filter((o) => o.kind !== "title") };
  };
  const planBeats: PlanBeat[] = clips.map((clip, k) => {
    const scenesIn = [...new Set(clip.map((sh) => sh.scene))];
    let t = 0;
    const shots = clip.map((sh) => {
      const shot = { at: t, until: t + sh.seconds, framing: sh.framing, camera: sh.camera, action: sh.action };
      t += sh.seconds;
      return shot;
    });
    const dialogue: PlanLine[] = clip.flatMap((sh, j) =>
      sh.lineIds.map((id) => lineById.get(id)!).filter(Boolean).map((l) => ({ speaker: l.speaker ?? "Someone", text: l.text, ...(l.delivery ? { delivery: l.delivery } : {}), shot: j })),
    );
    // Narration lines of a scene are shared out over that scene's clips, in order.
    const narration = scenesIn.flatMap((i) => {
      const ids = beats[i].lineIds.filter((id) => lineById.get(id)?.kind === "narration");
      const own = clipsOfScene[i];
      return ids.filter((_, j) => own[Math.floor((j * own.length) / ids.length)] === k).map((id) => lineById.get(id)!.text);
    });
    // Overlays: scene times → clip times.
    const overlays: PlanOverlay[] = [];
    let clipAt = 0;
    for (const sh of clip) {
      const d = drafts![sh.scene];
      for (const o of d.overlays) {
        const from = Math.max(o.at, sh.sceneAt);
        const to = Math.min(o.until > o.at ? o.until : o.at + 3, sh.sceneAt + sh.seconds);
        if (to <= from) continue;
        const at = clipAt + (from - sh.sceneAt);
        const until = clipAt + (to - sh.sceneAt);
        const prev = overlays.find((x) => x.kind === o.kind && x.text === o.text && Math.abs(x.until - at) < 0.01);
        if (prev) prev.until = until;
        else overlays.push({ kind: o.kind, text: o.text, at, until });
      }
      clipAt += sh.seconds;
    }
    const firstScene = beats[clip[0].scene];
    if (clip[0].sceneAt === 0 && firstScene.onScreenText && !drafts![clip[0].scene].overlays.length) {
      overlays.push({ kind: "caption_card", text: firstScene.onScreenText, at: 0, until: Math.min(3, t) });
    }
    const d0 = drafts![clip[0].scene];
    const frame = d0.frame ? (clip[0].sceneAt === 0 ? d0.frame : { ...d0.frame, scene: clip[0].action }) : undefined;
    // Where the clip starts and ends: the scene's own words when the clip starts or ends with the scene.
    const lastShot = clip[clip.length - 1];
    const sceneEnds = lastShot.sceneAt + lastShot.seconds >= sceneShots[lastShot.scene].reduce((a, x) => a + x.seconds, 0) - 0.01;
    const startsFrom = clip[0].sceneAt === 0 ? d0.startsFrom : undefined;
    const endsOn = sceneEnds ? drafts![lastShot.scene].endsOn : undefined;
    // Continuous with the clip before: the rest of a split scene, or a scene the planner marks as the same moment in the same place.
    const prevLast = k > 0 ? clips[k - 1][clips[k - 1].length - 1] : null;
    const chain = Boolean(prevLast && units[k].type === "ai_video" && units[k - 1].type === "ai_video" && (clip[0].sceneAt > 0 || (d0.sameMoment && (beats[clip[0].scene].placeId ?? "") === (beats[prevLast.scene].placeId ?? ""))));
    const speakers = dialogue.map((l) => l.speaker).filter((id) => castIds.has(id));
    const beatCast = [...new Set([...scenesIn.flatMap((i) => beats[i].castIds), ...speakers])].filter((id) => castIds.has(id));
    const type = units[k].type;
    if (type !== "ai_video") return otherBeat(k, type, clip, scenesIn, narration, overlays, frame);
    const beat: PlanBeat = {
      id: `b${k + 1}`,
      seconds: t,
      source: "ai_video",
      mode,
      prompt: "",
      summary: [...new Set(scenesIn.map((i) => beats[i].summary).filter(Boolean))].join(" / ").slice(0, 900),
      shots,
      ...(scenesIn.map((i) => drafts![i].sound).filter(Boolean).length ? { sound: [...new Set(scenesIn.map((i) => drafts![i].sound).filter(Boolean))].join("; ") } : {}),
      ...(frame ? { frame } : {}),
      castIds: beatCast,
      ...(firstScene.placeId ? { placeId: firstScene.placeId } : {}),
      dialogue,
      ...(narration.length ? { narration: narration.join(" ") } : {}),
      overlays,
      ...(scenesIn.some((i) => drafts![i].sensitive) ? { sensitive: true } : {}),
      ...(startsFrom || endsOn || chain ? { continuity: { ...(startsFrom ? { startsFrom } : {}), ...(endsOn ? { endsOn } : {}), ...(chain ? { chain: true } : {}) } } : {}),
    };
    const speech = dialogue.reduce((a, l) => a + speechSeconds(l.text, "dialogue"), 0);
    if (speech > t - 0.5) warnings.push(`Clip ${k + 1} (${t} s) has about ${Math.round(speech)} s of dialogue; every line is kept, but it may feel rushed.`);
    return beat;
  });
  const narrationText = planBeats.map((b) => b.narration ?? "").join(" ").trim();
  if (narrationText) {
    const n = story.narration;
    if (n.person === "first" && !/\b(I|me|my|I'm|I've)\b/.test(narrationText)) warnings.push("The narration should be in first person (I), but reads otherwise; check it on the Plan screen.");
    if (n.person === "second" && !/\b(you|your)\b/i.test(narrationText)) warnings.push("The narration should speak to the viewer (you); check it on the Plan screen.");
    const narrationSeconds = speechSeconds(narrationText, "narration");
    if (narrationSeconds > planBase.targetSeconds * 1.05) warnings.push(`The narration needs about ${Math.round(narrationSeconds)} s, more than the ${planBase.targetSeconds} s video; every line is kept.`);
  }
  // A clip that opens on an entrance after an earlier clip in the same place already showed one.
  planBeats.forEach((b, k) => {
    const first = b.shots?.[0]?.action ?? "";
    if (k === 0 || !ENTRANCE.test(first)) return;
    const earlier = planBeats.slice(0, k).findIndex((p) => (p.placeId ?? "") === (b.placeId ?? "") && (p.shots ?? []).some((sh) => ENTRANCE.test(sh.action)));
    if (earlier >= 0) warnings.push(`Clip ${k + 1} opens on an entrance, but clip ${earlier + 1} already showed one in the same place; check it on the Plan screen.`);
  });
  for (const b of planBeats) if (b.source === "ai_video") b.prompt = composeVideoPrompt(s.model, { ...planBase, beats: planBeats }, b);

  const plan = parseEpisodePlan(input.voice === "none" ? silent({ ...planBase, notes: [...brief.notes, ...warnings], beats: planBeats }) : { ...planBase, notes: [...brief.notes, ...warnings], beats: planBeats });
  return { plan, brief, costUsd: Math.round(cost.usd * 1e6) / 1e6, fallback, ...(story.analysis ? { analysis: story.analysis } : {}), warnings };
}

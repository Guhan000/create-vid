/**
 * The Make page's rules (R1a · A6), pure so tests run without D1:
 * - the Create box's choices → the project and episode rows
 * - Plan-screen edits → a new plan, plus which clips must be made again
 * - render rows → the progress people see
 */
import { parseEpisodePlan, STILL_MOTIONS, type EpisodePlan, type StillMotion } from "@/lib/engine/plan";
import type { StudioAspect, StudioFormat, StudioLength, StudioLook, StudioTier, StudioVisuals } from "./catalog";
import { lengthSeconds, LONG_FORMATS, LONG_MIN_PLAN, LONG_MINUTES, LONG_TIERS, planAtLeast, type LongMinutes, STUDIO_CAPTIONS, STUDIO_FORMATS, STUDIO_LOOKS, STUDIO_TIERS, STUDIO_VISUALS, tierUnlocked, type StudioCaption } from "./catalog";
import { clipTypeOf, setGraphicFields, switchClipType, type ClipType } from "./clip-edit";
import { presetById, presetChoices, presetMood, type MusicMood } from "./presets";

// ------------------------------------------------------------------ create

export type CreateBrief = {
  mode: "idea" | "script";
  text: string;
  format: StudioFormat;
  look: StudioLook;
  length: StudioLength;
  aspect: StudioAspect;
  tier: StudioTier;
  /** R2 keys of images the user attached (studio/<user>/uploads/…). */
  refs: string[];
  /** Background music on (the planner picks the mood) or off. */
  music: boolean;
  captionStyle: StudioCaption;
  /** What the clips are made of (R2a · D3); auto lets the planner pick per clip. */
  visuals: StudioVisuals;
  /** R2b: the preset this video starts from (lib/studio/presets.ts). */
  presetId?: string;
  /** The preset's fields: text, photo (an upload key), consent, and each chip's pick. */
  presetInputs?: Record<string, string | boolean>;
  /** R3: saved characters from the library (the Cast pill), up to 4. The server checks they are the user's own and ready. */
  castIds?: string[];
  /** R7: a 3–10 min video's length in minutes (3, 5 or 10); only with length "long". */
  longMinutes?: LongMinutes;
};

export const MAX_CAST_PICKS = 4;
const CAST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The Cast pill's picks: ids, no repeats, at most 4. */
function castPicks(raw: unknown): { ok: true; ids: string[] } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return { ok: true, ids: [] };
  if (!Array.isArray(raw) || raw.some((x) => typeof x !== "string" || !CAST_ID.test(x))) return { ok: false, error: "Pick your characters from the Cast list." };
  const ids = [...new Set(raw as string[])];
  if (ids.length > MAX_CAST_PICKS) return { ok: false, error: `Pick up to ${MAX_CAST_PICKS} characters.` };
  return { ok: true, ids };
}

/** What a preset adds to the project (style_lock), checked. */
export type PresetBrief = { id: string; choices: Record<string, string>; musicMood: MusicMood; voice?: "narrator" | "none" };

export type CheckBriefOptions = {
  /** False when the user's plan can't use a tier: a preset's default tier then drops to Better. */
  tierOk?: (tier: StudioTier) => boolean;
  /** Presets switched off in studio_presets. */
  hiddenPresets?: ReadonlySet<string>;
  /** R7 · L-D1: false when the user's plan can't make long videos (below Pro). */
  longOk?: boolean;
};

export const MAX_INPUT_CHARS = { idea: 2000, script: 20000 } as const;
const FORMATS: StudioFormat[] = STUDIO_FORMATS.map((f) => f.id);
const LOOKS: StudioLook[] = STUDIO_LOOKS.map((l) => l.id);
const LENGTHS: StudioLength[] = ["15", "30", "60", "90", "long"];
const ASPECTS: StudioAspect[] = ["9:16", "16:9", "1:1", "4:5"];
const TIERS: StudioTier[] = ["good", "better", "best"];

/** A user's own upload key, or null. Keys from anywhere else are never trusted. */
export function ownUpload(userId: string, key: unknown): string | null {
  if (typeof key !== "string") return null;
  const prefix = `studio/${userId}/uploads/`;
  return key.startsWith(prefix) && /^[\w./-]+$/.test(key) && !key.includes("..") && key.length < 200 ? key : null;
}

/**
 * Server-side tier lock: the Create box hides locked tiers, but the server
 * decides. Lab users (STUDIO_LAB_EMAILS) may test every tier.
 */
export function tierBlocked(tier: string, planId: string | null | undefined, labUser = false): string | null {
  if (labUser) return null;
  const t = STUDIO_TIERS.find((x) => x.id === tier);
  if (!t || tierUnlocked(t.id, planId)) return null;
  return `${t.label} (${t.model}) needs the ${t.minPlan ? t.minPlan[0].toUpperCase() + t.minPlan.slice(1) : ""} plan or higher. Pick another model or upgrade.`;
}

/** R7 · L-D1: long videos need Pro or higher, checked on the server. Lab users may test them on any plan. */
export function longBlocked(planId: string | null | undefined, labUser = false): string | null {
  if (labUser || planAtLeast(planId, LONG_MIN_PLAN)) return null;
  return "Long videos need the Pro plan or higher.";
}

/** Checks the Create box's choices. Returns a message for the user when something is off. */
export function checkBrief(userId: string, raw: Partial<CreateBrief>, opts: CheckBriefOptions = {}): { ok: true; brief: CreateBrief } | { ok: false; error: string } {
  const picks = castPicks(raw.castIds);
  if (!picks.ok) return picks;
  const cast = picks.ids.length ? { castIds: picks.ids } : {};
  if (raw.presetId !== undefined && raw.presetId !== null && raw.presetId !== "") {
    const r = checkPresetBrief(userId, raw, opts);
    return r.ok ? { ok: true, brief: { ...r.brief, ...cast } } : r;
  }
  const mode = raw.mode === "script" ? "script" : "idea";
  const text = typeof raw.text === "string" ? raw.text.trim() : "";
  if (!text) return { ok: false, error: mode === "script" ? "Write or paste your script first." : "Describe your video first." };
  if (text.length > MAX_INPUT_CHARS[mode]) return { ok: false, error: `Keep it under ${MAX_INPUT_CHARS[mode].toLocaleString("en-US")} characters.` };
  const refs = (Array.isArray(raw.refs) ? raw.refs : []).map((k) => ownUpload(userId, k)).filter((k): k is string => Boolean(k)).slice(0, 4);
  const settings = settingsFrom(raw, raw.length === "long" && raw.tier === undefined ? { tier: "good" } : {});
  if (settings.length === "long") {
    const long = checkLong(raw, settings, opts);
    if (typeof long === "string") return { ok: false, error: long };
    return { ok: true, brief: { mode, text, ...settings, refs, ...cast, longMinutes: long } };
  }
  return { ok: true, brief: { mode, text, ...settings, refs, ...cast } };
}

/** R7 · L-D1, L-D4, L-D6: a 3–10 min video's rules. Returns its minutes, or a message for the user. */
function checkLong(raw: Partial<CreateBrief>, settings: ReturnType<typeof settingsFrom>, opts: CheckBriefOptions): LongMinutes | string {
  if (opts.longOk === false) return "Long videos need the Pro plan or higher.";
  if (!(LONG_FORMATS as readonly string[]).includes(settings.format)) return "Pick Auto, Explainer, Narrated, Drama or Long film for a 3–10 min video.";
  if (!(LONG_TIERS as readonly string[]).includes(settings.tier)) return "Best isn't offered for long videos. Pick Good or Better.";
  return (LONG_MINUTES as readonly number[]).includes(Number(raw.longMinutes)) ? (Number(raw.longMinutes) as LongMinutes) : 3;
}

/** R7 · L-D6: Explainer makes a long explainer; Auto, Narrated, Drama and Long film make a story film. */
export const longKind = (format: string): "film" | "explainer" => (format === "explainer" ? "explainer" : "film");

const pick = <T extends string>(list: readonly T[], v: unknown, fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);

/** The settings: the user's pick when it is valid, else the fallback (the app's, or a preset's). */
function settingsFrom(raw: Partial<CreateBrief>, d: Partial<Omit<CreateBrief, "mode" | "text" | "refs">> = {}) {
  return {
    format: pick(FORMATS, raw.format, d.format ?? "auto"),
    look: pick(LOOKS, raw.look, d.look ?? "auto"),
    length: pick(LENGTHS, raw.length, d.length ?? "30"),
    aspect: pick(ASPECTS, raw.aspect, d.aspect ?? "9:16"),
    tier: pick(TIERS, raw.tier, d.tier ?? "better"),
    music: raw.music === undefined ? d.music !== false : raw.music !== false,
    captionStyle: pick(STUDIO_CAPTIONS.map((c) => c.id), raw.captionStyle, d.captionStyle ?? "auto"),
    visuals: pick(STUDIO_VISUALS.map((v) => v.id), raw.visuals, d.visuals ?? "auto"),
  };
}

/**
 * A preset's brief (R2b · B2): its fields are checked against the preset,
 * its defaults fill every setting the user didn't touch, and a photo must
 * be the user's own upload with consent ticked (D12). A preset that starts
 * on Best drops to Better when the user's plan can't use Best.
 */
function checkPresetBrief(userId: string, raw: Partial<CreateBrief>, opts: CheckBriefOptions): { ok: true; brief: CreateBrief } | { ok: false; error: string } {
  const preset = presetById(raw.presetId);
  if (!preset || opts.hiddenPresets?.has(preset.id)) return { ok: false, error: "That preset isn't available right now. Pick another one." };
  const inputs = raw.presetInputs && typeof raw.presetInputs === "object" ? raw.presetInputs : {};
  const choices = presetChoices(preset, inputs);
  let text = "";
  let photo: string | null = null;
  for (const field of preset.inputs) {
    if (field.kind === "text") {
      text = typeof inputs.text === "string" ? inputs.text.trim() : typeof raw.text === "string" ? raw.text.trim() : "";
      if (text.length > field.max) return { ok: false, error: `Keep it under ${field.max.toLocaleString("en-US")} characters.` };
      if (!text && field.required) return { ok: false, error: `Write a few words for "${field.label}" first.` };
    } else if (field.kind === "photo") {
      const key = inputs.photo;
      if (key !== undefined && key !== null && key !== "") {
        photo = ownUpload(userId, key);
        if (!photo) return { ok: false, error: "That photo isn't one of your uploads. Upload it again." };
        if (inputs.consent !== true) return { ok: false, error: `Tick "${field.consent}" to use the photo.` };
      } else if (field.required) {
        return { ok: false, error: `Add ${field.label.toLowerCase()} first.` };
      }
    }
  }
  if (!text) text = preset.fallbackText?.(choices) ?? preset.name;
  const settings = settingsFrom(raw, { ...preset.defaults, music: true });
  // R7: presets make short videos only.
  if (settings.length === "long") return { ok: false, error: "Presets make videos up to 90 seconds. Pick a shorter length." };
  if (raw.tier === undefined && opts.tierOk && !opts.tierOk(settings.tier)) settings.tier = "better";
  return { ok: true, brief: { mode: "idea", text, ...settings, refs: photo ? [photo] : [], presetId: preset.id, presetInputs: { ...choices, ...(photo ? { photo, consent: true } : {}) } } };
}

/** What a preset adds to the project row, from a checked brief. */
export function presetBrief(brief: CreateBrief): PresetBrief | null {
  const preset = brief.presetId ? presetById(brief.presetId) : null;
  if (!preset) return null;
  const choices = presetChoices(preset, brief.presetInputs);
  return { id: preset.id, choices, musicMood: presetMood(preset, choices), ...(preset.defaults.voice ? { voice: preset.defaults.voice } : {}) };
}

/**
 * Rows for a new project and its first episode. The project's `format`
 * column only knows clip/series/film/longform, so the picker's own choice
 * (drama, narrated…) rides in style_lock, where the planner reads it.
 * Projects keep 9:16/16:9/1:1; a 4:5 episode sits in a 9:16 project.
 */
export function rowsForBrief(brief: CreateBrief, opts: { lab?: string } = {}) {
  if (brief.length === "long") return longRows(brief, opts);
  const projectFormat = brief.format === "episode" ? "series" : brief.format === "film" ? "film" : "clip";
  const preset = presetBrief(brief);
  return {
    project: {
      format: projectFormat,
      aspect: brief.aspect === "4:5" ? "9:16" : brief.aspect,
      status: "active",
      ...(preset ? { sourcePreset: preset.id } : {}),
      styleLock: {
        format: brief.format,
        look: brief.look,
        ...(brief.music === false ? { music: false } : {}),
        ...(brief.visuals && brief.visuals !== "auto" ? { visuals: brief.visuals } : {}),
        ...(preset ? { preset: { id: preset.id, choices: preset.choices }, musicMood: preset.musicMood, ...(preset.voice ? { voice: preset.voice } : {}) } : {}),
        ...(brief.castIds?.length ? { cast: brief.castIds } : {}),
        ...(opts.lab ? { lab: opts.lab } : {}),
      },
    },
    episode: {
      number: 1,
      inputMode: brief.mode,
      input: brief.text,
      // The user's images wait here until the plan names the cast (see castPhotos).
      script: { refs: brief.refs },
      targetSeconds: lengthSeconds(brief.length),
      status: "draft",
      tier: brief.tier,
      look: brief.look,
      captionStyle: brief.captionStyle,
      aspect: brief.aspect,
    },
  };
}

/**
 * R7 · L4: a long video's project (format 'longform') and its cut episode
 * (kind 'cut', number 0, L-D10), which holds the idea or script and the
 * settings. The outline pass adds the chapters. A story film on Auto
 * visuals mixes stills and AI video (L-D5).
 */
function longRows(brief: CreateBrief, opts: { lab?: string }) {
  const kind = longKind(brief.format);
  const minutes = brief.longMinutes ?? 3;
  const visuals = brief.visuals && brief.visuals !== "auto" ? brief.visuals : kind === "film" ? "mixed" : null;
  return {
    project: {
      format: "longform",
      aspect: brief.aspect === "4:5" ? "9:16" : brief.aspect,
      status: "active",
      styleLock: {
        format: brief.format,
        look: brief.look,
        ...(brief.music === false ? { music: false } : {}),
        ...(visuals ? { visuals } : {}),
        long: { kind, minutes },
        ...(brief.castIds?.length ? { cast: brief.castIds } : {}),
        ...(opts.lab ? { lab: opts.lab } : {}),
      },
    },
    episode: {
      number: 0,
      kind: "cut",
      inputMode: brief.mode,
      input: brief.text,
      script: { refs: brief.refs },
      targetSeconds: minutes * 60,
      status: "draft",
      tier: brief.tier,
      look: brief.look,
      captionStyle: brief.captionStyle,
      aspect: brief.aspect,
    },
  };
}

/** The user's images become the cast's photos, in cast order, unless a photo is already set. */
export function castPhotos(plan: EpisodePlan, refs: string[]): EpisodePlan {
  if (!refs.length) return plan;
  let i = 0;
  return {
    ...plan,
    cast: plan.cast.map((c) => {
      if (c.refs?.photo || i >= refs.length) return c;
      const photo = refs[i++];
      return { ...c, refs: { photo } };
    }),
  };
}

// ------------------------------------------------------------------ edit

export type PlanEdits = {
  title?: string;
  captionStyle?: string;
  musicMood?: string;
  /** "" removes the end card. */
  endCard?: string;
  cast?: { id: string; look?: string; /** an upload key, or null to remove the photo */ photo?: string | null }[];
  beats?: {
    id: string;
    summary?: string;
    narration?: string;
    dialogue?: string[];
    shots?: string[];
    overlays?: string[];
    /** R2a · A6: what the clip is made of ("Change to…"). */
    type?: ClipType;
    /** Stills: the camera move. */
    motion?: StillMotion;
    /** Stock: what to search for (a new query finds a new clip, free). */
    stockQuery?: string;
    /** Graphics: the words in its text fields. */
    graphic?: Record<string, string | string[]>;
  }[];
};

export const CAPTION_STYLES = STUDIO_CAPTIONS;

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : undefined);

/**
 * Applies the Plan screen's edits. Only words change here: lines, actions,
 * narration, overlay text, looks and photos; timing, cuts and models stay as
 * planned. Returns the beats whose clip must be made again: a changed action
 * or line, or a character whose look or photo changed. Narration, overlays,
 * captions, music and the end card only need the video put together again.
 */
export function applyPlanEdits(plan: EpisodePlan, edits: PlanEdits, userId: string): { plan: EpisodePlan; remake: string[]; changed: boolean } {
  const before = JSON.stringify(plan);
  const remake = new Set<string>();
  const next: EpisodePlan = structuredClone(plan);

  const title = clean(edits.title, 120);
  if (title) next.title = title;
  if (edits.captionStyle && CAPTION_STYLES.some((c) => c.id === edits.captionStyle)) next.captionStyle = edits.captionStyle;
  const mood = clean(edits.musicMood, 60);
  if (mood !== undefined) {
    if (mood) next.musicMood = mood;
    else delete next.musicMood;
  }
  const end = clean(edits.endCard, 80);
  if (end !== undefined) {
    if (end) next.endCard = { text: end };
    else delete next.endCard;
  }

  for (const e of edits.cast ?? []) {
    const c = next.cast.find((x) => x.id === e.id);
    if (!c) continue;
    const look = clean(e.look, 600);
    const lookChanged = look !== undefined && look !== c.look && look.length > 0;
    if (lookChanged) c.look = look;
    let photoChanged = false;
    if (e.photo !== undefined) {
      const photo = e.photo === null ? undefined : (ownUpload(userId, e.photo) ?? c.refs?.photo);
      photoChanged = photo !== c.refs?.photo;
      if (photoChanged) c.refs = photo ? { photo } : undefined;
    }
    if (lookChanged && !photoChanged && c.refs) {
      // A new look needs new reference images; the user's photo stays.
      c.refs = c.refs.photo ? { photo: c.refs.photo } : undefined;
    }
    if (!c.refs) delete c.refs;
    delete c.sheetKey;
    if (lookChanged || photoChanged) for (const b of next.beats) if (b.castIds.includes(c.id)) remake.add(b.id);
  }

  for (const e of edits.beats ?? []) {
    const at = next.beats.findIndex((x) => x.id === e.id);
    if (at < 0) continue;
    // A new clip type first (it throws when someone speaks in the clip); the words below apply to the new clip.
    if (e.type && ["ai_video", "still", "stock", "graphic"].includes(e.type) && e.type !== clipTypeOf(next.beats[at])) {
      next.beats[at] = switchClipType(next, next.beats[at], e.type);
      remake.add(e.id);
    }
    const b = next.beats[at];
    if (b.source === "still" && e.motion && STILL_MOTIONS.includes(e.motion)) b.motion = e.motion;
    const query = clean(e.stockQuery, 100);
    if (b.source === "stock" && query && query !== b.stock?.query) b.stock = { query };
    if (b.source === "template" && b.template && e.graphic && typeof e.graphic === "object") b.template = setGraphicFields(b.template, e.graphic);
    const summary = clean(e.summary, 200);
    if (summary) b.summary = summary;
    const narration = clean(e.narration, 1200);
    if (narration !== undefined) {
      if (narration) b.narration = narration;
      else delete b.narration;
    }
    if (Array.isArray(e.dialogue)) {
      e.dialogue.slice(0, b.dialogue.length).forEach((t, i) => {
        const text = clean(t, 600);
        if (text && text !== b.dialogue[i].text) {
          b.dialogue[i] = { ...b.dialogue[i], text };
          if (b.source === "ai_video") remake.add(b.id);
        }
      });
    }
    if (Array.isArray(e.shots) && b.shots) {
      e.shots.slice(0, b.shots.length).forEach((t, i) => {
        const action = clean(t, 600);
        if (action && action !== b.shots![i].action) {
          b.shots![i] = { ...b.shots![i], action };
          if (b.source === "ai_video") remake.add(b.id);
        }
      });
    }
    if (Array.isArray(e.overlays)) {
      e.overlays.slice(0, b.overlays.length).forEach((t, i) => {
        const text = clean(t, 300);
        if (text) b.overlays[i] = { ...b.overlays[i], text };
      });
    }
  }

  // The prompt is written again from the shots and lines when the clip is made.
  const checked = parseEpisodePlan(next);
  return { plan: checked, remake: [...remake], changed: JSON.stringify(checked) !== before };
}

// ------------------------------------------------------------------ progress

export type RenderRow = { id: string; kind: string; status: string; error: string | null; r2_key: string | null; created_at: string; finished_at: string | null };
export type StageState = "waiting" | "working" | "done" | "failed" | "skipped";
export type Stage = { id: "references" | "clips" | "voice" | "music" | "assembly"; label: string; state: StageState; done: number; total: number };

const DONE = new Set(["succeeded"]);
const BAD = new Set(["failed", "refused", "cancelled"]);

function stageOf(rows: RenderRow[], expected?: number): Omit<Stage, "id" | "label"> {
  const total = Math.max(expected ?? 0, rows.length);
  const done = rows.filter((r) => DONE.has(r.status)).length;
  const failed = rows.some((r) => BAD.has(r.status));
  const settled = rows.length > 0 && rows.every((r) => DONE.has(r.status) || BAD.has(r.status)) && rows.length >= total;
  const state: StageState = !rows.length ? "waiting" : settled ? (failed ? "failed" : "done") : "working";
  return { state, done, total };
}

/**
 * One run's progress from its render rows (`<episode>:<run>:<name>`).
 * `finished` = the engine is done with the run (whatever came of it).
 */
export function runStages(rows: RenderRow[], opts: { beatIds: string[]; clipsToMake: number; narrated: boolean; music: boolean; finished: boolean }): Stage[] {
  const name = (r: RenderRow) => r.id.split(":").slice(2).join(":");
  // "voice-<cast>" is a voice sample (a reference); "voice-<beat>" is a changed voice in that beat.
  const isConversion = (r: RenderRow) => name(r).startsWith("voice-") && opts.beatIds.includes(name(r).slice(6));
  const refs = rows.filter((r) => r.kind === "image" || (r.kind === "audio" && name(r).startsWith("voice-") && !isConversion(r)));
  const clips = rows.filter((r) => r.kind === "beat");
  const voice = rows.filter((r) => r.kind === "audio" && (name(r).startsWith("narration-") || name(r).startsWith("captions-") || isConversion(r)));
  const music = rows.filter((r) => r.kind === "audio" && name(r) === "music");
  const assembly = rows.filter((r) => r.kind === "episode");
  const assemblyRow = assembly[0];
  const stages: Stage[] = [
    { id: "references", label: "Characters and first frames", ...stageOf(refs) },
    { id: "clips", label: "Video clips", ...stageOf(clips, opts.clipsToMake) },
    { id: "voice", label: "Voice and captions", ...stageOf(voice) },
    { id: "music", label: "Music", ...stageOf(music) },
    {
      id: "assembly",
      label: "Putting it together",
      state: !assemblyRow ? "waiting" : assemblyRow.status === "succeeded" ? "done" : assemblyRow.status === "cancelled" ? "failed" : assemblyRow.status === "running" ? "working" : "waiting",
      done: assemblyRow?.status === "succeeded" ? 1 : 0,
      total: 1,
    },
  ];
  return stages
    .filter((s) => (s.id === "voice" ? opts.narrated || s.total > 0 : s.id === "music" ? opts.music || s.total > 0 : s.id === "references" ? s.total > 0 || !opts.finished : true))
    .map((s) => (opts.finished && (s.state === "waiting" || s.state === "working") ? { ...s, state: s.id === "assembly" && assemblyRow?.status !== "succeeded" ? "failed" : s.total ? "failed" : "skipped" } : s));
}

/** "<episode>:<run>:…" → run. */
export const runOf = (renderId: string) => renderId.split(":")[1] ?? "";

/** A fresh run id (a-z0-9, the engine's format). */
export function newRunId(now = Date.now()): string {
  return `r${now.toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, "0")}`.slice(0, 16);
}

/**
 * AI Film quality v3: how each clip is asked for (prompt, mode). Pure;
 * tested. Only v3 plans use it.
 *
 * - **Prompt** (D1, owner 2026-11-16: one format for every clip): Pruna's own
 *   directed p-video-2-pro format, with the turbo upsampler (owner 2026-11-16):
 *   1. "Use the provided image as the exact first frame."
 *   2. Who's who in the references.
 *   3. "One continuous shot, no cuts." and a timed timeline: the opening
 *      action; each line as `Name, voice, says, delivery: <d>[Language]
 *      line</d>` with its action; the closing reaction.
 *   4. Camera, motion priority and visual consistency.
 *   5. Sound design, then Music: the film's own score (the same description
 *      in every clip) or "No music" when switched off.
 *   No negative rules (they made the old clips stiff).
 * - **Mode** (C5): High runs `speed`. Ultra runs `quality` on p-video-2-pro;
 *   the reference model has no quality mode, so it uses `speed`. Expressive
 *   only changes the delivery words.
 */
import { aiFilmLanguageName, dialogueUnitsPerSecond } from "./language";
import { lineUnits } from "./natural-timing";
import type { AiFilmDialogue, AiFilmPlan, AiFilmShot } from "./plan-types";
import type { AiFilmSettings } from "./settings";
import { plansGroupVocals } from "./verify";

export type AiFilmVideoMode = "cost" | "speed" | "quality";

/**
 * The Pruna mode for a v3 clip: High → speed, Ultra → quality. The reference
 * model has no quality mode, so it uses speed.
 */
export function aiFilmV3VideoMode(quality: AiFilmSettings["quality"], model: "pro" | "reference"): AiFilmVideoMode {
  const wanted: AiFilmVideoMode = quality === "ultra_high" ? "quality" : "speed";
  return model === "reference" && wanted === "quality" ? "speed" : wanted;
}

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth"];

function sentence(text: string): string {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (!trimmed) return "";
  return /[.!?…"”]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/**
 * Pruna's prompt upsampler for every v3 clip: turbo (owner 2026-11-16). It
 * may reword the directed prompt; the line check after each clip catches a
 * changed line and re-rolls once. Never "max" (it timed out at 99s in
 * Pruna's own examples).
 */
export const AI_FILM_V3_UPSAMPLER = "turbo" as const;

type PromptParams = {
  shot: AiFilmShot;
  plan: Pick<AiFilmPlan, "voiceCards" | "score">;
  settings: Pick<AiFilmSettings, "references" | "language" | "voiceStyle" | "music" | "sound">;
  styleLabel: string | null;
  referenceIds: string[];
  /** Display name for a speaker id (a reference's name, or the cast name). */
  speakerName: (speaker: string) => string;
};

function shotLinesOf(shot: AiFilmShot): AiFilmDialogue[] {
  if (shot.lines?.length) return shot.lines;
  return shot.dialogue ? [shot.dialogue] : [];
}

function referenceSentence(params: PromptParams): string {
  const refs = params.referenceIds.flatMap((id) => params.settings.references.filter((ref) => ref.id === id));
  return refs.length
    ? `${refs.map((ref, i) => `${ref.name || `the ${ref.role}`} is the ${ref.role} from the ${ORDINALS[i] ?? `${i + 1}th`} image`).join("; ")}; keep each one's exact look.`
    : "";
}

function spokenLine(params: PromptParams, line: AiFilmDialogue): string {
  const name = params.speakerName(line.speaker);
  const voice = params.plan.voiceCards[line.speaker];
  const delivery = params.settings.voiceStyle === "expressive"
    ? `${line.delivery}, with heightened, emotional, expressive delivery`
    : line.delivery;
  return `${name}${voice ? `, ${voice},` : ""} says, ${delivery}: <d>[${aiFilmLanguageName(params.settings.language)}] ${line.line}</d>`;
}

function cameraSentence(params: PromptParams): string {
  const camera = params.shot.camera.replace(/\s+/g, " ").trim().replace(/[.]+$/, "") || "steady cinematic";
  return `Shoot it as one continuous ${camera} shot${params.styleLabel ? `, in a ${params.styleLabel} style` : ""}.`;
}

/** D4: lively, physical motion, stated positively (Pruna's examples; rules and negatives made clips stiff). */
export const AI_FILM_V3_MOTION = "Lively, natural movement throughout: full-body gestures, expressive faces, the characters keep reacting and moving between lines.";

function soundAndMusic(params: PromptParams): string[] {
  const parts: string[] = [];
  if (params.shot.sound.trim()) parts.push(`Sound design: ${sentence(params.shot.sound)}`);
  parts.push(params.settings.music !== false && params.plan.score?.trim()
    ? `Music: ${sentence(params.plan.score)}`
    : "No music, just the natural sound of the scene.");
  return parts;
}

/**
 * The v3 clip prompt. `referenceIds` are the user references sent with the
 * clip, in the order sent; the prompt names them by position ("the woman from
 * the first image"), as Pruna's reference examples do.
 */
export function buildAiFilmV3ShotPrompt(params: PromptParams): string {
  return buildDirectedPrompt(params);
}

/** D4: camera and sound are stated once by the builder, so drop them from the action text. */
function actionOnly(text: string): string {
  const parts = text.match(/[^.!?]+[.!?]+["”']?|[^.!?]+$/g) ?? [text];
  return parts.map((part) => part.trim()).filter((part) => part && !/^(camera|sound( design)?|audio|music)\b\s*[:\-–—]/i.test(part)).join(" ");
}

/** Seconds a line takes when spoken (at least 1.2s). */
function lineSeconds(line: string, language: string): number {
  return Math.max(1.2, lineUnits(line, language) / dialogueUnitsPerSecond(language));
}

/**
 * Pruna's directed format (their Nils example): a timed timeline of the one
 * continuous shot (opening, each line with its action, the closing reaction),
 * then camera, sound and music. The times are worked out from how long each
 * line takes to say.
 */
function buildDirectedPrompt(params: PromptParams): string {
  const { shot, settings } = params;
  const lines = settings.sound === "dialogue" ? shotLinesOf(shot) : [];
  const total = Math.max(1, shot.durationSeconds);
  type Beat = { seconds: number; text: string };
  const beats: Beat[] = [];
  const opening = shot.lines?.length ? shot.opening : actionOnly(shot.motionPrompt);
  if (opening) beats.push({ seconds: 0.8, text: sentence(opening) });
  lines.forEach((line, i) => {
    beats.push({ seconds: lineSeconds(line.line, settings.language) + (i < lines.length - 1 ? 0.6 : 0),
      text: `${spokenLine(params, line)}${line.action ? ` ${sentence(line.action)}` : ""}` });
  });
  if (shot.closing) beats.push({ seconds: 1, text: sentence(shot.closing) });
  if (!beats.length) beats.push({ seconds: total, text: sentence(actionOnly(shot.motionPrompt)) });
  const base = beats.reduce((sum, beat) => sum + beat.seconds, 0);
  // Spare time lets the reaction breathe at the end; a tight clip is scaled to fit.
  if (base < total) beats[beats.length - 1].seconds += total - base;
  const scale = base > total ? total / base : 1;
  let cursor = 0;
  const timeline = beats.map((beat) => {
    const start = cursor;
    cursor += beat.seconds * scale;
    return `${start.toFixed(1)}-${cursor.toFixed(1)} seconds: ${beat.text}`;
  });
  return [
    "Use the provided image as the exact first frame.",
    referenceSentence(params),
    "One continuous shot, no cuts.",
    ...timeline,
    ...(lines.length || plansGroupVocals(shot.sound, shot.motionPrompt) ? [] : ["Nobody speaks."]),
    `Camera: ${cameraSentence(params).replace(/^Shoot it as /, "")}`,
    `Motion priority: ${AI_FILM_V3_MOTION}`,
    "Visual consistency: keep every person, outfit, object, place and the art style exactly as in the first frame.",
    ...soundAndMusic(params),
  ].filter(Boolean).join("\n");
}

/**
 * AI Film quality v3: how each clip is asked for (C4 prompt, C5 mode). Pure;
 * tested. Only v3 plans use it.
 *
 * - **C4.** Prompts follow Pruna's own p-video-2-pro examples (short brief +
 *   turbo upsampler):
 *   1. "Use the provided image as the exact first frame."
 *   2. Who's who in the references.
 *   3. The chained action.
 *   4. The spoken line in Pruna's dialogue tag: `<d>[Language] line</d>`.
 *   5. "Shoot it as one continuous … shot".
 *   6. Sound design.
 *   7. Music: the film's own score, one description repeated in every clip
 *      so it stays consistent (owner decision), or "No music" when switched off.
 *   No rules, no negatives (they made the old clips stiff).
 * - **C5.** High runs `speed`. Ultra runs `quality` on p-video-2-pro; the
 *   reference model has no quality mode, so it uses `speed`. The upsampler is
 *   turbo for every shot; Expressive only changes the delivery words.
 */
import { aiFilmLanguageName } from "./language";
import type { AiFilmPlan, AiFilmShot } from "./plan-types";
import type { AiFilmSettings } from "./settings";
import { plansGroupVocals } from "./verify";

export type AiFilmVideoMode = "cost" | "speed" | "quality";

/**
 * The Pruna mode for a v3 clip. `AI_FILM_VIDEO_MODE` (cost|speed|quality)
 * overrides the default for testing; quality on the reference model
 * becomes speed.
 */
export function aiFilmV3VideoMode(quality: AiFilmSettings["quality"], model: "pro" | "reference",
  env: Record<string, string | undefined> = process.env): AiFilmVideoMode {
  const forced = env.AI_FILM_VIDEO_MODE?.trim();
  const wanted: AiFilmVideoMode = forced === "cost" || forced === "speed" || forced === "quality"
    ? forced
    : quality === "ultra_high" ? "quality" : "speed";
  return model === "reference" && wanted === "quality" ? "speed" : wanted;
}

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth"];

function sentence(text: string): string {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (!trimmed) return "";
  return /[.!?…"”]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/**
 * The v3 clip prompt. `referenceIds` are the user references sent with the
 * clip, in the order sent; the prompt names them by position ("the woman
 * from the first image"), as Pruna's reference examples do.
 */
export function buildAiFilmV3ShotPrompt(params: {
  shot: AiFilmShot;
  plan: Pick<AiFilmPlan, "voiceCards" | "score">;
  settings: Pick<AiFilmSettings, "references" | "language" | "voiceStyle" | "music" | "sound">;
  styleLabel: string | null;
  referenceIds: string[];
  /** Display name for a speaker id (a reference's name, or the cast name). */
  speakerName: (speaker: string) => string;
}): string {
  const { shot, plan, settings } = params;
  const parts: string[] = ["Use the provided image as the exact first frame."];

  const refs = params.referenceIds.flatMap((id) => settings.references.filter((ref) => ref.id === id));
  if (refs.length) {
    parts.push(`${refs.map((ref, i) => `${ref.name || `the ${ref.role}`} is the ${ref.role} from the ${ORDINALS[i] ?? `${i + 1}th`} image`).join("; ")}; keep each one's exact look.`);
  }

  parts.push(sentence(shot.motionPrompt));

  if (shot.dialogue && settings.sound === "dialogue") {
    const name = params.speakerName(shot.dialogue.speaker);
    const voice = plan.voiceCards[shot.dialogue.speaker];
    const delivery = settings.voiceStyle === "expressive"
      ? `${shot.dialogue.delivery}, with heightened, emotional, expressive delivery`
      : shot.dialogue.delivery;
    parts.push(`${name}${voice ? `, ${voice},` : ""} says, ${delivery}: <d>[${aiFilmLanguageName(settings.language)}] ${shot.dialogue.line}</d>`);
  } else if (!plansGroupVocals(shot.sound, shot.motionPrompt)) {
    parts.push("Nobody speaks.");
  }

  const camera = shot.camera.replace(/\s+/g, " ").trim().replace(/[.]+$/, "") || "steady cinematic";
  parts.push(`Shoot it as one continuous ${camera} shot${params.styleLabel ? `, in a ${params.styleLabel} style` : ""}.`);
  if (shot.sound.trim()) parts.push(`Sound design: ${sentence(shot.sound)}`);
  parts.push(settings.music !== false && plan.score?.trim()
    ? `Music: ${sentence(plan.score)}`
    : "No music, just the natural sound of the scene.");
  return parts.filter(Boolean).join(" ");
}

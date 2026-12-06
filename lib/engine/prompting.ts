/**
 * Model prompts, written by code from the plan's structured beats (shots,
 * lines, sound, first frame), each in the syntax its model's own guide asks
 * for, with the guide's negative constraints (owner rule 2026-12-06). The
 * planner model writes content; this file writes format, so a tier change
 * re-writes every prompt without planning again.
 *
 * Sources (read 2026-12-06; notes in docs/studio/provider-apis.md §8):
 * - Seedance 2.0 (BytePlus prompt guide): "Shot N" storyboard with
 *   "cut to"; dialogue in {braces}; sound effects in <angle brackets>;
 *   music in (parentheses); a trailing constraint sentence; a named style
 *   against drift. There's no negative parameter. At most 4 people.
 * - MAGI-2 (Sand AI guides on Runware): opens with the cut count and cut
 *   times; "Shot 1, 0-4 s:"; quoted lines with the voice named; "Only one
 *   person speaks at a time."; trailing "no subtitles, no music".
 * - Pruna P-Video 2 Pro (official examples, memory pruna-prompt-format):
 *   "[Shot 1] 0.00–4.00 seconds:", "HARD CUT at 4.00 seconds",
 *   "<d>[English] line</d>".
 * - FLUX.2 (BFL guide): no negative prompts, so say what you want; a JSON
 *   prompt is supported; references by role ("from image 1").
 * - Nano Banana 2 (Google): plain sentences, edits say what stays the same,
 *   negatives written as what to show. Seedance wants a headshot plus a
 *   full-body image, not multi-view sheets, so cast references are two
 *   single views.
 */
import type { VideoModelId } from "@/lib/providers/types";
import type { EpisodePlan, FrameSpec, PlanBeat, PlanCast, PlanLine, PlanShot } from "./plan";

/** What the planner must know about the model that renders the film (fed into the beats pass). */
export const MODEL_WRITING_NOTES: Record<VideoModelId, string> = {
  "seedance-2.5-flash": [
    "Renders on Seedance 2.5 Flash: 4-30 s clips with native sound and speech, cuts inside a clip work (each shot at least 2 s).",
    "Cut times inside a clip are approximate (within about a second); a beat boundary is exact.",
    "At most 4 people visible in any shot; more breaks faces and duplicates characters.",
    "Every character is described by 2-3 stable features (hair, outfit color, one accessory) that never change.",
  ].join(" "),
  "seedance-2.0-fast": [
    "Renders on Seedance 2.0 Fast: 4-15 s clips with native sound and speech, cuts inside a clip work (each shot at least 2 s).",
    "Cut times inside a clip are approximate; a beat boundary is exact. At most 4 people visible in any shot.",
    "Every character is described by 2-3 stable features that never change.",
  ].join(" "),
  "magi-2": [
    "Renders on MAGI-2: 5-30 s clips at 1080p with native sound and speech; cuts land within a quarter second of the written time, and long continuous takes work well.",
    "One or two actions per shot at a filmable speed (very fast action breaks motion). Give each camera move an end point.",
    "Only one person speaks at a time.",
  ].join(" "),
  "pruna-p-video-2-pro": [
    "Renders on Pruna P-Video 2 Pro: 5-15 s clips animated from a first frame (the first frame IS the quality, so the first shot must start exactly on the frame you describe).",
    "Keep at most 2 hard cuts per clip and simple, clear motion. Native speech works best with 1-2 short lines per clip.",
  ].join(" "),
};

/** Rules for every video model, fed into the beats pass. */
export const SHOT_WRITING_RULES = [
  "Each shot: one framing (wide, medium, close-up, over-the-shoulder, insert), ONE camera move with an end point (\"slow push-in to her eyes\", \"locked-off\", \"handheld follow down the hall\"), and one or two concrete actions at a filmable speed.",
  "Write actions as what the camera sees (strong verbs, body language, objects), not feelings or backstory. No static talking heads: people move, react, handle things.",
  "Never rely on readable text in the picture (signs, screens, letters): words the viewer must read go in overlays and are added in editing.",
  "Name the visual style the same way in every beat; never mix styles.",
  "Every visible detail (props, wounds, blood, restraints, weapons, costumes) comes from the story: never add an injury, gore, restraint or weapon the story doesn't call for.",
  "Sound: the clip's ambience and effects with their causes (\"rain on the tin roof, a door slam as she leaves\"). Never music (the music bed is added in editing).",
].join("\n");

const ORIENTATION: Record<string, string> = { "9:16": "vertical", "4:5": "vertical", "3:4": "vertical", "16:9": "horizontal", "21:9": "widescreen", "4:3": "horizontal", "1:1": "square" };

export function languageName(code: string | undefined): string {
  if (!code) return "English";
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code.split("-")[0]) ?? code;
  } catch {
    return code;
  }
}

const isEnglish = (code?: string) => !code || /^en\b/i.test(code);
const sentence = (s: string) => {
  const t = s.trim().replace(/\s+/g, " ");
  return !t ? "" : /[.!?…]["”')]*$/.test(t) ? t : `${t}.`;
};
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function castOf(plan: EpisodePlan, beat: PlanBeat): PlanCast[] {
  return beat.castIds.map((id) => plan.cast.find((c) => c.id === id)).filter((c): c is PlanCast => Boolean(c));
}

/** The cast member's reference images attached to this beat, as {{image:N}} tokens (headshot, then full body). */
function refTokens(beat: PlanBeat, cast: PlanCast): string[] {
  const images = beat.refs?.images ?? [];
  const keys = [cast.refs?.headshot ?? cast.sheetKey, cast.refs?.fullBody].filter((k): k is string => Boolean(k));
  return keys.map((k) => images.indexOf(k)).filter((i) => i >= 0).map((i) => `{{image:${i + 1}}}`);
}

/** "{{image:1}} and {{image:2}}" */
function refText(beat: PlanBeat, cast: PlanCast): string | null {
  const t = refTokens(beat, cast);
  return t.length ? t.join(" and ") : null;
}

/** {{audio:N}} when this cast member's voice sample is attached to the beat. */
function voiceToken(beat: PlanBeat, cast: PlanCast): string | null {
  const i = cast.voiceSample ? (beat.refs?.audios ?? []).indexOf(cast.voiceSample) : -1;
  return i >= 0 ? `{{audio:${i + 1}}}` : null;
}

function speakerName(plan: EpisodePlan, line: PlanLine): string {
  return plan.cast.find((c) => c.id === line.speaker)?.name ?? line.speaker;
}

function voiceOf(plan: EpisodePlan, line: PlanLine): string | null {
  const v = plan.cast.find((c) => c.id === line.speaker)?.voice;
  return v && /\s/.test(v) ? v : null;
}

function shotsOf(beat: PlanBeat): PlanShot[] {
  return beat.shots?.length ? beat.shots : [{ at: 0, until: beat.seconds, framing: "", camera: "", action: beat.summary ?? beat.prompt }];
}

function linesIn(beat: PlanBeat, shot: number, shotCount: number): PlanLine[] {
  return beat.dialogue.filter((l) => (l.shot ?? (shotCount === 1 ? 0 : Math.min(shotCount - 1, beat.dialogue.indexOf(l)))) === shot);
}

const lineLanguage = (plan: EpisodePlan, l: PlanLine) => l.language ?? plan.language;

/** Where the clip opens, so clips follow on from each other (no repeated entrances). */
function openingLine(plan: EpisodePlan, beat: PlanBeat): string | null {
  const from = beat.continuity?.startsFrom?.trim();
  if (!from) return null;
  const k = plan.beats.findIndex((b) => b.id === beat.id);
  return k > 0 ? sentence(`Continues straight on from the previous clip; at 0 s: ${from.replace(/[.\s]+$/, "")}`) : sentence(`At 0 s, already mid-action: ${from.replace(/[.\s]+$/, "")}`);
}

// ---------------------------------------------------------------- Seedance
function seedancePrompt(plan: EpisodePlan, beat: PlanBeat): string {
  const cast = castOf(plan, beat);
  const place = plan.places.find((p) => p.id === beat.placeId);
  const shots = shotsOf(beat);
  const out: string[] = [sentence(`${plan.look}, ${ORIENTATION[plan.aspect] ?? ""} ${plan.aspect} frame`)];
  for (const c of cast) {
    const ref = refText(beat, c);
    const voice = voiceToken(beat, c);
    if (c.look || ref || voice) {
      out.push(sentence(`${c.name}: ${[c.look, ref ? `exactly as the character in ${ref}` : "", voice ? `speaking with the voice in ${voice}` : ""].filter(Boolean).join(", ")}`));
    }
  }
  if (place?.look) out.push(sentence(`Setting: ${place.look}`));
  const opening = openingLine(plan, beat);
  if (opening) out.push(opening);
  shots.forEach((sh, i) => {
    const head = i === 0 ? `Shot 1 (${fmt(sh.at)}-${fmt(sh.until)} s)` : `Cut to Shot ${i + 1} (${fmt(sh.at)}-${fmt(sh.until)} s)`;
    const parts = [`${head}: ${[sh.framing, sh.camera].filter(Boolean).join(", ")}${sh.framing || sh.camera ? ". " : ""}${sentence(sh.action)}`];
    for (const l of linesIn(beat, i, shots.length)) {
      const lang = lineLanguage(plan, l);
      parts.push(`${speakerName(plan, l)} says${isEnglish(lang) ? "" : ` in ${languageName(lang)}`}${l.delivery ? `, ${l.delivery}` : ""}: {${l.text.trim()}}`);
    }
    out.push(parts.join(" "));
  });
  if (!beat.dialogue.length) out.push("No one speaks in this clip.");
  if (beat.sound) out.push(`<${beat.sound.trim().replace(/[<>]/g, "")}>`);
  const constraints = [
    `Maintain the ${plan.look} style throughout`,
    "keep it subtitle-free and avoid generating any text, subtitles, captions, logos or watermarks",
    cast.length ? "each character appears only once: characters with completely identical appearance, clothing and accessories are prohibited" : "",
    cast.length ? "keep every face, hairstyle, outfit and body proportion identical in every shot" : "",
    "natural anatomy and physics with no morphing, extra fingers or limbs, and no flicker",
    "no wounds, blood or restraints unless the shots above describe them",
    "no background music",
  ].filter(Boolean);
  out.push(sentence(constraints.join("; ").replace(/^./, (c) => c.toUpperCase())));
  return out.join("\n");
}

// ---------------------------------------------------------------- MAGI-2
function magiPrompt(plan: EpisodePlan, beat: PlanBeat): string {
  const cast = castOf(plan, beat);
  const place = plan.places.find((p) => p.id === beat.placeId);
  const shots = shotsOf(beat);
  const cuts = shots.slice(1).map((s) => fmt(s.at));
  const open =
    shots.length > 1
      ? `A ${beat.seconds}-second ${ORIENTATION[plan.aspect] ?? ""} scene in ${plan.look}, ${shots.length} shots joined by hard cuts at ${cuts.length > 1 ? `${cuts.slice(0, -1).join(", ")} and ${cuts[cuts.length - 1]}` : cuts[0]} seconds.`
      : `A ${beat.seconds}-second ${ORIENTATION[plan.aspect] ?? ""} scene in ${plan.look}, filmed as one continuous shot with no cuts.`;
  const out: string[] = [open.replace(/\s+/g, " ")];
  if (place?.look) out.push(sentence(`Setting: ${place.look}`));
  for (const c of cast) {
    const ref = refText(beat, c);
    const voice = voiceToken(beat, c);
    if (c.look || ref || voice) {
      out.push(sentence(`The same ${c.name} in every shot: ${[c.look, ref ? `as in ${ref}` : "", voice ? `with the voice heard in ${voice}` : ""].filter(Boolean).join(", ")}`));
    }
  }
  const opening = openingLine(plan, beat);
  if (opening) out.push(opening);
  shots.forEach((sh, i) => {
    const parts = [`Shot ${i + 1}, ${fmt(sh.at)}-${fmt(sh.until)} s: ${[sh.framing, sh.camera].filter(Boolean).join(", ")}${sh.framing || sh.camera ? " as " : ""}${sentence(sh.action.replace(/^./, (c) => (sh.framing || sh.camera ? c.toLowerCase() : c)))}`];
    for (const l of linesIn(beat, i, shots.length)) {
      const lang = lineLanguage(plan, l);
      const voice = [voiceOf(plan, l), l.delivery].filter(Boolean).join(", ");
      parts.push(`${speakerName(plan, l)} says${voice ? ` in a ${voice} voice` : ""}${isEnglish(lang) ? "" : `, in natural ${languageName(lang)}`}: "${l.text.trim().replace(/"/g, "'")}"`);
    }
    out.push(parts.join(" "));
  });
  out.push(sentence(`Audio: ${beat.sound ? `only live sound cut to the picture: ${beat.sound.trim().replace(/[.\s]+$/, "")}` : "only natural live sound"}`));
  out.push(beat.dialogue.length ? "Only one person speaks at a time." : "No voices.");
  out.push("No music, no subtitles, no captions, no logos, no watermarks, no readable text. Natural anatomy, no morphing. No wounds, blood or restraints unless a shot above describes them.");
  return out.join("\n");
}

// ---------------------------------------------------------------- Pruna
function prunaPrompt(plan: EpisodePlan, beat: PlanBeat): string {
  const cast = castOf(plan, beat);
  const shots = shotsOf(beat);
  const out: string[] = ["Use the provided image as the exact first frame.", sentence(plan.look)];
  const opening = openingLine(plan, beat);
  if (opening) out.push(opening);
  shots.forEach((sh, i) => {
    if (i > 0) out.push(`HARD CUT at ${sh.at.toFixed(2)} seconds.`);
    const parts = [`[Shot ${i + 1}] ${sh.at.toFixed(2)}–${sh.until.toFixed(2)} seconds: ${sentence(sh.action)}`];
    if (sh.framing || sh.camera) parts.push(sentence(`Camera: ${[sh.framing, sh.camera].filter(Boolean).join(", ")}`));
    for (const l of linesIn(beat, i, shots.length)) {
      parts.push(`${speakerName(plan, l)}${l.delivery ? ` ${l.delivery}` : ""} says: <d>[${languageName(lineLanguage(plan, l))}] ${l.text.trim()}</d>`);
    }
    out.push(parts.join(" "));
  });
  if (cast.length) out.push(sentence(`Visual consistency: ${cast.map((c) => (c.look ? `${c.name} (${c.look})` : c.name)).join("; ")} stay${cast.length === 1 ? "s" : ""} identical in every shot`));
  out.push(sentence(`Sound design: ${beat.sound?.trim() || "natural ambience of the scene"}. Music: none`));
  out.push("Constraints: no subtitles, captions, on-screen text, logos or watermarks; no duplicated characters; natural anatomy without morphing; no wounds, blood or restraints unless a shot above describes them.");
  return out.join("\n");
}

/** The video prompt for a beat, in the syntax of the model that renders it. */
export function composeVideoPrompt(model: VideoModelId, plan: EpisodePlan, beat: PlanBeat): string {
  if (model === "magi-2") return magiPrompt(plan, beat);
  if (model === "pruna-p-video-2-pro") return prunaPrompt(plan, beat);
  return seedancePrompt(plan, beat);
}

// ---------------------------------------------------------------- images
/**
 * FLUX.2 first frame as its JSON prompt. FLUX.2 has no negative prompts, so
 * the constraints are written as what to show. `refs`: the cast id of each
 * attached reference image, in order (image 1, image 2…; a character may
 * have two: headshot and full body).
 */
export function firstFramePrompt(plan: EpisodePlan, beat: PlanBeat, refs: string[] = [], opts: { still?: boolean } = {}): string {
  const f = beat.frame;
  const castText = (id?: string) => {
    const c = id ? plan.cast.find((x) => x.id === id) : undefined;
    if (!c) return "";
    const at = refs.flatMap((id, i) => (id === c.id ? [i + 1] : []));
    const from = at.length > 1 ? ` (the character from images ${at.slice(0, -1).join(", ")} and ${at[at.length - 1]})` : at.length ? ` (the character from image ${at[0]})` : "";
    return `${c.name}${from}: ${c.look}. `;
  };
  const fallbackSubjects: FrameSpec["subjects"] = castOf(plan, beat).map((c) => ({ castId: c.id, description: "" }));
  const subjects = (f?.subjects ?? fallbackSubjects).map((s) => ({
    description: `${castText(s.castId)}${s.description}`.trim(),
    ...(s.pose ? { pose: s.pose } : {}),
    ...(s.expression ? { expression: s.expression } : {}),
    ...(s.position ? { position: s.position } : {}),
  }));
  const json = {
    scene: f?.scene ?? beat.summary ?? shotsOf(beat)[0].action,
    ...(beat.continuity?.startsFrom ? { moment: beat.continuity.startsFrom } : {}),
    subjects,
    style: `${plan.look}; ultra-detailed, razor-sharp focus, rich color, clean unbranded surfaces with blank signage, natural anatomy`,
    ...(f?.palette ? { color_palette: f.palette } : {}),
    ...(f?.lighting ? { lighting: f.lighting } : {}),
    ...(f?.mood ? { mood: f.mood } : {}),
    ...(f?.background ? { background: f.background } : {}),
    composition: `${f?.composition ?? "layered foreground, subject and background with depth"}; ${ORIENTATION[plan.aspect] ?? ""} ${plan.aspect} frame, ${opts.still ? "the key moment of the scene, the subject clearly separated from the background, with room around the edges for a slow camera move" : "the moment just before the action starts"}`,
    camera: { angle: f?.camera?.angle ?? "eye level", lens: f?.camera?.lens ?? "35mm", depth_of_field: f?.camera?.focus ?? "focus on the main subject, gentle background falloff" },
  };
  return JSON.stringify(json);
}

/**
 * Nano Banana 2 cast references: a headshot and a full-body image, one view
 * each, on a plain background. With `fromPhoto`, the user's image 1 is the
 * person and only framing and background change.
 */
export function castPortraitPrompts(plan: EpisodePlan, cast: PlanCast, fromPhoto = false): { headshot: string; fullBody: string } {
  const who = `${cast.name}: ${cast.look}`;
  const keep = fromPhoto ? "Using the character in image 1, keep the face, hairstyle, skin tone, body shape and outfit exactly the same. Change only the framing and the background. " : "";
  const tail = `Plain light-grey seamless studio background, soft even light, ${plan.look} rendering. One single view of this one character only, sharp detail on the face and hair. The image is clean, with no text, labels, logos or watermarks.`;
  return {
    headshot: `${keep}A head-and-shoulders portrait of ${who}. Facing the camera, a relaxed neutral expression, eyes open and looking into the lens. ${tail}`,
    fullBody: `${keep}A full-body photo of ${who}, from head to shoes. Standing straight and facing the camera, arms relaxed at the sides, the whole outfit and shoes clearly visible. ${tail}`,
  };
}

/** FLUX Schnell storyboard thumbnail: short (under 60 words), subject first. */
export function storyboardPrompt(plan: EpisodePlan, beat: PlanBeat): string {
  const who = castOf(plan, beat).map((c) => `${c.name}, ${c.look}`).join("; ");
  const text = `${beat.frame?.scene ?? beat.summary ?? shotsOf(beat)[0].action}. ${who}. ${plan.look}, ${ORIENTATION[plan.aspect] ?? ""} frame.`;
  return text.split(/\s+/).slice(0, 60).join(" ");
}

/** Every ai_video beat's prompt re-written for the plan's current model (after a tier or model change). */
export function recomposePrompts(plan: EpisodePlan, model: VideoModelId): EpisodePlan {
  return { ...plan, beats: plan.beats.map((b) => (b.source === "ai_video" && b.shots?.length ? { ...b, prompt: composeVideoPrompt(model, plan, b) } : b)) };
}

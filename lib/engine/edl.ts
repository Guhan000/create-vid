/**
 * Plan + finished pieces → EDL (R1a · A5). Pure; tested.
 *
 * - Clips play back to back in plan order; overlays move from beat time to
 *   timeline time; template beats become title cards.
 * - Narration for a beat starts with its beat, or just after the narration
 *   before it ends, so lines never overlap. If it runs past the picture, the
 *   last frame holds until it ends: every line is kept.
 * - A beat whose voice was converted plays the new voice and its sound
 *   effects, with the clip's own sound off.
 * - Music runs under everything and dips under speech.
 * - Captions: narration words first; dialogue words where no narration plays.
 */
import type { TimedWord } from "@/lib/audio/elevenlabs";
import { EDL_FPS, EDL_SIZES, type Edl, type EdlAspect, type EdlAudio, type EdlCaptionStyle, type EdlSpeech, type EdlTransition, type EdlWord } from "./edl-types";
import type { EpisodePlan } from "./plan";
import { templateHeadline } from "./templates";

export type EdlInputs = {
  /** beatId → video URL. Missing = placeholder card. */
  clips: Record<string, string>;
  /** Stock beats: beatId → the copied clip and its own length (a shorter clip loops). */
  stock?: Record<string, { src: string; seconds: number }>;
  /** Still beats: beatId → the image URL and, for parallax, the subject cut-out (R2a · A2). */
  stills?: Record<string, { src: string; layer?: string }>;
  /** beatId → narration audio, its length and word times (from the audio's start). */
  narration: Record<string, { src: string; seconds: number; words: TimedWord[] }>;
  /** beatId → converted voice (clip sound off). */
  voices: Record<string, string>;
  /** beatId → sound effects played under a converted voice. */
  sfx: Record<string, string>;
  /** beatId → spoken words in the clip, from the clip's start. */
  dialogue: Record<string, TimedWord[]>;
  music?: string;
};

export const END_CARD_SECONDS = 2.5;
const NARRATION_GAP = 0.15;
const TAIL = 0.4;
const MUSIC = { level: 0.22, ducked: 0.07 };

const r3 = (n: number) => Math.round(n * 1000) / 1000;

export function captionStyleFor(plan: Pick<EpisodePlan, "captionStyle" | "narration" | "beats">): EdlCaptionStyle {
  const s = plan.captionStyle.toLowerCase().replace(/[\s_]+/g, "-");
  if (["word-pop", "pop", "word"].includes(s)) return "word-pop";
  if (["phrase", "karaoke", "highlight"].includes(s)) return "phrase";
  if (["subtitles", "subtitle", "classic", "sentence"].includes(s)) return "subtitles";
  if (["none", "off", "no"].includes(s)) return "none";
  // auto: narrated videos get word-pop, dialogue-led ones subtitles (the reference samples).
  const narrated = plan.narration?.voice === "narrator" && plan.beats.some((b) => b.narration?.trim());
  return narrated ? "word-pop" : "subtitles";
}

export function transitionFrom(text: string | undefined): EdlTransition {
  if (!text) return "cut";
  if (/fade|dissolve|cross|dip/i.test(text)) return "fade";
  if (/flash|white|whip/i.test(text)) return "flash";
  return "cut";
}

const aspectOf = (a: string): EdlAspect => (a in EDL_SIZES ? (a as EdlAspect) : "9:16");

/** Merge overlapping [start, end] windows. */
export function mergeWindows(windows: [number, number][], pad = 0.2): [number, number][] {
  const sorted = windows.map(([a, b]) => [Math.max(0, a - pad), b + pad] as [number, number]).sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  for (const w of sorted) {
    const last = out[out.length - 1];
    if (last && w[0] <= last[1]) last[1] = Math.max(last[1], w[1]);
    else out.push([w[0], w[1]]);
  }
  return out.map(([a, b]) => [r3(a), r3(b)]);
}

export function buildEdl(plan: EpisodePlan, inputs: EdlInputs): Edl {
  const aspect = aspectOf(plan.aspect);
  const [width, height] = EDL_SIZES[aspect];
  const edl: Edl = {
    version: 1,
    fps: EDL_FPS,
    width,
    height,
    aspect,
    seconds: 0,
    title: plan.title,
    clips: [],
    cards: [],
    audio: [],
    overlays: [],
    captions: { style: captionStyleFor(plan), language: plan.language, words: [] },
    duck: [],
    music: MUSIC,
  };
  const narrationWords: EdlWord[] = [];
  const dialogueWords: EdlWord[] = [];
  const narrationWindows: [number, number][] = [];
  const speech: EdlSpeech[] = [];
  let t = 0;
  let narrationEnd = 0;
  let prevTransition: string | undefined;
  plan.beats.forEach((beat) => {
    const from = r3(t);
    if (beat.source === "template" && beat.template) {
      edl.cards.push({
        id: beat.id,
        kind: "template",
        text: templateHeadline(beat.template),
        from,
        seconds: beat.seconds,
        beatId: beat.id,
        template: { id: beat.template.id, props: beat.template.props as Record<string, unknown>, theme: plan.graphics?.theme ?? "dark", ...(plan.graphics?.color ? { color: plan.graphics.color } : {}) },
      });
      beat.overlays.forEach((o, i) => edl.overlays.push({ id: `${beat.id}-o${i}`, kind: o.kind, text: o.text, from: r3(from + o.at), until: r3(from + o.until), clipId: beat.id }));
    } else if (beat.source === "template") {
      const title = beat.overlays.find((o) => o.kind === "title")?.text ?? beat.summary ?? beat.prompt;
      edl.cards.push({ id: beat.id, kind: "title", text: title, from, seconds: beat.seconds, beatId: beat.id });
      // Its title overlay is the card itself.
      beat.overlays.filter((o) => o.kind !== "title").forEach((o, i) => edl.overlays.push({ id: `${beat.id}-o${i}`, kind: o.kind, text: o.text, from: r3(from + o.at), until: r3(from + o.until), clipId: beat.id }));
    } else if (beat.source === "still") {
      const still = inputs.stills?.[beat.id];
      // Parallax needs the cut-out; without it the still pushes in.
      const motion = beat.motion === "parallax" && !still?.layer ? "push-in" : (beat.motion ?? "push-in");
      edl.clips.push({
        id: beat.id,
        kind: "image",
        type: "still",
        beatId: beat.id,
        src: still?.src ?? null,
        from,
        seconds: beat.seconds,
        trimStart: 0,
        volume: 0,
        transitionIn: transitionFrom(prevTransition),
        motion,
        ...(motion === "parallax" && still?.layer ? { layer: still.layer } : {}),
        ...(still ? {} : { label: beat.summary ?? beat.id }),
      });
      beat.overlays.forEach((o, i) => edl.overlays.push({ id: `${beat.id}-o${i}`, kind: o.kind, text: o.text, from: r3(from + o.at), until: r3(from + o.until), clipId: beat.id }));
    } else if (beat.source === "stock") {
      const stock = inputs.stock?.[beat.id];
      edl.clips.push({
        id: beat.id,
        type: "stock",
        beatId: beat.id,
        src: stock?.src ?? null,
        from,
        seconds: beat.seconds,
        trimStart: 0,
        // Stock sound is random: narration and music carry the clip.
        volume: 0,
        transitionIn: transitionFrom(prevTransition),
        ...(stock && stock.seconds + 0.05 < beat.seconds ? { loop: true, sourceSeconds: r3(stock.seconds) } : {}),
        ...(stock ? {} : { label: beat.summary ?? beat.id }),
      });
      beat.overlays.forEach((o, i) => edl.overlays.push({ id: `${beat.id}-o${i}`, kind: o.kind, text: o.text, from: r3(from + o.at), until: r3(from + o.until), clipId: beat.id }));
    } else {
      const converted = inputs.voices[beat.id];
      edl.clips.push({
        id: beat.id,
        type: "ai",
        beatId: beat.id,
        src: inputs.clips[beat.id] ?? null,
        from,
        seconds: beat.seconds,
        trimStart: 0,
        volume: converted ? 0 : 1,
        transitionIn: transitionFrom(prevTransition),
        ...(inputs.clips[beat.id] ? {} : { label: beat.summary ?? beat.id }),
      });
      if (converted) edl.audio.push({ id: `${beat.id}-voice`, kind: "voice", src: converted, from, seconds: beat.seconds, volume: 1, clipId: beat.id });
      if (converted && inputs.sfx[beat.id]) edl.audio.push({ id: `${beat.id}-sfx`, kind: "sfx", src: inputs.sfx[beat.id], from, seconds: beat.seconds, volume: 0.6, clipId: beat.id });
      beat.overlays.forEach((o, i) => edl.overlays.push({ id: `${beat.id}-o${i}`, kind: o.kind, text: o.text, from: r3(from + o.at), until: r3(from + o.until), clipId: beat.id }));
      for (const w of inputs.dialogue[beat.id] ?? []) {
        if (w.start < beat.seconds) dialogueWords.push({ text: w.text, start: r3(from + w.start), end: r3(from + Math.min(w.end, beat.seconds)), clipId: beat.id });
      }
    }
    const n = inputs.narration[beat.id];
    if (n) {
      const start = r3(Math.max(from, narrationEnd > 0 ? narrationEnd + NARRATION_GAP : 0));
      const line = `${beat.id}-narration`;
      edl.audio.push({
        id: line, kind: "narration", src: n.src, from: start, volume: 1, clipId: beat.id,
        ...(beat.narration?.trim() ? { text: beat.narration.trim() } : {}),
        ...(n.seconds ? { duration: r3(n.seconds) } : {}),
        ...(plan.narration?.voiceId ? { voiceId: plan.narration.voiceId } : {}),
      });
      narrationEnd = start + n.seconds;
      narrationWindows.push([start, r3(narrationEnd)]);
      speech.push({ start: r3(start - 0.2), end: r3(narrationEnd + 0.2), clipId: beat.id, line });
      for (const w of n.words) narrationWords.push({ text: w.text, start: r3(start + w.start), end: r3(start + w.end), clipId: beat.id, line });
    }
    prevTransition = beat.transitionOut;
    t += beat.seconds;
  });

  // Narration past the picture: hold the last frame (or card) until it ends.
  let end = t;
  if (narrationEnd + TAIL > end) {
    const extra = r3(narrationEnd + TAIL - end);
    const lastClip = edl.clips[edl.clips.length - 1];
    const lastCard = edl.cards[edl.cards.length - 1];
    if (lastCard && (!lastClip || lastCard.from > lastClip.from)) lastCard.seconds = r3(lastCard.seconds + extra);
    else if (lastClip) lastClip.hold = extra;
    end = r3(end + extra);
  }
  if (plan.endCard?.text.trim()) {
    edl.cards.push({ id: "end", kind: "end", text: plan.endCard.text.trim(), from: r3(end), seconds: END_CARD_SECONDS });
    end = r3(end + END_CARD_SECONDS);
  }
  edl.seconds = r3(end);
  if (inputs.music) {
    const music: EdlAudio = { id: "music", kind: "music", src: inputs.music, from: 0, seconds: edl.seconds, volume: MUSIC.level, loop: true };
    edl.audio.push(music);
  }

  // Kinetic text follows the narration spoken over it.
  for (const card of edl.cards) {
    if (card.template?.id !== "kinetic") continue;
    const end = card.from + card.seconds;
    const over = narrationWords.filter((w) => w.start >= card.from - 0.05 && w.start < end);
    if (over.length) card.template.words = over.map((w) => ({ text: w.text, start: r3(w.start - card.from), end: r3(Math.min(w.end, end) - card.from) }));
  }

  // Captions: narration words, then dialogue words outside narration.
  const inNarration = (w: EdlWord) => narrationWindows.some(([a, b]) => w.start < b && w.end > a);
  // Kinetic text already shows its words: no captions on top of it.
  const kinetic = edl.cards.filter((c) => c.template?.words?.length).map((c) => [c.from, c.from + c.seconds] as const);
  const onKinetic = (w: EdlWord) => kinetic.some(([a, b]) => w.start >= a - 0.05 && w.start < b);
  edl.captions.words = edl.captions.style === "none" ? [] : [...narrationWords, ...dialogueWords.filter((w) => !inNarration(w))].filter((w) => !onKinetic(w)).sort((a, b) => a.start - b.start);
  edl.duck = mergeWindows([...narrationWindows, ...wordWindows(dialogueWords)]);
  // R4: the same windows, each with its clip, so the editor can move them.
  for (const clip of edl.clips) {
    for (const [a, b] of wordWindows(dialogueWords.filter((w) => w.clipId === clip.id))) speech.push({ start: r3(Math.max(0, a - 0.2)), end: r3(b + 0.2), clipId: clip.id });
  }
  edl.speech = speech.map((w) => ({ ...w, start: Math.max(0, w.start) })).sort((x, y) => x.start - y.start);
  return edl;
}

/** Dialogue words grouped into speech windows (a gap over 0.6 s starts a new one). */
function wordWindows(words: EdlWord[]): [number, number][] {
  const out: [number, number][] = [];
  for (const w of [...words].sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1];
    if (last && w.start - last[1] <= 0.6) last[1] = Math.max(last[1], w.end);
    else out.push([w.start, w.end]);
  }
  return out;
}

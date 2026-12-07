/**
 * parseEdl (R4 · E1): the server's check on every timeline the editor
 * saves. It rebuilds the EDL field by field (unknown fields are dropped),
 * checks every number, text and graphic, and refuses any media that isn't
 * the user's own:
 * - the media host under `studio/<user>/…` (their clips, pictures, voices,
 *   uploads, and stock clips already copied there)
 * - a fixture (`static:<file>` previews, or the mock fixture host)
 * Then the edit rules (timeline-edit.edlProblems) must all hold.
 */
import { EDL_FPS, EDL_SIZES, type Edl, type EdlAspect, type EdlAudio, type EdlCard, type EdlClip, type EdlOverlay, type EdlSpeech, type EdlWord } from "../engine/edl-types";
import { BOLD_COLORS, checkTemplate, TEMPLATE_THEMES, type BoldColor, type TemplateTheme } from "../engine/templates";
import { edlProblems } from "./timeline-edit";

export class EdlRefused extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EdlRefused";
  }
}

export type MediaRules = { userId: string; mediaBaseUrl: string; fixtureBases?: string[] };

const MAX = { clips: 200, cards: 201, overlays: 400, audio: 400, words: 20_000, speech: 2000 };
const ASPECTS = Object.keys(EDL_SIZES) as EdlAspect[];
const OVERLAYS = ["phone", "chat", "counter", "title", "lower_third", "caption_card"] as const;
const MOTIONS = ["push-in", "pull-out", "pan-left", "pan-right", "parallax"] as const;
const TYPES = ["ai", "still", "stock", "graphic", "upload"] as const;
const TRANSITIONS = ["cut", "fade", "flash"] as const;
const AUDIO = ["narration", "voice", "sfx", "music"] as const;
const STYLES = ["word-pop", "phrase", "subtitles", "none"] as const;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const bad = (msg: string): never => {
  throw new EdlRefused(msg);
};
const num = (v: unknown, what: string, lo = 0, hi = 3600): number => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v * 1000) / 1000 : bad(`${what} is not a number from ${lo} to ${hi}.`));
const optNum = (v: unknown, what: string, lo = 0, hi = 3600) => (v === undefined || v === null ? undefined : num(v, what, lo, hi));
const str = (v: unknown, what: string, max = 300, min = 0): string => (typeof v === "string" && v.length <= max && v.trim().length >= min ? v : bad(`${what} must be text up to ${max} characters.`));
const optStr = (v: unknown, what: string, max = 300) => (v === undefined || v === null ? undefined : str(v, what, max));
const id = (v: unknown, what: string): string => (typeof v === "string" && /^[A-Za-z0-9:_-]{1,80}$/.test(v) ? v : bad(`${what} has a bad id.`));
const optId = (v: unknown, what: string) => (v === undefined || v === null ? undefined : id(v, what));
const oneOf = <T extends string>(v: unknown, list: readonly T[], what: string): T => (list.includes(v as T) ? (v as T) : bad(`${what} is not one of ${list.join(", ")}.`));
const optOneOf = <T extends string>(v: unknown, list: readonly T[], what: string) => (v === undefined || v === null ? undefined : oneOf(v, list, what));
const arr = (v: unknown, what: string, max: number): unknown[] => (Array.isArray(v) && v.length <= max ? v : bad(`${what} must be a list of up to ${max}.`));
/** Drops undefined fields, so the saved JSON stays small. */
const clean = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** Whether `src` is media this user may put in a video. */
export function mediaAllowed(src: string, rules: MediaRules): boolean {
  if (/^static:[A-Za-z0-9._-]{1,80}$/.test(src)) return true;
  if (src.length > 2000 || /\.\.|[\\\s]/.test(src) || src.includes("%2e") || src.includes("%2E")) return false;
  const base = rules.mediaBaseUrl.replace(/\/+$/, "");
  if (base && src.startsWith(`${base}/studio/${rules.userId}/`)) return true;
  return (rules.fixtureBases ?? []).some((f) => f && src.startsWith(`${f.replace(/\/+$/, "")}/`));
}

function media(v: unknown, what: string, rules: MediaRules): string {
  const src = str(v, what, 2000, 1);
  if (!mediaAllowed(src, rules)) bad(`${what} isn't one of your own files.`);
  return src;
}

function word(raw: unknown, i: number): EdlWord {
  if (!isObj(raw)) return bad(`Caption word ${i + 1} is broken.`);
  return clean({ text: str(raw.text, "A caption word", 40, 1), start: num(raw.start, "A caption word's start"), end: num(raw.end, "A caption word's end"), clipId: optId(raw.clipId, "A caption word"), line: optId(raw.line, "A caption word") });
}

export function parseEdl(raw: unknown, rules: MediaRules): Edl {
  if (!isObj(raw)) return bad("The timeline is broken.");
  if (raw.version !== 1) bad("The timeline's version isn't one this app reads.");
  const aspect = oneOf(raw.aspect, ASPECTS, "The shape");
  const [width, height] = EDL_SIZES[aspect];
  const clips: EdlClip[] = arr(raw.clips, "Clips", MAX.clips).map((c, i) => {
    if (!isObj(c)) return bad(`Clip ${i + 1} is broken.`);
    return clean({
      id: id(c.id, `Clip ${i + 1}`),
      src: c.src === null ? null : media(c.src, `Clip ${i + 1}`, rules),
      kind: optOneOf(c.kind, ["video", "image"] as const, "A clip's kind"),
      motion: optOneOf(c.motion, MOTIONS, "A camera move"),
      layer: c.layer === undefined ? undefined : media(c.layer, `Clip ${i + 1}'s cut-out`, rules),
      loop: c.loop === undefined ? undefined : Boolean(c.loop),
      sourceSeconds: optNum(c.sourceSeconds, "A clip's own length"),
      from: num(c.from, "A clip's start"),
      seconds: num(c.seconds, "A clip's length", 0.1, 600),
      trimStart: num(c.trimStart ?? 0, "A clip's trim"),
      volume: num(c.volume ?? 1, "A clip's volume", 0, 2),
      transitionIn: oneOf(c.transitionIn ?? "cut", TRANSITIONS, "A transition"),
      hold: optNum(c.hold, "A held frame", 0, 600),
      label: optStr(c.label, "A clip's label", 300),
      beatId: optId(c.beatId, "A clip's beat"),
      type: optOneOf(c.type, TYPES, "A clip's type"),
    });
  });
  const cards: EdlCard[] = arr(raw.cards, "Cards", MAX.cards).map((c, i) => {
    if (!isObj(c)) return bad(`Card ${i + 1} is broken.`);
    const kind = oneOf(c.kind, ["title", "end", "template"] as const, "A card's kind");
    let template: EdlCard["template"];
    if (kind === "template") {
      const t = isObj(c.template) ? c.template : bad("A graphic has no settings.");
      const checked = checkTemplate({ id: t.id, props: t.props });
      if (!checked.ok) bad(`A graphic doesn't fit: ${checked.reason}`);
      const ok = checked as Extract<typeof checked, { ok: true }>;
      template = clean({
        id: ok.template.id,
        props: ok.template.props as Record<string, unknown>,
        theme: oneOf(t.theme ?? "dark", TEMPLATE_THEMES as readonly TemplateTheme[], "A graphic's theme"),
        color: optOneOf(t.color, Object.keys(BOLD_COLORS) as BoldColor[], "A graphic's color"),
        words: t.words === undefined ? undefined : arr(t.words, "A graphic's words", 2000).map(word),
      });
    }
    return clean({ id: id(c.id, `Card ${i + 1}`), kind, text: str(c.text, "A card's text", 300), from: num(c.from, "A card's start"), seconds: num(c.seconds, "A card's length", 0.1, 600), template, beatId: optId(c.beatId, "A card's beat") });
  });
  const audio: EdlAudio[] = arr(raw.audio, "Sounds", MAX.audio).map((a, i) => {
    if (!isObj(a)) return bad(`Sound ${i + 1} is broken.`);
    return clean({
      id: id(a.id, `Sound ${i + 1}`),
      kind: oneOf(a.kind, AUDIO, "A sound's kind"),
      src: media(a.src, `Sound ${i + 1}`, rules),
      from: num(a.from, "A sound's start"),
      seconds: optNum(a.seconds, "A sound's length"),
      volume: num(a.volume ?? 1, "A sound's volume", 0, 2),
      loop: a.loop === undefined ? undefined : Boolean(a.loop),
      trimStart: optNum(a.trimStart, "A sound's trim"),
      clipId: optId(a.clipId, "A sound"),
      text: optStr(a.text, "A line", 2000),
      duration: optNum(a.duration, "A line's length"),
      voiceId: optStr(a.voiceId, "A voice", 80),
    });
  });
  const overlays: EdlOverlay[] = arr(raw.overlays, "Texts", MAX.overlays).map((o, i) => {
    if (!isObj(o)) return bad(`Text ${i + 1} is broken.`);
    return clean({ id: id(o.id, `Text ${i + 1}`), kind: oneOf(o.kind, OVERLAYS, "A text's kind"), text: str(o.text, "A text", 300, 1), from: num(o.from, "A text's start"), until: num(o.until, "A text's end"), clipId: optId(o.clipId, "A text"), lane: o.lane === 1 ? (1 as const) : o.lane === undefined ? undefined : (0 as const) });
  });
  const cap = isObj(raw.captions) ? raw.captions : bad("The captions are broken.");
  const speech: EdlSpeech[] | undefined =
    raw.speech === undefined
      ? undefined
      : arr(raw.speech, "Speech", MAX.speech).map((s) => (isObj(s) ? clean({ start: num(s.start, "Speech"), end: num(s.end, "Speech"), clipId: optId(s.clipId, "Speech"), line: optId(s.line, "Speech") }) : bad("Speech is broken.")));
  const music = isObj(raw.music) ? raw.music : bad("The music settings are broken.");
  const edl: Edl = clean({
    version: 1 as const,
    fps: EDL_FPS,
    width,
    height,
    aspect,
    seconds: num(raw.seconds, "The video's length", 0.5),
    title: str(raw.title ?? "", "The title", 120),
    clips,
    cards,
    audio,
    overlays,
    captions: clean({
      style: oneOf(cap.style, STYLES, "The caption style"),
      language: str(cap.language ?? "en", "The language", 12),
      words: arr(cap.words, "Caption words", MAX.words).map(word),
      position: optOneOf(cap.position, ["bottom", "middle", "top"] as const, "The caption position"),
      size: optOneOf(cap.size, ["s", "m", "l"] as const, "The caption size"),
      hidden: cap.hidden === undefined ? undefined : arr(cap.hidden, "Hidden captions", MAX.clips).map((h) => id(h, "Hidden captions")),
    }),
    duck: arr(raw.duck, "Speech windows", MAX.speech).map((w) => (Array.isArray(w) && w.length === 2 ? ([num(w[0], "Speech"), num(w[1], "Speech")] as [number, number]) : bad("Speech is broken."))),
    music: clean({ level: num(music.level, "The music level", 0, 1), ducked: num(music.ducked, "The music dip", 0, 1), remake: optStr(music.remake, "The music mood", 40) }),
    fit: optOneOf(raw.fit, ["crop", "blur"] as const, "The fit"),
    source: isObj(raw.source) ? { aspect: oneOf(raw.source.aspect, ASPECTS, "The source shape") } : undefined,
    fadeOut: raw.fadeOut === true ? true : undefined,
    speech,
    endText: optStr(raw.endText, "The end card", 80),
  });
  const problems = edlProblems(edl);
  if (problems.length) bad(`The timeline doesn't add up: ${problems[0]}.`);
  return edl;
}

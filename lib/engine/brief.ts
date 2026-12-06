/**
 * Reads the user's own rules out of a prompt or script, in code (pure;
 * tested). The owner's rule (2026-12-06): anything the user states wins.
 * That covers timed sections ("1-7 sec … 8-14 sec …"), scene counts, cut
 * length ("3 sec cuts"), total length, and the narration angle (first
 * person, he, she, they, or a plain story). The planner model is told these
 * as hard rules, and lib/engine/planner.ts enforces them on its reply, because
 * models are unreliable with numbers.
 * Only when the user states nothing does the planner use its own judgment.
 *
 * Script mode also splits the script into numbered lines (dialogue,
 * narration, action), so the plan can carry every spoken line word for word.
 */

export type BriefMode = "idea" | "script";

/** A span the user timed. `from`/`to` are seconds from the start of the video (half-open). */
export type TimedSection = { from: number; to: number; text: string };

export type NarrationRule = {
  /** none: no voice-over. narrator: a voice-over. */
  voice: "none" | "narrator";
  person?: "first" | "second" | "third";
  pronoun?: "he" | "she" | "they";
  /** The user's words that set it, shown on the Plan screen. */
  said: string;
};

export type LineKind = "dialogue" | "narration" | "action";
export type ScriptLine = { id: string; kind: LineKind; speaker?: string; delivery?: string; text: string };
export type ScriptScene = { heading?: string; from?: number; to?: number; lineIds: string[] };
export type ParsedScript = { scenes: ScriptScene[]; lines: ScriptLine[] };

export type Brief = {
  mode: BriefMode;
  text: string;
  targetSeconds: number;
  lengthFrom: "picker" | "text" | "sections";
  sections: TimedSection[];
  sceneCount: number | null;
  cutSeconds: number | null;
  narration: NarrationRule | null;
  script: ParsedScript | null;
  /** What was taken from the user's words, in plain language. */
  notes: string[];
};

const UNIT = String.raw`(?:s|secs?|seconds?)`;
const TIME = String.raw`(\d{1,2}:\d{2}|\d{1,4}(?:\.\d+)?)`;
/** "1-7 sec", "0–3s", "(8 to 14 seconds)", "0:00-0:07", "sec 8-14". A unit or mm:ss is required ("1-2 people" is not a time). */
const RANGE = new RegExp(
  String.raw`[([]?\s*(?:(?:from\s+)?(?:sec(?:onds?)?|secs?)\s+)?${TIME}\s*${UNIT}?\s*(?:-|–|—|to|till|until)\s*${TIME}\s*(${UNIT})?\b\s*[)\]]?\s*[:.\-–—,]?`,
  "giu",
);
const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20 };
const NUM = String.raw`(\d{1,3}|${Object.keys(NUMBER_WORDS).join("|")})`;
const SCENE_NOUN = String.raw`(?:scenes?|clips?|shots?(?!\s+(?:of|fired|rang|ring|at)\b)|parts?|beats?)`;

const toNumber = (s: string) => (/^\d/.test(s) ? Number(s) : NUMBER_WORDS[s.toLowerCase()]);
const seconds = (t: string) => (t.includes(":") ? Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]) : Number(t));

/**
 * Timed sections, in order (two or more, rising, no overlaps), or [].
 * "1-7, 8-14" is read as whole seconds counted from 1 (so 0–7 and 7–14);
 * "0-7, 7-14" as spans.
 */
export function timedSections(text: string): TimedSection[] {
  const hits: { from: number; to: number; start: number; end: number; unit: boolean; clock: boolean }[] = [];
  for (const m of text.matchAll(RANGE)) {
    const clock = m[1].includes(":") && m[2].includes(":");
    const unit = Boolean(m[3]) || /sec|\d\s*s\b/i.test(m[0]);
    const from = seconds(m[1]);
    const to = seconds(m[2]);
    if (!(to > from) || to > 3600) continue;
    // A range must start a line or a sentence, or be written as a label, to count as structure.
    const start = m.index + (m[0].length - m[0].trimStart().length);
    const before = text.slice(Math.max(0, start - 2), start);
    const labelled = /[:\-–—.)\]]\s*$/.test(m[0]) || m[0].trim().startsWith("(") || m[0].trim().startsWith("[");
    if (!(start === 0 || /[\n.!?;]\s*$|^\s*$/.test(before) || labelled)) continue;
    hits.push({ from, to, start, end: m.index + m[0].length, unit, clock });
  }
  if (hits.length < 2 || hits.some((h) => !h.unit && !h.clock)) return [];
  for (let i = 1; i < hits.length; i++) if (hits[i].from < hits[i - 1].from) return [];
  const integers = hits.every((h) => Number.isInteger(h.from) && Number.isInteger(h.to) && !h.clock);
  const countedFromOne = integers && hits[0].from === 1 && hits.slice(1).every((h, i) => h.from === hits[i].to + 1 || h.from === hits[i].to);
  const out: TimedSection[] = [];
  hits.forEach((h, i) => {
    const body = text.slice(h.end, i + 1 < hits.length ? hits[i + 1].start : undefined).trim().replace(/^[:.\-–—,\s]+/, "");
    const from = countedFromOne ? h.from - 1 : h.from;
    out.push({ from, to: h.to, text: body });
  });
  for (let i = 1; i < out.length; i++) {
    if (out[i].from < out[i - 1].to) return [];
    // A gap ("0-5 … 7-10") is closed: the earlier section runs on.
    out[i - 1].to = out[i].from;
  }
  if (out[0].from > 0) out[0].from = 0;
  return out;
}

/** "6 scenes", "in six clips", "a 3-part story", "Scene 1 … Scene 4". Null when not stated. */
export function sceneCount(text: string): number | null {
  const phrase = new RegExp(String.raw`(?:^|[^\p{L}\p{N}])${NUM}[\s-]+${SCENE_NOUN}(?![\p{L}\p{N}])`, "iu").exec(text);
  if (phrase) {
    // "a 30-second clip" is a length, not a count.
    const after = text.slice(phrase.index, phrase.index + phrase[0].length + 2);
    const value = toNumber(phrase[1]);
    if (value >= 1 && value <= 60 && !/\d\s*-?\s*(?:s|secs?|seconds?)\b/i.test(after)) return value;
  }
  const labels = new Set([...text.matchAll(/(?:^|[^\p{L}])(?:scene|shot|clip|part)\s*#?\s*(\d{1,2})(?!\p{N})/giu)].map((m) => Number(m[1])));
  return labels.size >= 2 ? labels.size : null;
}

/** In-clip cut length: "3 sec cuts", "cut every 7 seconds", "3-second shots", "quick 2s cuts". */
export function cutSeconds(text: string): number | null {
  const a = new RegExp(String.raw`\b(?:cuts?|switch(?:es)?|change\s+(?:the\s+)?(?:shot|angle|scene))\s+(?:every|each)\s+(\d{1,2}(?:\.\d)?)\s*-?\s*${UNIT}\b`, "i").exec(text);
  const b = new RegExp(String.raw`\b(\d{1,2}(?:\.\d)?)\s*-?\s*${UNIT}\s+(?:hard\s+|quick\s+|fast\s+)?(?:cuts|shots|clips|scenes)\b`, "i").exec(text);
  const c = new RegExp(String.raw`\b(\d{1,2}(?:\.\d)?)\s*-?\s*${UNIT}\s+cut\b`, "i").exec(text);
  const value = Number((a ?? b ?? c)?.[1]);
  return value >= 1 && value <= 15 ? value : null;
}

/** Total length the text asks for: "a 60-second video", "2 min film", "duration: 45s". */
export function statedLength(text: string): number | null {
  const noun = String.raw`(?:video|film|movie|short|reel|clip|story|episode|ad|commercial|trailer|tiktok|vlog|explainer|cartoon|animation)`;
  const unit = String.raw`(s|secs?|seconds?|m|mins?|minutes?)`;
  const patterns = [
    new RegExp(String.raw`\b(\d{1,4}(?:\.\d)?)\s*-?\s*${unit}\s*(?:long\s+)?${noun}\b`, "i"),
    new RegExp(String.raw`\b${noun}\s+(?:of|that is|that's|lasting|around|about)\s+(?:about\s+|around\s+)?(\d{1,4}(?:\.\d)?)\s*-?\s*${unit}\b`, "i"),
    new RegExp(String.raw`\b(?:duration|length|runtime|total)\s*[:=]?\s*(?:of\s+)?(\d{1,4}(?:\.\d)?)\s*-?\s*${unit}\b`, "i"),
    new RegExp(String.raw`\b(\d{1,4}(?:\.\d)?)\s*-?\s*${unit}\s+long\b`, "i"),
  ];
  for (const p of patterns) {
    const m = p.exec(text);
    if (!m) continue;
    const n = Number(m[1]);
    const total = /^m/i.test(m[2]) ? n * 60 : n;
    if (total >= 5 && total <= 3600) return Math.round(total);
  }
  return null;
}

/** The narration angle the user asked for, or null. */
export function narrationRule(text: string): NarrationRule | null {
  const said = (m: RegExpExecArray) => m[0].trim();
  let m = /\b(?:no|without)\s+(?:a\s+)?(?:narration|narrator|voice[- ]?over|vo)\b/i.exec(text);
  if (m) return { voice: "none", said: said(m) };
  m = /\bPOV\s*[:\-–—]?\s*(?:you|your)\b|\bsecond[- ]person\b/i.exec(text);
  if (m) return { voice: "narrator", person: "second", said: said(m) };
  m = /\bfirst[- ]person\b|\b(?:in|from)\s+(?:my|the\s+narrator'?s?)\s+(?:point of view|perspective)\b|\bnarrated\s+(?:as|by)\s+(?:me|"?I"?)\b/i.exec(text);
  if (m) return { voice: "narrator", person: "first", said: said(m) };
  // A request, not story text: "narrate it with she", "told as he", "use they/them", "he pov".
  const ctx = String.raw`(?:narrate|narrated|narration|tell(?:ing)?\s+(?:it|the story)|told|write\s+it|pov|perspective|point of view|angle|refer(?:red|ring)?\s+to\s+(?:him|her|them|the\s+\w+)|use|using)`;
  const link = String.raw`(?:\s+(?:it|the\s+story|the\s+narration))?\s+(?:as|with|using|in|from|through|via|by|to)?\s*(?:the\s+)?(?:pronouns?\s+)?["'“]?`;
  const pro = String.raw`(he|she|they|him|her|them|his|their)\b(?:\s*/\s*\w+)?`;
  m = new RegExp(String.raw`\b${ctx}${link}${pro}`, "i").exec(text) ?? new RegExp(String.raw`\b${pro}\s*(?:pov|perspective|narration|pronouns?)\b`, "i").exec(text);
  if (m) {
    const word = (m[1] ?? m[2] ?? "").toLowerCase();
    const pronoun = /^(he|him|his)$/.test(word) ? "he" : /^(she|her)$/.test(word) ? "she" : "they";
    return { voice: "narrator", person: "third", pronoun, said: said(m) };
  }
  m = /\bthird[- ]person\b|\b(?:regular|normal|classic|plain)\s+(?:story|storytelling|narration)\b|\bstory[- ]?teller\b|\bomniscient\b/i.exec(text);
  if (m) return { voice: "narrator", person: "third", said: said(m) };
  m = /\b(?:with\s+(?:a\s+)?)?(?:narration|narrator|voice[- ]?over|narrated)\b/i.exec(text);
  if (m) return { voice: "narrator", said: said(m) };
  return null;
}

// ---------------------------------------------------------------- scripts
const NARRATOR = /^(?:narrator|narration|voice[- ]?over|vo|v\.o\.|storyteller)$/i;
/** Lines that are production notes, not story ("Camera: …", "Music: …"). */
const NOTE_SPEAKER = /^(?:camera|shot|lens|sound|sfx|fx|audio|music|score|caption|captions|subtitles?|on-?screen(?: text)?|text|title|duration|length|style|look|lighting|transition|note|notes|format|aspect(?: ratio)?|setting|location|scene)$/i;
const HEADING = /^\s*[[(]?\s*(?:(?:scene|shot|clip|part|beat|act)\s*#?\s*\d{1,3}\b|(?:INT|EXT|INT\/EXT|I\/E)\.)[^\n]*$/i;
const SPEAKER_LINE = /^\s*([\p{L}][\p{L}\p{N} .'’&-]{0,30}?)\s*(?:\(([^)]{1,60})\))?\s*:\s*(.+)$/u;

/**
 * Split a script into scenes and numbered lines. Scene breaks: headings
 * ("Scene 2", "INT. KITCHEN", "[Shot 3]"), timed sections, or blank-line
 * paragraphs in a long script. A script with no speaker lines and no
 * headings is read as narration, paragraph by paragraph.
 */
export function parseScript(text: string): ParsedScript {
  const lines: ScriptLine[] = [];
  const scenes: ScriptScene[] = [];
  const sections = timedSections(text);
  let scene: ScriptScene | null = null;
  const open = (heading?: string, from?: number, to?: number) => {
    scene = { ...(heading ? { heading } : {}), ...(from !== undefined ? { from, to } : {}), lineIds: [] };
    scenes.push(scene);
    return scene;
  };
  const add = (line: Omit<ScriptLine, "id">) => {
    const id = `L${lines.length + 1}`;
    lines.push({ id, ...line });
    (scene ?? open()).lineIds.push(id);
  };
  const raw = text.replace(/\r\n?/g, "\n");
  // Timed scripts: each section is a scene; its body is parsed like any script.
  const chunks = sections.length ? sections.map((s) => ({ s, body: s.text })) : [{ s: null as TimedSection | null, body: raw }];
  const all = chunks.map((c) => c.body).join("\n");
  const hasSpeakers = all.split("\n").some((l) => {
    const m = SPEAKER_LINE.exec(l);
    return m && !NOTE_SPEAKER.test(m[1].trim()) && !HEADING.test(l);
  });
  const hasHeadings = all.split("\n").some((l) => HEADING.test(l));
  for (const { s, body } of chunks) {
    if (s) open(undefined, s.from, s.to);
    const paragraphs = body.split(/\n\s*\n/);
    for (const [pi, para] of paragraphs.entries()) {
      if (!s && !hasHeadings && pi > 0 && paragraphs.length > 1 && (scene as ScriptScene | null)?.lineIds.length) open();
      for (const rawLine of para.split("\n")) {
        const line = rawLine.trim();
        if (!line) continue;
        if (HEADING.test(line)) {
          open(line.replace(/^[[(]\s*|\s*[\])]$/g, ""));
          continue;
        }
        const sp = SPEAKER_LINE.exec(line);
        if (sp && !NOTE_SPEAKER.test(sp[1].trim())) {
          const name = sp[1].trim();
          const said = sp[3].trim().replace(/^["“]([\s\S]*)["”]$/, "$1");
          if (NARRATOR.test(name)) add({ kind: "narration", text: said, ...(sp[2] ? { delivery: sp[2].trim() } : {}) });
          else add({ kind: "dialogue", speaker: name, text: said, ...(sp[2] ? { delivery: sp[2].trim() } : {}) });
          continue;
        }
        if (sp && NOTE_SPEAKER.test(sp[1].trim())) {
          add({ kind: "action", text: line });
          continue;
        }
        const quoted = /^["“]([\s\S]+)["”]$/.exec(line);
        if (quoted) add({ kind: "dialogue", text: quoted[1].trim() });
        else if (!hasSpeakers && !hasHeadings) add({ kind: "narration", text: line });
        else add({ kind: "action", text: line.replace(/^[[(]\s*|\s*[\])]$/g, "") });
      }
    }
  }
  return { scenes: scenes.filter((sc) => sc.lineIds.length || sc.heading || sc.from !== undefined), lines };
}

/** Spoken seconds a text needs: dialogue ~1.6 words/s (measured, AI Film Phase 0), narration ~2.5 words/s. */
export function speechSeconds(text: string, kind: "dialogue" | "narration"): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  // Scripts without spaces (Chinese, Japanese, Thai): ~4 characters a second.
  const units = words <= 2 && text.length > 12 ? text.replace(/\s/g, "").length / 2.5 : words;
  return units / (kind === "dialogue" ? 1.6 : 2.5);
}

export function readBrief(input: { mode: BriefMode; text: string; pickerSeconds: number }): Brief {
  const text = input.text.normalize("NFC").trim();
  const notes: string[] = [];
  const sections = timedSections(text);
  const stated = statedLength(text);
  let targetSeconds = input.pickerSeconds;
  let lengthFrom: Brief["lengthFrom"] = "picker";
  if (sections.length) {
    targetSeconds = sections[sections.length - 1].to;
    lengthFrom = "sections";
    notes.push(`Your timing is kept: ${sections.length} timed parts, ${targetSeconds} s in total.`);
  } else if (stated) {
    targetSeconds = stated;
    lengthFrom = "text";
    if (stated !== input.pickerSeconds) notes.push(`Length set to ${stated} s, as your ${input.mode === "script" ? "script" : "prompt"} asks.`);
  }
  const scenes = sections.length ? sections.length : sceneCount(text);
  if (scenes && !sections.length) notes.push(`${scenes} scenes, as you asked.`);
  const cut = cutSeconds(text);
  if (cut) notes.push(`A cut about every ${cut} s, as you asked.`);
  // In a script, the spoken lines are story, not instructions: only notes and headings can set the angle.
  const script = input.mode === "script" ? parseScript(text) : null;
  const notesOnly = script ? script.lines.filter((l) => l.kind === "action").map((l) => l.text).concat(script.scenes.map((sc) => sc.heading ?? "")).join("\n") : text;
  const narration = narrationRule(notesOnly);
  if (narration) {
    const angle =
      narration.voice === "none"
        ? "no narration"
        : narration.person === "first"
          ? "first-person narration (I)"
          : narration.person === "second"
            ? "second-person narration (you)"
            : narration.pronoun
              ? `third-person narration using "${narration.pronoun}"`
              : narration.person === "third"
                ? "a storyteller's narration"
                : "with narration";
    notes.push(`Narration: ${angle}.`);
  }
  return { mode: input.mode, text, targetSeconds, lengthFrom, sections, sceneCount: scenes, cutSeconds: cut, narration, script, notes };
}

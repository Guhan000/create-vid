// Formats, lengths and the example script for the free Shorts Script
// Generator (/tools/youtube-shorts-script-generator). The API prompt, the
// tool UI and the tool page all read from here.

export type ScriptFormatId = "explainer" | "story" | "list" | "motivation" | "howto";

export type ScriptFormat = {
  id: ScriptFormatId;
  name: string;
  /** What the format is for, one line (tool page + picker hint). */
  job: string;
  /** Beat labels, in order. The model writes one beat per label. */
  beats: string[];
  /** Instruction for the model. */
  rule: string;
};

export const SCRIPT_FORMATS: ScriptFormat[] = [
  {
    id: "explainer",
    name: "Explainer",
    job: "Answers one question the viewer didn't know they had.",
    beats: ["Hook", "Question", "Answer", "Detail", "Payoff"],
    rule: "Open on the surprising fact or result, ask the question it raises, answer it plainly, add one concrete detail that makes it stick, end on a line that reframes the hook.",
  },
  {
    id: "story",
    name: "Story",
    job: "One moment told from the most dramatic second.",
    beats: ["Hook", "Setup", "Escalation", "Turn", "Ending"],
    rule: "Start mid-scene at the most gripping moment, give only the context the viewer needs, raise the stakes, deliver one turn the viewer didn't see coming, end on an image rather than an explanation.",
  },
  {
    id: "list",
    name: "List",
    job: "A ranked or numbered set, best saved for last.",
    beats: ["Hook", "Item 3", "Item 2", "Item 1", "Close"],
    rule: "Promise the list in the hook, give three items counting down, make each item one concrete example with one reason, save the strongest for number one, close with a line that invites a comment.",
  },
  {
    id: "motivation",
    name: "Motivation",
    job: "One idea that changes how the viewer acts today.",
    beats: ["Hook", "Problem", "Shift", "Proof", "Action"],
    rule: "Open by naming a feeling or habit the viewer has right now, describe the problem honestly, offer one shift in thinking, back it with a concrete everyday example (not a famous quote), end with one small action they can take today.",
  },
  {
    id: "howto",
    name: "How-to",
    job: "A result first, then the steps to get it.",
    beats: ["Hook", "Step 1", "Step 2", "Step 3", "Result"],
    rule: "Show the end result in the hook, give three short steps in order with one specific detail each, end by restating the result and the one mistake to avoid.",
  },
];

export const FORMAT_BY_ID: Record<ScriptFormatId, ScriptFormat> = Object.fromEntries(SCRIPT_FORMATS.map((f) => [f.id, f])) as Record<
  ScriptFormatId,
  ScriptFormat
>;

export type ScriptLength = 30 | 60 | 90;

/**
 * Spoken-word targets per length. Same numbers CreatVid's own script writer
 * uses for narrated Shorts (SPOKEN_WORD_BUDGETS in
 * lib/video-script/generate-script-pack.ts), copied here so the browser
 * bundle doesn't pull in the OpenAI client. Keep the two in sync.
 */
export const SCRIPT_LENGTHS: { id: ScriptLength; label: string; words: { min: number; target: number; max: number } }[] = [
  { id: 30, label: "30s", words: { min: 65, target: 74, max: 82 } },
  { id: 60, label: "60s", words: { min: 130, target: 148, max: 162 } },
  { id: 90, label: "90s", words: { min: 195, target: 222, max: 242 } },
];

export function lengthById(id: ScriptLength): (typeof SCRIPT_LENGTHS)[number] {
  return SCRIPT_LENGTHS.find((l) => l.id === id) ?? SCRIPT_LENGTHS[1];
}

export const SCRIPT_TOPIC_MIN = 3;
export const SCRIPT_TOPIC_MAX = 200;

export type ScriptBeat = {
  label: string;
  /** Spoken narration for this beat. */
  line: string;
  /** What's on screen while it's spoken. */
  visual: string;
};

export type GeneratedScript = { title: string; beats: ScriptBeat[] };

export function countWords(text: string): number {
  return text.match(/[A-Za-z0-9]+(?:'[A-Za-z0-9]+)?/g)?.length ?? 0;
}

/**
 * Start and end second of every beat, from its share of the spoken words at
 * the length's target pace. A Short is read at a steady pace, so word share
 * is a good stand-in for screen time.
 */
export function beatTimings(beats: ScriptBeat[], length: ScriptLength): { start: number; end: number }[] {
  const pace = lengthById(length).words.target / length; // words per second
  let at = 0;
  return beats.map((b) => {
    const start = at;
    at += countWords(b.line) / pace;
    return { start: Math.round(start), end: Math.round(at) };
  });
}

/**
 * What the tool shows before the first run, written to the generator's own
 * rules so the page is useful (and crawlable) before anyone types. Also the
 * generator's few-shot example.
 */
export const EXAMPLE_SCRIPT_TOPIC = "Start before you feel ready";
export const EXAMPLE_SCRIPT_FORMAT: ScriptFormatId = "motivation";
export const EXAMPLE_SCRIPT_LENGTH: ScriptLength = 60;
export const EXAMPLE_SCRIPT: GeneratedScript = {
  title: "You'll never feel ready. Start anyway.",
  beats: [
    {
      label: "Hook",
      line: "You've been getting ready to start for six months. The notebook is bought. The plan is color-coded. Nothing has happened.",
      visual: "A neat desk with an untouched notebook and a calendar full of crossed-out start dates.",
    },
    {
      label: "Problem",
      line: "That's not laziness. Getting ready feels like progress, so your brain gives you the reward without the risk. You get the good feeling of planning and never the scary part of being bad at something in public.",
      visual: "Hands rearranging sticky notes on a wall, over and over.",
    },
    {
      label: "Shift",
      line: "Here's the shift. Ready is not a feeling that shows up first. It's what you feel after you've done the thing badly a few times.",
      visual: "Slow push-in on a running shoe being laced at dawn.",
    },
    {
      label: "Proof",
      line: "Think about driving. Nobody felt ready the first time they pulled onto a real road. You felt ready around the twentieth time, because by then you had proof you could do it.",
      visual: "A learner car at a quiet junction, then the same road from a confident driver's seat.",
    },
    {
      label: "Action",
      line: "So pick the smallest version of your thing and do it today, badly, on purpose. One page. One push-up. One post. Tomorrow you'll be a little more ready than you are now.",
      visual: "A single sentence typed on a blank page, then the laptop closing.",
    },
  ],
};

/** Hand-off brief for the faceless create form (?brief=). */
export function scriptBrief(topic: string, script: GeneratedScript): string {
  const narration = script.beats.map((b) => b.line.trim()).join(" ");
  return `${topic.trim()}. Use this script as the narration and keep its wording as close as the video length allows: ${narration}`;
}

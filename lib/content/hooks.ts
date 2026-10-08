// Hook patterns, niches and tones for the Viral Hook Generator
// (/tools/hook-generator). The API prompt, the tool UI and the tool page all
// read from here, so a pattern's name and job never drift between them.

export type HookPatternId =
  | "curiosity"
  | "cold-open"
  | "contrarian"
  | "stakes"
  | "number"
  | "callout"
  | "proof"
  | "myth";

export type HookPattern = {
  id: HookPatternId;
  name: string;
  /** What the pattern does, one line (tool page + result chips). */
  job: string;
  /** Instruction for the model. */
  rule: string;
};

export const HOOK_PATTERNS: HookPattern[] = [
  {
    id: "curiosity",
    name: "Curiosity gap",
    job: "Opens a question only the video answers.",
    rule: "State a surprising fact or result but hold back the reason or the answer, so the viewer has to keep watching to close the gap.",
  },
  {
    id: "cold-open",
    name: "Cold open",
    job: "Starts in the middle of the moment, no setup.",
    rule: "Begin mid-scene, in first person or present tense, at the most dramatic second. No introduction, no context.",
  },
  {
    id: "contrarian",
    name: "Contrarian",
    job: "Says the common advice is wrong.",
    rule: "Push back on a belief most viewers hold about this topic, plainly, without insulting them.",
  },
  {
    id: "stakes",
    name: "Stakes",
    job: "Names what the viewer loses by scrolling.",
    rule: "Point to a cost, mistake or risk the viewer probably has right now, in concrete terms. No fearmongering or false urgency.",
  },
  {
    id: "number",
    name: "Specific number",
    job: "Leads with an exact figure that sounds checkable.",
    rule: "Lead with one precise number (a count, a price, a time, a year). Only use numbers that are true or that the creator can make true in the video.",
  },
  {
    id: "callout",
    name: "Callout",
    job: "Names exactly who should stop scrolling.",
    rule: "Address a specific group of viewers directly by situation or habit, e.g. 'If you ...'. Narrow beats broad.",
  },
  {
    id: "proof",
    name: "Result first",
    job: "Shows the end result, then promises the how.",
    rule: "Open with the finished result or transformation, then signal that the video shows how it happened.",
  },
  {
    id: "myth",
    name: "Myth vs fact",
    job: "Sets up a belief, then flips it.",
    rule: "Name something people think is true about the topic and signal it is false or incomplete.",
  },
];

export const PATTERN_BY_ID: Record<HookPatternId, HookPattern> = Object.fromEntries(HOOK_PATTERNS.map((p) => [p.id, p])) as Record<
  HookPatternId,
  HookPattern
>;

export const HOOK_NICHES = [
  { id: "general", label: "Any niche" },
  { id: "stories", label: "Stories & horror" },
  { id: "facts", label: "Facts & science" },
  { id: "history", label: "History & mysteries" },
  { id: "finance", label: "Money & finance" },
  { id: "motivation", label: "Motivation & self-improvement" },
  { id: "tech", label: "Tech & AI" },
  { id: "health", label: "Fitness & health" },
  { id: "food", label: "Food & cooking" },
  { id: "gaming", label: "Gaming" },
] as const;

export type HookNicheId = (typeof HOOK_NICHES)[number]["id"];

export const HOOK_TONES = [
  { id: "bold", label: "Bold", rule: "Confident and punchy. Short declarative sentences." },
  { id: "curious", label: "Curious", rule: "Wondering and intriguing, like sharing a secret." },
  { id: "calm", label: "Calm", rule: "Low-key and measured. Tension without shouting." },
  { id: "funny", label: "Funny", rule: "Dry, playful humor. The joke must still promise the video's payoff." },
] as const;

export type HookToneId = (typeof HOOK_TONES)[number]["id"];

export const TOPIC_MIN = 3;
export const TOPIC_MAX = 160;
export const HOOK_COUNT = 8;

export type GeneratedHook = {
  pattern: HookPatternId;
  /** The spoken first line. */
  line: string;
  /** Short on-screen text for the first frame. */
  onScreen: string;
};

/**
 * What the tool shows before the first run: a real set for one example topic,
 * written to the same rules (and in the same pattern order) as the generator,
 * so the page is useful (and crawlable) before anyone types. Also the
 * generator's few-shot example.
 */
export const EXAMPLE_TOPIC = "Why octopuses are so smart";
export const EXAMPLE_HOOKS: GeneratedHook[] = [
  { pattern: "curiosity", line: "An octopus can open a jar from the inside. That's not even the strange part.", onScreen: "That's not the strange part" },
  { pattern: "cold-open", line: "The aquarium staff kept finding the crab tank empty every morning. The thief lived next door.", onScreen: "The thief lived next door" },
  { pattern: "contrarian", line: "Forget dolphins. One of the ocean's best problem-solvers lives only a year or two.", onScreen: "Not the dolphin" },
  { pattern: "stakes", line: "Watch this before you order grilled octopus again. The animal on your plate could solve puzzles.", onScreen: "Still hungry?" },
  { pattern: "number", line: "An octopus has about 500 million neurons, and two thirds of them aren't in its head.", onScreen: "2/3 of its brain is in its arms" },
  { pattern: "callout", line: "If you think intelligence needs a big brain in one place, the octopus has bad news.", onScreen: "Big brain? Not required." },
  { pattern: "proof", line: "This octopus just squeezed through a hole the size of a coin. Here's how its body pulls that off.", onScreen: "Through a coin-sized hole" },
  { pattern: "myth", line: "Everyone says octopuses have nine brains. That's not quite what's going on.", onScreen: "9 brains? Not quite." },
];

/** Hand-off brief for the faceless create form (?brief=). */
export function hookBrief(topic: string, line: string): string {
  return `${topic.trim()}. Open with this exact first line: "${line.trim()}"`;
}

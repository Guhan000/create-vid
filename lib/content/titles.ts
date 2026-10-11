// Title styles and example set for the YouTube Shorts Title Generator
// (/tools/youtube-shorts-title-generator). The API prompt, the tool UI and the
// tool page all read from here, so a style's name and job never drift apart.

export { HOOK_NICHES as TITLE_NICHES, type HookNicheId as TitleNicheId } from "./hooks";

export type TitleStyleId = "search" | "question" | "number" | "curiosity" | "contrast" | "you" | "callout" | "punchy";

/** Where a title earns its clicks: typed searches, the swipe feed and suggestions, or both. */
export type TitleSurface = "Search" | "Feed" | "Both";

export type TitleStyle = {
  id: TitleStyleId;
  name: string;
  /** What the style does, one line (tool page + result chips). */
  job: string;
  surface: TitleSurface;
  /** Instruction for the model. */
  rule: string;
};

export const TITLE_STYLES: TitleStyle[] = [
  {
    id: "search",
    name: "Search phrase",
    job: "The words people actually type, said plainly.",
    surface: "Search",
    rule: "The phrase a viewer would type into YouTube search to find this video, in plain words. It must read as a natural, grammatical title (never tack 'explained' onto a question). No teasing.",
  },
  {
    id: "question",
    name: "Question",
    job: "The question the video answers.",
    surface: "Both",
    rule: "Ask the exact question the video answers, the way a curious viewer would phrase it. The video must answer it fully.",
  },
  {
    id: "number",
    name: "Specific number",
    job: "One exact figure that makes the claim concrete.",
    surface: "Both",
    rule: "Build the title around one number. Use a real figure only if it's a widely known, uncontroversial fact (a year, a famous count). Otherwise use a number the video itself sets up: '3 reasons', '1 rule', 'in 60 seconds'. Never a percentage, rate, price or statistic you'd have to look up.",
  },
  {
    id: "curiosity",
    name: "Curiosity gap",
    job: "States the surprising part, holds back the why.",
    surface: "Feed",
    rule: "State the surprising fact or result but leave out the reason, so the title opens a gap only the video closes. A plain description of the topic is not a curiosity gap: it needs a twist, an oddity or a result that sounds wrong. The gap must be real, not bait.",
  },
  {
    id: "contrast",
    name: "Contrast",
    job: "Two things that shouldn't fit together.",
    surface: "Feed",
    rule: "Put two true, opposing details side by side (expectation vs reality, small vs huge, then vs now) in two short clauses or as X vs Y.",
  },
  {
    id: "you",
    name: "Your moment",
    job: "Puts the viewer inside the situation.",
    surface: "Feed",
    rule: "Second person: put the viewer in a moment the topic touches ('The seat you paid for isn't guaranteed'). It must be true for most viewers and need no outside facts, names or numbers.",
  },
  {
    id: "callout",
    name: "Callout",
    job: "Names who the video is for.",
    surface: "Feed",
    rule: "Address a specific kind of viewer by situation or belief ('If you...', 'For anyone who...'), then the payoff. Narrow beats broad.",
  },
  {
    id: "punchy",
    name: "Short & punchy",
    job: "Two to five words that survive a cut-off title.",
    surface: "Feed",
    rule: "Two to five words, 30 characters at most. A label, a phrase or a blunt claim that still makes sense if the rest of the title area is hidden.",
  },
];

export const STYLE_BY_ID: Record<TitleStyleId, TitleStyle> = Object.fromEntries(TITLE_STYLES.map((s) => [s.id, s])) as Record<
  TitleStyleId,
  TitleStyle
>;

export const TITLE_TOPIC_MIN = 3;
export const TITLE_TOPIC_MAX = 160;
export const TITLE_HOOK_MAX = 200;
/** YouTube's hard limit for a video title. */
export const TITLE_CHAR_LIMIT = 100;
/** What the generator aims for, so the important words show before a phone cuts the title off. */
export const TITLE_CHAR_TARGET = 60;
export const TITLE_COUNT = TITLE_STYLES.length;

export type GeneratedTitle = { style: TitleStyleId; title: string };

/**
 * What the tool shows before the first run: a real set for one example, written
 * to the same rules (and in the same style order) as the generator, so the page
 * is useful and crawlable before anyone types. Also the generator's few-shot
 * example. Uses the same topic and first line as the hook generator's example,
 * to show titles that add to the hook instead of repeating it.
 */
export const EXAMPLE_TITLE_TOPIC = "Why octopuses are so smart";
export const EXAMPLE_TITLE_HOOK = "An octopus can open a jar from the inside. That's not even the strange part.";
export const EXAMPLE_TITLES: GeneratedTitle[] = [
  { style: "search", title: "Octopus intelligence explained" },
  { style: "question", title: "Why are octopuses so smart?" },
  { style: "number", title: "Two thirds of an octopus's neurons are in its arms" },
  { style: "curiosity", title: "Octopuses shouldn't be this smart" },
  { style: "contrast", title: "Related to snails. Smart enough to escape a tank." },
  { style: "you", title: "Your brain is in one place. An octopus's isn't." },
  { style: "callout", title: "If you think a brain belongs in the head, meet the octopus" },
  { style: "punchy", title: "The ocean's escape artist" },
];

/** Hand-off brief for the faceless create form (?brief=). */
export function titleBrief(topic: string, title: string): string {
  return `${topic.trim()}. Working title: "${title.trim()}". Make sure the video pays off this title.`;
}

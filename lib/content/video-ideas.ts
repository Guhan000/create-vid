// Formats and example set for the Video Ideas Generator
// (/tools/video-ideas-generator). The API prompt, the tool UI, the tool page
// and the YouTube Shorts ideas post all read from here, so a format's name and
// job never drift apart.

export { HOOK_NICHES as IDEA_NICHES, type HookNicheId as IdeaNicheId } from "./hooks";

export type IdeaFormatId = "mistake" | "myth" | "steps" | "transformation" | "ranking" | "versus" | "story" | "question" | "pov" | "fact";

export type IdeaFormat = {
  id: IdeaFormatId;
  name: string;
  /** What the format does, one line (tool page, result chips, blog). */
  job: string;
  /** Where its views tend to come from: typed searches or the swipe feed. */
  surface: "Search" | "Feed" | "Both";
  /** Instruction for the model. */
  rule: string;
};

export const IDEA_FORMATS: IdeaFormat[] = [
  {
    id: "mistake",
    name: "Beginner mistake",
    job: "One mistake newcomers make, and the fix.",
    surface: "Both",
    rule: "One specific mistake people new to this niche make, why it happens and the fix. The mistake must be a common, well-known one, not a hot take.",
  },
  {
    id: "myth",
    name: "Myth vs fact",
    job: "A belief people repeat, checked.",
    surface: "Feed",
    rule: "A belief people in this niche commonly repeat, and what's actually true. Only use a myth that is widely accepted as wrong by reliable sources. If you can't name one with confidence, pick a common misunderstanding of how something works instead.",
  },
  {
    id: "steps",
    name: "Quick how-to",
    job: "One task, done in three steps.",
    surface: "Search",
    rule: "One small task a viewer can finish after watching, in three steps. Name the task the way people search for it.",
  },
  {
    id: "transformation",
    name: "Before and after",
    job: "Start state, end state, what changed.",
    surface: "Feed",
    rule: "A visible change from a starting state to a finished one (a space, an object, a skill, a result). The video shows the before, the steps and the after. Don't promise a specific result the viewer can't check.",
  },
  {
    id: "ranking",
    name: "Ranking",
    job: "Three to five things, ranked with a reason each.",
    surface: "Both",
    rule: "Rank three to five things in this niche on one clear scale (easiest to hardest, cheapest to priciest, most to least useful). One short reason per item.",
  },
  {
    id: "versus",
    name: "This vs that",
    job: "Two options people confuse or choose between.",
    surface: "Search",
    rule: "Two options viewers in this niche genuinely choose between or mix up. The video says who each one suits; it doesn't need a single winner.",
  },
  {
    id: "story",
    name: "Real story",
    job: "A true, documented event, told in a minute.",
    surface: "Feed",
    rule: "A real, well-documented event, person or origin story from this niche, told as a story with a turn. Use only famous, verifiable stories. If you aren't sure one is true, tell the origin of a common thing in the niche instead.",
  },
  {
    id: "question",
    name: "Question answered",
    job: "The question beginners actually type.",
    surface: "Search",
    rule: "A question people in this niche actually ask, worded the way they'd type it, answered plainly in the video.",
  },
  {
    id: "pov",
    name: "POV moment",
    job: "A situation the viewer has lived.",
    surface: "Feed",
    rule: "A relatable second-person moment from this niche ('POV: ...'), funny or familiar, that the viewer recognizes from their own life. It still has to teach or pay off something.",
  },
  {
    id: "fact",
    name: "Did you know",
    job: "One surprising, checkable fact, explained.",
    surface: "Feed",
    rule: "One surprising fact from this niche and the reason behind it. Only a well-established fact you are confident is true; no statistics, percentages or study results you'd have to look up.",
  },
];

export const FORMAT_BY_ID: Record<IdeaFormatId, IdeaFormat> = Object.fromEntries(IDEA_FORMATS.map((f) => [f.id, f])) as Record<
  IdeaFormatId,
  IdeaFormat
>;

export const IDEA_COUNT = IDEA_FORMATS.length;
export const IDEA_TOPIC_MIN = 3;
export const IDEA_TOPIC_MAX = 120;
export const IDEA_AUDIENCE_MAX = 80;

export type GeneratedIdea = {
  format: IdeaFormatId;
  /** Working title, ≤ 60 characters. */
  title: string;
  /** The first spoken line. */
  hook: string;
  /** What the video covers, one or two sentences. */
  angle: string;
  /** What's on screen, so it can be made without a camera. */
  visual: string;
};

/**
 * What the tool shows before the first run: a real set for one example niche,
 * written to the same rules (and in the same format order) as the generator,
 * so the page is useful and crawlable before anyone types. Also the
 * generator's few-shot example.
 */
export const EXAMPLE_IDEA_TOPIC = "Houseplants for beginners";
export const EXAMPLE_IDEAS: GeneratedIdea[] = [
  {
    format: "mistake",
    title: "The watering mistake that kills most houseplants",
    hook: "Your plant isn't dying of thirst. You're drowning it.",
    angle: "Overwatering rots roots, and the yellow, droopy leaves look like a thirsty plant, so people water more. Show the finger test: water only when the top few centimeters of soil are dry.",
    visual: "Close-up of soggy soil, a rotted root next to a healthy one, a finger pushed into the soil.",
  },
  {
    format: "myth",
    title: "Does misting your plants actually help?",
    hook: "Misting your plant feels helpful. The extra humidity is gone in minutes.",
    angle: "A light mist raises humidity around the leaves only briefly. Show what lasts longer: grouping plants together, a pebble tray, or a small humidifier.",
    visual: "Spray bottle in slow motion, then plants clustered on a tray of wet pebbles.",
  },
  {
    format: "steps",
    title: "How to repot a plant in 3 steps",
    hook: "Roots poking out of the drainage hole? It's time. Here's the whole job in three steps.",
    angle: "Pick a pot one size up, loosen the root ball, plant at the same depth and water once. Finish with what to expect in the first week.",
    visual: "Overhead shots of each step with a big step number on screen.",
  },
  {
    format: "transformation",
    title: "Turning a leggy pothos full again",
    hook: "This pothos was all stems and no leaves. Here's what one round of cuts does to it.",
    angle: "Cut the long vines just below a node, root the cuttings in water and plant them back in the same pot to fill it out.",
    visual: "The straggly plant, the cuts, cuttings rooting in a glass, then the fuller pot.",
  },
  {
    format: "ranking",
    title: "5 houseplants ranked from unkillable to dramatic",
    hook: "I ranked five popular houseplants from impossible to kill to total drama queen.",
    angle: "Snake plant, ZZ plant, pothos, peace lily, fiddle leaf fig, with the one thing each needs and the one thing it won't forgive.",
    visual: "Each plant on a plain background with its rank and a one-line verdict.",
  },
  {
    format: "versus",
    title: "Snake plant vs ZZ plant: which one for a dark room?",
    hook: "Both get sold as low-light plants. They don't want the same care.",
    angle: "How much light, water and attention each really needs, and which one suits a dim apartment or a forgetful owner.",
    visual: "Split screen, the two plants side by side with their needs ticking in.",
  },
  {
    format: "story",
    title: "The jar that let plants travel the world",
    hook: "Around 1829, a London doctor noticed a fern growing inside a sealed glass jar.",
    angle: "Nathaniel Ward's sealed glass case kept plants alive on long sea voyages, which moved plants between continents and made the indoor terrarium a craze.",
    visual: "Illustrated Victorian study, a sealed jar with a fern, sailing ships carrying glass cases.",
  },
  {
    format: "question",
    title: "Why are my plant's leaves turning yellow?",
    hook: "Yellow leaves usually mean one of three things. Here's how to tell which.",
    angle: "Too much water, too little light, or an old leaf the plant is shedding. One check for each.",
    visual: "Three yellow leaves side by side, each labeled with its cause.",
  },
  {
    format: "pov",
    title: "POV: you moved your fiddle leaf fig",
    hook: "POV: you moved your fiddle leaf fig to a sunnier spot, and it dropped three leaves.",
    angle: "Fiddle leaf figs often drop leaves after a move. Explain why, and how to settle one in a new spot.",
    visual: "A fig in a bright corner, leaves falling one at a time, captions in the plant's voice.",
  },
  {
    format: "fact",
    title: "Why do monstera leaves have holes?",
    hook: "The holes in a monstera leaf aren't damage. Botanists still debate why they're there.",
    angle: "Young monstera leaves start out whole. Cover the leading explanations: letting wind through, and catching flecks of light on a dim forest floor.",
    visual: "A young solid leaf next to a mature split one, then a rainforest floor with patches of light.",
  },
];

/** Hand-off brief for the faceless create form (?brief=). */
export function ideaBrief(idea: GeneratedIdea): string {
  return `${idea.title}. Open with: "${idea.hook}" ${idea.angle}`;
}

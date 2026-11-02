import { MIX_PRESETS, blendedRpm, type Rpm } from "./shorts-pay";
import { COST_60, planFor } from "./video-costs";

// Inputs, output shape, cost math and the example for the free Faceless
// Channel Idea Generator (/tools/faceless-channel-ideas). The API prompt, the
// tool UI and the tool page all read from here. No server-only imports: the
// browser bundle uses this file.

/** The CreatVid formats a concept can recommend. All of them accept a ?brief= hand-off. */
export type ChannelFormatId = "stock" | "moving" | "full_ai" | "gameplay";

export type ChannelFormat = {
  id: ChannelFormatId;
  name: string;
  /** What's on screen, for the model and the result card. */
  what: string;
  createPath: "/dashboard/create/faceless" | "/dashboard/create/gameplay";
  /** Credits for one 60-second video with voice, music and captions. */
  cost60: number;
};

export const CHANNEL_FORMATS: ChannelFormat[] = [
  { id: "stock", name: "Stock footage", what: "licensed real-world clips matched to each scene", createPath: "/dashboard/create/faceless", cost60: COST_60.stock },
  { id: "moving", name: "Moving image", what: "one AI image per scene in a single style, animated with slow drifts and zooms", createPath: "/dashboard/create/faceless", cost60: COST_60.movingLow },
  { id: "full_ai", name: "Animated AI Scenes", what: "every scene generated as a moving AI clip", createPath: "/dashboard/create/faceless", cost60: COST_60.fullAiHigh },
  { id: "gameplay", name: "Gameplay story", what: "narration and big captions over licensed Minecraft, Subway Surfer or GTA 5 gameplay", createPath: "/dashboard/create/gameplay", cost60: COST_60.gameplay },
];

export const FORMAT_BY_ID = Object.fromEntries(CHANNEL_FORMATS.map((f) => [f.id, f])) as Record<ChannelFormatId, ChannelFormat>;

/** What the visitor wants the channel to look like. "any" lets the model choose per concept. */
export type LookId = "any" | "real" | "ai" | "gameplay";

export const LOOKS: { id: LookId; label: string; formats: ChannelFormatId[] }[] = [
  { id: "any", label: "Best fit for each idea", formats: ["stock", "moving", "full_ai", "gameplay"] },
  { id: "real", label: "Real footage", formats: ["stock"] },
  { id: "ai", label: "AI visuals", formats: ["moving", "full_ai"] },
  { id: "gameplay", label: "Gameplay background", formats: ["gameplay"] },
];

export type PaceId = "3w" | "daily" | "twice";

export const PACES: { id: PaceId; label: string; perMonth: number }[] = [
  { id: "3w", label: "3 a week", perMonth: 13 },
  { id: "daily", label: "Daily", perMonth: 30 },
  { id: "twice", label: "Twice a day", perMonth: 60 },
];

/** Who a niche tends to attract. Same presets as the Shorts money calculator. */
export type AudienceId = "us" | "global" | "latam" | "asia";

export const AUDIENCE_IDS = MIX_PRESETS.map((p) => p.id) as AudienceId[];

export const INTERESTS_MIN = 3;
export const INTERESTS_MAX = 200;
export const CONCEPT_COUNT = 3;
export const VIDEOS_PER_CONCEPT = 6;

export type ChannelVideo = { title: string; hook: string };

export type ChannelConcept = {
  /** Short niche label: "Engineering failures, explained". */
  niche: string;
  /** Who it's for and what every video gives them, one sentence. */
  promise: string;
  /** Three channel name ideas. */
  names: string[];
  format: ChannelFormatId;
  /** Visual style label, only for moving / full_ai. */
  style?: string;
  voice: string;
  captions: string;
  music: string;
  /** Why this format suits this niche, one sentence. */
  why: string;
  audience: AudienceId;
  /** Three recurring series the channel can rotate. */
  pillars: string[];
  videos: ChannelVideo[];
  /** The niche's main policy, accuracy or monetization risk, one sentence. */
  watchOut: string;
};

export type ChannelIdeasResult = { concepts: ChannelConcept[] };

/** Credits per video and per month at a posting pace, and the smallest plan that covers it. */
export function monthlyCost(format: ChannelFormatId, pace: PaceId): { perVideo: number; perMonth: number; plan: string | null } {
  const perVideo = FORMAT_BY_ID[format].cost60;
  const perMonth = perVideo * (PACES.find((p) => p.id === pace)?.perMonth ?? 30);
  return { perVideo, perMonth, plan: planFor(perMonth)?.name ?? null };
}

/** Estimated Shorts RPM for an audience preset, plus the calculator's ?mix= value. */
export function audienceRpm(id: AudienceId): { label: string; rpm: Rpm; mix: string } {
  const preset = MIX_PRESETS.find((p) => p.id === id) ?? MIX_PRESETS[1];
  return {
    label: preset.label,
    rpm: blendedRpm(preset.mix),
    mix: [preset.mix.top, preset.mix.europe, preset.mix.latam, preset.mix.southAsia].join("-"),
  };
}

/** Hand-off brief for the create form (?brief=): the video, its opening line and the channel's angle. */
export function videoBrief(concept: ChannelConcept, video: ChannelVideo): string {
  return `${video.title}. Open with this line: "${video.hook}" It's for a channel about ${concept.niche.toLowerCase()}: ${concept.promise}`;
}

/**
 * What the tool shows before the first run, written to the generator's own
 * rules so the page is useful (and crawlable) before anyone types. Every fact
 * in it was checked. Also the generator's few-shot example.
 */
export const EXAMPLE_INTERESTS = "How things work, old machines and engineering disasters";
export const EXAMPLE_LOOK: LookId = "any";
export const EXAMPLE_PACE: PaceId = "daily";
export const EXAMPLE_RESULT: ChannelIdeasResult = {
  concepts: [
    {
      niche: "Engineering failures, explained",
      promise: "For people who like knowing how things work: each video takes one famous engineering failure and explains the exact mistake behind it.",
      names: ["Load Path", "Failure Mode", "Margin of Safety"],
      format: "moving",
      style: "Digital Art",
      voice: "Callum - Steady UK",
      captions: "Subtitle box",
      music: "Slow Tension",
      why: "Illustrated scenes show what happened without being mistaken for real photos of real tragedies, and one style across every episode makes the channel recognizable.",
      audience: "us",
      pillars: ["Bridges and buildings", "Space and aviation", "One small mistake"],
      videos: [
        { title: "Why the Tacoma Narrows Bridge tore itself apart", hook: "In 1940, a four-month-old bridge twisted itself apart in a steady 40 mph wind." },
        { title: "The design change behind the Hyatt Regency collapse", hook: "A change that made two walkways easier to build doubled the load on a single connection." },
        { title: "Why London's Millennium Bridge closed two days after opening", hook: "Thousands of people walking in step made a brand-new bridge sway, so it closed after two days." },
        { title: "The skyscraper that was repaired in secret at night", hook: "In 1978, an engineer realized his brand-new New York skyscraper might not survive a major storm." },
        { title: "How a unit mix-up lost a Mars probe", hook: "In 1999, NASA lost a Mars orbiter because one team worked in pounds and another in newtons." },
        { title: "The bridge that collapsed twice", hook: "The Quebec Bridge fell into the river during construction in 1907, then its center span fell again in 1916." },
      ],
      watchOut: "Real disasters had real victims. Keep the tone factual, skip graphic scenes and check every date and number before you render.",
    },
    {
      niche: "How everyday machines work",
      promise: "Curious viewers get one everyday object explained in under a minute: what's inside it and why it's built that way.",
      names: ["Inner Workings", "How It Turns", "Moving Parts"],
      format: "stock",
      voice: "Matilda - Knowledgeable UK",
      captions: "Karaoke highlight",
      music: "Soft Documentary",
      why: "Real footage of locks, engines and kitchens exists for almost every line, so stock looks credible and stays the cheapest way to post often.",
      audience: "global",
      pillars: ["Things in your house", "Things that move you", "Why it's shaped like that"],
      videos: [
        { title: "How a pin tumbler lock actually works", hook: "Your key doesn't turn the lock. It lifts a row of tiny pins to exactly the right height so the lock can turn." },
        { title: "Why diesel engines don't need spark plugs", hook: "A diesel engine squeezes air until it's hot enough to light the fuel by itself." },
        { title: "Your fridge doesn't make cold", hook: "A fridge doesn't make cold. It moves heat out of the box, which is why the coils on the back feel warm." },
        { title: "How noise-cancelling headphones erase sound", hook: "Noise-cancelling headphones fight sound with sound: a wave that's the mirror image of the noise." },
        { title: "Why plane windows have round corners", hook: "The first jet airliner had square-cornered openings, and metal fatigue at those corners helped bring two of them down in 1954." },
        { title: "How a zipper locks itself shut", hook: "Every zipper tooth has a bump on top and a hollow underneath, and the slider is just a wedge that presses them together." },
      ],
      watchOut: "Mechanisms get corrected in the comments fast. Check each explanation against a reliable source, because AI scripts can simplify a mechanism until it's wrong.",
    },
    {
      niche: "Accidental inventions",
      promise: "Short origin stories of everyday inventions, for viewers who want a quick, surprising story and a fact to repeat later.",
      names: ["First Draft", "By Accident", "Prototype Club"],
      format: "gameplay",
      voice: "Riley - Upbeat US",
      captions: "TikTok bold",
      music: "Hook Loop",
      why: "The story carries these videos and the visuals barely matter, so gameplay keeps eyes on screen at the same cost as stock.",
      audience: "global",
      pillars: ["Accidental inventions", "Ideas that flopped first", "Where everyday things came from"],
      videos: [
        { title: "Air conditioning was invented for paper, not people", hook: "The first modern air conditioner was built to stop paper from warping in a Brooklyn printing plant." },
        { title: "Velcro started with burrs on a dog", hook: "A Swiss engineer got tired of picking burrs off his dog, looked at one under a microscope and invented Velcro." },
        { title: "Bubble wrap was supposed to be wallpaper", hook: "Bubble wrap started out as textured wallpaper. Nobody wanted it on their walls." },
        { title: "The first traffic light exploded", hook: "London's first traffic light ran on gas, and within weeks it exploded." },
        { title: "The cars that ran on burning wood", hook: "During World War Two, fuel was so scarce that thousands of cars in Europe ran on gas made from burning wood." },
        { title: "The melted chocolate bar behind the microwave", hook: "An engineer working on radar noticed the chocolate bar in his pocket had melted, and that led to the microwave oven." },
      ],
      watchOut: "Invention stories are full of myths. If the popular version is disputed, say so in one line rather than telling the legend as fact.",
    },
  ],
};

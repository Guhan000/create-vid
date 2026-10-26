// Bio styles, platform rules and example sets for the Bio Generator
// (/tools/bio-generator). The API prompt, the tool UI and the tool page all
// read from here, so a style's job and a platform's limit never drift apart.
//
// Sources (checked 2026-10-27):
// - Instagram: the bio field takes 150 characters; up to 5 links sit in their
//   own Links field under the bio (since April 2023). Instagram's "Breaking
//   down how Instagram Search works" (about.instagram.com, Aug 25, 2021): the
//   text typed into search "is by far the most important signal" and is
//   matched to "relevant usernames, bios, captions, hashtags and places"; its
//   tips are a handle or profile name related to your posts and a bio that
//   "includes keywords about who you are and what your profile is about".
// - TikTok: the bio field takes 80 characters. A clickable website link is
//   only offered to some accounts (tied to follower count and account type),
//   so a URL typed into the bio is plain text.
// Neither app documents how it counts emoji. bioLength() counts UTF-16 units,
// which is never lower than either app's count, so a bio that fits here fits.

export type BioPlatformId = "instagram" | "tiktok";

export type BioPlatform = {
  id: BioPlatformId;
  name: string;
  /** Characters the bio field accepts. */
  limit: number;
  /** What the model aims for, a little under the limit. */
  target: number;
  /** The limit and what sits around the bio, stated plainly. */
  rule: string;
  /** Where a link can go. */
  links: string;
};

export const BIO_PLATFORMS: BioPlatform[] = [
  {
    id: "instagram",
    name: "Instagram",
    limit: 150,
    target: 140,
    rule: "150 characters, line breaks allowed. Your name and username sit above it and are searchable too.",
    links: "Up to 5 links in their own Links field under the bio. The first one shows on the profile; the rest open from it.",
  },
  {
    id: "tiktok",
    name: "TikTok",
    limit: 80,
    target: 76,
    rule: "80 characters, line breaks allowed. That's about one sentence, so every word has to earn its place.",
    links: "A clickable website link appears only on accounts TikTok offers it to. A web address typed into the bio is plain text.",
  },
];

export const BIO_PLATFORM_BY_ID: Record<BioPlatformId, BioPlatform> = Object.fromEntries(BIO_PLATFORMS.map((p) => [p.id, p])) as Record<
  BioPlatformId,
  BioPlatform
>;

export type BioStyleId = "clear" | "audience" | "promise" | "lines" | "personality" | "minimal";

export type BioStyle = {
  id: BioStyleId;
  name: string;
  /** What the style does, one line (tool page + result chips). */
  job: string;
  /** When to pick it (tool page). */
  bestFor: string;
  /** Instruction for the model. */
  rule: string;
};

export const BIO_STYLES: BioStyle[] = [
  {
    id: "clear",
    name: "Says what you post",
    job: "Your topic in the words people search for.",
    bestFor: "New accounts, and anyone whose topic is something people type into search.",
    rule: "Say plainly what the account posts, using the words someone would type into search. The topic comes in the first five words. No wordplay.",
  },
  {
    id: "audience",
    name: "Who it's for",
    job: "Names the viewer, so the right people recognize themselves.",
    bestFor: "Accounts with a clear audience: beginners, parents, students, a job, a city.",
    rule: "Open with who the account is for ('For ...' or 'Helping ...'), then what they get from it. The audience must come from the user's description; never narrow it to a group the user didn't mention.",
  },
  {
    id: "promise",
    name: "What they get",
    job: "The reason to follow, in one line.",
    bestFor: "Accounts that teach, review or save people time.",
    rule: "State what following gives the viewer: the problem it solves or what they'll know. Concrete, not 'inspiration' or 'value'. Mention a posting schedule only if the user gave one.",
  },
  {
    id: "lines",
    name: "Line by line",
    job: "Two or three short lines that scan in a glance.",
    bestFor: "Profiles people skim on a phone, and bios with a next step at the end.",
    rule: "Two or three short lines separated by \\n: what you post, then who it's for or what makes it different, then the next step if there is one. No bullets or numbers at the start of lines.",
  },
  {
    id: "personality",
    name: "With personality",
    job: "Sounds like a person, still says the topic.",
    bestFor: "Creators whose voice is part of why people watch.",
    rule: "One wry, warm or self-aware line in the requested tone, plus the topic in plain words. The joke must not replace the topic. No puns that only work if you already know the account.",
  },
  {
    id: "minimal",
    name: "Minimal",
    job: "Under 40 characters, when the videos speak for you.",
    bestFor: "Established accounts and visual niches where the grid explains itself.",
    rule: "40 characters or fewer. A label for the account that still makes the topic obvious to a stranger. No emoji in place of words.",
  },
];

export const BIO_STYLE_BY_ID: Record<BioStyleId, BioStyle> = Object.fromEntries(BIO_STYLES.map((s) => [s.id, s])) as Record<BioStyleId, BioStyle>;

export const BIO_TONES = [
  { id: "friendly", label: "Friendly", rule: "Warm and plain, like you'd describe the account to a new friend." },
  { id: "witty", label: "Witty", rule: "Dry and light. Wit in the wording, never at the viewer's expense." },
  { id: "expert", label: "Expert", rule: "Calm and precise, like a good teacher. No jargon, no hype." },
  { id: "bold", label: "Bold", rule: "Short, confident, strong verbs. No hedging, no exclamation marks." },
] as const;

export type BioToneId = (typeof BIO_TONES)[number]["id"];

export const BIO_GOALS = [
  {
    id: "follow",
    label: "Follows",
    rule: "The bio's job is to earn a follow. Give the reason to follow; never write 'follow me' or 'follow for more'.",
  },
  {
    id: "link",
    label: "Link clicks",
    rule: "The user has a link in the profile's link field. End at least two bios, always including the lines style, with a few words pointing to it ('Recipes below', 'Shop the kit below'). Never write a URL or 'link in bio', and never say what the link is unless the user said.",
  },
  {
    id: "contact",
    label: "Enquiries",
    rule: "The user wants work or booking enquiries. End at least two bios, always including the lines style, with how to get in touch in a few words ('DM to book', 'Collabs: tap Email'). Never invent an email address, phone number or price.",
  },
] as const;

export type BioGoalId = (typeof BIO_GOALS)[number]["id"];

export const BIO_EMOJI_OPTIONS = [
  { id: "none", label: "No emojis", rule: "Use no emojis at all." },
  { id: "few", label: "A few", rule: "Use one emoji in at least three of the bios, where it replaces nothing and adds tone or marks a line. Never more than two in one bio." },
] as const;

export type BioEmojiId = (typeof BIO_EMOJI_OPTIONS)[number]["id"];

export const BIO_TOPIC_MIN = 3;
export const BIO_TOPIC_MAX = 200;
export const BIO_FACTS_MAX = 160;
export const BIO_MINIMAL_MAX = 40;
export const BIO_COUNT = BIO_STYLES.length;

export type GeneratedBio = { style: BioStyleId; text: string };

/** Length as the counter shows it: UTF-16 units, so most emoji count as two (never under what the apps count). */
export function bioLength(text: string): number {
  return text.length;
}

/**
 * What the tool shows before the first run: a real set for one example account
 * per platform, written to the same rules (and in the same style order) as the
 * generator, so the page is useful and crawlable before anyone types. Also the
 * generator's few-shot example.
 */
export const EXAMPLE_BIO_TOPIC = "Budget travel in Southeast Asia: routes, real costs and visa tips";
export const EXAMPLE_BIO_FACTS = "Based in Bangkok. New video every Tuesday.";

export const EXAMPLE_BIOS: Record<BioPlatformId, GeneratedBio[]> = {
  instagram: [
    { style: "clear", text: "Budget travel in Southeast Asia: routes, real costs and visa tips. New video every Tuesday from Bangkok." },
    { style: "audience", text: "For backpackers doing Southeast Asia on a budget, and anyone planning their first trip there. Based in Bangkok." },
    { style: "promise", text: "Know what a route really costs and which visa you need before you book. New video every Tuesday." },
    { style: "lines", text: "Southeast Asia on a budget\nRoutes, real costs, visas\nNew video every Tuesday from Bangkok" },
    { style: "personality", text: "I check the bus times so you don't have to. Budget travel in Southeast Asia, from Bangkok." },
    { style: "minimal", text: "Southeast Asia, on a budget." },
  ],
  tiktok: [
    { style: "clear", text: "Budget travel in Southeast Asia: routes, costs and visas. New every Tuesday." },
    { style: "audience", text: "For backpackers doing Southeast Asia on a budget. Based in Bangkok." },
    { style: "promise", text: "What each route costs and which visa you need, before you book." },
    { style: "lines", text: "Southeast Asia on a budget\nRoutes, costs, visas\nNew every Tuesday" },
    { style: "personality", text: "I check the bus times so you don't have to. SE Asia on a budget." },
    { style: "minimal", text: "Southeast Asia, on a budget." },
  ],
};

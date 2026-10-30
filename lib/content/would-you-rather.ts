// Relative imports only: the blog Remotion bundle (cover + OG cards) imports this file.
import { COMBINED_NOTCH, COMBINED_SAFE, FRAME } from "./video-specs";

// Would you rather questions, categories, AI vibes and the split-card layout
// for the Would You Rather Generator (/tools/would-you-rather-generator) and
// the post "Would You Rather Questions" (/blog/would-you-rather-questions).
// The tool's Shuffle draws from WYR_CATEGORIES, the post lists the same
// questions, and the API prompt reads the vibe rules from here, so the three
// never drift apart. Every question is original. Each option is written to
// stand on its own (it's printed alone on half of the card), and every pair
// was checked against the balance test in WYR_TESTS.

export type WyrQuestion = { a: string; b: string };

export type WyrCategoryId = "funny" | "hard" | "deep" | "kids" | "teens" | "couples" | "food" | "superpowers" | "work" | "travel";

export type WyrCategory = {
  id: WyrCategoryId;
  name: string;
  /** Chip label in the tool. */
  short: string;
  /** Who the list is for and when it works, one or two sentences for the post. */
  intro: string;
  questions: WyrQuestion[];
};

export const WYR_CATEGORIES: WyrCategory[] = [
  {
    id: "funny",
    name: "Funny would you rather questions",
    short: "Funny",
    intro: "Silly, harmless and easy to picture, so nobody has to think hard before they answer. Start a group or a video with these.",
    questions: [
      { a: "narrate everything you do in a sports-commentator voice", b: "hear dramatic movie music every time you walk into a room" },
      { a: "have a pet goose that follows you to work", b: "have a pigeon that reports everything you do to your mom" },
      { a: "always have one slightly wet sock", b: "always have a tiny pebble in your shoe" },
      { a: "sneeze every time someone says your name", b: "hiccup every time you tell a lie" },
      { a: "have your search history read out at your wedding", b: "have your camera roll shown at your job interview" },
      { a: "only be able to speak in questions", b: "only be able to speak in rhymes" },
      { a: "have autocorrect change every third word to banana", b: "have your keyboard type in random capital letters" },
      { a: "laugh out loud whenever you're nervous", b: "yawn loudly whenever someone talks to you" },
      { a: "have every door you open squeak like a dog toy", b: "have every chair you sit on make a whoopee-cushion noise" },
      { a: "be followed everywhere by a mariachi band", b: "be followed everywhere by one very serious bagpipe player" },
      { a: "have hair that changes color with your mood", b: "have a nose that glows whenever you're hungry" },
      { a: "trip over nothing in public once a day", b: "wave back at someone who wasn't waving at you once a day" },
    ],
  },
  {
    id: "hard",
    name: "Hard would you rather questions",
    short: "Hard",
    intro: "Two options that both cost something real. These start arguments, which is the point: people defend their pick and the conversation keeps going.",
    questions: [
      { a: "know every secret your friends keep about you", b: "never find out what anyone really thinks of you" },
      { a: "lose every photo and video you've ever taken", b: "lose every message and contact on your phone" },
      { a: "travel back in time and never return", b: "travel forward in time and never return" },
      { a: "have unlimited money but no close friends", b: "have amazing friends but always just scrape by" },
      { a: "relive the same ordinary day for a year", b: "skip a whole year of your life" },
      { a: "always say exactly what you're thinking", b: "never be able to share your opinion again" },
      { a: "give up the internet for a year", b: "give up music for the rest of your life" },
      { a: "be world-famous and never have privacy again", b: "be completely unknown and do exactly what you want" },
      { a: "forget everything you learned in the last five years", b: "forget your five happiest memories" },
      { a: "be the smartest person in every room", b: "be the person everyone in the room likes most" },
      { a: "have a job you love that barely pays", b: "have a job you hate that pays three times as much" },
      { a: "always know when someone is lying to you", b: "always be believed, even when you lie" },
    ],
  },
  {
    id: "deep",
    name: "Deep would you rather questions",
    short: "Deep",
    intro: "Slower questions that say something about the person answering. Better one at a time, with a \"why?\" after each, than as a rapid-fire round.",
    questions: [
      { a: "have one conversation with your future self", b: "have one conversation with your younger self" },
      { a: "be remembered for something you made", b: "be remembered for how you treated people" },
      { a: "live a long, quiet life", b: "live a short life full of adventure" },
      { a: "get an honest answer to one question about the universe", b: "get an honest answer to one question about yourself" },
      { a: "change one decision from your past", b: "see one moment from your future" },
      { a: "have a few friends who'd do anything for you", b: "have lots of friends who make every day fun" },
      { a: "be truly great at one thing", b: "be pretty good at everything" },
      { a: "live your whole life in one town with everyone you love nearby", b: "live all over the world and visit home once a year" },
      { a: "never feel anxious again", b: "never feel bored again" },
      { a: "relive your best year once more", b: "get one extra year at the end of your life" },
      { a: "be loved by many people who barely know you", b: "be loved by a few people who know everything about you" },
      { a: "always tell the truth, even when it hurts", b: "always be kind, even when it means leaving something out" },
    ],
  },
  {
    id: "kids",
    name: "Would you rather questions for kids",
    short: "Kids",
    intro: "Big, bright, picture-it-instantly choices with no wrong answer and nothing scary. They work from about age five, in class, in the car or at the dinner table.",
    questions: [
      { a: "have a dragon as a pet", b: "be a dragon for one day" },
      { a: "be able to talk to animals", b: "be able to talk to your toys" },
      { a: "live in a treehouse", b: "live in a submarine" },
      { a: "eat pizza for every meal for a week", b: "eat ice cream for every meal for a week" },
      { a: "be as tall as a giraffe", b: "be as small as a mouse" },
      { a: "have a slide from your bedroom to the kitchen", b: "have a trampoline instead of a bedroom floor" },
      { a: "have recess all day", b: "go on a field trip every day" },
      { a: "ride a dinosaur to school", b: "fly a tiny plane to school" },
      { a: "have a robot that cleans your room", b: "have a robot that makes any snack you want" },
      { a: "be the fastest runner in the world", b: "be the highest jumper in the world" },
      { a: "have a sleepover in a museum", b: "have a sleepover in an aquarium" },
      { a: "have a cat that can talk", b: "have a dog that can fly" },
    ],
  },
  {
    id: "teens",
    name: "Would you rather questions for teens",
    short: "Teens",
    intro: "Phones, school, friends and being seen online: the stakes teenagers actually care about. Good for youth groups, group chats and classroom warm-ups.",
    questions: [
      { a: "have a phone that dies at 20% every day", b: "have a phone with a cracked screen forever" },
      { a: "always be 10 minutes late", b: "always be 30 minutes early" },
      { a: "have your parents comment on every post you make", b: "have your teacher show one of your videos to the class" },
      { a: "go viral once for something embarrassing", b: "never go viral at all" },
      { a: "skip the rest of school and start working now", b: "stay in school two extra years with your friends" },
      { a: "have unlimited data forever", b: "never wait in a line again" },
      { a: "only be able to text in emojis", b: "only be able to send voice notes" },
      { a: "know the lyrics to every song ever written", b: "be able to play any instrument by ear" },
      { a: "get your dream car at 17", b: "get your own apartment at 18" },
      { a: "go a month without your phone", b: "go a year without social media" },
      { a: "have a famous best friend", b: "be famous yourself for one week" },
      { a: "be the best player on a losing team", b: "be the worst player on a winning team" },
    ],
  },
  {
    id: "couples",
    name: "Would you rather questions for couples",
    short: "Couples",
    intro: "Light enough for a first date, revealing enough for a tenth. Each one says something about how the two of you like to spend time.",
    questions: [
      { a: "plan every date yourself", b: "be surprised by every date" },
      { a: "take a road trip with no plan at all", b: "take a fully planned trip somewhere you've always wanted to go" },
      { a: "cook dinner together every night", b: "try a new restaurant together every week" },
      { a: "know everything your partner thinks for one day", b: "have your partner know everything you think for one day" },
      { a: "relive your first date", b: "skip ahead and see your tenth anniversary" },
      { a: "always agree on what to eat", b: "always agree on what to watch" },
      { a: "get a long handwritten letter", b: "get a surprise weekend away" },
      { a: "live in a tiny house by the beach", b: "live in a big apartment in the city" },
      { a: "share one phone", b: "share one closet" },
      { a: "have your love story turned into a movie", b: "have your love story turned into a song" },
      { a: "slow dance in the kitchen", b: "sing badly together in the car" },
      { a: "spend a weekend somewhere with no phone signal", b: "spend a weekend in a hotel with room service and no plans" },
    ],
  },
  {
    id: "food",
    name: "Food would you rather questions",
    short: "Food",
    intro: "Everyone has strong feelings about food, so these split a room almost every time. Easy to answer, easy to argue about.",
    questions: [
      { a: "give up cheese forever", b: "give up chocolate forever" },
      { a: "only eat breakfast foods", b: "only eat food on a stick" },
      { a: "eat your favorite meal every day", b: "never eat the same meal twice" },
      { a: "have every snack be slightly spicy", b: "have every drink be slightly salty" },
      { a: "be a world-class chef who can't taste anything", b: "be a terrible cook with a perfect sense of taste" },
      { a: "only eat food from one country", b: "only eat food you cooked yourself" },
      { a: "get fries with every meal", b: "get dessert with every meal" },
      { a: "eat a cooked bug once", b: "never eat your favorite snack again" },
      { a: "drink only water for the rest of your life", b: "give up bread for the rest of your life" },
      { a: "have a famous dish named after you", b: "own a tiny restaurant that's always full" },
      { a: "eat soup with a fork", b: "eat cereal with chopsticks" },
      { a: "only eat sweet food", b: "only eat savory food" },
    ],
  },
  {
    id: "superpowers",
    name: "Superpower would you rather questions",
    short: "Superpowers",
    intro: "Two powers, each with a limit, so neither one is an obvious win. Fantasy questions like these are the easiest to illustrate in a video.",
    questions: [
      { a: "fly, but only as fast as you can walk", b: "teleport, but only to places you've already been" },
      { a: "read minds", b: "become invisible" },
      { a: "stop time for 10 seconds once a day", b: "rewind time by 10 seconds once a day" },
      { a: "talk to animals", b: "speak every human language" },
      { a: "never need to sleep", b: "never need to eat" },
      { a: "breathe underwater", b: "survive in outer space" },
      { a: "have super strength", b: "have super speed" },
      { a: "control the weather in your town", b: "control the volume of every sound around you" },
      { a: "shrink to the size of an ant whenever you want", b: "grow to the size of a building whenever you want" },
      { a: "see 10 minutes into the future", b: "watch any moment from the past" },
      { a: "heal anyone else", b: "never get hurt yourself" },
      { a: "copy any skill after watching it once", b: "learn any subject by sleeping on the book" },
    ],
  },
  {
    id: "work",
    name: "Would you rather questions for work",
    short: "Work",
    intro: "Safe-for-the-office icebreakers: no personal topics, nothing anyone would mind answering in front of their manager. Use one to open a meeting or a team call.",
    questions: [
      { a: "work a four-day week", b: "work from anywhere in the world" },
      { a: "have a boss who checks in every hour", b: "have a boss who never replies" },
      { a: "get a 20% raise", b: "get a four-day week at the same pay" },
      { a: "spend your whole day in meetings", b: "never have a meeting again but answer 200 emails a day" },
      { a: "lead a small team", b: "be the top expert with no one to manage" },
      { a: "give a speech to 1,000 people", b: "sing one song at the office party" },
      { a: "have the desk with the best view", b: "have the desk closest to the snacks" },
      { a: "always have perfect Wi-Fi", b: "always have perfect coffee" },
      { a: "work with your best friend", b: "work for your best friend" },
      { a: "retire at 40 with just enough", b: "work until 70 doing something you love" },
      { a: "be famous in your industry", b: "be rich and unknown" },
      { a: "work in a totally silent office", b: "work in an office where music is always on" },
    ],
  },
  {
    id: "travel",
    name: "Travel would you rather questions",
    short: "Travel",
    intro: "Places, trips and ways to get there. Good for road trips, travel content and anyone planning where to go next.",
    questions: [
      { a: "visit every country once", b: "live in one country you love forever" },
      { a: "travel everywhere by train", b: "travel everywhere by boat" },
      { a: "explore the deep ocean", b: "explore outer space" },
      { a: "go on a trip with no phone", b: "go on a trip with a phone but no money" },
      { a: "only ever visit cold places", b: "only ever visit hot places" },
      { a: "get one free first-class flight every year", b: "get free hotel stays wherever you go" },
      { a: "climb the tallest mountain on Earth", b: "dive to the deepest shipwreck" },
      { a: "see the northern lights", b: "see a total solar eclipse" },
      { a: "spend a month in a cabin in the woods", b: "spend a month on a houseboat" },
      { a: "take a road trip with your family", b: "go backpacking alone" },
      { a: "speak every language but never travel", b: "travel anywhere but only speak your own language" },
      { a: "stay in a castle for a week", b: "stay in a rainforest treehouse for a week" },
    ],
  },
];

export const WYR_CATEGORY_BY_ID: Record<WyrCategoryId, WyrCategory> = Object.fromEntries(WYR_CATEGORIES.map((c) => [c.id, c])) as Record<
  WyrCategoryId,
  WyrCategory
>;

export const WYR_QUESTION_TOTAL = WYR_CATEGORIES.reduce((sum, c) => sum + c.questions.length, 0);

/** "Would you rather fly… or teleport…?" */
export function wyrText(q: WyrQuestion): string {
  return `Would you rather ${q.a} or ${q.b}?`;
}

/** The option as printed on its half of the card: first letter capitalized. */
export function wyrOption(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* ── The AI generator ───────────────────────────────────────────────── */

export type WyrVibeId = "funny" | "hard" | "deep" | "kids";

export type WyrVibe = { id: WyrVibeId; label: string; rule: string };

export const WYR_VIBES: WyrVibe[] = [
  { id: "funny", label: "Funny", rule: "Silly, harmless and easy to picture. Both options should make people laugh; neither should be gross for its own sake." },
  { id: "hard", label: "Hard", rule: "Both options cost something real, so the choice is genuinely difficult and people will argue for their pick." },
  { id: "deep", label: "Deep", rule: "Thoughtful choices about values, memories, relationships or time that say something about the person answering." },
  { id: "kids", label: "For kids", rule: "For ages 5 to 10: simple words, bright and imaginative, nothing scary, no injuries, no romance, nothing about bodies or money worries." },
];

export const WYR_VIBE_BY_ID: Record<WyrVibeId, WyrVibe> = Object.fromEntries(WYR_VIBES.map((v) => [v.id, v])) as Record<WyrVibeId, WyrVibe>;

export const WYR_COUNT = 10;
export const WYR_TOPIC_MIN = 2;
export const WYR_TOPIC_MAX = 80;
/** Longest option the card can print at a readable size, in characters. */
export const WYR_OPTION_MAX = 90;

/** The tool's starting set, also the model's quality bar in the prompt. Not used anywhere else. */
export const EXAMPLE_WYR_TOPIC = "Space";
export const EXAMPLE_WYR_VIBE: WyrVibeId = "funny";
export const EXAMPLE_WYR_SET: WyrQuestion[] = [
  { a: "be the first person to walk on Mars", b: "be the first person to see a whale from the Moon through a telescope" },
  { a: "live on a space station with a perfect view of Earth", b: "live on Earth with a telescope that can see any planet up close" },
  { a: "float in zero gravity every night while you sleep", b: "jump six times higher than now during the day" },
  { a: "have a pet alien that only speaks in beeps", b: "have a pet robot that only speaks in old movie quotes" },
  { a: "eat space food for a year", b: "drink only recycled astronaut water for a month" },
  { a: "name a newly discovered star", b: "name a newly discovered planet" },
  { a: "spend a year alone on the Moon", b: "spend a year on a crowded spaceship with 50 strangers" },
  { a: "see Saturn's rings up close", b: "watch a sunrise from orbit" },
  { a: "get stuck in a spacesuit that itches", b: "get stuck in a rocket with a playlist of one song" },
  { a: "find out aliens exist but never meet them", b: "meet an alien that nobody believes you met" },
];

/* ── The card (1080 × 1920 PNG) ─────────────────────────────────────── */

/** Colors of the two halves. Picked for white text at 4.5:1 or better. */
export const WYR_COLORS = { a: "#C93636", b: "#2459B8", or: "#F0F1F3", orInk: "#06060A" } as const;

/**
 * Where text may go on the card: inside the box TikTok, Reels and Shorts all
 * leave clear (lib/content/video-specs.ts), split at its middle so each
 * option gets an equal height and the OR badge sits on the seam. Everything is
 * centered on the safe box, which sits slightly left of the frame's middle
 * because the apps' buttons are on the right. The lower option is narrower so
 * it also clears TikTok's button column (COMBINED_NOTCH).
 */
export const WYR_CARD = (() => {
  const s = COMBINED_SAFE;
  const cx = s.x + s.w / 2;
  const seam = s.y + s.h / 2;
  const orRadius = 64;
  const label = { y: s.y + 4, h: 72 };
  // Each option keeps 16 px clear of the OR badge and of the label.
  const gap = orRadius + 16;
  const half = seam - gap - (label.y + label.h + 16);
  const bHalfWidth = Math.min(s.w / 2, (COMBINED_NOTCH?.x ?? s.x + s.w) - cx - 8);
  return {
    frame: FRAME,
    safe: s,
    cx,
    seam,
    label,
    a: { x: s.x, y: seam - gap - half, w: s.w, h: half },
    b: { x: cx - bHalfWidth, y: seam + gap, w: bHalfWidth * 2, h: half },
    orRadius,
  };
})();

/** Largest and smallest option text on the 1080-wide card, in px. */
export const WYR_FONT = { max: 96, min: 40, step: 4, lineHeight: 1.12 } as const;

/**
 * Estimated font size (px on the 1080-wide card) at which `text` fits `box`
 * when wrapped, using an average bold glyph width. The PNG measures real text
 * with canvas; this estimate sizes the HTML preview and the Remotion art so
 * they look the same without a canvas.
 */
export function wyrFontSize(text: string, box: { w: number; h: number }): number {
  const words = text.split(/\s+/).filter(Boolean);
  for (let size: number = WYR_FONT.max; size >= WYR_FONT.min; size -= WYR_FONT.step) {
    const perLine = Math.max(1, Math.floor(box.w / (size * 0.6)));
    let lines = 1;
    let used = 0;
    for (const w of words) {
      const add = used ? w.length + 1 : w.length;
      if (used && used + add > perLine) {
        lines += 1;
        used = w.length;
      } else {
        used += add;
      }
    }
    const longest = Math.max(...words.map((w) => w.length));
    if (lines * size * WYR_FONT.lineHeight <= box.h && longest <= perLine) return size;
  }
  return WYR_FONT.min;
}

export function cardFileName(index: number): string {
  return `would-you-rather-${String(index + 1).padStart(2, "0")}-1080x1920.png`;
}

/* ── Video handoff ──────────────────────────────────────────────────── */

/** A faceless-form brief for a round of questions, read top to bottom by the script writer. */
export function wyrBrief(questions: WyrQuestion[], topic?: string): string {
  const picked = questions.slice(0, 5);
  return [
    `A "would you rather" Short${topic ? ` about ${topic}` : ""} with ${picked.length} rounds, easiest first and hardest last.`,
    "Open with one line telling viewers to pick fast and keep track of their answers. For each round, read the question, show one scene for the first option and one for the second, then count down \"three, two, one\" before the next round.",
    "End by asking viewers to comment their picks as letters, like A, B, B, A, A.",
    "",
    ...picked.map((q, i) => `${i + 1}. ${wyrText(q)}`),
  ].join("\n");
}

/* ── For the post ───────────────────────────────────────────────────── */

/** What makes a question work. The post's balance section and the AI prompt both use these. */
export const WYR_TESTS = [
  {
    id: "pull",
    name: "Both sides pull",
    rule: "Each option is about as tempting, or as painful, as the other.",
    detail: "If nearly everyone picks the same side, there's nothing to talk about. Two good options or two bad ones both work; one good and one bad doesn't.",
  },
  {
    id: "size",
    name: "Same size",
    rule: "The two options cost or win about the same amount.",
    detail: "\"A free coffee or a free car\" isn't a choice. Match the stakes, then make them different in kind: money against time, comfort against freedom.",
  },
  {
    id: "picture",
    name: "Instant picture",
    rule: "Someone can imagine each option within two seconds.",
    detail: "Concrete beats abstract. \"Have a pet goose that follows you to work\" lands faster than \"have mild inconvenience every day\".",
  },
  {
    id: "why",
    name: "A reason to argue",
    rule: "Picking a side says something about what you value.",
    detail: "The best questions get a \"why?\" afterwards. Money against friends, safety against adventure, past against future: each side has a case to make.",
  },
] as const;

/** Lopsided questions and how we'd fix them, for the post's rewrite section. */
export const WYR_FIXES: { before: WyrQuestion; problem: string; after: WyrQuestion }[] = [
  {
    before: { a: "win $1 million", b: "win a free sandwich" },
    problem: "One option is obviously better. Nobody has to think.",
    after: { a: "win $1 million that you have to spend in one day", b: "get $1,000 every month for the rest of your life" },
  },
  {
    before: { a: "be happy", b: "be rich" },
    problem: "Too abstract to picture, and \"be happy\" wins by definition.",
    after: { a: "have a dream house in a town where you know nobody", b: "have a small apartment next door to your best friends" },
  },
  {
    before: { a: "fight one horse-sized duck", b: "fight a hundred duck-sized horses" },
    problem: "Already one of the most-asked questions online, so it gets the same jokes every time.",
    after: { a: "have a goose as a bodyguard", b: "have a very small, very confident cat as a bodyguard" },
  },
  {
    before: { a: "lose your arms", b: "lose your legs" },
    problem: "Grim, and it turns a game into a conversation about disability that nobody signed up for.",
    after: { a: "only be able to use your left hand for a week", b: "only be able to hop for a day" },
  },
  {
    before: { a: "be able to fly", b: "be invisible" },
    problem: "Fine, but so familiar that people answer on autopilot.",
    after: { a: "fly, but only when nobody is watching", b: "be invisible, but only to people you've never met" },
  },
];

/** Ways to play in a group, for the post. */
export const WYR_GAMES = [
  { name: "Classic round", how: "One person asks, everyone answers at once on the count of three by pointing left for the first option or right for the second. Then each side gets one sentence to defend its pick." },
  { name: "Minority wins", how: "Play like the classic round, but whoever lands on the smaller side scores a point. It rewards guessing how the room thinks, not just picking what you'd want." },
  { name: "Chain", how: "Whatever option wins becomes the first half of the next question. \"Live in a treehouse\" stays on the table until something beats it." },
  { name: "Write your own", how: "Everyone writes one question on a slip of paper. The asker reads them out without saying who wrote which, and the group guesses the author after answering." },
] as const;

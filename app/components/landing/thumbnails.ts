// design-tokens-ignore-file: illustration palette for mock video thumbnails (art, not UI chrome).
// Shared gradient palette + mock showcase data for the marketing surfaces.
// Kept deterministic so the landing renders identically on server and client.

export const THUMB_GRADIENTS = [
  "linear-gradient(160deg,#1a2740,#0a0f1c)",
  "linear-gradient(160deg,#2a1836,#120a1c)",
  "linear-gradient(160deg,#0f2b28,#08140f)",
  "linear-gradient(160deg,#33220f,#160c05)",
  "linear-gradient(160deg,#0d1c33,#070d18)",
  "linear-gradient(160deg,#301a1a,#150808)",
  "linear-gradient(160deg,#1c2a10,#0c1206)",
  "linear-gradient(160deg,#241033,#0e0618)",
  "linear-gradient(160deg,#08252b,#041013)",
  "linear-gradient(160deg,#2b2410,#131005)",
  "linear-gradient(160deg,#101a2e,#060b16)",
  "linear-gradient(160deg,#2c1220,#150610)",
] as const;

export type ShowcaseVideo = {
  c1: string;
  c2: string;
  title: string;
  plat: string;
  dur: string;
  views: string;
  grad: string;
};

const raw: Array<[string, string, string, string, string, string]> = [
  ["WHY THE OCEAN", "GLOWS AT NIGHT", "Deep-sea bioluminescence", "TikTok", "62s", "2.4M"],
  ["3 HABITS THAT", "REWIRE YOUR BRAIN", "Neuroscience morning routine", "Reels", "58s", "1.8M"],
  ["THE $12 GADGET", "THAT WENT VIRAL", "Kitchen gadget review", "TikTok", "44s", "3.1M"],
  ["WHAT NASA FOUND", "ON EUROPA", "Space discovery explainer", "YouTube", "90s", "912K"],
  ["STOP DOING THIS", "BEFORE BED", "Sleep science tips", "Reels", "51s", "1.2M"],
  ["HOW COFFEE", "ACTUALLY WORKS", "Caffeine science", "TikTok", "47s", "684K"],
  ["THE CITY THAT", "BANNED CARS", "Urban design story", "Shorts", "55s", "1.5M"],
  ["5 AI TOOLS", "NOBODY TALKS ABOUT", "Productivity stack", "TikTok", "49s", "2.2M"],
  ["INSIDE A", "$2M SNEAKER VAULT", "Collector tour", "Reels", "63s", "947K"],
  ["THE MATH TRICK", "SCHOOLS SKIP", "Mental math explainer", "Shorts", "41s", "1.1M"],
  ["WHY AIRLINES", "OVERBOOK FLIGHTS", "Economics explainer", "YouTube", "74s", "758K"],
  ["THIS PLANT", "EATS METAL", "Botany deep-dive", "TikTok", "57s", "1.6M"],
];

export const SHOWCASE_VIDEOS: ShowcaseVideo[] = raw.map((r, i) => ({
  c1: r[0],
  c2: r[1],
  title: r[2],
  plat: r[3],
  dur: r[4],
  views: r[5],
  grad: THUMB_GRADIENTS[i % THUMB_GRADIENTS.length],
}));

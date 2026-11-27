import type { NicheEntry } from "../niches";
import { CLIP_COST } from "../ai-clip-costs";
import { contentAssetUrl } from "../assets";
import { AI_FILM_COST, COST_60, n } from "../video-costs";
import { AI_MAX_REFERENCES } from "@/lib/ai-media/images";
import { dialogueWordBudget } from "@/lib/ai-film/timing";

// /videos/ai-fantasy: the "AI fantasy video generator" page. Fantasy is the
// genre where AI Film earns its keep (dragons, armor, spells: nothing stock
// footage can show), so the CTA opens AI Film with the brief as ?prompt=
// (AiFilmForm reads it on mount). Every setting named here exists:
//  - AI Film (app/dashboard/components/ai-film/AiFilmForm.tsx): Sound
//    "Dialogue + sound" / "Sound effects only", Voice style Natural /
//    Expressive, Background music on by default, Auto / 30s / 60s / 90s,
//    quality High (768p) / Ultra (1080p), the shared style list incl.
//    "Dark Fantasy", "Digital Art", "Anime", "Oil Painting"
//    (lib/video-styles/catalog.ts), up to AI_MAX_REFERENCES references
//    tagged character / object / place (lib/ai-media/images.ts), Next
//    episode. Line budget from lib/ai-film/timing.ts.
//  - AI Clip: Kling 4.0, start frame, 8 s at 720p (CLIP_COST.kling8).
//  - Faceless: Animated AI Scenes (full_ai) and Moving image with the Dark
//    Fantasy style.
//  - YouTube auto-post marks videos not made for kids
//    (workers/social-scheduler.ts), so kid-directed cozy fantasy is uploaded
//    by hand.
// Samples: live web copies reused as-is, no new renders: the knight and the
// black dragon (AI Film, also on /for/instagram-reels), the hatching dragon
// egg (AI Clip, /for/instagram-reels) and the koi that becomes a dragon
// (AI Clip, /videos/ai-animal). /blog/fantasy-story-ideas keeps the idea
// lists; /ai-film keeps the general film how-to.

const SHOT_SECONDS = 6;
const LINE_WORDS = dialogueWordBudget(SHOT_SECONDS);

export const AI_FANTASY: NicheEntry = {
  slug: "ai-fantasy",
  status: "live",
  name: "AI fantasy",
  noun: "fantasy",
  summary: "Dragons, quests and dark-fantasy lore as short films where the characters speak, creature reveals and narrated legends, with one cast kept across a whole series.",
  meta: {
    title: "AI Fantasy Video Generator: Dragons, Quests & Lore | CreatVid",
    description:
      "Make fantasy videos with AI: knights, dragons and dark-fantasy worlds as short films where characters speak, with the same cast in every episode.",
    keywords: [
      "ai fantasy video generator",
      "fantasy video maker",
      "ai fantasy story video",
      "dark fantasy video generator",
      "ai dragon video generator",
      "fantasy shorts maker",
    ],
  },
  ogImage: "niche-ai-fantasy.jpg",
  publishedAt: "2026-11-27",
  updatedAt: "2026-11-27",
  hero: {
    title: "AI Fantasy Video Generator",
    accent: "Fantasy",
    lead: "Describe a scene, like an apprentice returning a stolen egg to a dragon, and get a short fantasy film: the shots planned for you, the characters speaking their own lines, the roar and the wind in the sound. Then keep the same hero, dragon and castle for the next episode.",
    points: [
      "Characters speak their own lines, lip-synced in the shot",
      `Up to ${AI_MAX_REFERENCES} references: your hero, your sword, your castle`,
      "Dark Fantasy, Digital Art, Anime and Oil Painting looks",
    ],
  },
  createPath: "/dashboard/create/ai-film",
  brief: {
    label: "Describe your fantasy scene",
    value:
      "Epic fantasy, 30 seconds. At dawn, a young blacksmith's apprentice named Wren climbs a frozen mountain to return a glowing egg to a huge silver dragon. The dragon blocks the cave, smoke curling from its nostrils. Wren holds up the egg: \"I didn't steal it. I found it.\" The dragon lowers its head: \"Then why does it know your name?\" The egg cracks, and a tiny dragon climbs onto Wren's shoulder. Cold blue light, blowing snow, one warm glow from the egg.",
    ideas: [
      "A knight asks a dragon for directions and gets a lecture instead",
      "A blacksmith forges a sword that refuses to be sold",
      "A cursed lighthouse keeper hears the sea say his name",
      "An elf ranger tracks footprints that turn out to be her own",
    ],
  },
  studio: { voice: "Characters speak their lines", captions: "Optional", music: "Score + scene sound", spec: "9:16 · 30s" },
  faqLead: "What creators ask before starting a fantasy channel.",
  samples: [
    {
      video: contentAssetUrl("for/instagram-reels/knight-dragon-web.mp4"),
      poster: contentAssetUrl("for/instagram-reels/knight-dragon.webp"),
      label: "A knight faces a black dragon · AI Film",
    },
    {
      video: contentAssetUrl("for/instagram-reels/dragon-egg-web.mp4"),
      poster: contentAssetUrl("for/instagram-reels/dragon-egg.webp"),
      label: "A dragon egg hatches · AI Clip",
    },
    {
      video: contentAssetUrl("niche/ai-animal/koi-dragon-web.mp4"),
      poster: contentAssetUrl("niche/ai-animal/koi-dragon.webp"),
      label: "A koi becomes a golden dragon · AI Clip",
    },
  ],
  hooks: {
    title: "Fantasy hooks that start a story",
    lead: "A fantasy hook drops the viewer inside a world that already has rules, then breaks one. No \"in a land far away\": name the danger, the rule or the stakes in the first line. Each of these works spoken by a character or as on-screen text over the first shot.",
    items: [
      "The dragon gave me one rule: never look at its left eye.",
      "Every king of this kingdom has died on his birthday. Tomorrow is mine.",
      "This sword picked its owner 400 years ago. Today it changed its mind.",
      "Part 3: the egg from my grandmother's attic is hatching.",
      "The bridge troll stopped taking gold. Now he charges secrets.",
      "The map only shows the castle when it rains.",
      "POV: your familiar is a goblin, and it's judging you.",
      "Nobody comes back through the Ember Gate. Tonight, someone knocked.",
    ],
  },
  script: {
    title: "A 30-second fantasy film, shot by shot",
    lead: `This is the brief in the hero card above, as five ${SHOT_SECONDS}-second shots, with the characters speaking their own lines. Each line stays at ${LINE_WORDS} words or fewer, because that's what fits a ${SHOT_SECONDS}-second shot with room for the action. The last beat is a reveal, not an ending, so episode two writes itself.`,
    name: "The Egg on Frostpeak",
    length: "30s · 9:16 · AI Film",
    beats: [
      {
        time: "0–6s",
        label: "Hook · Wren, out of breath",
        line: "I came to give it back.",
        visual: "A small figure in a wool cloak climbs a frozen ridge at dawn, wind tearing at the cloak, a warm glow leaking through the satchel.",
      },
      {
        time: "6–12s",
        label: "The threat · Dragon, deep and slow",
        line: "Thieves don't climb back up, little one.",
        visual: "A huge silver dragon uncoils across the cave mouth, smoke curling from its nostrils, its shadow swallowing Wren whole.",
      },
      {
        time: "12–18s",
        label: "The plea · Wren, holding up the egg",
        line: "I didn't steal it. I found it.",
        visual: "Close on Wren's raw, cold hands lifting a glowing amber egg; the light catches the dragon's eye, which narrows.",
      },
      {
        time: "18–24s",
        label: "The turn · Dragon, lowering its head",
        line: "Then why does it know your name?",
        visual: "The dragon's head comes down level with Wren. Inside the egg, something taps three times.",
      },
      {
        time: "24–30s",
        label: "The reveal · no dialogue",
        line: "A tiny chirp. Then silence.",
        visual: "The shell cracks, and a palm-sized dragon climbs onto Wren's shoulder and curls its tail around her neck. The big dragon goes very still. Cut to black.",
      },
    ],
  },
  settings: {
    title: "Best settings for fantasy videos",
    lead: "Fantasy asks more of an AI video tool than most genres: the same hero across shots, creatures with weight, a world that doesn't change color halfway through. These are the settings that hold a fantasy world together in CreatVid, and why.",
    items: [
      {
        label: "Look",
        value: "Dark Fantasy or Digital Art",
        why: "Dark Fantasy gives fog, candlelight, ancient stone and a muted palette, the look of grim, mythic stories. Digital Art is polished concept art with richer color, better for bright high fantasy and quests. Anime suits rivalries and magic duels; Oil Painting suits legends told like old paintings. Pick one per series and keep it.",
      },
      {
        label: "Sound",
        value: "Dialogue + sound · Expressive",
        why: "With Dialogue + sound, each character speaks inside the shot with the wind, the fire and the roar underneath. Expressive voice style gives livelier, more emotional delivery, right for a dragon's threat or a villain's sneer, and can bring its own music, so no extra score is added. Natural keeps voices clear and steady for quiet, eerie scenes, with a quiet score under them that dips whenever someone speaks.",
      },
      {
        label: "Same cast every shot",
        value: `References · up to ${AI_MAX_REFERENCES} images`,
        why: "Upload a picture of your hero, your dragon and your castle, and tag each one as a character or a place (an enchanted sword would be an object). AI Film builds every shot from them, so the armor, the scar and the color of the dragon stay put. Without references, describe each character the same way in every prompt.",
      },
      {
        label: "Quality",
        value: "High to test, Ultra for the battle",
        why: `High renders 768p shots: a 30-second film costs ${n(AI_FILM_COST.high30)} credits and 60 seconds ${n(AI_FILM_COST.high60)}. Ultra renders 1080p for ${n(AI_FILM_COST.ultra60)} credits per 60 seconds, worth it for armor, scales and fire, where detail is the point. Test the story on High first.`,
      },
      {
        label: "Creature reveals",
        value: "AI Clip · Kling 4.0 · 8s · 720p",
        why: `A single impossible shot (an egg hatching, a koi turning into a dragon) is an AI Clip, not a film: ${n(CLIP_COST.kling8)} credits for 8 seconds on Kling 4.0, sound included. Use an image of your creature, like a frame from one of your films, as the start frame, so the reveal matches the creature people already know.`,
      },
      {
        label: "Narrated lore",
        value: "Faceless · Animated AI Scenes · Dark Fantasy",
        why: `For lore videos told by a narrator (the history of a cursed kingdom, the five dragons of the north), use Faceless instead: an AI voice reads the legend over animated scenes for ${n(COST_60.fullAiHigh)} credits per 60 seconds. Moving image with Low image quality animates still paintings for ${n(COST_60.movingLow)} credits, for daily posting.`,
      },
    ],
  },
  subgenres: {
    title: "Six kinds of fantasy video and how to make each",
    lead: "Fantasy channels that grow usually own one of these lanes and use one or two others to bring viewers in. Each lane leans on a different mode and look.",
    items: [
      {
        name: "Epic battle moments",
        what: "One clash at its peak: a knight at a burning gate, a mage holding a bridge, a duel in the rain. No setup, all stakes.",
        look: "AI Film, Dark Fantasy or Cinematic, Ultra, Expressive voices.",
        hook: "Three hundred men held this gate. Now it's just me.",
      },
      {
        name: "Creature reveals",
        what: "An egg hatches, a statue opens its eyes, a fish becomes a dragon. One shot, one transformation, made to be replayed.",
        look: "AI Clip, Kling 4.0, 8 seconds, a still of the creature as start frame.",
        hook: "Don't look away when the egg starts glowing.",
      },
      {
        name: "Dark fantasy lore",
        what: "A narrator tells the history of a world that doesn't exist with total seriousness: fallen kingdoms, cursed bloodlines, forbidden magic.",
        look: "Faceless, Animated AI Scenes or Moving image, Dark Fantasy style, a deep narrator.",
        hook: "The last queen of Varrow didn't die. She was buried awake.",
      },
      {
        name: "Fantasy comedy",
        what: "Medieval heroes with modern problems: a dragon who wants a sandwich, a knight with a bad Yelp review, a wizard stuck in tech support.",
        look: "AI Film, Digital Art or 3D Animated, Natural voices, 30 seconds.",
        hook: "Day 40 of trying to slay this dragon. He keeps offering me tea.",
      },
      {
        name: "Cozy fantasy",
        what: "Low stakes, warm light: a dragon who knits, an owl who runs the village library, a tavern at closing time. Calm videos people watch before bed.",
        look: "AI Film, Watercolor or Oil Painting, Sound effects only plus the score.",
        hook: "The tavern keeper only pours for travelers who tell a true story.",
      },
      {
        name: "Quest series",
        what: "One hero, one goal, one episode a day: the apprentice and the dragon egg, part 1 through part 20. The format that turns viewers into followers.",
        look: "AI Film with references for the cast, Next episode for each new part.",
        hook: "Part 7: the dragon finally told me why it spared me.",
      },
    ],
  },
  craft: {
    title: "What makes a fantasy video feel like a world",
    lead: "Most AI fantasy clips look impressive and are forgotten in a scroll. The ones people follow feel like a glimpse of a bigger story. That comes from writing, not from the model.",
    items: [
      {
        title: "Write one magic rule",
        body: "Magic without limits has no tension. Decide one rule early (the egg only glows near its mother, spells cost a memory) and pay it off. Viewers stay to see the rule matter, and comment to guess how it will.",
      },
      {
        title: "Keep the cast small",
        body: "Two characters and one place per scene read clearly on a phone and stay consistent across shots. A council of twelve wizards turns into a crowd of faces nobody remembers. Add characters across episodes, not inside one.",
      },
      {
        title: "Short lines, big subtext",
        body: `AI Film fits about ${LINE_WORDS} words in a ${SHOT_SECONDS}-second shot. That suits fantasy: a dragon who says \"Thieves don't climb back up\" is scarier than one who explains its history. Put the lore in the visuals and the narration, not the dialogue.`,
      },
      {
        title: "Build your own world",
        body: "Dragons, elves and enchanted swords belong to everyone. Westeros, Middle-earth, Hogwarts and their characters don't, and videos built on them can be claimed or taken down. Invent the kingdom, name it and reuse the name in every episode, so the world becomes yours.",
      },
      {
        title: "Keep battles bloodless",
        body: "YouTube's advertiser-friendly guidelines limit ads on graphic violence and gore. Show the clash, the sparks and the aftermath, not the wound. Steel ringing off scales sells the fight on its own.",
      },
      {
        title: "Decide if it's for kids",
        body: "Cozy fantasy with cute creatures can easily read as made for kids. If it is, YouTube requires you to mark it, which switches off personalized ads and comments. Videos CreatVid posts to YouTube go out marked as not made for kids, so download the cozy, kid-friendly episodes and mark them yourself in YouTube Studio.",
      },
    ],
  },
  faqs: [
    {
      q: "Can I make a fantasy series with the same characters?",
      a: `Yes. Upload up to ${AI_MAX_REFERENCES} reference images, each tagged as a character, an object or a place (your hero, a cursed sword, a castle), and AI Film builds every shot from them. When an episode is done, Next episode starts a new film with the same cast and look, so part 2 matches part 1.`,
    },
    {
      q: "Can I use characters from Game of Thrones or Lord of the Rings?",
      a: "Don't. Named characters, places and designs from existing books, shows and games are owned, and videos built on them can be claimed or taken down, or turned down for monetization. Fantasy staples (dragons, knights, wizards, cursed swords) are free to use, so build your own world from them and give it names you own.",
    },
    {
      q: "Which style looks best for fantasy videos?",
      a: "Dark Fantasy for grim, mythic stories with fog and candlelight. Digital Art for colorful high fantasy and quests. Anime for duels and rivalries, Oil Painting or Watercolor for legends and cozy tales. One style per series matters more than which one you pick, because a channel's look is part of its world.",
    },
    {
      q: "How long should a fantasy Short be?",
      a: "Thirty seconds fits one scene with a turn at the end, which is the format that brings people back for part 2. Use 60 seconds for a scene that needs a build, like a duel, and keep lore deep-dives for narrated videos. Shorter is better for creature reveals: one 8-second shot.",
    },
    {
      q: "How much does an AI fantasy video cost to make?",
      a: `A 30-second AI Film at High quality costs ${n(AI_FILM_COST.high30)} credits and a 60-second one ${n(AI_FILM_COST.high60)}; Ultra (1080p) is ${n(AI_FILM_COST.ultra60)} for 60 seconds. An 8-second creature reveal on Kling 4.0 costs ${n(CLIP_COST.kling8)}. A narrated 60-second lore video costs ${n(COST_60.movingLow)} with Moving image (Low) and ${n(COST_60.fullAiHigh)} with Animated AI Scenes.`,
    },
  ],
  related: {
    blog: "fantasy-story-ideas",
    tool: "short-film-script-generator",
    mode: "/ai-film",
    extra: { href: "/blog/how-to-make-an-ai-short-film", kicker: "Guide", title: "How to make an AI short film", body: "From one-line idea to a finished film: script, shots, voices and the edit, step by step." },
  },
};

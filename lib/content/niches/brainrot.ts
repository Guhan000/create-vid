import type { NicheEntry } from "../niches";
import { CLIP_COST, clipCredits } from "../ai-clip-costs";
import { contentAssetUrl } from "../assets";
import { AI_FILM_COST, COST_30, n } from "../video-costs";
import { estimateVideoCredits } from "@/lib/billing/credits";
import { AI_MAX_REFERENCES } from "@/lib/ai-media/images";

// /videos/brainrot: the "AI brainrot video generator" page. Brainrot sits
// where CreatVid's two biggest AI-search pages meet (3D Character and
// Gameplay), so this page sends each brainrot format to the mode that makes
// it. Every setting named here exists in the product:
//  - AI Clip (lib/ai-clip/models.ts): Grok Imagine "playful, expressive clips
//    with music and effects", 1-15 s, 480p/720p, takes a start frame, no
//    references; P-Video 2 "fastest and cheapest". The form reads ?prompt=.
//  - Faceless: Moving image engine, "3D Animated" visual style
//    (lib/video-styles/catalog.ts), Comedy genre, delivery "Dramatic"
//    (lib/elevenlabs/delivery-style.ts).
//  - AI Film: dialogue + sound, ~8-word lines in a ~7 s shot
//    (lib/ai-film/timing.ts), up to AI_MAX_REFERENCES reference images, Next
//    episode keeps the cast.
//  - 3D Character for talking creatures; Gameplay for split-screen stories.
//  - YouTube auto-post sets selfDeclaredMadeForKids false and
//    containsSyntheticMedia true (workers/social-scheduler.ts), so kid-directed
//    videos are uploaded by hand.
// Samples: clips already live on R2, reused as-is (no new renders): the AI
// fruit drama episode (published for /blog/ai-fruit-drama), the koi-to-dragon
// AI Clip (/videos/ai-animal), the talking piggy bank and the Reddit story
// over parkour (/for/tiktok). Spatulino Pancakino, the hooks and the formats
// are this page's own; /blog/ai-fruit-drama keeps the fruit-drama how-to.

const SHORT = { pipelineVersion: 2, durationSeconds: 30, aspect: "9:16", hasVoiceover: true, hasMusic: true, hasCaptions: true } as const;
const CHARACTER_30 = estimateVideoCredits({ family: "talking_character", talkingCharacterQuality: "high", ...SHORT }).total;
const GROK_8 = clipCredits("xai/grok-imagine-video", "720p", 8);

export const BRAINROT: NicheEntry = {
  slug: "brainrot",
  status: "live",
  name: "Brainrot",
  noun: "brainrot",
  summary: "Original brainrot creatures with their own theme songs, lore videos, fruit dramas, talking-object rants and split-screen stories, each made in the mode that fits it.",
  meta: {
    title: "AI Brainrot Video Generator: Original Meme Shorts | CreatVid",
    description:
      "Make brainrot videos with AI: invent a creature, give it a name and a theme song, then turn it into lore, skits and split-screen stories for Shorts and TikTok.",
    keywords: [
      "ai brainrot video generator",
      "brainrot video generator",
      "brainrot video maker",
      "italian brainrot generator",
      "ai brainrot generator",
      "brainrot shorts maker",
    ],
  },
  ogImage: "niche-brainrot.jpg",
  publishedAt: "2026-11-23",
  updatedAt: "2026-11-23",
  hero: {
    title: "AI Brainrot Video Generator",
    accent: "Brainrot",
    lead: "Describe a creature that shouldn't exist, like a pancake with a spatula tail and tiny sneakers, and get an 8-second clip of it with its own theme song and sound effects. Then build the series: lore videos with a dramatic narrator, fruit dramas where the characters talk, and stories over split-screen gameplay.",
    points: [
      "Creature clips with music and effects, from Grok Imagine",
      `A first test for ${n(CLIP_COST.pvideo5)} credits, an 8-second reveal for ${n(GROK_8)}`,
      "Original characters you own, so the series is yours to keep",
    ],
  },
  createPath: "/dashboard/create/ai-clip",
  brief: {
    label: "Describe your creature",
    value:
      "An original 3D cartoon creature called Spatulino Pancakino: a fluffy golden pancake with a chrome spatula for a tail and tiny red sneakers. He sprints down the counter of a neon-lit 1950s American diner at midnight, flips himself into the air, lands on a stack of plates and freezes in a heroic pose while maple syrup drips from the ceiling. Fast low camera, glossy 3D animated look, warm neon light. Sound: an over-the-top opera choir sings his name, squeaking sneakers, a sizzling griddle and one cartoon boing on the landing.",
    ideas: [
      "A refrigerator with penguin flippers guards the last soda in the house",
      "A cactus on roller skates races a tumbleweed down a desert highway",
      "A traffic cone sings opera on a Brooklyn street corner at rush hour",
      "A shark made of sneakers swims through a mall food court",
    ],
  },
  studio: { voice: "Model's own sound", captions: "Off", music: "Theme song with the shot" },
  clip: { model: "Grok Imagine", quality: "720p · 8 seconds", sound: "Music and effects with the shot", spec: "9:16 · 8s" },
  faqLead: "What creators ask before starting a brainrot channel.",
  samples: [
    {
      video: contentAssetUrl("blog/ai-fruit-drama/fruit-drama-episode-1.mp4"),
      poster: contentAssetUrl("blog/ai-fruit-drama/fruit-drama-episode-1.webp"),
      label: "Strawberry confronts the avocado · AI Film",
      sound: true,
    },
    {
      video: contentAssetUrl("niche/ai-animal/koi-dragon-web.mp4"),
      poster: contentAssetUrl("niche/ai-animal/koi-dragon.webp"),
      label: "Koi turns into a dragon · AI Clip",
    },
    {
      video: contentAssetUrl("for/tiktok/3d-piggy-bank-web.mp4"),
      poster: contentAssetUrl("for/tiktok/3d-piggy-bank.webp"),
      label: "Talking piggy bank · 3D Character",
    },
    {
      video: contentAssetUrl("for/tiktok/gameplay-reddit-story-web.mp4"),
      poster: contentAssetUrl("for/tiktok/gameplay-reddit-story.webp"),
      label: "Story over parkour · Gameplay",
    },
  ],
  hooks: {
    title: "Brainrot hooks that stop the scroll",
    lead: "A brainrot hook doesn't explain anything. It names the creature like everyone should already know it, or drops one absurd fact and dares you to leave. Each of these works as a spoken first line or as on-screen text over the reveal.",
    items: [
      "Nobody asked for Spatulino Pancakino. He's here anyway.",
      "If you hear sneakers squeaking in a diner after midnight, do not order the short stack.",
      "This refrigerator has guarded the last soda since 2019. Nobody has gotten past him.",
      "Scientists still can't explain the traffic cone that sings on 5th Avenue.",
      "Part 4 of the cactus who refuses to stop roller skating.",
      "Ranking every creature in the brainrot universe by how fast it would lose a fight.",
      "POV: you said his name three times and now he lives in your kitchen.",
      "The tumbleweed won. The cactus wants a rematch.",
    ],
  },
  script: {
    title: "A 30-second brainrot lore script",
    lead: "Lore videos are where brainrot channels hold on to an audience: a narrator treats an absurd creature with total seriousness, like a nature documentary or a ghost story. This is one 30-second Faceless script for the creature in the prompt above, about 75 words, read with Dramatic delivery over 3D animated scenes. It ends on a cliffhanger, so the next video has a reason to exist.",
    name: "The Legend of Spatulino Pancakino",
    length: "30s · 9:16 · Faceless",
    beats: [
      {
        time: "0–4s",
        label: "Hook",
        line: "Every night at 3 a.m., in a diner off Route 66, one pancake refuses to be eaten.",
        visual: "A lonely neon diner sign flickering on a desert highway, the camera pushing slowly toward the window.",
      },
      {
        time: "4–10s",
        label: "The name",
        line: "His name is Spatulino Pancakino. He was flipped too hard in 1987, and he never came down.",
        visual: "A golden pancake with a chrome spatula tail spinning high above a griddle, frozen in mid-air as the cook stares up.",
      },
      {
        time: "10–17s",
        label: "The rules",
        line: "He lives in the rafters. He drinks only maple syrup. And he fears exactly one thing: the waffle iron.",
        visual: "Spatulino peeking down from a wooden ceiling beam, then a slow, ominous close-up of a closed waffle iron, steam curling from its edges.",
      },
      {
        time: "17–24s",
        label: "The witness",
        line: "Truckers swear they've seen him sprint across the counter in tiny red sneakers, still warm.",
        visual: "A sleepy trucker at the counter lowers his coffee as a blur in red sneakers races past his plate, leaving a trail of syrup.",
      },
      {
        time: "24–30s",
        label: "Cliffhanger",
        line: "Tonight, someone ordered the short stack. Spatulino has other plans. Part two tomorrow.",
        visual: "A waitress sets down a stack of pancakes; Spatulino lands beside it in a heroic pose, and the screen cuts to black on a single opera note.",
      },
    ],
  },
  settings: {
    title: "Best settings for brainrot videos",
    lead: "Brainrot isn't one format, it's a universe of them, and each one has a different engine in CreatVid. Start with the cheapest clip that proves the creature is funny, then spend more on the formats that keep people watching.",
    items: [
      {
        label: "Creature reveals",
        value: "AI Clip · Grok Imagine · 8s · 720p",
        why: `Grok Imagine is the AI Clip model made for playful, expressive clips, and it generates the music and sound effects with the shot, so the creature gets its theme song without an edit. An 8-second reveal costs ${n(GROK_8)} credits. Test a weirder idea first on P-Video 2 for ${n(CLIP_COST.pvideo5)} credits.`,
      },
      {
        label: "Same creature, every clip",
        value: "Start frame on Grok Imagine",
        why: "Grok Imagine takes a start frame. Once you have a frame of the creature you like, start every new clip from it, so Spatulino keeps the same sneakers and the same chrome tail from episode to episode. A creature that looks different every time isn't a character yet.",
      },
      {
        label: "Lore videos",
        value: "Faceless · Moving image · 3D Animated · Dramatic",
        why: `The narrated lore is what turns a meme into a channel, and it's the cheapest format to post daily: ${n(COST_30.movingLow)} credits for 30 seconds. Pick the 3D Animated visual style so the scenes match the creature clips, the Comedy genre for the timing, and Dramatic delivery so the narrator never winks.`,
      },
      {
        label: "Skits where they talk",
        value: "AI Film · Dialogue + sound · 30s",
        why: `When two creatures need to argue, AI Film has each character speak its own line inside the shot, lip-synced, with the sound of the scene. A 30-second skit at High quality costs ${n(AI_FILM_COST.high30)} credits. Keep each line to about eight words; that's what a 7-second shot fits.`,
      },
      {
        label: "A recurring cast",
        value: `AI Film references · up to ${AI_MAX_REFERENCES} images`,
        why: "Upload a still of each creature as a reference, and AI Film keeps them on-model across shots. Next episode then starts a new film with the same cast and look, which is how a brainrot universe gets its second, third and tenth episode.",
      },
      {
        label: "Rants and stories",
        value: `3D Character · ${n(CHARACTER_30)} credits/30s · Gameplay · ${n(COST_30.gameplay)}`,
        why: "A creature that talks straight to camera, lip-synced, is a 3D Character video. A narrated story over Minecraft parkour or another gameplay clip, the original split-screen brainrot, is a Gameplay video and one of the cheapest formats CreatVid makes.",
      },
    ],
  },
  subgenres: {
    title: "Six brainrot formats and the mode for each",
    lead: "The channels that last don't post one random creature after another. They pick two or three of these formats and run the same cast through all of them, so a viewer who liked the reveal finds the lore, then the skit.",
    items: [
      {
        name: "Creature reveals",
        what: "Eight seconds of an impossible hybrid, a name sung like an anthem, and one action that makes no sense. The format the whole trend started with.",
        look: "AI Clip, Grok Imagine, 720p, a start frame for repeat creatures.",
        hook: "Nobody asked for Frigorifero Pinguino. He's here anyway.",
      },
      {
        name: "Lore drops",
        what: "A narrator explains a creature's backstory, rules and enemies with total seriousness, like a documentary about something that doesn't exist.",
        look: "Faceless, Moving image, 3D Animated style, Dramatic delivery.",
        hook: "Every night at 3 a.m., one pancake refuses to be eaten.",
      },
      {
        name: "Fruit and food dramas",
        what: "Soap-opera plots acted out by fruit and food: cheating, betrayal, a reveal at the end of every episode. Characters speak their own lines.",
        look: "AI Film, Dialogue + sound, 30 seconds, one recurring cast.",
        hook: "\"Who is Lime, and why is she saved as a heart?\"",
      },
      {
        name: "Talking-object rants",
        what: "An object with a grudge talks to camera: the piggy bank that's always empty, the treadmill that became a coat rack.",
        look: "3D Character, High quality, a voice with attitude.",
        hook: "I'm a piggy bank. I've held four dollars since March.",
      },
      {
        name: "Split-screen stories",
        what: "A narrated story on top, gameplay underneath. The original brainrot format, and still one of the cheapest to post every day.",
        look: "Gameplay mode, Minecraft parkour or another clip, word-by-word captions.",
        hook: "My roommate labeled every egg in the fridge. Then one went missing.",
      },
      {
        name: "Impossible transformations",
        what: "One thing becomes another in a single shot: a koi becomes a dragon, a pizza becomes a spaceship. No dialogue, all payoff.",
        look: "AI Clip, Seedance 2.0 or Kling 4.0 for realistic motion.",
        hook: "Watch this koi until the very end.",
      },
    ],
  },
  craft: {
    title: "What separates a brainrot channel from AI slop",
    lead: "Brainrot looks random. The channels that grow aren't. They treat a creature like a cartoon studio treats a character, and that's also what keeps them monetizable.",
    items: [
      {
        title: "Invent your own creatures",
        body: "The famous Italian brainrot characters were made by other creators, and reposting them, or near copies, is how videos get claimed, taken down or turned down for reused content. A creature you invented is one you own, can build lore around and can put on a shirt.",
      },
      {
        title: "The name is the hook",
        body: "A good brainrot name is three to five syllables, sounds like it could be sung, and says what the creature is: Spatulino Pancakino, Frigorifero Pinguino. If people can't repeat it in the comments, it won't spread.",
      },
      {
        title: "Give every creature one sound",
        body: "A squeak, a catchphrase, a three-note theme. Viewers remember a sound faster than a face, and a sound they can quote is a sound they'll use in their own videos. Ask for it in the prompt, and keep it the same in every clip.",
      },
      {
        title: "Write lore, not just clips",
        body: "Rules, enemies, a home, a weakness. Lore gives each new video a reason to exist and gives viewers a reason to watch the next one. Write it down once, and paste the creature's one-line description into every prompt word for word.",
      },
      {
        title: "Make each episode new",
        body: "YouTube's Partner Program doesn't pay for mass-produced, repetitive videos that differ only slightly from each other. Ten reveals of the same creature doing the same thing is exactly that. Every episode needs its own premise, joke or turn in the story.",
      },
      {
        title: "Decide who it's for",
        body: "Plenty of brainrot viewers are kids. If a video is made for children, YouTube requires you to mark it as made for kids, which turns off personalized ads and comments. CreatVid's YouTube auto-post marks videos as not made for kids, so upload kid-directed videos yourself and set it there.",
      },
    ],
  },
  faqs: [
    {
      q: "What is a brainrot video?",
      a: "A short, deliberately absurd video built to be rewatched and quoted: an impossible creature with a sung name, a story narrated over split-screen gameplay, fruit acting out a soap opera. The name is a joke about how the videos feel to binge. The formats that last are the ones with recurring characters and running jokes.",
    },
    {
      q: "Can I use the famous Italian brainrot characters?",
      a: "Don't build a channel on them. Characters like Tralalero Tralala were made by other creators, copies can be claimed or taken down, and YouTube doesn't pay for reused content. Use the same recipe instead: an everyday object or animal, a pseudo-Italian name and a theme song, in a creature that's yours.",
    },
    {
      q: "Do brainrot videos get monetized on YouTube?",
      a: "Original ones can. YouTube pays for original work and turns down channels of mass-produced, repetitive videos. A channel with its own creatures, written lore and a different premise in every episode is original content. Reposted characters and the same clip remade fifty times are what get channels rejected.",
    },
    {
      q: "How much does a brainrot video cost to make?",
      a: `An 8-second creature reveal on Grok Imagine costs ${n(GROK_8)} credits, and a 5-second test on P-Video 2 costs ${n(CLIP_COST.pvideo5)}. A 30-second narrated lore video costs ${n(COST_30.movingLow)} credits, a split-screen gameplay story ${n(COST_30.gameplay)}, a 30-second AI Film skit with dialogue ${n(AI_FILM_COST.high30)} and a 30-second talking creature in 3D Character ${n(CHARACTER_30)}.`,
    },
    {
      q: "How do I keep my brainrot character looking the same?",
      a: `Write one description of the creature (body, color, one detail like red sneakers) and paste it into every prompt word for word. On Grok Imagine, start new clips from a frame of the creature you like. In AI Film, upload up to ${AI_MAX_REFERENCES} reference images and use Next episode to carry the cast into the next film.`,
    },
  ],
  related: {
    blog: "ai-fruit-drama",
    tool: "ai-video-prompt-generator",
    mode: "/3d-character-videos",
    extra: { href: "/gameplay-videos", kicker: "Video type", title: "Gameplay video generator", body: "The original split-screen brainrot: a narrated story over Minecraft parkour, with word-by-word captions." },
  },
};

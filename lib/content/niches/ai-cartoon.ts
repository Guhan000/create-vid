import type { NicheEntry } from "../niches";
import { contentAssetUrl } from "../assets";
import { NARRATOR_WPM } from "../speech-time";
import { COST_30, COST_60, n } from "../video-costs";

// /videos/ai-cartoon: the broad "AI cartoon video generator" page. Every
// setting named here exists in the product:
//  - formats: app/dashboard/components/faceless/constants.ts (Moving Image,
//    Animated AI Scenes), 3D Character in app/components/seo/content/talking-character.ts
//  - styles: lib/video-styles/catalog.ts (3D Animated, Anime, Claymotion,
//    Comic Book, Pixel Art, Watercolor, Paper Cutout, Digital Art; each style
//    carries a continuity prompt that keeps proportions and palette across scenes)
//  - genre presets: lib/video-genres/catalog.ts (Comedy suggests Comic Book,
//    3D Animated, Claymotion, Pixel Art with playful delivery and flash zoom;
//    Kids education suggests 3D Animated, Claymotion, Watercolor, Paper Cutout)
//  - voices: VOICE_OPTIONS; captions: lib/captions/styles.ts; music: lib/music/catalog.ts
// Samples: two cartoon-style faceless renders from the would-you-rather and
// kids' story pages, plus two showcase clips (a 3D Animated AI Scenes short and
// a 3D Character talking cat). The hooks, the Biscuit script and the formats
// are this page's own. /3d-character-videos keeps "talking character" intent;
// this page sends talking-character readers there.

export const AI_CARTOON: NicheEntry = {
  slug: "ai-cartoon",
  status: "live",
  name: "AI cartoon",
  noun: "cartoon",
  summary: "A one-line idea turned into a narrated cartoon: 3D animated, anime, claymation, comic-book or pixel-art scenes, a playful voice, captions and music.",
  meta: {
    title: "AI Cartoon Video Generator: Text to Animation | CreatVid",
    description:
      "Turn a one-line idea into a narrated cartoon video in 3D animated, anime, claymation, comic-book or pixel-art style, with voice, captions and music.",
    keywords: [
      "ai cartoon video generator",
      "cartoon video maker",
      "ai animation video generator",
      "ai animated video maker",
      "text to animation ai",
      "ai cartoon maker",
    ],
  },
  ogImage: "niche-ai-cartoon.jpg",
  publishedAt: "2026-11-14",
  updatedAt: "2026-11-14",
  hero: {
    title: "AI Cartoon Video Generator",
    accent: "Cartoon",
    lead: "Describe a character and a situation, and get back a finished cartoon: a script with a punchline, an animated scene for every line, a playful narrator, word-by-word captions and music. Pick the look: 3D animated, anime, claymation, comic book, pixel art or storybook watercolor.",
    points: [
      "Eight cartoon styles, from 3D animated to pixel art",
      `Animated scenes from ${n(COST_30.movingLow)} credits for a 30-second cartoon`,
      "Talking characters with lip-sync in 3D Character mode",
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "What's the cartoon about?",
    value:
      "A 60-second comedy cartoon in 3D animated style. Biscuit, a proud little rooster on a farm outside Lancaster, Pennsylvania, has crowed at exactly 5 a.m. for 812 days in a row and carries a tiny pocket watch to prove it. The night the clocks fall back for daylight saving time, he crows at his usual time and nobody wakes up. The cows explain the time change on a chalkboard. Biscuit decides to crow at 5 and again at 6, just to be safe. End on the farmer buying a rooster-shaped alarm clock, and Biscuit glaring at it through the window, deeply offended.",
    ideas: [
      "A penguin gets fired from the zoo for being too dramatic",
      "Every lost sock ends up in one secret city",
      "A snowman in Minnesota wishes to see summer, just once",
      "A pizza slice plans its escape from the box",
    ],
  },
  studio: { voice: "Will - Casual US", captions: "Karaoke highlight", music: "Tiny Bounce" },
  samples: [
    // 540px muted web copies of the showcase clips hero-3d and home-faceless,
    // cut by remotion/blog/render.sh nov-14.
    {
      video: contentAssetUrl("niche/ai-cartoon/3d-talking-cat-web.mp4"),
      poster: contentAssetUrl("niche/ai-cartoon/3d-talking-cat.webp"),
      label: "Talking cat · 3D Character",
    },
    {
      video: contentAssetUrl("niche/ai-cartoon/3d-glass-planet-web.mp4"),
      poster: contentAssetUrl("niche/ai-cartoon/3d-glass-planet.webp"),
      label: "Glass-rain planet · 3D Animated scenes",
    },
    {
      video: contentAssetUrl("niche/would-you-rather/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/would-you-rather/sample-1.webp"),
      label: "Would you rather · Cartoon scenes",
    },
    {
      video: contentAssetUrl("niche/kids-stories/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/kids-stories/sample-1.webp"),
      label: "Moss the snail · Storybook cartoon",
    },
  ],
  hooks: {
    title: "Cartoon hooks that land before the first swipe",
    lead: "A cartoon's opening line has one job: put a character in a ridiculous spot that a picture can show in a second. Every hook here names who it's about and what's wrong, and leaves the joke one beat away.",
    items: [
      "This penguin got fired from the zoo for being too dramatic.",
      "Every sock you've ever lost ended up in one place. Meet the manager.",
      "A slice of pepperoni pizza tried to escape the box. It almost made it.",
      "Nobody has told the new goldfish that the castle is fake.",
      "A snowman in Minnesota made one wish: see summer. Just once.",
      "Grandma's cookie jar has three rules. Cookie number four broke all of them.",
      "The moon has been taking notes on us for years. Here's what she wrote.",
      "This little cloud was too scared to rain. Then the town's garden started to wilt.",
    ],
  },
  script: {
    title: "A 60-second cartoon script, beat by beat",
    lead: "Cartoon comedy runs on setup, escalation and a payoff the viewer can see coming one second before it lands. This is the shape CreatVid writes to when the genre is Comedy: one character with one obsession, one problem from the real world, and a last frame that's funny with the sound off.",
    name: "Biscuit vs. Daylight Saving Time",
    length: "60s · 9:16",
    beats: [
      {
        time: "0–5s",
        label: "Hook",
        line: "Biscuit the rooster has crowed at 5 a.m. sharp for 812 days straight. Tonight, America is about to steal an hour from him.",
        visual: "A proud little 3D cartoon rooster on a fence post at dawn, puffed chest, holding up a tiny gold pocket watch.",
      },
      {
        time: "5–15s",
        label: "Setup",
        line: "Biscuit takes this job very seriously. Pocket watch. Wing stretches. Vocal warmups. The cows plan their entire morning around him, and he likes it that way.",
        visual: "Biscuit doing wing stretches and gargling from a bottle cap while three sleepy cows in a barn lift their sleep masks.",
      },
      {
        time: "15–28s",
        label: "Escalation",
        line: "Sunday, 5 a.m. on his watch. He gives it the loudest crow of his whole career. Nobody moves. Not the cows, not the cat. The kitchen clock says 4.",
        visual: "Biscuit mid-crow with his feathers blown back, then a farmhouse kitchen where a wall clock reads 4:00 and a cat sleeps on.",
      },
      {
        time: "28–40s",
        label: "Turn",
        line: "The cows explain it slowly, with a chalkboard. Every November, the humans move the clocks back an hour. Overnight, Biscuit became an hour early to his own job.",
        visual: "Three cows at a barn chalkboard drawing a clock with a big curved arrow, Biscuit's beak dropping open in horror.",
      },
      {
        time: "40–52s",
        label: "Payoff",
        line: "So Biscuit makes a decision. He'll crow at five. And again at six. Twice the crowing, zero mistakes. Nobody on the farm sleeps in that week.",
        visual: "Biscuit crowing twice with a stopwatch in his wing, then the farmer bolting upright in bed with wild hair.",
      },
      {
        time: "52–60s",
        label: "Tag",
        line: "The farmer bought a new alarm clock. It's shaped like a rooster. Biscuit has never been so offended.",
        visual: "A rooster-shaped alarm clock on the farmer's nightstand, and Biscuit glaring at it through the bedroom window.",
      },
    ],
  },
  settings: {
    title: "Best settings for cartoon videos",
    lead: "A cartoon is a look, a voice with timing and a scene that moves on every line. Start here, then change the style to fit who's watching.",
    items: [
      {
        label: "Format",
        value: "Moving image, or Animated AI Scenes",
        why: `Moving image draws a cartoon frame for every line and moves the camera across it, for ${n(COST_60.movingLow)} credits a minute: plenty for narrated comedy and kids' stories. Animated AI Scenes (${n(COST_60.fullAiHigh)} credits a minute) makes the characters themselves move, which pays off when the joke is physical, like a crow that blows feathers back.`,
      },
      {
        label: "Visual style",
        value: "3D Animated, or Claymotion",
        why: "3D Animated gives the feature-film look: rounded characters, expressive faces, soft light. Claymotion looks handmade, like stop-motion on a tabletop set. Pick Anime for drama and action, Comic Book or Pixel Art for gaming and hero stories, Watercolor or Paper Cutout for storybook calm. Keep one style per channel.",
      },
      {
        label: "Genre",
        value: "Comedy, or Kids education",
        why: "The genre picker shapes the script and the edit, not just the topic. Comedy writes setup, escalation and punchline, reads it with playful delivery and cuts on a flash zoom. Kids education opens on a question a child would ask, explains it in tiny steps with a warm read and gentle cross-zoom cuts. Each one also suggests the styles that fit it.",
      },
      {
        label: "Voice",
        value: "Will - Casual US",
        why: "Will's relaxed, guy-next-door delivery lands deadpan lines like \"Biscuit has never been so offended\" without overselling them. Sky - Young US is brighter for kids and trends, and George - Storyteller US suits once-upon-a-time cartoons that read like a picture book.",
      },
      {
        label: "Captions",
        value: "Karaoke highlight, or Center punch",
        why: "Karaoke highlight lights up each word as it's spoken, so kids and sound-off viewers can follow the joke. Center punch puts one or two big words mid-screen, the right pick when the punchline is a single word.",
      },
      {
        label: "Music",
        value: "Tiny Bounce, or Pizzicato Goof",
        why: "Tiny Bounce's bouncy bass and whistle melody is made for comedy beats; Pizzicato Goof's plucked strings suit sneaky, tiptoe moments. For calm kids' cartoons, Soft Horizon keeps the energy low. Keep the music under the voice so every word stays clear.",
      },
    ],
  },
  subgenres: {
    title: "Six kinds of cartoon video that get watched",
    lead: "\"Cartoon\" covers very different audiences, from toddlers to anime fans. Each of these formats has its own viewers and leans on a different style.",
    items: [
      {
        name: "Comedy shorts",
        what: "One character, one obsession and a real-world problem that ruins their day. Built for adults scrolling at night.",
        look: "3D Animated or Claymotion, Comedy genre, Will's voice, Tiny Bounce.",
        hook: "This penguin got fired from the zoo for being too dramatic.",
      },
      {
        name: "Kids' learning cartoons",
        what: "A question a child would ask, answered in small steps with a friendly character along for the ride.",
        look: "3D Animated or Watercolor, Kids education genre, Sky's voice, Karaoke highlight.",
        hook: "Where does a raindrop go after it hits the ground? Let's follow one.",
      },
      {
        name: "Anime-style stories",
        what: "Drama, rivalries and big emotions with crisp linework and painted skies, for viewers who grew up on anime.",
        look: "Anime style, Drama or Sci-fi genre, Casey's deep voice, Pulse In The Dark.",
        hook: "She trained for ten years to beat him. He didn't even remember her name.",
      },
      {
        name: "Comic-book and pixel explainers",
        what: "Origin stories for everyday things, told like a superhero issue or a retro video game level.",
        look: "Comic Book or Pixel Art, Facts genre, Riley's voice, Center punch.",
        hook: "Every superhero has an origin story. So does the coffee you're holding.",
      },
      {
        name: "Storybook cartoons",
        what: "Gentle fables with soft colors and a kind ending, the kind parents put on before bed.",
        look: "Moving image, Watercolor or Paper Cutout, Bedtime / Fables genre, George's voice.",
        hook: "This little cloud was too scared to rain. Then the town's garden started to wilt.",
      },
      {
        name: "Talking cartoon characters",
        what: "A cat, a cactus or a coffee mug that looks into the camera and speaks your script with its mouth moving.",
        look: "3D Character mode instead of a narrator: lip-sync, a voice per character, 30 to 90 seconds.",
        hook: "It's not rude. It's science. Every glass I push off the table is a gravity experiment.",
      },
    ],
  },
  craft: {
    title: "What makes an AI cartoon worth rewatching",
    lead: "AI can draw a cartoon in minutes. The ones people send to friends still follow the oldest rules in animation.",
    items: [
      {
        title: "Write one character sheet",
        body: "Scenes are drawn one at a time, so describe your star the same way every time: species, color, one prop and one mood. \"A small red rooster with a gold pocket watch, very proud\" keeps Biscuit recognizable from scene to scene. CreatVid's styles also hold the proportions, palette and lighting steady across a video.",
      },
      {
        title: "Give every line a verb",
        body: "Each sentence becomes a scene, and cartoons live on movement. \"Biscuit was upset\" gives the scene nothing to do; \"Biscuit's beak drops open\" does. In Moving image the camera supplies the motion, so the pose has to be funny on its own. Animated AI Scenes can show the action itself.",
      },
      {
        title: "Make the last frame the joke",
        body: "Plenty of people watch cartoons with the sound off, and the last frame is the one they screenshot and share. Write a final image that's funny without the narration, like the rooster-shaped alarm clock, and put the punch word last in the line so the captions land it.",
      },
      {
        title: "Invent characters, don't borrow them",
        body: "Famous cartoon characters, logos and studio names belong to someone else, and videos that use them get claimed or taken down. Describe the look you want (\"rounded 3D characters, soft light\") instead of naming a studio or a film, and give your characters their own names. That's also how a channel builds something it owns.",
      },
      {
        title: "Decide who it's for before you post",
        body: "A cartoon isn't automatically for kids, but if children are the audience, YouTube requires you to mark it Made for Kids, which turns off comments and personalized ads. Comedy written for adults should look and sound like it, so it isn't mistaken for kids' content.",
      },
      {
        title: "Keep the run time honest",
        body: `A one-minute cartoon is about ${NARRATOR_WPM} spoken words at CreatVid's narration pace, room for one character, one problem and one payoff. If the idea needs more, make it a series: same character, same style, new problem each episode, so viewers come back for the character rather than the topic.`,
      },
    ],
  },
  faqs: [
    {
      q: "Can AI make a cartoon video from text?",
      a: "Yes. Type the idea, or paste a full script, and CreatVid writes the narration, draws a cartoon scene for every line in the style you pick, records the voice and adds captions and music. A one-line idea with a character, a problem and a twist is enough to start.",
    },
    {
      q: "Can my cartoon characters talk with their mouths moving?",
      a: "Yes, in 3D Character mode. Describe the character, like a sarcastic cat or a grumpy cactus, and it speaks your script to the camera with lip-sync. Its Story format holds up to three characters across several scenes. The cartoon generator on this page uses a narrator over the scenes instead, which costs much less.",
    },
    {
      q: "Can I make anime-style videos?",
      a: "Yes. Pick the Anime style and every scene gets crisp linework, expressive characters and painted backgrounds. It suits drama, action and sci-fi stories. Describe your characters by look rather than by naming existing anime, so the result is your own and safe to post.",
    },
    {
      q: "Will my character look the same in every scene?",
      a: "Close, if you describe them the same way every time. Each style keeps its proportions, palette and lighting steady across a video, but scenes are drawn one at a time, so small details can drift. A fixed name, color, outfit and one standout prop keep a character recognizable.",
    },
    {
      q: "How much does an AI cartoon cost?",
      a: `A 30-second cartoon in Moving image costs ${n(COST_30.movingLow)} credits and a 60-second one ${n(COST_60.movingLow)}. Animated AI Scenes, where the characters themselves move, costs ${n(COST_60.fullAiHigh)} credits for 60 seconds. A talking 3D character costs ${n(COST_60.characterHigh)} credits a minute at High quality.`,
    },
  ],
  related: {
    blog: "how-to-make-talking-object-videos",
    tool: "ai-story-generator",
    mode: "/3d-character-videos",
    extra: { href: "/for/tiktok", kicker: "Platform", title: "AI TikTok video generator", body: "Post your cartoons straight to TikTok on a schedule, labeled as AI." },
  },
};

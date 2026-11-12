import type { NicheEntry } from "../niches";
import { contentAssetUrl } from "../assets";
import { NARRATOR_WPM } from "../speech-time";
import { COST_30, COST_60, n } from "../video-costs";

// /videos/ai-story: the broad "AI story video generator" page. Every setting
// named here exists in the product: modes (app/dashboard/components/faceless/
// constants.ts), the genre picker (lib/video-genres/catalog.ts), styles
// (lib/video-styles/catalog.ts), captions (lib/captions/styles.ts), voices
// (VOICE_OPTIONS), music (lib/music/catalog.ts). The samples are real
// CreatVid renders already published on the horror, Bible, kids' and mystery
// pages, shown here side by side as four genres of one format. The hooks,
// script and formats are this page's own: genre pages keep their genre's
// hooks, settings and example scripts.

export const AI_STORY: NicheEntry = {
  slug: "ai-story",
  status: "live",
  name: "AI story",
  noun: "story",
  summary: "Any story idea, in any genre, turned into a narrated Short: a script with a real turn, a scene for every line, a storyteller voice, word-by-word captions and music.",
  meta: {
    title: "AI Story Video Generator: Idea to Narrated Short | CreatVid",
    description:
      "Turn a one-line story idea into a narrated video: a script with a twist, a scene for every line, a storyteller voice and captions. Any genre, 9:16 or 16:9.",
    keywords: [
      "ai story video generator",
      "story video maker",
      "ai story video maker",
      "story to video ai",
      "animated story video generator",
      "ai storytelling video",
    ],
  },
  ogImage: "niche-ai-story.jpg",
  publishedAt: "2026-11-12",
  updatedAt: "2026-11-12",
  hero: {
    title: "AI Story Video Generator",
    accent: "Story",
    lead: "Give it one line, like a person, a want and something in the way, and get back a finished story video. CreatVid writes the script with a turn in the middle, draws a scene for every line, narrates it and adds word-by-word captions. Horror, drama, sci-fi, fables or anything in between.",
    points: [
      "Pick the genre and the script, voice, cuts and color follow it",
      `Illustrated scenes from ${n(COST_30.movingLow)} credits for a 30-second story`,
      "9:16 for Shorts, TikTok and Reels, 16:9 for YouTube",
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "What's the story?",
    value:
      "A 60-second story called The Tuesday Tip. Lou, a waitress at an all-night diner outside Columbus, Ohio, finds a folded $100 bill under the same coffee cup every Tuesday at 3 a.m., always from the quiet man in booth six who orders pie and never eats it. After a year she follows him to the parking lot to finally ask why. He shows her an old photo of the diner from 1989, with a young waitress pouring coffee for him: his late wife, who worked Lou's exact shift. Open on the hundredth bill. End on Lou setting a second slice of pie across from him, and sitting down.",
    ideas: [
      "A night-shift toll booth worker gets a note from the same car every night",
      "The last kid picked for dodgeball gets one secret superpower",
      "A robot vacuum decides to leave home",
      "A park ranger finds a campsite set up for someone who vanished in 1974",
    ],
  },
  studio: { voice: "George - Storyteller US", captions: "Subtitle box", music: "Slow Tension" },
  samples: [
    {
      video: contentAssetUrl("niche/horror-story/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/horror-story/sample-1.webp"),
      label: "Horror story, made in CreatVid",
    },
    {
      video: contentAssetUrl("niche/mystery/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/mystery/sample-1.webp"),
      label: "Mystery: the Mary Celeste, made in CreatVid",
    },
    {
      video: contentAssetUrl("niche/bible-stories/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/bible-stories/sample-1.webp"),
      label: "Bible story: Daniel in the lions' den, made in CreatVid",
    },
    {
      video: contentAssetUrl("niche/kids-stories/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/kids-stories/sample-1.webp"),
      label: "Bedtime story: Moss the snail, made in CreatVid",
    },
  ],
  hooks: {
    title: "Story hooks that make people stay for the ending",
    lead: "A story video loses most viewers in its first sentence. The opening line has to promise a turn: something is already wrong, already strange or already about to change. Each of these starts in the middle and leaves one question open.",
    items: [
      "For eleven years, the same man left a $100 tip. Tonight she found out why.",
      "My grandfather built a room in our house that isn't on any blueprint.",
      "The new kid knew everyone's name on the first day. Including mine.",
      "Every map of this town has one street missing. I live on it.",
      "He won the lottery on a Tuesday. By Friday, he wanted to give it back.",
      "The smart speaker in my kitchen started apologizing at 3 a.m.",
      "She kept the voicemail for nine years. Then it called her back.",
      "Our neighbor mows his lawn every night at midnight. Last night we found out what he's covering.",
    ],
  },
  script: {
    title: "A 60-second story script, beat by beat",
    lead: "A one-minute story has room for exactly one turn. This is the shape CreatVid writes to from a one-line idea: a hook that starts in the middle, a setup in two lines, the turn at the halfway mark, and a last line that lands the feeling instead of explaining it.",
    name: "The Tuesday Tip",
    length: "60s · 9:16",
    beats: [
      {
        time: "0–5s",
        label: "Hook",
        line: "Every Tuesday at 3 a.m., for one year, the same man left Lou a hundred-dollar tip.",
        visual: "Close on a folded $100 bill tucked under a diner coffee cup, neon light from the window on the counter.",
      },
      {
        time: "5–16s",
        label: "Setup",
        line: "Booth six. Black coffee, a slice of cherry pie he never touched. He said please, he said thank you, and he never said anything else.",
        visual: "A quiet older man in a work jacket in a red vinyl booth, an untouched slice of pie in front of him, rain on the window.",
      },
      {
        time: "16–28s",
        label: "Rising",
        line: "Lou had theories. A lawyer. A gangster. A ghost. On the hundredth Tuesday, she untied her apron and followed him out to the parking lot.",
        visual: "Lou, mid-fifties, pushing through the diner's glass door into a wet parking lot lit by a buzzing sign.",
      },
      {
        time: "28–42s",
        label: "Turn",
        line: "He didn't run. He opened his wallet and handed her a photo: this diner, 1989, and a young waitress pouring his coffee. \"My wife,\" he said. \"Your shift was hers.\"",
        visual: "A faded photo held in a rough hand: the same diner counter decades ago, a smiling young waitress with a coffee pot.",
      },
      {
        time: "42–54s",
        label: "Payoff",
        line: "The pie was always hers. He'd been ordering it for twenty-two years, ever since she was gone.",
        visual: "Back inside, the booth with two coffee cups and the untouched slice of pie, the man looking at the empty seat across from him.",
      },
      {
        time: "54–60s",
        label: "Last line",
        line: "The next Tuesday, Lou brought two slices. And for the first time, she sat down.",
        visual: "Lou sliding into the booth across from him with a second slice of pie, both of them smiling, warm light over the table.",
      },
    ],
  },
  settings: {
    title: "Best settings for story videos",
    lead: "A story video is a voice, a picture behind every line and a pace that holds. These settings are where to start, and what to change for each kind of story.",
    items: [
      {
        label: "Format",
        value: "Moving image, or Animated AI Scenes",
        why: `Moving image gives every line an illustrated scene with slow camera moves, for ${n(COST_60.movingLow)} credits a minute, which is enough for most stories. Animated AI Scenes (${n(COST_60.fullAiHigh)} credits) adds real motion, worth it when the story has action. A first-person drama told over Minecraft or Subway Surfers belongs in Gameplay mode instead, for ${n(COST_60.gameplay)}.`,
      },
      {
        label: "Genre",
        value: "Set it, or leave it on Auto",
        why: "In Moving image and Animated AI Scenes, the genre picker shapes the whole video, not only the script: Horror builds dread and closes on a lingering threat, Mystery ends on the open question, Drama / Reddit story writes in first person, and Bedtime / Fables slows everything down. Each genre also brings its own color grade, and its own voice delivery and transitions unless you pick them yourself. Auto picks a genre from your idea.",
      },
      {
        label: "Visual style",
        value: "Cinematic, or Digital Art",
        why: "Cinematic suits grounded stories with real places, like the diner above. Digital Art suits fantasy, sci-fi and anything impossible. For darker stories try Dark Fantasy or Film Noir; for fables, Watercolor or Claymotion. Keep one style per series so viewers recognize your channel in the feed.",
      },
      {
        label: "Voice",
        value: "George - Storyteller US",
        why: "George's warm, rounded storyteller voice is made for reading a story out loud and holds a full minute without wearing thin. Lily - Warm Story US is softer, for gentle and children's stories. Casey - Deep US gives thrillers and dark twists a bold, cinematic read, and Alex - Narration US suits true tales with its documentary style.",
      },
      {
        label: "Captions",
        value: "Subtitle box, or Karaoke highlight",
        why: "Subtitle box keeps the words readable in a grounded lower-third box, the right choice when the words carry the plot. Karaoke highlight shows two or three words at a time and lights up the one being spoken, which pulls viewers through faster stories. Plenty of people scroll with the sound off, so the hook has to work as text too.",
      },
      {
        label: "Length",
        value: "60s for one turn, 90s for a two-act story",
        why: `One minute is about ${NARRATOR_WPM} spoken words at CreatVid's narration pace, room for a hook, a setup, one turn and a last line, like the script above. Use 90 seconds only when the story needs a second turn. Anything longer works better as Part 1 and Part 2, with Part 1 ending right before the reveal.`,
      },
    ],
  },
  subgenres: {
    title: "Six kinds of story video that work on Shorts",
    lead: "\"Story\" covers a lot of channels. These six formats each have their own audience, and each one leans on a different setting.",
    items: [
      {
        name: "Twist endings",
        what: "Ordinary people, one strange detail, and a last line that changes everything before it.",
        look: "Moving image, Cinematic, George's voice, Slow Tension.",
        hook: "The house had been for sale for thirty years. The price never changed: one dollar.",
      },
      {
        name: "Creepy and horror",
        what: "Dread that builds from something normal going slightly wrong.",
        look: "Animated AI Scenes, Dark Fantasy or Film Noir, Horror genre.",
        hook: "My dog stopped barking at the window. That's when I got scared.",
      },
      {
        name: "First-person drama",
        what: "Family fights, workplace revenge and \"am I wrong\" stories told by the person they happened to.",
        look: "Gameplay mode over Subway Surfer or Minecraft footage, with a first-person voice.",
        hook: "My sister announced her engagement at my wedding. So I made an announcement of my own.",
      },
      {
        name: "Sci-fi what-ifs",
        what: "One change to the world, and the first person to notice what it means.",
        look: "Digital Art or Surreal, Sci-fi genre, Glass Atmosphere.",
        hook: "The day everyone's phone showed the same notification, I was the only one who didn't get it.",
      },
      {
        name: "Fables and bedtime",
        what: "Gentle stories with one small problem and a kind ending, for kids and the parents who play them.",
        look: "Moving image, Watercolor or Claymotion, Lily's voice, Bedtime / Fables genre.",
        hook: "Pepper the porcupine wanted one thing more than anything: a hug that didn't hurt.",
      },
      {
        name: "Legends and true tales",
        what: "Old stories, folk tales and real events told as one dramatic scene.",
        look: "Animated AI Scenes, Oil Painting or Vintage Film, History genre.",
        hook: "In 1925, twenty dog sled teams relayed medicine 674 miles through a blizzard to a town that was running out of time.",
      },
    ],
  },
  craft: {
    title: "What makes a story video worth finishing",
    lead: "AI can write and draw a story in minutes. Whether anyone watches to the end still comes down to a few writing habits.",
    items: [
      {
        title: "One person, one want",
        body: "Every story here has a name, a job and something they want: Lou wants to know why. Stories that start with \"a man\" or \"a family\" give the viewer nobody to care about. A first name and a detail (an all-night diner outside Columbus) do more than a paragraph of setup.",
      },
      {
        title: "Put the turn at the halfway mark",
        body: "If the twist arrives in the last five seconds, the middle drags and people swipe before they get there. Land the turn around 30 seconds into a minute, then spend the rest on what it means. The last line should feel like a door closing, not a summary.",
      },
      {
        title: "Write lines you can picture",
        body: "CreatVid draws a scene for every line, so every sentence should be something a camera could see. \"She felt alone\" gives the scene nothing to draw; \"she set a second cup on the counter out of habit\" does. If you can't describe the picture for a line, cut the line.",
      },
      {
        title: "Describe recurring characters the same way",
        body: "Scenes are generated one at a time, so a character described differently twice can come out looking like two people. Give your main character one fixed description (\"Lou, a waitress in her fifties with a gray braid and a mint-green uniform\") and repeat it in your idea. For a story where a character speaks on screen, use 3D Character's Story format instead.",
      },
      {
        title: "Original stories only",
        body: "Retelling a viral Reddit post word for word, or a movie plot with the names changed, is what YouTube's reused-content rules are written for. Use real stories as a spark: keep the shape, change the people, place and details, and write it in your own words. Folk tales and old legends are usually free to retell.",
      },
      {
        title: "Say when it's fiction",
        body: "A made-up story told like it happened, about a real town or real people, can mislead viewers. Put \"a short story\" or \"fiction\" in the title or description. YouTube asks you to label realistic AI scenes of real people, places and events; illustrated scenes of an invented story usually don't need the label.",
      },
    ],
  },
  faqs: [
    {
      q: "Can I paste my own story instead of an idea?",
      a: `Yes. Paste a full story or script into the brief and CreatVid works from it, cutting it to the length you pick. For a one-minute video, aim for about ${NARRATOR_WPM} words. If you only have the idea, one line with a person, what they want and what's in the way is enough for the script writer to build the rest.`,
    },
    {
      q: "Can the characters talk on screen?",
      a: "In this format, a narrator tells the story over the scenes, which is how most story channels work. If you want a character to speak to the camera with their lips moving, use 3D Character's Story format, where an animated main character speaks the narration, or AI Film, where the shots carry their own dialogue and sound.",
    },
    {
      q: "Will YouTube monetize AI story videos?",
      a: "It can, when the stories are original and each video is clearly different from the last. What gets AI story channels turned down is the same template with only the words swapped, or retold posts and movie plots. Write a new story each time, vary your formats and keep a consistent voice and look.",
    },
    {
      q: "Can I make a series with the same characters?",
      a: "Yes, by reusing the same character description and the same voice in every episode, and ending each part just before a reveal. Characters are drawn fresh each time, so small details can drift between videos. A fixed name, a fixed outfit and one distinctive detail keep them recognizable across a series.",
    },
    {
      q: "How much does a story channel cost to run on CreatVid?",
      a: `A 60-second story in Moving image costs ${n(COST_60.movingLow)} credits, and a 30-second one ${n(COST_30.movingLow)}. Animated AI Scenes costs ${n(COST_60.fullAiHigh)} credits for 60 seconds. Posting a one-minute Moving image story every day comes to about ${n(COST_60.movingLow * 30)} credits a month.`,
    },
  ],
  related: { blog: "how-to-make-ai-videos", tool: "ai-story-generator", mode: "/faceless-videos" },
};

import { contentAssetUrl } from "../assets";
import type { NicheEntry } from "../niches";
import { COST_60, n } from "../video-costs";

// /videos/kids-stories. Every setting named here exists in the product: modes
// and aspect ratios (app/dashboard/components/faceless/constants.ts), styles
// (lib/video-styles/catalog.ts), captions (lib/captions/styles.ts), voices
// (VOICE_OPTIONS), music (lib/music/catalog.ts). Hooks, the script and the
// examples are original. YouTube rules quoted are from its made for kids help
// pages and its kids & family quality principles (checked 2026-10-18). The
// bedtime story generator tool owns story-writing; this page owns the video.

export const KIDS_STORIES: NicheEntry = {
  slug: "kids-stories",
  // Live: a real sample made in CreatVid is in tools-assets/niche/kids-stories/.
  status: "live",
  name: "Bedtime story",
  noun: "bedtime story",
  summary: "Calm illustrated story videos for children: an original tale, a soft narrator, scenes that make sense frame by frame and an ending that winds down.",
  meta: {
    title: "Bedtime Story Video Generator for Kids | CreatVid",
    description:
      "Make calm, original bedtime story videos for kids: a story written to wind down, soft clay or storybook scenes, a gentle narrator and read-along captions.",
    keywords: [
      "bedtime story video generator",
      "kids story video maker",
      "ai bedtime story video",
      "animated story video maker for kids",
      "children's story video generator",
    ],
  },
  ogImage: "niche-kids-stories.jpg",
  publishedAt: "2026-10-18",
  updatedAt: "2026-10-18",
  hero: {
    title: "Bedtime Story Video Generator",
    accent: "Bedtime",
    lead: "Describe a little story and get a narrated video a child can follow: an original tale with one gentle adventure, soft illustrated scenes for every line, a warm voice and captions early readers can follow along with. It's built for YouTube's made for kids rules, not around them.",
    points: [
      "Stories that get calmer toward the end, not more exciting",
      `Illustrated scenes from ${n(COST_60.movingLow)} credits a minute`,
      "16:9 for the family TV, 9:16 for Shorts",
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "What's tonight's story?",
    value:
      "A bedtime story for ages 3 to 6. A little snail called Moss wants to see the stars, but he lives under a leaf at the bottom of the garden. A kind moth helps him climb a sunflower. Soft clay scenes, warm and slow. End with Moss asleep at the top of the sunflower, under the stars. Short sentences, nothing scary.",
    ideas: [
      "A baby turtle's first night on the beach",
      "A kitten who lost her purr",
      "The night train that carries sleepy animals home",
      "A little fox who's afraid of thunder",
    ],
  },
  studio: { voice: "Lily - Warm Story US", captions: "Karaoke highlight", music: "Soft Horizon" },
  samples: [
    {
      // 540px, muted, faststart web copy of sample-1.mp4 (1080p original kept in R2)
      video: contentAssetUrl("niche/kids-stories/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/kids-stories/sample-1.webp"),
      label: "Moss the snail's bedtime story, made in CreatVid",
    },
  ],
  hooks: {
    title: "Openings that settle children in",
    lead: "A kids' story doesn't need a shock in the first second. It needs a picture a child can step into and a question small enough to wait for. These first lines are original and ready to use.",
    items: [
      "Tonight, the moon forgot how to glow. Luckily, a small firefly knew exactly what to do.",
      "At the bottom of the garden lived a snail who had never seen the stars.",
      "Shhh. Can you hear that? It's the night train, carrying sleepy animals home.",
      "Every night at seven, the toy box opened, and Bramble the bear climbed out to check on everyone.",
      "Once there was a cloud so soft that birds used it as a pillow.",
      "Down by the river, the frogs were singing their goodnight song. All except one.",
      "This is the story of a dragon who was much too polite to breathe fire.",
      "Close your eyes, and come with us to the quietest island in the sea.",
    ],
  },
  script: {
    title: "A 60-second bedtime story, beat by beat",
    lead: "A bedtime story video has the opposite shape to most Shorts: the exciting part is in the middle and the last ten seconds are the slowest. This is the shape CreatVid writes to when your brief asks for a sleepy ending: settle in, a small wish, a gentle adventure, the wish answered, and falling asleep.",
    name: "The Snail Who Wanted to See the Stars",
    length: "60s · 16:9",
    beats: [
      {
        time: "0–8s",
        label: "Settle in",
        line: "At the bottom of the garden, under a big green leaf, lived a little snail called Moss.",
        visual: "A clay garden at dusk, a tiny snail tucked under a broad leaf, warm light from a cottage window.",
      },
      {
        time: "8–20s",
        label: "A small wish",
        line: "Every night, Moss heard the crickets talking about the stars. But Moss was so low down, all he could see was grass.",
        visual: "Moss looking up through tall blades of grass toward a glow he can't quite see.",
      },
      {
        time: "20–38s",
        label: "Gentle adventure",
        line: "So one evening, Moss began to climb. Up the sunflower stalk, slowly, slowly. A moth fluttered beside him. \"Nearly there,\" she whispered. And at the very top, the sky opened wide.",
        visual: "The clay snail inching up a sunflower stem, a soft brown moth alongside, then the sky opening above.",
      },
      {
        time: "38–50s",
        label: "The wish answered",
        line: "There were stars everywhere. Moss counted one, two, three, until there were far too many to count.",
        visual: "A wide night sky full of stars, the snail small and happy on the flower head.",
      },
      {
        time: "50–60s",
        label: "Falling asleep",
        line: "He tucked himself into the warm sunflower. The crickets went quiet. The moth folded her wings. Goodnight, Moss.",
        visual: "A slow pull back: the sunflower, the sleeping garden, the cottage light going out.",
      },
    ],
  },
  settings: {
    title: "Best settings for bedtime story videos",
    lead: "Children's videos are judged on whether a child can follow them, not on how flashy they look. These settings keep every scene clear, the pace slow and the cost low enough to build a library.",
    items: [
      {
        label: "Format",
        value: "Moving image",
        why: `Illustrated scenes with slow camera moves, for ${n(COST_60.movingLow)} credits a minute. Still pictures that move gently are easier for small children to follow, and they avoid the warped faces and extra limbs that AI motion can produce, which is exactly what got AI kids' channels in trouble in 2026. Save Animated AI Scenes (${n(COST_60.fullAiHigh)} credits) for one magical scene, and check it frame by frame.`,
      },
      {
        label: "Visual style",
        value: "Claymotion, or Digital Art",
        why: "Claymotion looks like a handmade stop-motion set: soft, rounded and warm, the look of a lot of well-loved children's TV. Digital Art suits fairy tales and picture-book worlds. Anime works for older children's adventures. Skip Cyberpunk and Surreal, which are too busy or too strange for bedtime.",
      },
      {
        label: "Voice",
        value: "Lily - Warm Story US, Sam - Soft AU or Morgan - Calm UK",
        why: "Lily is soft and reassuring, closest to a parent reading. Sam is even gentler and suits the sleepiest stories. Morgan's clear British voice suits classic fairy tales. Pick one and keep it for the whole channel, because children come back to a voice they know.",
      },
      {
        label: "Captions",
        value: "Karaoke highlight, or Off for toddlers",
        why: "Karaoke highlight lights up each word as it's spoken, so 5 to 7 year olds learning to read can follow along. For a channel aimed at 2 to 4 year olds, who can't read yet, turn captions off and let the pictures carry the story.",
      },
      {
        label: "Music",
        value: "Soft Horizon or Window Light",
        why: "Soft Horizon's piano is calm without being sad. Window Light's gentle acoustic guitar suits farm, forest and family stories. Keep music well under the voice, and never use Hype or Action tracks at bedtime.",
      },
      {
        label: "Aspect and length",
        value: "16:9 at 90s, plus 9:16 cuts",
        why: "Young children mostly watch on TVs and tablets held sideways, so make the main video 16:9. A 90-second story gives the ending room to slow down. Use 9:16 versions as Shorts to bring parents to the channel.",
      },
    ],
  },
  subgenres: {
    title: "Six kids' story formats that work",
    lead: "Pick one format for the channel, or two at most. Parents choose a channel they can trust to be the same kind of thing every night.",
    items: [
      {
        name: "Fairy tales, retold gently",
        what: "Old stories from Aesop, Grimm or Andersen, softened for bedtime.",
        look: "Digital Art, Morgan's voice, a storybook feel.",
        hook: "Long ago, a tortoise was laughed at for being slow. He didn't mind one bit.",
      },
      {
        name: "Animal friends",
        what: "A small cast of animals with one gentle problem per episode.",
        look: "Claymotion, the same three characters every time.",
        hook: "Juniper the rabbit had a new pair of boots, and they were much too big.",
      },
      {
        name: "Big feelings",
        what: "A character feels cross, worried or sad, names it and calms down.",
        look: "Moving image, Sam's voice, soft colors and slow breathing beats.",
        hook: "Otter was so cross that her whiskers were twitching.",
      },
      {
        name: "Bedtime routines",
        what: "Bath, teeth, pajamas and bed, turned into a small adventure.",
        look: "Claymotion, a real routine in the right order.",
        hook: "The toothbrush had been waiting all day for this.",
      },
      {
        name: "Sleepy science",
        what: "One gentle question about the night, answered simply.",
        look: "Digital Art, Lily's voice, one idea per video.",
        hook: "Have you ever wondered where the sun goes at night?",
      },
      {
        name: "First times",
        what: "A first day at school, a new sibling, a trip to the dentist.",
        look: "Moving image, a child character the viewer can see themselves in.",
        hook: "Tomorrow was Ruby's first day at big school, and her tummy felt fizzy.",
      },
    ],
  },
  craft: {
    title: "What separates a kids' channel from AI slop",
    lead: "In 2026 YouTube suspended AI kids' channels from its Partner Program after a New York Times investigation found bizarre, nonsensical videos being recommended to children. These habits keep your channel on the other side of that line.",
    items: [
      {
        title: "Decide it's made for kids before the first upload",
        body: "If a video is aimed at children, you have to set it as made for kids. That turns off comments, personalized ads, notifications, the miniplayer and saving to playlists, and getting it wrong can mean penalties under COPPA, the US children's privacy law. Run a channel that's only for children, and set the whole channel that way.",
      },
      {
        title: "Watch every scene with the sound off",
        body: "If a scene doesn't make sense without the narration, a three-year-old won't follow it. Check for faces that change, hands with the wrong number of fingers, and garbled text on signs or books, then regenerate any scene that fails. YouTube's quality principles name \"hard to follow\" content, often from mass production, as low quality.",
      },
      {
        title: "Invent your own characters",
        body: "Putting Peppa, Bluey or a Disney princess into your story is copyright trouble, and YouTube's quality principles single out \"strange use of children's characters\" as low quality. Old fairy tales by Aesop, Grimm and Andersen are in the public domain. A studio's version of them, its designs, names and songs, isn't.",
      },
      {
        title: "Let the story teach something by showing it",
        body: "YouTube rewards kids' content that models kindness, curiosity, healthy routines and real-life experiences, and those also make the best stories. Show the bear sharing and the bear being happier for it. Don't end with \"and so the bear learned to share.\"",
      },
      {
        title: "Write titles a parent would trust",
        body: "\"Bedtime Story for Kids | Sleep Story | Kids Stories | Calm Stories\" is keyword stuffing, which YouTube lists as a sign of low-quality kids' content. Use the story's real name and one line about it: \"The Snail Who Wanted to See the Stars: a calm bedtime story.\"",
      },
      {
        title: "Keep the ending quiet",
        body: "Nothing exciting in the last third: no cliffhangers, no \"see you next time!\" shout, no loud end card music. Slow the final lines down and end on goodnight. The quieter the ending, the more parents will put the next one on.",
      },
    ],
  },
  faqs: [
    {
      q: "Do bedtime story videos have to be set as made for kids?",
      a: "Yes, if children are the audience, which for a bedtime story channel they are. YouTube decides based on things like the subject, the language, whether it features stories or songs for children and who actually watches. A made for kids video loses comments, personalized ads, notifications and a few other features, so it earns less per view, but setting it wrong can lead to penalties for you under COPPA.",
    },
    {
      q: "Can AI kids' story channels still be monetized after the 2026 crackdown?",
      a: "Yes, if the videos are good. YouTube's kids and family quality principles say low-quality made for kids content can get limited or no ads, and a channel built mostly on it can be suspended from the Partner Program. Original stories, scenes that make sense, a consistent cast and a clear beginning, middle and end are what separate a real kids' channel from the channels that were cut off.",
    },
    {
      q: "Can I make hour-long sleep story videos with CreatVid?",
      a: "Not in one render. CreatVid makes videos of 30, 60 or 90 seconds. A bedtime channel can still work with that: post each 90-second story on its own, or make a series of chapters with the same characters and put them together into a longer video in an editor.",
    },
    {
      q: "Can I use classic fairy tales like The Three Little Pigs?",
      a: "Yes. Traditional tales and the original Aesop, Grimm and Andersen stories are in the public domain, so you can retell them. What you can't use is a modern studio's version: its character designs, names it invented, songs or scenes. Retell from the old story, then make the characters your own.",
    },
    {
      q: "16:9 or 9:16 for kids' story videos?",
      a: "Both, for different jobs. Most young children watch on a TV or a tablet held sideways, so a 16:9 video is the one the channel is built on. Short 9:16 versions work as Shorts that bring parents to the channel. CreatVid renders either; pick the aspect ratio before you generate, because the scenes are composed for it.",
    },
  ],
  related: {
    blog: "how-to-start-kids-story-channel",
    tool: "bedtime-story-generator",
    mode: "/faceless-videos",
    extra: { href: "/videos/ai-cartoon", kicker: "Video type", title: "AI cartoon video generator", body: "Comedy, learning and storybook cartoons in 3D animated, claymation or watercolor style." },
  },
};

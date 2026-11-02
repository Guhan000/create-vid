import { contentAssetUrl } from "../assets";
import type { NicheEntry } from "../niches";
import { COST_60, n } from "../video-costs";

// /videos/bible-stories. Every setting named here exists in the product: modes
// (app/dashboard/components/faceless/constants.ts), styles
// (lib/video-styles/catalog.ts), captions (lib/captions/styles.ts), voices
// (VOICE_OPTIONS), music (lib/music/catalog.ts). Hooks, the script and the
// examples are original, every one is checked against the chapter it cites
// (KJV), and none appear on any other CreatVid page.

export const BIBLE_STORIES: NicheEntry = {
  slug: "bible-stories",
  // Live: a real sample made in CreatVid is in tools-assets/niche/bible-stories/.
  status: "live",
  name: "Bible stories",
  noun: "Bible story",
  summary: "Narrated Bible stories that open at the moment of crisis, with scenes in a reverent cinematic style and the chapter on screen.",
  meta: {
    title: "AI Bible Story Video Generator for Shorts | CreatVid",
    description:
      "Turn a Bible chapter into a narrated Short: a script that stays with the text, reverent AI scenes, a storyteller voice and captions with the reference.",
    keywords: ["ai bible video generator", "bible story video generator", "bible video maker", "ai bible story video", "christian video maker"],
  },
  ogImage: "niche-bible-stories.jpg",
  publishedAt: "2026-10-15",
  updatedAt: "2026-10-15",
  hero: {
    title: "AI Bible Story Video Generator",
    accent: "Bible Story",
    lead: "Name a chapter and get a narrated Short: a script that opens where the story turns and stays with what the text says, AI scenes in a reverent cinematic style, a storyteller voice and captions. You choose the passage and the translation. CreatVid does the production.",
    points: [
      "Script built from the chapter you name, not from memory",
      "Ancient-world scenes in Cinematic, Digital Art or Claymotion",
      "Storyteller or calm voice, captions with the reference",
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "Which Bible story?",
    value:
      "Daniel 6, the lions' den (KJV). Start with the new law that made praying to anyone but the king a crime for thirty days. Daniel keeps praying at his open window, three times a day. The king can't undo his own law. End with the king hurrying to the den at dawn and calling down to Daniel. Stay with what the chapter says.",
    ideas: [
      "Jonah pays for a ship going the wrong way (Jonah 1)",
      "Gideon's army cut down to 300 (Judges 7)",
      "The writing on the wall (Daniel 5)",
      "Shipwrecked on Malta (Acts 27–28)",
    ],
  },
  studio: { voice: "George - Storyteller US", captions: "Subtitle box", music: "Quiet Impact" },
  samples: [
    {
      // 540px, muted, faststart web copy of sample-1.mp4 (1080p original kept in R2)
      video: contentAssetUrl("niche/bible-stories/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/bible-stories/sample-1.webp"),
      label: "Daniel in the lions' den, made in CreatVid",
    },
  ],
  hooks: {
    title: "Bible story hooks that start in the middle",
    lead: "Most Bible story videos open with \"In the book of…\" and lose the scroll. These open on the strangest true detail of the story. Every one is in the chapter cited, so you can check it before you post.",
    items: [
      "A king's feast stopped cold when the fingers of a human hand appeared and started writing on the palace wall. (Daniel 5)",
      "God told Jonah to go to Nineveh. Jonah paid for a ship going the other way. (Jonah 1)",
      "There was no sword in David's hand when he walked out to face Goliath. (1 Samuel 17)",
      "A young man dozed off during one of Paul's sermons and fell from a third-story window. (Acts 20)",
      "Gideon had 32,000 soldiers. God told him that was too many. (Judges 7)",
      "Elijah was outnumbered 450 to one, and he let the other side go first. (1 Kings 18)",
      "Paul survived a shipwreck, then a viper bit him while he was gathering firewood. (Acts 28)",
      "Two midwives defied the most powerful king on earth. The Bible records their names, but not his. (Exodus 1)",
    ],
  },
  script: {
    title: "A 60-second Bible story script, beat by beat",
    lead: "Bible stories work on Shorts when they start at the point of no return and let the text's own best line carry the middle. This is the shape CreatVid writes to when you give it a chapter: the crisis, the setting, the stand, the turn and the detail that stays with people.",
    name: "The fiery furnace (Daniel 3)",
    length: "60s · 9:16",
    beats: [
      {
        time: "0–9s",
        label: "Hook",
        line: "The king ordered the furnace heated seven times hotter than usual. It was so hot it killed the soldiers who threw them in.",
        visual: "A furnace mouth roaring white-orange, silhouettes of guards staggering back from the heat.",
      },
      {
        time: "9–22s",
        label: "Setting",
        line: "Babylon, about six hundred years before Jesus. King Nebuchadnezzar had set up a golden statue ninety feet tall, and when the music played, everyone had to bow. Three young Jewish officials wouldn't.",
        visual: "A towering gold statue on a plain, a crowd bowed flat, three figures standing in the middle of it.",
      },
      {
        time: "22–34s",
        label: "The stand",
        line: "Their answer to the king is one of the bravest lines in the Bible. Our God is able to save us. But if not, we still won't bow.",
        visual: "Three young men in plain robes, seen from behind, facing a throne on a raised platform.",
      },
      {
        time: "34–45s",
        label: "The turn",
        line: "So they were tied up and thrown in. Then the king jumped to his feet. He could see four men, untied, walking around in the middle of the fire.",
        visual: "Inside the flames: four shapes walking, the fourth made only of light, no face shown.",
      },
      {
        time: "45–58s",
        label: "The detail",
        line: "When they came out, not a hair on their heads was singed. They didn't even smell of smoke. And the king who built the furnace ended the day praising their God.",
        visual: "Three men stepping out of the furnace into cool air, smoke drifting past them, robes untouched.",
      },
    ],
  },
  settings: {
    title: "Best settings for Bible story videos",
    lead: "Bible stories need scenes nobody has footage of, a voice that sounds sure without preaching, and captions that leave room for the reference. These are the CreatVid settings that work, and why.",
    items: [
      {
        label: "Format",
        value: "Animated AI Scenes",
        why: `There is no stock footage of Babylon or the Red Sea, and generated scenes can show both. For a single verse with a short reflection, Moving image is enough and costs ${n(COST_60.movingLow)} credits for 60 seconds instead of ${n(COST_60.fullAiHigh)}.`,
      },
      {
        label: "Visual style",
        value: "Cinematic or Digital Art",
        why: "Cinematic suits the epics: furnaces, armies, storms at sea. Digital Art reads as illustration, which suits parables and keeps viewers from mistaking a scene for a claim about what really happened. Use Claymotion for children's stories.",
      },
      {
        label: "Voice",
        value: "George - Storyteller US or Morgan - Calm UK",
        why: "George tells a story with momentum and no hint of a sermon. Morgan's quieter read suits a verse, a psalm or a prayer, where the words need room.",
      },
      {
        label: "Captions",
        value: "Subtitle box",
        why: "Names like Nebuchadnezzar and Abednego are hard to catch by ear, and a boxed caption keeps them readable over bright fire and desert scenes. Put the chapter reference in the last caption so viewers can look it up.",
      },
      {
        label: "Music",
        value: "Quiet Impact or Cinematic Rise",
        why: "Quiet Impact's held strings and single piano line sit under a story without taking it over. Cinematic Rise suits the big moments: the walls of Jericho, the sea, the furnace.",
      },
      {
        label: "Length",
        value: "60s for one story, 90s with its meaning",
        why: "One scene of one story fits in 60 seconds. Use 90 when you want a closing line on what it meant to the first people who heard it. A verse with context fits in 30.",
      },
    ],
  },
  subgenres: {
    title: "Six Bible story formats that work on Shorts",
    lead: "Pick one or two and post them in a series, so viewers know what they'll get when they follow you.",
    items: [
      {
        name: "Old Testament epics",
        what: "Battles, escapes, kings and prophets, told from the moment everything is at stake.",
        look: "Cinematic, wide shots, low sun, Cinematic Rise.",
        hook: "Joshua's army marched around Jericho once a day for six days, and wasn't allowed to say a word.",
      },
      {
        name: "Parables, told straight",
        what: "A parable as Jesus told it, then one line on why the first listeners would have been surprised.",
        look: "Digital Art, warm light, a calm narrator.",
        hook: "In the story of the good Samaritan, the two men who walk past first are a priest and a Levite.",
      },
      {
        name: "One verse in context",
        what: "A verse people quote, and the situation it was first written into.",
        look: "Moving image, slow push-ins on the setting, Morgan - Calm UK.",
        hook: "Jeremiah 29:11 is printed on mugs everywhere. It was first written to people who had just been carried off to Babylon.",
      },
      {
        name: "Overlooked people",
        what: "Characters with one or two scenes, told as a complete story.",
        look: "Cinematic, the place and the moment rather than an invented face.",
        hook: "Methuselah is famous for living 969 years. The Bible says almost nothing else about him.",
      },
      {
        name: "Stories for kids",
        what: "Gentle retellings for children, with a simple point at the end.",
        look: "Claymotion, bright and soft, Lily - Warm Story US.",
        hook: "Noah's ark was about as long as one and a half football fields.",
      },
      {
        name: "The Bible's world",
        what: "Coins, roads, jobs and customs that make the stories make sense.",
        look: "Moving image or Realistic for objects and places, never for people from the stories.",
        hook: "The denarius in Jesus' parables was about a day's pay for a laborer.",
      },
    ],
  },
  craft: {
    title: "What makes a Bible story video worth trusting",
    lead: "Bible story audiences know the text, and many know it better than any AI model. These habits keep a channel accurate, respectful and on the right side of copyright.",
    items: [
      {
        title: "Name the translation when you quote",
        body: "Narration can retell a story in your own words. When you quote a verse, use one translation and put its abbreviation on screen (KJV, WEB). Viewers will look it up, and a quote that doesn't match their Bible costs you trust.",
      },
      {
        title: "Use a translation you're allowed to use",
        body: "The King James Version is public domain outside the UK (where the Crown holds the rights), and so are the World English Bible and the American Standard Version. The ESV and NLT allow up to 500 verses without asking, with a credit line, as long as the verses make up under a quarter of your work. Read literally, a video that is nothing but a reading is all scripture, so use a public-domain translation for pure readings. For any other translation, check its copyright page.",
      },
      {
        title: "Keep the text and your telling apart",
        body: "AI scripts add details that aren't in the Bible: the apple in Eden (Genesis only says fruit), the three wise men (Matthew counts gifts, not visitors). Put the chapter in your brief, read the script against it, and say \"the Bible says\" only in front of words that are actually there.",
      },
      {
        title: "Decide how you'll show God and Jesus",
        body: "Christian traditions differ on picturing God and Jesus, and an AI-generated face for Jesus starts arguments in the comments whatever it looks like. Many channels show him from behind, in silhouette or as light, and show God the way the text does: fire, cloud, a voice. Keep the Realistic style away from both.",
      },
      {
        title: "Mark children's stories as made for kids",
        body: "If a video is aimed at children, YouTube requires you to set it as made for kids. That turns off comments and personalized ads, so those videos earn less. Decide which audience a channel is for before the first upload rather than mixing the two.",
      },
      {
        title: "Tell the story, not the doctrine",
        body: "A Bible story channel draws viewers from every denomination. Tell what the chapter says, give the reference, and leave contested questions like baptism or the end times out of a 60-second Short, unless your channel says up front which tradition it speaks from.",
      },
    ],
  },
  faqs: [
    {
      q: "Is it okay to make Bible videos with AI?",
      a: "Many churches and ministries already use AI images and voices for story videos. What viewers object to is careless content, not the tool: misquoted verses, invented details, a flippant tone. Quote one translation accurately, give the chapter reference and read every script against the text before you render.",
    },
    {
      q: "Which Bible translation can I use in YouTube videos?",
      a: "The KJV (outside the UK), the World English Bible and the American Standard Version are public domain and safe for any use. The ESV and NLT allow up to 500 verses with a credit line, as long as scripture is under a quarter of the video. The NIV's publisher, Biblica, sets its own terms. For a straight reading of a passage, a public-domain translation avoids the question entirely.",
    },
    {
      q: "Can Bible story channels be monetized?",
      a: "Yes. Religious content can earn ads like any other. Two things to watch: battle and martyrdom stories should imply violence rather than show it, and channels that post the same template every day with only the verse changed can fall under YouTube's inauthentic content policy. Tell each story in its own words with its own scenes.",
    },
    {
      q: "How do I stop the AI adding things that aren't in the Bible?",
      a: "Give it the chapter, not just the story name: \"Daniel 6, KJV\" instead of \"Daniel and the lions\". List the details that must be in it. Then read the script with the chapter open and cut any line you can't find there. It takes two minutes and catches most problems.",
    },
    {
      q: "Animated AI Scenes or moving images for Bible stories?",
      a: `Animated AI Scenes when the scene is the story: a sea opening, a furnace, a storm. Moving image for a single verse, a parable with a reflection or a kids' story told over illustrations. A 60-second Moving image video uses ${n(COST_60.movingLow)} credits, an Animated AI Scenes one ${n(COST_60.fullAiHigh)}.`,
    },
  ],
  related: { blog: "christian-youtube-channel-ideas", tool: "words-to-minutes-calculator", mode: "/faceless-videos" },
};

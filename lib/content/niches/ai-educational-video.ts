import type { NicheEntry } from "../niches";
import { contentAssetUrl } from "../assets";
import { CREATVID, andList } from "../competitors";
import { COST_30, COST_60, n } from "../video-costs";
import { NARRATION_LANGUAGE_COUNT_LABEL as LANGUAGES } from "../../video-script/language-display";

// /videos/ai-educational-video: the broad "AI educational video generator"
// page for teachers, tutors and education channels. It owns lessons and
// explainers for every subject and grade; N11 keeps bedtime stories, N5 keeps
// "did you know" facts, N3 keeps history channels, N23 (planned) keeps
// science-only "how it works". Every claim is product fact:
//  - Faceless reads ?brief= (the CTA); 30/60/90 s or Auto; 9:16, 16:9, 1:1;
//    the Kids education genre and its script rules (lib/video-genres/catalog.ts);
//    voices, caption looks, music names (faceless/constants.ts,
//    lib/captions/styles.ts, lib/music/catalog.ts).
//  - "Script, voice and captions use this language" (FacelessVideoForm).
//  - No script editing before render (scriptMode false), so copy says to put
//    the facts in the brief and re-render, never "edit the script".
//  - YouTube auto-post sends selfDeclaredMadeForKids: false and
//    containsSyntheticMedia: true (lib/social/youtube.ts).
// Outside facts checked 2026-11-17: USGS counts 161 potentially active US
// volcanoes; Kīlauea is one of the most active on Earth (USGS HVO). DOJ's
// ADA Title II web rule uses WCAG 2.1 AA; the April 20, 2026 interim final
// rule moved compliance to April 26, 2027 (50,000+ people) and April 26, 2028
// (smaller). W3C Understanding SC 1.2.2: open captions satisfy it.
// Samples (render.sh nov-17): the 3D volcano results card, the hero Pompeii
// AI Scenes clip cut at 3.1 s (before its "by sunset" line) and the 3D cactus.

export const AI_EDUCATIONAL_VIDEO: NicheEntry = {
  slug: "ai-educational-video",
  status: "live",
  name: "AI educational video",
  noun: "educational",
  summary: "Lessons, explainers and unit recaps: a narrated, captioned video from a topic and a grade level, in 16:9 for class or 9:16 for Shorts.",
  meta: {
    title: "AI Educational Video Generator for Lessons | CreatVid",
    description:
      "Turn a lesson topic into a narrated educational video with captions on every word, 16:9 for class or 9:16 for Shorts, in 80+ languages. Check facts first.",
    keywords: [
      "ai educational video generator",
      "educational video maker",
      "ai explainer video generator",
      "ai lesson video maker",
      "educational video maker ai",
      "ai video maker for education",
    ],
  },
  ogImage: "niche-ai-educational-video.jpg",
  publishedAt: "2026-11-17",
  updatedAt: "2026-11-17",
  hero: {
    title: "AI Educational Video Generator",
    accent: "Educational",
    lead: "Type a topic and who it's for, like \"why volcanoes erupt, for 4th graders\", and get a narrated lesson video: one scene for every idea, a clear voice and captions on every word. Make it 16:9 for the classroom screen or 9:16 for Shorts and Reels, in English, Spanish or any of the other narration languages.",
    points: [
      `A 60-second lesson from ${n(COST_60.movingLow)} credits`,
      "Captions burned in, word by word",
      `${LANGUAGES} narration languages`,
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "What should the video teach?",
    value:
      "60-second lesson for 4th graders: why volcanoes erupt. Explain magma, gas bubbles and pressure with a shaken-soda comparison, then show Kīlauea in Hawaii as a real example. Friendly 3D animated scenes, no text in the pictures. End with a one-line recap and a question for the class.",
    ideas: [
      "How a bill becomes a law, for 8th grade civics",
      "The water cycle in 60 seconds, for 2nd grade",
      "Photosynthesis for middle school science",
      "Why we have leap years, for 5th grade",
    ],
  },
  studio: { voice: "Avery - Neutral US", captions: "Karaoke highlight", music: "Clear Spark", spec: "16:9 · 60s" },
  faqLead: "What teachers, tutors and education creators ask before making lesson videos with AI.",
  samples: [
    {
      video: contentAssetUrl("niche/ai-educational-video/volcano-lesson-web.mp4"),
      poster: contentAssetUrl("niche/ai-educational-video/volcano-lesson.webp"),
      label: "Volcano lesson · 3D Character",
    },
    {
      video: contentAssetUrl("niche/ai-educational-video/pompeii-opener-web.mp4"),
      poster: contentAssetUrl("niche/ai-educational-video/pompeii-opener.webp"),
      label: "History opener · Animated AI Scenes",
    },
    {
      video: contentAssetUrl("niche/ai-educational-video/desert-climate-web.mp4"),
      poster: contentAssetUrl("niche/ai-educational-video/desert-climate.webp"),
      label: "Desert climate · 3D Character",
    },
  ],
  hooks: {
    title: "Lesson openers that make students lean in",
    lead: "The first line of a lesson video does the job of a good warm-up question: it gives the class a reason to want the answer. Each of these opens on a question, a surprise or a problem, and leaves room for a 60-second explanation.",
    items: [
      "Why doesn't the ocean run out of water, if the sun takes some every single day?",
      "A plant makes its own food out of air, water and light. Here's the recipe.",
      "The US has 161 volcanoes that could erupt again. Is one near you?",
      "Your bill just passed the House. It's still not a law. Here's what's left.",
      "Fractions are just fair sharing. Let's cut one pizza for five people.",
      "Your cells have tiny power plants, and you got every one of them from your mom.",
      "A year isn't exactly 365 days. That leftover quarter day is why February sometimes has 29.",
      "Before you write the essay, borrow this three-sentence outline.",
    ],
  },
  script: {
    title: "A 60-second lesson script, beat by beat",
    lead: "This is the brief from the box above, written out. The Kids education genre opens on a question a child would ask, explains in small steps with one comparison each, and ends with a recap and something to try. The facts were checked against the US Geological Survey's volcano pages.",
    name: "Why volcanoes erupt, 4th grade",
    length: "60s · 16:9 · Moving Image, 3D Animated",
    beats: [
      {
        time: "0–6s",
        label: "Question",
        line: "Why does a mountain suddenly blow its top? The answer is hiding in your fridge.",
        visual: "A friendly 3D volcano puffing a little smoke, next to a bottle of soda.",
      },
      {
        time: "6–16s",
        label: "Idea 1",
        line: "Deep underground, it's hot enough to melt rock. Melted rock is called magma, and it's full of gas, like the bubbles in a soda.",
        visual: "A cutaway of the ground with glowing orange magma full of bubbles.",
      },
      {
        time: "16–28s",
        label: "Idea 2",
        line: "Magma is lighter than the rock around it, so it slowly rises. As it gets closer to the surface, the bubbles grow and push harder and harder.",
        visual: "Magma rising through a crack in the rock, the bubbles getting bigger.",
      },
      {
        time: "28–38s",
        label: "Comparison",
        line: "Shake a soda and open it, and the bubbles rush out all at once. When the push inside a volcano gets too strong, the magma bursts out. Above ground, we call it lava.",
        visual: "A soda bottle fizzing over, then the volcano erupting in the same shape.",
      },
      {
        time: "38–50s",
        label: "Real example",
        line: "Kīlauea, in Hawaii, is one of the most active volcanoes on Earth. Its magma is runny, so the gas escapes gently and the lava flows out like a glowing river.",
        visual: "A glowing river of lava at night on a dark Hawaiian hillside.",
      },
      {
        time: "50–60s",
        label: "Recap",
        line: "So: hot magma, trapped gas, rising pressure, eruption. Your challenge: what else in your kitchen pops when the pressure builds up?",
        visual: "Four simple icons in a row, then a bag of popcorn puffing up in a microwave.",
      },
    ],
  },
  settings: {
    title: "Best settings for educational videos",
    lead: "A lesson video gets watched closely, often twice, sometimes on a projector at the back of a room. These settings keep it clear, accurate and easy to follow.",
    items: [
      {
        label: "Format",
        value: "Moving Image, Low quality",
        why: `A still illustration for each idea, with slow camera motion: ${n(COST_60.movingLow)} credits for 60 seconds. That's enough for most lessons, because the explanation does the teaching. Switch to Animated AI Scenes (${n(COST_60.fullAiHigh)} credits at High) when the motion is the lesson: lava flowing, a heart pumping, a bridge swaying.`,
      },
      {
        label: "Genre",
        value: "Kids education",
        why: "It writes in tiny steps, gives each idea a friendly comparison, keeps everything gentle and ends with a recap and something to try. For high school or adult learners, pick Facts instead. The Genre row shows for Moving Image and Animated AI Scenes; Stock picks a genre from your brief automatically.",
      },
      {
        label: "Shape",
        value: "16:9 for class, 9:16 for phones",
        why: "Landscape fills a projector, a smartboard or a YouTube player. Portrait is for Shorts, Reels and TikTok, where students already scroll. The same brief works for both, but each shape is its own render.",
      },
      {
        label: "Voice",
        value: "Avery - Neutral US",
        why: "Warm, clear and unhurried, so every word carries. For kindergarten to 2nd grade, Lily - Warm Story US sounds like story time. For high school and test prep, Alex - Narration US sounds like a documentary, which older students take more seriously.",
      },
      {
        label: "Captions",
        value: "Karaoke highlight",
        why: "Two or three words at a time, with the spoken word lit up, so early readers and English learners can read along. Captions are burned into the video, so they show on any screen and player without a separate caption file.",
      },
      {
        label: "Music",
        value: "Clear Spark, kept low",
        why: "Light mallets with no vocals, quiet under the narration. For a review video students play while they study, Lo-fi Study fits. For a test-day recap, turn music off: nothing should compete with the words.",
      },
    ],
  },
  subgenres: {
    title: "Six kinds of educational video, and the format for each",
    lead: "\"Educational video\" covers a 2nd grade science explainer and a high school civics recap. Each one teaches a different way, and CreatVid has a format that fits it.",
    items: [
      {
        name: "The concept explainer",
        what: "One idea, one comparison, one real example: how volcanoes erupt, why leaves change color, what a cell does. The workhorse of any lesson library.",
        look: `Faceless, Moving Image, ${n(COST_60.movingLow)} credits for 60 seconds.`,
        hook: "Why does a mountain suddenly blow its top?",
      },
      {
        name: "The history lesson in scenes",
        what: "A moment from the past rebuilt in period scenes, like the Pompeii opener above. Students remember a place they've seen better than a date they've read.",
        look: `Animated AI Scenes, ${n(COST_60.fullAiHigh)} credits for 60 seconds, or Moving Image with Oil Painting for ${n(COST_60.movingLow)}.`,
        hook: "Pompeii, 79 AD. By the next morning, this busy street will be buried.",
      },
      {
        name: "The talking character",
        what: "The volcano, the cell or the planet explains itself to the class in the first person, like the volcano and cactus samples. Young kids pay attention to a face.",
        look: `3D Character, ${n(COST_60.characterHigh)} credits for 60 seconds at High.`,
        hook: "Hi, I'm a red blood cell, and today I'm delivering oxygen to your toes.",
      },
      {
        name: "Vocabulary and language",
        what: "New words said slowly, captioned and shown in real life: kitchen words in Spanish, science terms for English learners. The narration language changes the script, voice and captions together.",
        look: `Faceless with Stock footage, ${n(COST_30.stock)} credits for 30 seconds.`,
        hook: "Five kitchen words in Spanish you can use tonight.",
      },
      {
        name: "The unit recap",
        what: "Everything that matters from a unit, in 90 seconds, posted the night before the quiz. Write the key points into the brief in the order you taught them.",
        look: `Faceless, Moving Image or Stock, 90 seconds.`,
        hook: "Quiz tomorrow? Here's the whole unit in 90 seconds.",
      },
      {
        name: "The step-by-step method",
        what: "Long division, a lab procedure, a citation format. The steps are spoken and captioned; the scenes show the situation, not the written math, because AI pictures can't draw numbers reliably.",
        look: `Faceless, Moving Image with Minimalist, ${n(COST_60.movingLow)} credits for 60 seconds.`,
        hook: "Long division in four moves. Say them with me.",
      },
    ],
  },
  craft: {
    title: "What makes an educational video actually teach",
    lead: "A lesson video is judged by what students can say afterwards, not by views. These are the details that turn a watch into something they remember.",
    items: [
      {
        title: "One idea per video",
        body: "Sixty seconds holds one concept, one comparison and one example. If a topic needs more, make it a series: part 1 on what magma is, part 2 on why it erupts. Short parts are easier to rewatch and easier to slot into a lesson plan.",
      },
      {
        title: "Put your facts in the brief",
        body: "CreatVid writes the script with an AI model, and models can get a number, a date or a name wrong. Write the definitions, figures and example you'd use in class into the brief, then watch the finished video against your textbook before students see it. If a line is off, change the brief and render again.",
      },
      {
        title: "Keep numbers and labels out of the pictures",
        body: "AI images can't reliably draw text, equations, labeled diagrams or maps with names on them. Let the narration and captions carry every number and term, and add \"no text in the pictures\" to your brief.",
      },
      {
        title: "Captions count for accessibility",
        body: "In the US, public schools and colleges fall under the Justice Department's ADA Title II web rule, which uses WCAG 2.1 AA, and WCAG requires captions on prerecorded video. Burned-in captions count. Large public entities must comply by April 26, 2027 and smaller ones by April 26, 2028. Proofread captions like any others: a misspelled name is still an error.",
      },
      {
        title: "Set videos for children as made for kids",
        body: `YouTube requires videos aimed at children to be set as made for kids, under COPPA, the US children's privacy law. CreatVid's auto-post (to ${andList([...CREATVID.publishTo])}) marks every YouTube upload as not made for kids, so download lessons meant for children and upload them yourself in YouTube Studio with "Yes, it's made for kids".`,
      },
      {
        title: "End with something to do",
        body: "A question to discuss, something to notice at home, the one sentence to write on the quiz. The Kids education genre ends with a recap and an invitation on its own; for older students, write the takeaway sentence into the brief.",
      },
    ],
  },
  faqs: [
    {
      q: "Can AI make educational videos?",
      a: `Yes. Type the topic and who it's for, and CreatVid writes the script, records the narration, makes a scene for each idea and adds captions and music. A 60-second Moving Image lesson costs ${n(COST_60.movingLow)} credits and is ready in a few minutes, in 16:9, 9:16 or 1:1, at 30, 60 or 90 seconds.`,
    },
    {
      q: "Are AI educational videos accurate?",
      a: "Only as accurate as what you check. The script comes from an AI model, which can state a wrong figure with confidence. The Kids education and History genres are told to stick to established facts, but that isn't a guarantee: put the facts you teach into the brief and watch every video before you show it.",
    },
    {
      q: "Can I use CreatVid videos in my classroom?",
      a: "Yes. Download the MP4 from Projects and play it from your computer, or upload it wherever you share videos with your class: your learning platform, Google Drive or YouTube. Captions are part of the picture, so they show everywhere without a caption file.",
    },
    {
      q: "What languages can the narration be in?",
      a: `${LANGUAGES} languages, including Spanish, French, German, Portuguese, Chinese and Arabic. Pick the language in the form and the script, voice and captions all use it, so the same lesson can be made once in English and again in Spanish for families who speak it at home.`,
    },
    {
      q: "How long should an educational video be?",
      a: "60 seconds for one concept, 90 for a unit recap. CreatVid makes 30, 60 or 90-second videos (or picks the length for you on Auto), so a longer lesson becomes a short series. Students rewatch short parts; they skip around in long ones.",
    },
    {
      q: "Do I need to label AI-made lesson videos?",
      a: "YouTube asks creators to disclose realistic AI content that could be mistaken for real footage; cartoon and 3D animated lessons usually don't need it. When CreatVid posts to YouTube or TikTok, the AI label is switched on anyway. In class, telling students the pictures are AI illustrations is good practice.",
    },
  ],
  related: {
    blog: "how-to-start-kids-story-channel",
    tool: "words-to-minutes-calculator",
    mode: "/faceless-videos",
    extra: {
      href: "/videos/ai-documentary",
      kicker: "Video type",
      title: "AI documentary video generator",
      body: "Mini-documentaries about real events: a cold open, the turn and the aftermath, in a documentary or archival look.",
    },
  },
};

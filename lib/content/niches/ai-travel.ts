import type { NicheEntry } from "../niches";
import { contentAssetUrl } from "../assets";
import { NARRATOR_WPM } from "../speech-time";
import { COST_30, COST_60, STARTER_PLAN, n } from "../video-costs";

// /videos/ai-travel: the broad "AI travel video generator" page (N30, renamed
// from the planned /videos/travel). Every setting named here exists in the
// product:
//  - Stock mode (app/dashboard/components/faceless/constants.ts) searches
//    licensed clips on Pexels, then Pixabay, with a query built from each
//    scene's line and visual (lib/stock-video/query.ts).
//  - Travel genre (lib/video-genres/catalog.ts): arrival, highlights, one
//    insider tip, an inviting ending, "no outdated prices", warm delivery,
//    cinematic wipe. Pipeline v2 detects the genre from the brief when it's
//    left on Auto (lib/video-script/generate-script-pack.ts); the Genre row
//    itself shows for Moving image and Animated AI Scenes only.
//  - Voice "Jordan - Warm US", captions "Social label", music "Window Light"
//    (cozy-acoustic) and "Corner Café", style "Oil Painting"; 9:16 / 16:9 /
//    1:1 and 30 / 60 / 90 s.
// Samples: two live showcase clips as 540px web copies (render.sh nov-15):
// the Stock Swiss Alps train (cut from 1.5 s, past a caption slip in the
// first line) and the Moving image Great Pyramid.
// Script facts checked 2026-11-15: Savannah laid out 1733, 22 squares today
// (24 at their peak); Forsyth Park fountain 1858, dyed green ahead of St.
// Patrick's Day; to-go cups up to 16 oz in the Historic District, no glass or
// cans; Spanish moss is a bromeliad in the pineapple family.

export const AI_TRAVEL: NicheEntry = {
  slug: "ai-travel",
  status: "live",
  name: "AI travel",
  noun: "travel",
  summary: "Destination guides, hidden gems and road-trip itineraries narrated over real stock footage of the place, or painted scenes for places with a past.",
  meta: {
    title: "AI Travel Video Generator: Destination Shorts | CreatVid",
    description:
      "Turn a destination into a narrated travel video: real stock footage of the place, a warm voice, captions and music, sized for TikTok, Reels and Shorts.",
    keywords: [
      "ai travel video generator",
      "travel video maker",
      "ai travel video maker",
      "travel video generator",
      "destination video maker",
      "travel shorts maker",
    ],
  },
  ogImage: "niche-ai-travel.jpg",
  publishedAt: "2026-11-15",
  updatedAt: "2026-11-15",
  hero: {
    title: "AI Travel Video Generator",
    accent: "Travel",
    lead: "Name a place and what makes it worth the trip, and get a finished travel video: a script that opens on the best view, real footage of the place from licensed stock libraries, a warm narrator, word-by-word captions and acoustic music. For places with a past, switch to painted scenes of how they looked centuries ago.",
    points: [
      "Real footage of real places, from licensed stock clips",
      "Scripts built like a trip: arrival, highlights, one insider tip",
      `A 30-second destination video for ${n(COST_30.stock)} credits`,
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "Where are we going?",
    value:
      "A 60-second travel video about Savannah, Georgia, for someone planning a first weekend there. Open on Spanish moss hanging over a historic square. Cover the 22 squares of the Historic District and why the city was laid out around them in 1733, Forsyth Park and its 1858 fountain, which the city dyes green every March ahead of St. Patrick's Day, and the to-go cup rule: drinks are allowed on the street in a to-go cup up to 16 ounces, no glass or cans. Insider tip: walk the squares around 8 a.m., before the tour groups arrive. End on the fact that Spanish moss is related to the pineapple. No prices or opening hours.",
    ideas: [
      "A first-timer's weekend in New Orleans, beyond Bourbon Street",
      "Five stops on a fall drive through Vermont",
      "What nobody tells you about the Grand Canyon in July",
      "Chicago's best free views, ranked",
    ],
  },
  studio: { voice: "Jordan - Warm US", captions: "Social label", music: "Window Light" },
  faqLead: "What creators ask before starting a travel channel with AI.",
  samples: [
    {
      video: contentAssetUrl("niche/ai-travel/swiss-alps-train-web.mp4"),
      poster: contentAssetUrl("niche/ai-travel/swiss-alps-train.webp"),
      label: "Swiss Alps train ride · Stock footage",
    },
    {
      video: contentAssetUrl("niche/ai-travel/great-pyramid-web.mp4"),
      poster: contentAssetUrl("niche/ai-travel/great-pyramid.webp"),
      label: "Inside the Great Pyramid · Moving image",
    },
  ],
  hooks: {
    title: "Travel video hooks that name the place and make a promise",
    lead: "People watch travel videos to plan a trip or to feel like they're on one. A hook that names the place in the first line and promises one specific thing, a view, a mistake to skip or a spot tourists miss, does both. Use them as the narrator's opening line or as on-screen text over the first shot.",
    items: [
      "Skip Times Square. This is where New Yorkers actually spend a Saturday.",
      "Most of this Alaska town lives in one 14-story building.",
      "Three days in Chicago, and not one of them in a tourist line.",
      "Nobody warns you about this when you visit the Grand Canyon in July.",
      "Save this before your first trip to New Orleans.",
      "Rate this view from one to ten. It's in Ohio.",
      "Five stops on Highway 1 between San Francisco and Big Sur, in the order you should take them.",
      "POV: you have one day in Savannah and you refuse to waste a minute of it.",
    ],
  },
  script: {
    title: "A 60-second travel script, beat by beat",
    lead: `This is the Savannah brief above, written the way the Travel genre shapes a script: the most striking image first, then arrival, the highlights in walking order, one insider tip and a last line that pays off the hook. About 140 spoken words, close to the ${NARRATOR_WPM} CreatVid budgets for a minute, with a stock shot for every line.`,
    name: "One Weekend in Savannah",
    length: "60s · 9:16 · Stock",
    beats: [
      {
        time: "0–5s",
        label: "Hook",
        line: "Spanish moss isn't Spanish, and it isn't moss. Here's the city it's famous for.",
        visual: "Long gray strands of Spanish moss hanging from live oaks over a quiet brick square, early morning light.",
      },
      {
        time: "5–17s",
        label: "Arrival",
        line: "Savannah, Georgia was laid out in 1733 around small public squares, so shade is never more than a short walk away. Twenty-two of those squares are still here.",
        visual: "A slow walk down a shaded sidewalk past old brick townhouses with iron balconies.",
      },
      {
        time: "17–29s",
        label: "Highlight 1",
        line: "Walk south to Forsyth Park. Its white fountain dates to 1858, and every March, ahead of St. Patrick's Day, the city dyes the water green.",
        visual: "The ornate white fountain in Forsyth Park, water spraying, framed by oak trees.",
      },
      {
        time: "29–41s",
        label: "Highlight 2",
        line: "Your drink can come with you. In the Historic District, you can carry it down the street in a to-go cup, up to 16 ounces. No glass, no cans.",
        visual: "Friends strolling a riverfront promenade at sunset, to-go cups in hand.",
      },
      {
        time: "41–52s",
        label: "Insider tip",
        line: "Insider tip: walk the squares around 8 a.m., before the tour groups arrive. The light comes through the moss sideways, and the benches are all yours.",
        visual: "Sunbeams slanting through moss-draped oaks onto an empty bench in a quiet square.",
      },
      {
        time: "52–60s",
        label: "Last line",
        line: "And that moss? It's related to the pineapple. In Savannah, nothing is quite what it seems.",
        visual: "A close-up of Spanish moss swaying in the breeze, a horse-drawn carriage passing out of focus behind it.",
      },
    ],
  },
  settings: {
    title: "Best settings for travel videos",
    lead: "Most travel videos are about real places that viewers might visit, so start with real footage. Switch to painted or AI scenes only when the place you're describing no longer looks the way you're describing it.",
    items: [
      {
        label: "Mode",
        value: "Stock",
        why: `Stock matches licensed footage of real places to every line of the script, so Savannah looks like Savannah, and at ${n(COST_60.stock)} credits for 60 seconds it's tied for the lowest price of any faceless engine. An AI-generated landmark can get the details wrong, and a viewer planning a trip will notice.`,
      },
      {
        label: "Brief",
        value: "Name things a camera can film",
        why: "Stock search builds its query from each line of the script. \"The white fountain in Forsyth Park\" finds a fountain; \"the charm of the South\" finds anything. Put landmarks, streets, food and weather in the brief, and the footage follows.",
      },
      {
        label: "Genre",
        value: "Travel",
        why: "The Travel genre writes the arrival, the highlights in order, one insider tip and an inviting last line, and it's told to leave out prices that go stale. In Moving image and Animated AI Scenes, pick it on the Genre row. Stock has no Genre row; on Auto, a brief about a place is usually enough for CreatVid to write it as travel.",
      },
      {
        label: "Voice",
        value: "Jordan - Warm US",
        why: "Travel narration should sound like a friend who's been there, not a tour announcer. Leave delivery on Auto and the Travel genre reads it warm and unhurried, which suits a slow walk through a city better than an energetic read.",
      },
      {
        label: "Captions and music",
        value: "Social label · Window Light",
        why: "Social label captions are compact and quick, so they stay out of the way of the view. Window Light is a fingerpicked acoustic track from the music library; Corner Café, with light hand percussion, suits food stops.",
      },
      {
        label: "Length and shape",
        value: "30–60s, 9:16 or 16:9",
        why: "Thirty seconds covers one hidden gem; sixty fits a weekend guide like the Savannah script; ninety suits a full itinerary. Make 9:16 for TikTok, Reels and Shorts, and 16:9 for a YouTube travel channel.",
      },
    ],
  },
  subgenres: {
    title: "Six kinds of travel video worth making",
    lead: "Travel is one of the widest categories on short video, which makes it crowded. A channel grows faster when it owns one format and repeats it across places, instead of posting a different kind of video every day.",
    items: [
      {
        name: "Hidden gems",
        what: "One place most visitors miss, why it's worth the detour and how to find it.",
        look: "Stock, 30 seconds, Social label captions.",
        hook: "Everyone lines up for the Space Needle. Locals go here instead.",
      },
      {
        name: "Weekend itineraries",
        what: "Two or three days in one city, in the order you'd actually do them, with one tip per stop.",
        look: "Stock, 60–90 seconds, one beat per day.",
        hook: "Here's 48 hours in Nashville without a single wasted hour.",
      },
      {
        name: "First-timer mistakes",
        what: "What people get wrong on a first visit: the wrong season, the wrong neighborhood, the line they didn't need to stand in.",
        look: "Stock, 30–45 seconds, Center punch captions for each mistake.",
        hook: "Three mistakes almost everyone makes on their first trip to Hawaii.",
      },
      {
        name: "Road trips and national parks",
        what: "A route told in stops, with the drive between them as part of the story.",
        look: "Stock, 60–90 seconds, 16:9 for YouTube.",
        hook: "Five stops on Highway 1 between San Francisco and Big Sur.",
      },
      {
        name: "Places with a past",
        what: "How a city, ruin or landmark looked centuries ago, before any camera existed. Painted scenes make it clear the viewer is seeing the past, not today.",
        look: "Moving image, Oil Painting style, Travel or History genre.",
        hook: "Pompeii's streets still have their stepping stones. Here's the city before the eruption.",
      },
      {
        name: "Food trips",
        what: "A city told through what to eat and where, one dish per stop.",
        look: "Stock, 30–60 seconds, Corner Café music.",
        hook: "Philadelphia has a cheesesteak rivalry, and you're going to need two lunches.",
      },
    ],
  },
  craft: {
    title: "What makes a travel video worth saving",
    lead: "A travel video is a promise that the place looks and works the way you show it. People act on it: they book, they drive, they stand in line. These habits keep the promise.",
    items: [
      {
        title: "Real places get real footage",
        body: "Use Stock for anywhere a viewer might visit. An AI-made landmark with the wrong number of towers, or a beach that doesn't exist, misleads exactly the people most likely to act on your video. If you do use AI scenes for a real place, make them obviously painted or historical.",
      },
      {
        title: "Check every shot is the place you named",
        body: "Stock libraries have plenty of famous landmarks and very few small cafés or back streets. If the narrator says \"Savannah\" over a beach that's clearly somewhere else, the comments will say so. Watch the whole video before posting, and write the next brief around things a camera can find there.",
      },
      {
        title: "Leave out prices and hours, or date them",
        body: "Ticket prices, park fees and opening hours change every season, and a good travel video keeps getting views long after they do. The Travel genre already avoids prices. If a number matters, say when you checked it: \"as of November 2026\".",
      },
      {
        title: "Point viewers to the official source for rules",
        body: "National park reservations, permits and road closures change from year to year. One line like \"check the park's page on nps.gov before you go\" saves your viewers a wasted drive, and saves you a comment section full of corrections.",
      },
      {
        title: "Name the place in the first three seconds",
        body: "Viewers decide whether a travel video is for them by where it is. Put the city or park in the hook, in the first shot's captions, and in the title and description, so search can match the video to people planning that trip.",
      },
      {
        title: "Turn one trip into a series",
        body: "Destination channels grow on repeat formats: \"One weekend in…\", \"Hidden gems in…\", \"Mistakes in…\". Keep the same voice, caption style and music for every episode, so a viewer knows it's your video before they read a word.",
      },
    ],
  },
  faqs: [
    {
      q: "Can AI make a travel video without me going there?",
      a: "Yes. In Stock mode, CreatVid writes the script, matches licensed stock footage of the place to every line, and adds a voice, captions and music. You never film anything. What you bring is the knowledge: which places, in what order, and the one tip that makes the video worth saving.",
    },
    {
      q: "Is stock footage OK for a monetized YouTube channel?",
      a: "Yes, when the video adds something of its own. YouTube's reused content policy is aimed at channels that repost other people's footage without adding meaningful commentary or changes. A narrated guide with your own script, structure and tips is new work built on licensed footage. A string of clips with music and no narration is the risky kind.",
    },
    {
      q: "Will the footage show the exact place?",
      a: "For well-known places, usually. Stock libraries have the Golden Gate Bridge, the Grand Canyon and the French Quarter. For a small town, a single restaurant or a specific trail, the match is looser, and you may get a similar-looking scene instead. Write the brief around landmarks a camera can find, and check every shot before you post.",
    },
    {
      q: "Can I use my own travel photos?",
      a: "Faceless mode uses licensed stock footage or AI visuals, not uploads. To bring one of your own photos to life, upload it as the start frame in AI Clip and describe the motion, like a slow push toward the mountains with clouds drifting past. The clip starts from your exact photo.",
    },
    {
      q: "How much does an AI travel video cost?",
      a: `A 30-second travel video in Stock costs ${n(COST_30.stock)} credits and a 60-second one ${n(COST_60.stock)}. A 60-second "places with a past" video in Moving image costs ${n(COST_60.movingLow)} credits. Plans start at $${STARTER_PLAN.monthlyPrice}/month with ${n(STARTER_PLAN.credits)} credits.`,
    },
  ],
  related: {
    blog: "youtube-shorts-ideas",
    tool: "video-ideas-generator",
    mode: "/faceless-videos",
    extra: { href: "/videos/history", kicker: "Video type", title: "AI history video generator", body: "Places with a past: tell how a city or landmark looked centuries ago, in painted scenes." },
  },
};

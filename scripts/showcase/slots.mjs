/**
 * Showcase clip definitions for scripts/generate-showcase-clips.mjs.
 *
 * Every slot is one unique clip on the landing page or dashboard. Each has
 * two creative directions: `a` (default) and `b` (run with --variant b for a
 * genuinely different take). Kinds:
 *
 *   scenes  Animated AI Scenes: FLUX 2 Max stills → p-video-2-pro 1080p clips, voice, captions, music
 *   moving  Moving Image: FLUX 2 Max stills with the real motion + transitions, voice, captions, music
 *   stock   Stock: Pexels footage (like the product), voice, captions, music
 *   avatar  UGC / 3D Character: FLUX 2 Max portrait → p-video-2-pro-avatar lip-synced to the voice, captions
 *   film    AI Film: FLUX 2 Max still → p-video-2-pro with spoken dialogue (its own sound), captions from the dialogue
 *   clip    AI Clip: FLUX 2 Max start frame → Kling 4.0 1080p
 *   reuse   Gameplay: a cut from existing footage, no generation
 *
 * Groups: hero, modes, use-cases, home, results ("Posted. Watched. Paid." cards;
 * stand-ins until real posted videos replace them).
 *
 * Shared fields: aspect (render), shown (display shape if different; the
 * finishing step crops to it), seconds, sound (keep audio), captions (style
 * id or null), voice (catalog voice id v1–v16), delivery, music (track id),
 * transition, motion (transform preset), style (visual style id prefixed to
 * every image prompt). A variant may override voice/delivery/music/style.
 *
 * Voices: v1 Avery F · v2 Jordan M · v3 Riley M upbeat · v5 Casey M deep ·
 * v6 Sky F young · v7 Alex M narration · v9 George M storyteller ·
 * v12 Will M casual · v13 Jessica F newsroom · v14 Lily F warm · v15 Callum M UK.
 */

const PRESENTER =
  "Natural, expressive talking-to-camera delivery that matches the voice, subtle head and hand movement, natural blinking, steady framing.";

export const GROUP_PATHS = {
  hero: "landing/hero",
  modes: "landing/modes",
  "use-cases": "landing/use-cases",
  home: "dashboard/home",
  results: "landing/results",
};

export const SLOTS = [
  /* ── Landing hero carousel: 9:16, ~7 s, with sound ───────────────── */
  {
    id: "hero-ai-scenes", group: "hero", kind: "scenes", aspect: "9:16", seconds: 7, sound: true,
    captions: "spotlight", voice: "v9", delivery: "dramatic", music: "drama-reveal", transition: "cross_zoom", style: "cinematic",
    variants: {
      a: {
        line: "They called it unsinkable. Two hours and forty minutes later, the Titanic was gone.",
        shots: [
          // Worded around atmosphere, not harm: a sinking described mid-disaster is blocked by FLUX moderation.
          { image: "a grand early-1900s ocean liner with four tall funnels sailing at night on a calm, glassy black sea, every porthole glowing warm gold, a pale mountain of ice rising from the mist far ahead, a sky full of stars, majestic and epic scale", motion: "The great liner glides forward across the still black water, smoke drifting from its funnels, the pale ice slowly emerging from the mist ahead. Slow cinematic push-in. Realistic motion." },
          { image: "the grand staircase of an early-1900s luxury ocean liner at night, a glittering crystal chandelier, gilded railings and carved oak panels, a polished marble floor reflecting warm golden light, elegant and silent", motion: "The chandelier sways gently and its lights flicker, a thin sheen of water creeps slowly across the polished marble, reflections trembling. Slow camera tilt down. Realistic motion." },
        ],
      },
      b: {
        line: "At noon, the mountain exploded. By sunset, Pompeii was buried under six meters of ash.",
        shots: [
          { image: "Mount Vesuvius erupting over sunlit Pompeii, a colossal column of smoke and fire rising above red-roofed Roman houses and a busy forum, the bay glittering behind, epic scale", motion: "The eruption column billows higher, lightning crackles inside the smoke, people in the forum turn and stare. Slow cinematic push-in. Realistic motion." },
          { image: "a Roman street in Pompeii under falling ash, citizens in tunics fleeing past columns and shop fronts, glowing embers in a darkened orange sky", motion: "Ash falls like heavy snow as people run down the street, embers drift through the air, a cart overturns. Slow tracking shot. Realistic motion." },
        ],
      },
    },
  },
  {
    id: "hero-ugc", group: "hero", kind: "avatar", aspect: "9:16", seconds: 7, sound: true,
    captions: "bold_box", voice: "v6", delivery: "energetic", music: "trend-glow",
    variants: {
      a: { line: "I almost gave up on my skin. Then I tried this vitamin C serum for seven days.",
        image: "a natural-looking woman in her mid twenties filming a selfie-style video in a bright white bathroom, holding a small amber glass serum bottle up near her face, glowing healthy skin, soft window light, casual cream top, authentic smartphone UGC look, eye level, head and shoulders, looking into the camera" },
      b: { voice: "v12", line: "My hairline was the first thing I saw in every photo. Thirty days later, look at this.",
        image: "a friendly man in his late twenties filming a selfie-style video in a bright bedroom, holding a small dropper bottle of hair oil, confident smile, soft daylight, casual t-shirt, authentic smartphone UGC look, eye level, head and shoulders, looking into the camera" },
    },
  },
  {
    id: "hero-3d", group: "hero", kind: "avatar", aspect: "9:16", seconds: 7, sound: true,
    captions: "bubble", voice: "v3", delivery: "playful", music: "quirky-tap", style: "3d-animated",
    variants: {
      a: { line: "It's not rude. It's science. Every glass I push off the table is a gravity experiment.",
        image: "an adorable orange tabby cat character sitting upright on a sunny kitchen counter beside a full glass of water, big expressive green eyes, a mischievous grin, one paw resting near the glass, looking at the camera, warm morning light" },
      b: { voice: "v5", line: "I'm one hundred and fifty two years old. My secret? I have never rushed anything.",
        image: "a wise old tortoise character with round glasses and a tiny knitted scarf sitting in a sunlit garden among flowers, kind wrinkled smile, looking at the camera" },
    },
  },
  {
    id: "hero-ai-film", group: "hero", kind: "film", aspect: "9:16", seconds: 7, sound: true, captions: "cinematic",
    variants: {
      a: { image: "a 1940s film-noir detective office at night, a tired detective in a trench coat and fedora at his desk leaning toward a green parrot on a brass perch, a single desk lamp, venetian-blind shadows across the wall, rain on the window, amber and teal light",
        motion: "The detective leans toward the parrot and says in a tired, gravelly voice: \"Where were you on the night of the robbery?\" The parrot flaps its wings and squawks: \"Robbery! Robbery!\" The detective sighs and rubs his eyes. Rain streaks down the window. Film-noir comedy, cinematic." },
      b: { image: "a sunlit medieval castle courtyard, a nervous young knight in shining silver armor holding up an open hand toward a huge friendly green dragon lying in the grass, banners fluttering, bright blue sky",
        motion: "The knight raises his hand and says nervously: \"I come in peace!\" The dragon lowers its huge head, sniffs his satchel and asks in a deep voice: \"Is that a sandwich?\" The knight freezes. Lighthearted fantasy comedy, cinematic." },
    },
  },
  {
    id: "hero-ai-clip", group: "hero", kind: "clip", aspect: "9:16", seconds: 6, sound: true,
    variants: {
      a: { image: "a golden koi fish leaping out of a moonlit lotus pond at night, glowing water droplets, cherry blossom petals in the air, a red pagoda and lanterns behind, magical and cinematic",
        motion: "The koi leaps from the pond and transforms in mid-air into a shimmering golden dragon that spirals upward past the red pagoda, water spraying into glowing droplets, cherry blossom petals swirling. Slow motion, epic, cinematic." },
      b: { image: "a small folded paper boat floating on a rain puddle in a city street at golden hour, reflections of buildings in the water, warm light",
        motion: "The camera pulls back as the paper boat grows into a full-size sailing ship and the puddle widens into an ocean at sunset, the street dissolving into waves, gulls taking off. Magical, seamless, cinematic." },
    },
  },
  {
    id: "hero-product-ad", group: "hero", kind: "clip", aspect: "9:16", seconds: 6, sound: true,
    variants: {
      a: { image: "a luxury glass perfume bottle with a faceted gold cap standing on wet black stone, dramatic golden rim light, dark elegant studio, droplets on the glass, high-end product photography",
        motion: "A slow-motion splash of water bursts up around the perfume bottle as a sweep of golden light glides across the glass, droplets glittering in the air, the camera slowly orbiting the bottle. Luxury commercial, macro, cinematic." },
      b: { image: "a white and gold running sneaker floating above a glossy reflective floor in a dark studio, neon accent lights, high-end product photography",
        motion: "The sneaker rotates slowly as streaks of neon light race across it, then it drops onto the floor and a burst of glowing dust explodes outward, the camera orbiting. High-end sports commercial, cinematic." },
    },
  },
  {
    id: "hero-stock", group: "hero", kind: "stock", aspect: "9:16", seconds: 7, sound: true,
    captions: "social_label", voice: "v8", delivery: "warm", music: "cozy-acoustic", transition: "whip_slide",
    variants: {
      a: { line: "Skip Shibuya. These hidden spots in Tokyo are where the locals actually go.", shots: [{ query: "tokyo alley lanterns night" }, { query: "japan shrine bamboo forest" }] },
      b: { line: "This train ride through the Swiss Alps costs less than a concert ticket.", shots: [{ query: "swiss alps train" }, { query: "snowy mountains train window" }] },
    },
  },
  {
    id: "hero-moving", group: "hero", kind: "moving", aspect: "9:16", seconds: 7, sound: true,
    captions: "cinematic", voice: "v15", delivery: "authoritative", music: "cin-heritage", transition: "film_burn", motion: "slow_push", style: "oil-painting",
    variants: {
      a: { line: "The greatest library on Earth didn't burn in a single night. It faded for centuries.",
        shots: [
          { image: "the Great Library of Alexandria, vast marble halls with towering shelves of scrolls, scholars in white robes reading by golden sunlight streaming through high windows" },
          { image: "Caesar's ships burning in the harbor of Alexandria at night, flames reflected in the dark water, the lighthouse of Pharos glowing in the distance" },
          { image: "the ruined library centuries later, empty broken shelves and scattered scrolls covered in dust, a single beam of light falling through a collapsed roof" },
        ] },
      b: { line: "One man from the steppe built the largest empire the world had ever seen.",
        shots: [
          { image: "a lone Mongol rider on horseback on a hill above the endless golden steppe at sunrise, banners and a vast army of horsemen behind" },
          { image: "thousands of Mongol horsemen crossing a frozen river under a stormy sky, breath steaming, banners whipping in the wind" },
          { image: "the great Mongol camp at dusk, a sea of white tents lit from within, a magnificent golden tent at the center" },
        ] },
    },
  },

  /* ── Landing modes gallery: silent loops, 5–6 s, shapes as the gallery ─ */
  {
    id: "modes-ai-scenes", group: "modes", kind: "scenes", aspect: "9:16", seconds: 6, sound: false,
    captions: "spotlight", voice: "v9", delivery: "dramatic", style: "dark-fantasy",
    variants: {
      a: { line: "Plato described a golden city in perfect detail. Then Atlantis vanished.",
        shots: [{ image: "the legendary city of Atlantis, concentric rings of gold and white marble temples and canals, a colossal tidal wave rising on the horizon under a stormy sky, epic scale", motion: "The giant wave rises and races toward the golden city as lightning flashes and flocks of birds flee. Slow camera pull-back. Epic, cinematic." }] },
      b: { line: "Found drifting at sea. Everyone gone. Dinner still on the table.",
        shots: [{ image: "a lone nineteenth-century sailing ship drifting in thick fog on a grey sea, empty deck, torn sails, an eerie stillness", motion: "The ghost ship drifts slowly out of the fog, torn sails stirring, waves lapping the hull. Slow push-in. Eerie, cinematic." }] },
    },
  },
  {
    id: "modes-ai-film", group: "modes", kind: "film", aspect: "16:9", seconds: 6, sound: false, captions: null,
    variants: {
      a: { image: "inside a spacecraft cabin with Earth glowing blue through the large window, two astronauts in white suits floating face to face, warm cabin lights",
        motion: "The first astronaut asks: \"You packed the oxygen, right?\" The second astronaut slowly replies: \"I thought you packed it.\" Red warning lights begin to blink. Sci-fi comedy, cinematic." },
      b: { image: "a dusty Western town at high noon, two cowboys facing each other in the street in front of a saloon, hands hovering over their holsters, tumbleweed",
        motion: "The two cowboys stare each other down, then both draw at the same moment… and pull out phones to take selfies. A tumbleweed rolls past. Western comedy, cinematic." },
    },
  },
  {
    id: "modes-ugc", group: "modes", kind: "avatar", aspect: "9:16", seconds: 6, sound: false,
    captions: "glow_pop", voice: "v3", delivery: "energetic",
    variants: {
      a: { line: "These are forty dollars, and they beat my two hundred and fifty dollar pair.",
        image: "an excited man in his twenties at a clean desk setup with soft key light and a blurred monitor behind, holding an open white wireless-earbuds case toward the camera, authentic smartphone UGC look, head and shoulders, looking into the camera" },
      b: { voice: "v1", line: "I haven't cooked a weeknight dinner in a month, and I'm eating better than ever.",
        image: "a cheerful woman in her thirties in a bright modern kitchen holding up a neat meal-prep box with colorful food, authentic smartphone UGC look, head and shoulders, looking into the camera" },
    },
  },
  {
    // Small silent square tile: one bold subject, big readable motion, no fine detail that disappears at 280 px.
    // Kling 4.0 (the default) for cost; set model: "bytedance/seedance-2.0" here to try Seedance (~2× the price).
    id: "modes-ai-clip", group: "modes", kind: "clip", aspect: "1:1", seconds: 5, sound: false,
    variants: {
      a: { image: "a red fox mid-leap above deep fresh powder snow in a sunlit pine forest at golden hour, fur glowing with warm rim light, sharp focus on the fox, soft bokeh trees behind, wildlife documentary still",
        motion: "The fox leaps high and dives head-first into the deep snow, an explosion of glittering powder bursting into the golden light, then its head pops back up shaking off snow. Slow motion, natural wildlife documentary realism, smooth camera follow." },
      b: { image: "a hummingbird made of glowing translucent glass hovering beside a vivid pink orchid at dusk, light refracting through its wings, dark velvet background, macro, magical",
        motion: "The glass hummingbird hovers in place with wings blurring in shimmering arcs of refracted light, dips its beak into the orchid and the flower glows brighter as tiny golden sparks drift down. Slow motion macro, magical realism, smooth and steady." },
      c: { image: "a chameleon walking slowly along a mossy branch in a lush rainforest, bright green skin, curled tail, macro, shallow depth of field, vivid light",
        motion: "The chameleon walks along the branch as waves of color ripple across its skin, shifting through electric blue, orange, violet and gold, its eyes swivelling toward the camera. Macro nature documentary, smooth slow camera drift, hyper-real detail." },
    },
  },
  {
    id: "modes-3d", group: "modes", kind: "avatar", aspect: "1:1", seconds: 6, sound: false,
    captions: "bubble", voice: "v14", delivery: "warm", style: "3d-animated",
    variants: {
      a: { line: "Fat isn't the enemy. Bad fat is. Healthy fats feed your brain and heart.",
        image: "a cheerful avocado character with tiny arms standing on a wooden cutting board in a sunny kitchen, big friendly eyes, a confident smile, looking at the camera" },
      b: { voice: "v12", line: "I don't give you energy. I just hide how tired you are.",
        image: "a sleepy coffee cup character with droopy eyes and a curl of steam on a cafe table in morning light, looking at the camera" },
    },
  },
  {
    id: "modes-stock", group: "modes", kind: "stock", aspect: "16:9", seconds: 6, sound: false,
    captions: "word_reveal", voice: "v13", delivery: "energetic", transition: "cross_zoom",
    variants: {
      a: { line: "Ten years ago nobody wanted one. Now electric cars are a third of new sales.", shots: [{ query: "electric car charging" }, { query: "electric car driving city" }] },
      b: { line: "We've mapped Mars in more detail than the bottom of our own ocean.", shots: [{ query: "deep ocean underwater" }, { query: "submarine underwater light" }] },
    },
  },
  {
    id: "modes-moving", group: "modes", kind: "moving", aspect: "16:9", also: ["9:16"], seconds: 6, sound: false,
    captions: "cinematic", voice: "v15", delivery: "authoritative", transition: "dreamy_zoom", motion: "cinematic_drift", style: "oil-painting",
    variants: {
      a: { line: "Deep inside the Great Pyramid, there's a chamber no one has ever entered.",
        shots: [
          { image: "inside the Great Pyramid of Giza, a torch-lit granite burial chamber with carved hieroglyphs, a beam of golden sunlight through a narrow shaft, dust in the air, subject centered" },
          { image: "the Great Pyramid at golden hour seen from the desert, camels and travelers in the foreground, a glowing sky, subject centered" },
        ] },
      b: { line: "Venice was built on millions of wooden stakes driven into the mud.",
        shots: [
          { image: "a Venetian canal at dawn, a single gondola gliding past pastel palazzos, mist on the water, warm light on old stone, subject centered" },
          { image: "Venetian builders driving wooden stakes into the lagoon mud centuries ago, scaffolding and boats, golden light, subject centered" },
        ] },
    },
  },
  {
    id: "modes-gameplay", group: "modes", kind: "reuse", aspect: "9:16", seconds: 6, sound: false,
    variants: {
      a: { source: "https://media.creatvid.com/assets/sample-video/gameplay.mp4", start: 3 },
      b: { source: "https://media.creatvid.com/assets/sample-video/gameplay.mp4", start: 22 },
    },
  },

  /* ── Landing use cases: 9:16, ~10 s, with sound ──────────────────── */
  {
    id: "uc-creators", group: "use-cases", kind: "scenes", aspect: "9:16", seconds: 10, sound: true,
    captions: "glow_pop", voice: "v7", delivery: "energetic", music: "insp-uplift", transition: "flash_zoom", style: "cinematic",
    variants: {
      a: { line: "Motivation is a feeling. Discipline is a decision. The people who win don't wait to feel ready.",
        shots: [
          { image: "a lone runner in a hooded jacket sprinting up long stone stairs in the rain at dawn, city lights below, determined, rim light", motion: "The runner powers up the wet stairs, rain falling, breath steaming, reaching the top as the sky brightens. Slow tracking shot. Realistic motion." },
          { image: "a climber reaching the summit of a snowy mountain at sunrise, arms raised, golden light over a sea of clouds", motion: "The climber pulls onto the summit and raises both arms as the sun breaks over the clouds, snow blowing in the wind. Slow orbit. Realistic motion." },
        ] },
      b: { line: "The smartest people you know read every single day. Thirty minutes is all it takes to pull ahead.",
        shots: [
          { image: "a grand old library with towering shelves and a reading table lit by green lamps, a young woman absorbed in a book, warm golden light", motion: "She turns a page as dust drifts in the lamplight, the camera gliding slowly along the shelves. Realistic motion." },
          { image: "a person reading on a train by a sunlit window, the countryside rushing past", motion: "Sunlight flickers across the pages as the landscape streams past the window. Gentle camera drift. Realistic motion." },
        ] },
    },
  },
  {
    id: "uc-stores", group: "use-cases", kind: "avatar", aspect: "9:16", seconds: 10, sound: true,
    captions: "bold_box", voice: "v1", delivery: "warm", music: "cozy-cafe",
    variants: {
      a: { line: "I quit my seven dollar coffee shop habit for this cold brew. I'm saving ninety dollars a month, and it tastes better.",
        image: "a friendly woman in her late twenties in a sunny modern kitchen holding a sleek matte black cold brew coffee can toward the camera, morning light, authentic smartphone UGC look, head and shoulders, looking into the camera" },
      b: { voice: "v2", line: "This bottle reminds me to drink water, and my afternoon headaches are finally gone.",
        image: "a fit man in his thirties in a bright gym holding a sleek smart water bottle with a glowing ring, authentic smartphone UGC look, head and shoulders, looking into the camera" },
    },
  },
  {
    id: "uc-agencies", group: "use-cases", kind: "film", aspect: "9:16", seconds: 10, sound: true, captions: "cinematic",
    variants: {
      a: { image: "a tiny cozy bakery at dawn, a young baker with flour on her apron pulling a tray of golden croissants from a glowing brick oven, steam rising, a queue of people visible through the window in blue dawn light",
        motion: "The baker slides the tray out of the oven, steam curling up, smiles at the golden croissants and says softly: \"Worth every early morning.\" Outside the window the queue grows. Warm, cinematic brand film." },
      b: { image: "a charming flower shop in the morning, buckets of fresh roses and tulips, a florist handing a bouquet across the counter to a nervous young man, soft window light",
        motion: "The florist wraps the roses, adds one extra stem, hands the bouquet over and says with a wink: \"For luck.\" The young man grins. Warm, cinematic brand film." },
    },
  },
  {
    id: "uc-coaches", group: "use-cases", kind: "avatar", aspect: "9:16", seconds: 10, sound: true,
    captions: "bubble", voice: "v3", delivery: "energetic", music: "insp-uplift", style: "3d-animated",
    variants: {
      a: { line: "Mistake number one: you're lifting me way too fast. Slow down, control the weight, and you'll grow twice as fast.",
        image: "a friendly muscular dumbbell character with a sweatband in a bright modern gym, confident grin, flexing one tiny arm, looking at the camera" },
      b: { voice: "v14", line: "Pay yourself first. Before rent, before takeout, put something in me. Your future self will thank you.",
        image: "a calm, smiling pink piggy bank character on a sunny desk beside a small plant and stacked coins, looking at the camera" },
    },
  },

  /* ── Dashboard home mode cards: render 9:16, shown 9:14, silent 5 s ─ */
  {
    id: "home-faceless", group: "home", kind: "scenes", aspect: "9:16", shown: "9:14", seconds: 5, sound: false,
    captions: "spotlight", voice: "v6", delivery: "energetic", style: "3d-animated",
    variants: {
      a: { line: "There's a planet where it rains glass. Sideways.",
        shots: [{ image: "a deep blue gas giant planet with swirling storms of glittering glass shards, a small moon and bright stars, vivid and magical", motion: "Glittering glass shards streak sideways through the storm clouds as the planet slowly turns. Slow camera drift. Cinematic." }] },
      b: { line: "This tiny shrimp punches faster than a bullet.",
        shots: [{ image: "a colorful mantis shrimp on a vivid coral reef, rainbow shell, curious eyes, sun rays through the water", motion: "The mantis shrimp strikes in a flash, a burst of bubbles exploding outward, small fish scattering. Slow-motion. Cinematic." }] },
    },
  },
  {
    id: "home-ai-film", group: "home", kind: "film", aspect: "9:16", shown: "9:14", seconds: 5, sound: false, captions: null,
    variants: {
      a: { image: "a knight in battered silver armor facing a huge black dragon at a burning castle gate in pouring rain at night, sword raised, lightning in the sky",
        motion: "The knight braces and shouts: \"Not today!\" The dragon roars and lunges as lightning flashes and sparks fly off the sword. Epic fantasy, cinematic." },
      b: { image: "a samurai facing a pale ghost warrior on a misty bamboo bridge at night, paper lanterns swaying, moonlight",
        motion: "The samurai slowly draws his katana as the ghost warrior drifts closer, lanterns swaying in the wind, mist curling over the bridge. Tense, cinematic." },
    },
  },
  {
    id: "home-ai-clip", group: "home", kind: "clip", aspect: "9:16", shown: "9:14", seconds: 5, sound: false,
    variants: {
      a: { image: "a small round friendly robot at a steaming street-food noodle stall in a rainy neon city at night, the cook laughing, pink and blue reflections on wet pavement",
        motion: "The cook hands the robot a steaming bowl of noodles, the robot's eyes light up happily, steam glowing pink and blue, rain falling. Cozy, cinematic." },
      b: { image: "a glowing jellyfish floating through a flooded moonlit cathedral, light beams through stained glass",
        motion: "The jellyfish drifts slowly up the nave, its tendrils glowing, light rippling across the flooded stone. Dreamlike, cinematic." },
    },
  },
  {
    id: "home-ugc", group: "home", kind: "avatar", aspect: "9:16", shown: "9:14", seconds: 5, sound: false,
    captions: "glow_pop", voice: "v12", delivery: "playful",
    variants: {
      a: { line: "This protein bar tastes like dessert, and honestly I'm mad about it.",
        image: "a fit young man in a gym holding up a protein bar with a playful grin, bright modern gym, authentic smartphone UGC look, head and shoulders, looking into the camera" },
      b: { voice: "v6", line: "I wore this posture corrector for two weeks. My back noticed on day three.",
        image: "a young woman at a home office desk wearing a slim posture corrector over her t-shirt, bright daylight, authentic smartphone UGC look, head and shoulders, looking into the camera" },
    },
  },
  {
    id: "home-3d", group: "home", kind: "avatar", aspect: "9:16", shown: "9:14", seconds: 5, sound: false,
    captions: "bubble", voice: "v5", delivery: "warm", style: "3d-animated",
    variants: {
      a: { line: "Forty degrees at noon. Freezing at midnight. Welcome to my desert.",
        image: "a grumpy but lovable cactus character with a small pink flower on its head in a desert at sunset, arms crossed, looking at the camera" },
      b: { voice: "v14", line: "No two snowflakes are the same, and I'm the prettiest one.",
        image: "a sparkling smiling snowflake character floating in a snowy winter forest, soft blue light, looking at the camera" },
    },
  },
  {
    id: "home-gameplay", group: "home", kind: "reuse", aspect: "9:16", shown: "9:14", seconds: 5, sound: false,
    variants: {
      a: { source: "https://media.creatvid.com/assets/sample-video/gameplay.mp4", start: 14 },
      b: { source: "https://media.creatvid.com/assets/landing-sample/gameplay-sample.mp4", start: 0 },
    },
  },

  /* ── Landing "Posted. Watched. Paid." cards: silent 6 s previews ───────
   * Stand-ins for the real posted videos (results-data.ts). Portrait cards
   * show 4:5, so captions sit in the center where the trim can't cut them. */
  {
    id: "res-history", group: "results", kind: "scenes", aspect: "9:16", shown: "4:5", seconds: 6, sound: false,
    captions: "spotlight", captionPlacement: "center", voice: "v9", delivery: "dramatic", style: "cinematic",
    variants: {
      a: { line: "The Trojans pulled it inside themselves. That night, Troy fell.",
        shots: [{ image: "the giant wooden Trojan Horse being pulled through the towering gates of Troy at dusk, torch-lit crowds celebrating, banners, golden light on ancient stone walls, epic scale", motion: "The crowd hauls the colossal wooden horse through the gates with ropes, torches flickering, banners waving, dust rising in the golden light. Slow cinematic push-in. Realistic motion." }] },
      b: { line: "Cleopatra arrived on a golden ship with purple sails, and Rome never recovered.",
        shots: [{ image: "Cleopatra's golden barge with purple sails gliding up a river at sunset, oars of silver, incense smoke, crowds gathering on the banks, epic scale", motion: "The golden barge glides forward as the silver oars dip in rhythm, purple sails catching the wind and incense drifting over the water. Slow tracking shot. Realistic motion." }] },
    },
  },
  {
    id: "res-skincare", group: "results", kind: "avatar", aspect: "1:1", seconds: 6, sound: false,
    captions: "bold_box", voice: "v10", delivery: "warm",
    variants: {
      a: { line: "I wear this SPF every single day, and my skin has never looked this even.",
        image: "a smiling woman in her early thirties in a sunny bedroom holding a sleek white sunscreen tube toward the camera, fresh even skin, soft morning light, authentic smartphone UGC look, head and shoulders, looking into the camera" },
      b: { voice: "v1", line: "This cleanser took my makeup off in ten seconds. No scrubbing.",
        image: "a young woman at a bright bathroom sink holding a pastel cleanser bottle and smiling at the camera, a fresh clean face, authentic smartphone UGC look, head and shoulders, looking into the camera" },
    },
  },
  {
    id: "res-gameplay", group: "results", kind: "reuse", aspect: "9:16", shown: "4:5", seconds: 6, sound: false,
    variants: {
      a: { source: "https://media.creatvid.com/assets/sample-video/gameplay.mp4", start: 8 },
      b: { source: "https://media.creatvid.com/assets/sample-video/gameplay.mp4", start: 18 },
    },
  },
  {
    id: "res-kids", group: "results", kind: "avatar", aspect: "1:1", seconds: 6, sound: false,
    captions: "bubble", voice: "v14", delivery: "warm", style: "3d-animated",
    variants: {
      a: { line: "Volcanoes are mountains with a hot, bubbly secret inside. Want to see?",
        image: "a friendly cartoon volcano character with rosy cheeks and a tiny puff of smoke on a sunny tropical island, big kind eyes, smiling at the camera" },
      b: { voice: "v3", line: "Hi, I'm Saturn! My rings are made of ice and rock, and they're huge.",
        image: "a cheerful cartoon planet Saturn character with sparkling icy rings floating in a starry purple space, big friendly eyes, smiling at the camera" },
    },
  },
  {
    id: "res-film", group: "results", kind: "film", aspect: "9:16", shown: "4:5", seconds: 6, sound: false, captions: null,
    variants: {
      a: { image: "a skeleton in a sharp black tuxedo standing at the velvet rope of a glamorous Halloween party, a tall vampire bouncer holding a clipboard, purple and orange lights, jack-o-lanterns, fog",
        motion: "The vampire bouncer looks down at his clipboard and asks: \"Name?\" The skeleton straightens his bow tie and says: \"Nobody.\" The bouncer pauses, then unhooks the rope: \"…You're on the list.\" Halloween comedy, cinematic." },
      b: { image: "a nervous scarecrow with a carved pumpkin head sitting in a dentist's chair, a witch dentist holding a tiny mirror, spooky candlelit clinic",
        motion: "The witch dentist peers into the pumpkin's mouth and says: \"When did you last brush?\" The scarecrow mumbles: \"I don't have teeth, I have seeds.\" Halloween comedy, cinematic." },
    },
  },
  {
    id: "res-clip", group: "results", kind: "clip", aspect: "1:1", seconds: 5, sound: false,
    variants: {
      a: { image: "a glowing golden dragon egg cracking open on an old wizard's wooden desk among candles, books and scrolls, sparks of magic light, cozy and magical",
        motion: "The egg cracks open in a burst of golden sparks and a tiny baby dragon pokes its head out, blinks, then sneezes a puff of glitter. Magical, cute, cinematic." },
      b: { image: "a cool cat wearing tiny sunglasses behind DJ turntables in a neon nightclub, colorful lights and haze, crowd silhouettes",
        motion: "The cat bobs its head to the beat and scratches the record with one paw as neon lights pulse and the crowd jumps. Fun, energetic, cinematic." },
    },
  },
];

export { PRESENTER };

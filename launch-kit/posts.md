# CreatVid: Launch Posts

Ready-to-paste posts for launch day. Replace `{{PH_LINK}}` once the Product Hunt page is live.
Edit the founder story bits. They're written in first person as a solo builder.

---

## Product Hunt

**Name:** CreatVid
**Tagline:** Turn any topic into a viral TikTok, Short or Reel
**Topics:** Artificial Intelligence · Video · Social Media · Marketing

**Description (≤260):**
> CreatVid turns a topic into a finished short-form video. AI writes the script, narrates it with a lifelike voice, generates every scene, adds word-level captions and renders it. Pick faceless, avatar, talking-character or gameplay, then schedule it to post.

### Maker's first comment

> Hey Product Hunt 👋
>
> I'm Guhan, the maker of CreatVid.
>
> Making a single faceless short used to take me 5 tools and 2+ hours: write a script, record a voiceover, hunt for b-roll, cut it on a timeline, then caption every word by hand. Most people quit before the 10th video.
>
> **CreatVid does the whole thing from one prompt:**
> 🎬 Type a topic (or paste a script)
> 🎨 Pick a mode and look: Faceless (AI scenes or stock), AI Avatar, Talking Character or Gameplay, in 10 visual styles
> ⚡ Hit Generate and get a captioned, voiced, rendered MP4 in ~2–10 minutes
> 📅 Drop it on the calendar and it posts to YouTube automatically (TikTok and Instagram coming soon)
>
> Everything in the gallery is real output, not mockups.
>
> Plans start at $39/mo with credits included, and there's no watermark on any video.
>
> I'd love your honest feedback, especially on which mode you'd use most and what's missing for your workflow. I'm here all day answering every comment 🙏

---

## Show HN

**Title (≤80):**
`Show HN: CreatVid – Turn a topic into a captioned, narrated short video`

**URL:** `https://creatvid.com/?utm_source=hackernews&utm_medium=directory&utm_campaign=launch`

**First comment:**
> Hi HN, I built CreatVid, which turns a topic into a finished short-form video (TikTok / Shorts / Reels format).
>
> The pipeline is an async multi-stage job:
>
> 1. An LLM writes a scene-by-scene script with visual prompts per scene
> 2. ElevenLabs synthesizes the narration, then speech-to-text gives word-level timestamps for captions
> 3. Each scene gets visuals (image or video models via Replicate, or stock footage matched per line)
> 4. Remotion renders the final composition on AWS Lambda; assets live in Cloudflare R2
> 5. Optionally, a Cloudflare Worker publishes it on a schedule (YouTube today)
>
> Orchestration runs on Cloudflare Workflows (with an Inngest path); the app is Next.js + Supabase.
>
> _[edit: 1–2 sentences on the hardest technical problem you hit. HN loves this part. E.g. caption sync, per-scene retries, render cost]_
>
> The sample videos on the site are real, unedited output. Happy to go deep on any part of the stack, and I'd appreciate blunt feedback on output quality.

---

## Indie Hackers

**Title:** I built an AI tool that turns a topic into a finished viral short. Here's the stack and what I learned

> Faceless short-form channels are a real business, but making each video is a grind: script, voiceover, footage, editing, captions. I wanted a "type a topic, get a video" tool that didn't look cheap.
>
> **What CreatVid does:** topic → AI script → ElevenLabs voiceover → AI/stock visuals per scene → word-level captions → rendered MP4 → scheduled post. Five modes: faceless (AI or stock), avatar, talking character, gameplay.
>
> **Stack:** Next.js, Supabase, Cloudflare Workflows + Inngest, Remotion on Lambda, ElevenLabs, Replicate, Cloudflare R2 + Workers.
>
> **Pricing:** credit-based subscriptions, $39–$299/mo. No free tier yet. I wanted to validate that people pay first.
>
> **What I learned:**
> - _[edit: your real lessons: pricing, first users, what didn't work]_
>
> Launching on Product Hunt today: {{PH_LINK}}. I'd love feedback from fellow builders.

---

## X / Twitter

### Launch tweet (attach `out/launch/creatvid-launch-16x9.mp4` or `-1x1.mp4`)

> CreatVid is live 🚀
>
> Type a topic → get a finished viral short.
>
> ✍️ AI script
> 🎙️ Lifelike voiceover
> 🎬 AI scenes, avatars, characters or gameplay
> 💬 Word-level captions
> 📅 Scheduled to post
>
> No camera. No timeline.
>
> See real samples 👇
> creatvid.com

### Reply (thread)

> We're on Product Hunt today, and support means a lot 🙏
> {{PH_LINK}}

### Follow-up tweets for launch week

1. > Same script, 10 different videos.
   > Cinematic. Anime. Cyberpunk. Claymotion. Pixel art.
   > One click to switch the whole look. _(attach `gallery-04-styles.png`)_
2. > 5 ways to make a video without showing your face:
   > → AI scenes
   > → Stock b-roll
   > → AI avatar
   > → Talking character
   > → Story over gameplay
   > All in one studio. _(attach `gallery-02-modes.png`)_
3. > The old way: script → record → find footage → edit → caption every word → upload.
   > The CreatVid way: type a topic → press Generate.
   > _(attach `gallery-03-how.png`)_

---

## LinkedIn

> After months of building, CreatVid is live. 🎬
>
> Short-form video is the highest-reach format on every platform right now, but making it is slow: scripting, voiceover, footage, editing, captions, posting.
>
> CreatVid turns a single topic into a finished, captioned, narrated short, then schedules it to post. Faceless videos, AI avatars, talking characters or gameplay-style stories, in 10 visual styles.
>
> It's built for creators running faceless channels, marketers who need video at the speed of copy, and agencies managing many client channels.
>
> We're launching on Product Hunt today. If you've got a minute, I'd really value your feedback 👇
> {{PH_LINK}}
>
> #AI #ContentCreation #ShortFormVideo #Startup #ProductHunt

_(attach `social/launch-square-1080.png` or the 1:1 launch video)_

---

## Reddit

Reddit hates promo. Lead with value, follow each sub's self-promo rules, and use the right flair.

| Subreddit | Angle |
|---|---|
| r/creatvid | Official launch announcement (your own sub, so post freely) |
| r/SideProject | "I built X": story + stack + ask for feedback |
| r/SaaS | Launch lessons / pricing discussion, product link in comments |
| r/youtubers, r/NewTubers | Only where self-promo threads are allowed; show a sample video, not a pitch |
| r/artificial, r/aivideo | Share an interesting output + how it was made |

**r/SideProject template:**

> **Title:** I built a tool that turns a topic into a finished short video (script, voice, visuals, captions)
>
> I kept spending 2+ hours per faceless Short, so I automated the whole pipeline: LLM script → ElevenLabs voice → AI/stock visuals per scene → word-level captions → Remotion render → scheduled post.
>
> It does faceless, avatar, talking-character and gameplay formats. Here's a sample: _[link a video]_
>
> It's live at creatvid.com and every sample there is real output. I'd love brutal feedback on output quality and pricing.

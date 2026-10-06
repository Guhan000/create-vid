# CreatVid: SEO plan for free tools and blogs

> Execution moved to [docs/seo/PSEO_PLAYBOOK.md](../docs/seo/PSEO_PLAYBOOK.md) (rules) and [docs/seo/CONTENT_QUEUE.md](../docs/seo/CONTENT_QUEUE.md) (queue + log). This file keeps the original research.

Start: 2026-10-06 · Covers channel #4 in [marketing-plan.md](marketing-plan.md) ("Free tools + comparison pages")

**Goal:** bring people who are searching for help making faceless short videos to CreatVid, then turn that visit into a sign-up. Free tools win the high-volume "generator" searches. Blogs win "how to" and "best X" searches, and they link to the tools and the `/…-videos` mode pages.

> **About the numbers:** volume and difficulty are rough tiers based on what's ranking now (who competes, how many tool pages exist). They aren't figures from Ahrefs or Semrush. Before building, check the top 2–3 keywords for each item in Google Keyword Planner or the free Ahrefs keyword generator. Tiers: **H** ≈ 10k+/mo, **M** ≈ 1–10k/mo, **L** ≈ <1k/mo.

---

## 1. Keyword research

### What competitors do
- **Revid** has 180+ `/tools/*` pages, mostly one template per keyword ("Reddit Post to Video", "Minecraft Parkour Video", "Subway Surfers Video Generator", "Fake text…"). It's programmatic SEO at scale.
- **Fliki, Virvid, Teleprompter, vidIQ, LogicBalls** all rank with free "YouTube Shorts script generator" and "hook generator" pages.
- **TryMyPost, TheFake, faceless.so, Reelry, ClipGoat** rank for "fake reddit post generator" and "fake text message generator". These are browser-only screenshot tools, so we could build them cheaply.
- **OutlierKit, CalcPlanet, CreatiCalc, Otto** rank with "YouTube Shorts money calculator" pages. Calculators earn backlinks.
- **OutlierKit, Fliki, Pixo, ReelForge** publish blogs listing faceless channel ideas and niches. This topic gets the most blog traffic in our niche.

### Keyword clusters

| Cluster | Main keywords | Vol | Difficulty | Intent | Format |
|---|---|---|---|---|---|
| Fake chat / screenshots | fake text message generator, imessage generator, fake text story video | H | Med–High | Tool | **Tool** |
| Reddit stories | fake reddit post generator, reddit story template, reddit story video maker | M | Med | Tool → product | **Tool** + blog |
| Scripts | youtube shorts script generator, tiktok script generator, faceless video script | M | Med | Tool → product | **Tool** |
| Hooks | viral hook generator, tiktok hooks, youtube shorts hooks | M | Low–Med | Tool | **Tool** + blog |
| Money | youtube shorts money calculator, shorts rpm, how much does youtube pay for shorts | H | Med | Info / tool | **Tool** + blog |
| Channel ideas | faceless youtube channel ideas, faceless niches, youtube channel name generator | H | High | Info | Blog + **Tool** |
| How-to | how to make faceless videos, how to make reddit story videos, youtube automation | M–H | Med–High | Info → product | Blog |
| Gameplay | minecraft parkour video, subway surfers gameplay for tiktok | M | Med | Tool / product | Mode page + blog |
| Comparisons | autoshorts alternative, revid alternative, crayo alternative, best faceless video generator | L–M | Low–Med | **Buying** | Blog (highest conversion) |
| Monetization rules | does youtube monetize ai content, inauthentic content policy, tiktok creator rewards | M | Med | Info | Blog |

**Priority:** comparison and "best tool" pages get the least traffic but bring the most paying users. Tools get the most traffic and earn backlinks. Channel-ideas posts get the most blog traffic but are the hardest to rank, so they should link out to the tools.

---

## 2. Free tools (7)

Rules for every tool:
- No login. Results appear on the page. Every result has a **"Turn this into a video →"** button that opens sign-up with the topic or script already filled in.
- Browser-only tools cost $0 to run. AI tools use `gpt-4o-mini`, are rate-limited by IP (e.g. 5/day), and show the first result without needing an account.
- Each page has an H1 that matches the keyword, a short how-to, examples, an FAQ (with `FAQPage` schema), `SoftwareApplication` schema, and links to related tools and blogs.

| # | Tool | URL | Target keywords | Built with | Cost to run | Links to product |
|---|---|---|---|---|---|---|
| 1 | **Fake Reddit Post Generator** | `/tools/reddit-post-generator` | fake reddit post generator, reddit story template | Browser (HTML → PNG) | $0 | Reddit story over gameplay (`/gameplay-videos`) |
| 2 | **Fake Text Message Generator** (iMessage style) | `/tools/fake-text-message-generator` | fake text message generator, imessage generator | Browser | $0 | Upcoming fake-text video mode. Start the waitlist here |
| 3 | **YouTube Shorts Script Generator** | `/tools/youtube-shorts-script-generator` (+ `tiktok-script-generator` version) | shorts script generator, faceless video script | Reuse a light version of the `lib/video-script` prompt | ~$0.001/run | Script goes straight into `/dashboard/create/faceless` |
| 4 | **Viral Hook Generator** | `/tools/hook-generator` | viral hook generator, tiktok hooks, youtube hooks | LLM | ~$0.0005/run | Hook becomes the first scene |
| 5 | **YouTube Shorts Money Calculator** | `/tools/youtube-shorts-money-calculator` | shorts money calculator, shorts rpm calculator | Browser, RPM table by niche/country | $0 | "Make 30 Shorts/month without filming" |
| 6 | **Faceless Channel Idea + Name Generator** | `/tools/faceless-channel-ideas` | faceless youtube channel ideas generator, youtube channel name generator | LLM | ~$0.001/run | Pick a niche and get a sample video plan |
| 7 | *(stretch)* **AI Voiceover Preview** | `/tools/ai-voice-generator-tiktok` | tiktok voice generator, ai narrator voice | ElevenLabs, 200-char limit | Real cost, so cap hard | Voice picker in the product |

**Build order:** 1 → 3 → 5 → 4 → 2 → 6 → 7.
- Reddit post first: it fits the gameplay mode we already have and runs at no cost.
- Script generator second: biggest product tie-in.
- Calculator third: earns backlinks.
- Fake text waits until the fake-text video mode is closer, unless we use it to build a waitlist.

**Programmatic expansion (after the 7 are live):** one tool can serve many keyword variants. For example, `/tools/hook-generator/[niche]` (horror, history, finance, motivation, gaming), or script generator × platform (TikTok, Reels, Shorts). Only ship a variant if its page has unique examples or an FAQ. Thin copies get de-indexed.

---

## 3. Blog ideas (18)

Each post: ~1,500–2,500 words, original screenshots or sample videos made with CreatVid, one embedded tool or CTA, and links to 2+ tools and 1 mode page.

### Comparisons / buying intent (write first: they convert best)
1. **Best Faceless Video Generators in 2026 (Tested)**: best faceless video generator, ai faceless video maker
2. **AutoShorts.ai Alternatives: 7 Tools Compared**: autoshorts alternative
3. **Revid AI Alternatives (Cheaper and Better Captions)**: revid alternative
4. **Crayo AI Alternatives for Reddit & Gameplay Videos**: crayo alternative
5. **Best Reddit Story Video Makers (Free & Paid)**: reddit story video maker, reddit video generator

### How-to (bring traffic and lead to the product)
6. **How to Make Reddit Story Videos for TikTok & Shorts (Step by Step)**: how to make reddit story videos → embeds tool #1
7. **How to Make Faceless YouTube Shorts with AI in 10 Minutes**: how to make faceless youtube shorts
8. **How to Make Minecraft Parkour / Subway Surfers Split-Screen Videos**: minecraft parkour video, subway surfers gameplay for tiktok
9. **How to Make Fake Text Message Story Videos**: fake text story video → embeds tool #2
10. **How to Write a YouTube Shorts Script That Keeps Viewers Watching (+ Templates)**: youtube shorts script template → embeds tool #3
11. **YouTube Automation in 2026: A Realistic Beginner's Guide**: youtube automation, cash cow channel

### Ideas / lists (most traffic, link out to tools)
12. **75 Faceless YouTube Channel Ideas (With RPM by Niche)**: faceless youtube channel ideas → tool #6, #5
13. **101 Viral Hooks for TikTok & Shorts (Copy-Paste)**: viral hooks examples → tool #4
14. **Best Niches for AI Shorts: Horror, History, Motivation, Finance Compared**: best niche for youtube shorts
15. **Scary Story Video Ideas: 50 Prompts for Horror Shorts**: scary story ideas for tiktok

### Money & policy (trust + traffic)
16. **How Much Does YouTube Pay for Shorts in 2026? (Real RPM Data)**: how much does youtube pay for shorts → tool #5
17. **Can You Monetize AI-Generated Videos on YouTube? (Inauthentic Content Policy Explained)**: does youtube monetize ai videos
18. **TikTok Creator Rewards vs. YouTube Shorts vs. Reels: Which Pays Faceless Creators Most?**: tiktok creator rewards rpm

**Write first:** 1, 6, 16, 12, 2 (one comparison, one how-to, one money post, one list, one alternative).

---

## 4. How the content links together

```
Mode pages (/faceless-videos, /gameplay-videos, …)  ← main money pages
        ▲                    ▲
   Comparison blogs     How-to blogs ──embed──► Free tools
        ▲                    ▲                     │
   List/idea blogs ──────────┴───────────── CTA → sign-up with topic filled in
```

- Every tool links to 2 related blogs and 1 mode page. Every blog links to 1–2 tools.
- Add `/tools` and `/blog` index pages and link them from the footer. Add both to `app/sitemap.ts`.

---

## 5. Technical plan (for the build phase)

- **Routes:** `app/tools/[slug]/page.tsx` and `app/blog/[slug]/page.tsx`, plus index pages. Static generation with `generateStaticParams`.
- **Content:** follow the `app/components/seo/content/` pattern (typed TS files, one per page) so metadata, FAQ and links live together. For blogs, use MDX (`@next/mdx`) or typed TS sections. Decide when we build. MDX is easier to write long posts in.
- **Metadata:** reuse `lib/seo/site.ts`. Each page gets its own title and description, a canonical URL, an OG image, and JSON-LD (`Article`, `SoftwareApplication`, `FAQPage`, `BreadcrumbList`).
- **AI tool API:** `app/api/tools/[tool]/route.ts`. Uses `gpt-4o-mini`, IP rate limit (small Supabase table or in-memory + Cloudflare), Turnstile after the first run, and a cap on max tokens.
- **Handoff:** CTA links to `/auth?next=/dashboard/create/faceless&topic=…` (or a script ID) so the work carries over after sign-up.
- **Tracking:** DataFast events `tool_used`, `tool_cta_click` and `signup_from_tool`, plus UTMs on internal CTAs, so each tool's sign-ups are measurable.

---

## 6. Timeline (matches marketing-plan week 3+)

| Week | Ship |
|---|---|
| Oct 13–19 | Tools/blog setup (routes, schema, sitemap, index pages) · Tool #1 Reddit post generator · Blog 6 |
| Oct 20–26 | Tool #3 script generator · Tool #5 calculator · Blogs 1, 16 |
| Oct 27–Nov 2 | Tool #4 hooks · Blogs 12, 2, 13 |
| Nov 3–9 | Tool #2 fake text · Tool #6 channel ideas · Blogs 3, 4, 9 |
| Nov 10+ | 2 blogs/week (remaining list) · niche variants for the hook/script tools · submit tools to directories for backlinks |

**How we'll judge it (Search Console, at 4 and 8 weeks):** pages indexed, impressions per page, clicks to sign-up from each tool. Expand what gets impressions and rewrite what doesn't.

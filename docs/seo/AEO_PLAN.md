# AI Search (AEO / GEO) Plan

How CreatVid gets recommended and quoted by ChatGPT, Perplexity, Gemini and Google AI Overviews, and how we check it every month. Writing rules stay in [PSEO_PLAYBOOK.md](PSEO_PLAYBOOK.md) (§5a covers writing for AI citation). Page order stays in [CONTENT_QUEUE.md](CONTENT_QUEUE.md). This file sets the **priorities** and the **monthly check**.

---

## 1. Why (data, 2026-10-09 → 2026-11-08, PostHog)

| Source | Visitors | Bounce | Avg time | Logged in | Checkout |
|---|---|---|---|---|---|
| ChatGPT | 236 | 10% | 4.6 min | 68 (29%) | 9 |
| Direct | 250 | 70% | 2.7 min | 21 | 6 |
| Google | 50 | 34% | 2.5 min | 13 | 2 |

About 75% of visits that come from another site come from ChatGPT. Its visitors are real people (mostly phones; India, US, UK, Brazil, Pakistan) and the most likely to log in.

ChatGPT traffic is new and growing fast: 0 before the week of 2026-10-25, then 64 visitors that week and 140 the next. It began right after the llms files and AI-crawler rules shipped (S-1, 2026-10-29) and the mode page revamp.

**How to spot AI visits:** ChatGPT adds `utm_source=chatgpt.com` to its links, and the browser hides the referrer, so ~98% of ChatGPT visits show as `$referring_domain = $direct`. **Always filter AI traffic by `utm_source`, not by referring domain.**

**Where ChatGPT sends people (240 sessions):**

| Page | Sessions |
|---|---|
| `/3d-character-videos` | 100 |
| `/gameplay-videos` | 32 |
| `/ai-film` | 31 |
| `/` | 13 |
| tools + blog (all others) | ~64 |

**Rule:** grow the topics ChatGPT already trusts us for before starting new ones. Priority: **3D character → gameplay / Reddit story → AI film.**

### Who pays: US first (user, 2026-11-08)

| Country (first visit, 30 days) | Visitors | Logged in | Checkout |
|---|---|---|---|
| US | 138 | 12 (9%) | 2 |
| India | 71 | 20 (28%) | 7 |
| China | 64 | 0 | 0 (likely bots) |
| UK | 14 | 1 | 0 |

**3 of the first 4 paying customers are in the US.** India logs in most but doesn't convert to paid. So every page targets **US creators** (writing rules: PSEO_PLAYBOOK §5b). Success is measured as US visitors and US paying users, not total traffic. The US already sends the most visitors; the gap is conversion (9% log in vs 28% for India), so US pages need proof (real samples, clear plans) as much as reach.

---

## 2. Topic clusters to build

Each cluster = the mode page (already live; it owns "generator / maker") + supporting pages that answer the questions around it and link back. Check the keyword map in CONTENT_QUEUE §1 first, and re-check keywords with WebSearch when writing (these are starting ideas, not tool data).

### Cluster A: 3D character (top priority)

Owner: `/3d-character-videos` ("3d talking character video", "ai 3d character video generator", "talking object video").

| # | Page | Type | Answers |
|---|---|---|---|
| A-1 | **B51** `/blog/how-to-make-talking-object-videos` (**live 2026-11-08**) | How-to | "how do I make talking fruit / object videos" |
| A-2 | `/blog/how-to-make-3d-character-videos` | How-to | "how to make 3D animated character shorts with AI": steps, timing, voice, lip-sync, costs |
| A-3 | `/blog/3d-character-video-ideas` | Ideas | 50 ideas grouped by niche (education, kids, comedy, product, facts) |
| A-4 | `/blog/best-ai-3d-character-video-generators` | Best-X | "best AI tool for 3D character videos". Needs user approval (playbook rule) |
| A-5 | Refresh `/3d-character-videos` (**done 2026-11-08**: takeaways, updated date, v2 voice copy, new FAQ) | Refresh | See §3 |

### Cluster B: Gameplay / Reddit story

Owner: `/gameplay-videos` ("reddit story video generator", "minecraft parkour / subway surfers video maker"). Do **not** add a "reddit story" niche page (CONTENT_QUEUE rule).

| # | Page | Type | Answers |
|---|---|---|---|
| B-1 | **BX3** `/blog/best-reddit-story-video-generators` (**built 2026-11-21**, user asked) | Best-X | "best reddit story video generator"; answers P4 and P13 |
| B-2 | `/blog/split-screen-gameplay-videos` | How-to | "how to make split-screen gameplay videos for TikTok" (layout, crop, what goes on top) |
| B-3 | Refresh `/gameplay-videos` (**done 2026-11-21**: takeaways) | Refresh | See §3 |
| B-4 | **V2** `/compare/creatvid-vs-crayo` + **AL2** `/alternatives/crayo` (**live 2026-11-10**) | Compare | prompt P13 "Crayo alternative for Reddit story videos" |
| B-5 | **B53** `/blog/reddit-story-ideas` (**live 2026-11-10**) | Ideas | "reddit story ideas / AITA story ideas" |

### Cluster C: AI film

Owner: `/ai-film`. **First add it to the keyword map** (it isn't there yet), e.g. "ai short film generator" with variants "ai movie maker", "ai cinematic video generator". Confirm the wording with WebSearch.

| # | Page | Type | Answers |
|---|---|---|---|
| C-1 | Keyword map row for `/ai-film` (**done 2026-11-21**: "ai short film generator") | Setup | Stops future pages from competing with it |
| C-2 | `/blog/how-to-make-an-ai-short-film` (**live 2026-11-21**) | How-to | Script → shots → consistent characters → voice → edit |
| C-3 | `/blog/ai-short-film-ideas` | Ideas | Genre-by-genre ideas that work in 30–90 seconds |
| C-4 | Refresh `/ai-film` (**done 2026-11-21**: takeaways, two AI-search FAQs) | Refresh | See §3 |

### US seasonal posts (publish 4–6 weeks before the date)

| Date (2026–27) | Moment | Post idea | Publish by |
|---|---|---|---|
| Nov 26, 2026 | Thanksgiving | Thanksgiving video ideas for Shorts and TikTok | as soon as possible |
| Nov 27 / Nov 30, 2026 | Black Friday / Cyber Monday | Black Friday video ideas for small businesses (UGC + 3D mascot ads) | as soon as possible |
| Dec 25, 2026 | Christmas | Christmas video ideas (talking ornaments, holiday 3D characters, kids stories) | Nov 20 |
| Jan 1, 2027 | New Year | New Year's resolution video ideas (fitness, money, habits) | Dec 1 |
| Feb 14, 2027 | Valentine's Day | Valentine's video ideas (couples would-you-rather, love stories) | Jan 10 |
| Early Feb 2027 | Super Bowl | Super Bowl Shorts ideas (facts, predictions, food) | Jan 5 |

Seasonal posts get picked up fast by AI search and Google because demand spikes on a known date. Each one links to the matching mode page and at least one tool.

**Pace:** fit these into the normal 2 pages a day; don't add extra. For the next 3 weeks, give these clusters the blog and refresh slots first (pairing rule: publish a supporting page together with its mode-page refresh or a sibling post).

---

## 3. Make the top pages easy for AI to quote (refresh A-5, B-3, C-4)

For `/3d-character-videos`, `/gameplay-videos` and `/ai-film`:

1. **Answer first:** the first 2 sentences say what the page makes, for whom, and how fast. For example: "CreatVid turns a script into a 3D talking-character short with voice and lip-sync in a few minutes."
2. **Key takeaways (3–5):** each one makes sense on its own, contains a number or a concrete fact (video length, credit cost, aspect ratio, platforms), and says "CreatVid", never "we".
3. **FAQs that match how people ask ChatGPT:** "What's the best AI tool for…", "Can I make … for free", "How long does it take", "Can I post it to TikTok/YouTube automatically", "Is it allowed to monetize". Answer each in 40–80 words.
4. **One comparison table** (CreatVid vs doing it by hand vs a typical alternative) with facts only. Pull them from `lib/content/*`, so pages never disagree.
5. **Visible "Updated <month year>"** that changes whenever facts change.
6. After deploy: `npm run indexnow` (Bing feeds ChatGPT search).

---

## 4. Get mentioned on other sites

AI answers rely heavily on what other sites say. Do one per week:

- [ ] Bing Webmaster Tools: site verified, sitemap submitted (one-time, user)
- [ ] Product Hunt launch
- [ ] AlternativeTo listing (as an alternative to the main competitors)
- [ ] G2 + Capterra profiles
- [ ] AI tool directories: There's An AI For That, Futurepedia, Toolify
- [ ] Pitch for inclusion in 3–5 "best AI video generator 2026" articles
- [ ] 2–3 YouTube creators reviewing or using it (ties into the affiliate plan)

Keep the name, one-line description and facts identical everywhere (copy them from `/llms.txt`).

---

## 5. Monthly AI-answer check (1st of each month, ~30 minutes)

### How to run it

- **Tools:** ChatGPT (search on, in a **Temporary chat** so your history doesn't affect the answer), Perplexity, Gemini, and Google (AI Overview).
- Ask each prompt below **exactly as written**, in a new chat each time. Then ask the 3 most important ones (P1, P4, P9) again with "in the US" added, since US buyers are the target and AI answers can vary by location.
- For each answer, record **Mentioned?** (Y/N), **Position** (1 = first tool named), **CreatVid URL cited** (if any), and **Competitors named**.
- Log results in `docs/seo/AI_ANSWERS_LOG.md` (one table per month). Don't edit prompts between months, or results stop being comparable. Add new prompts at the bottom.

### Fixed prompts

| # | Cluster | Prompt |
|---|---|---|
| P1 | 3D | What's the best AI tool to make 3D talking character videos for YouTube Shorts? |
| P2 | 3D | How can I make talking fruit or talking object videos with AI? |
| P3 | 3D | AI tool that makes 3D animated cartoon shorts with voice and lip sync |
| P4 | Gameplay | Best Reddit story video generator with Minecraft parkour background |
| P5 | Gameplay | How do I make Reddit story videos for TikTok automatically? |
| P6 | Gameplay | Tool to make split-screen gameplay story videos |
| P7 | AI film | Best AI tool to make a short film from a script |
| P8 | AI film | How can I make a cinematic AI short film for YouTube? |
| P9 | Faceless | Best AI faceless video generator for YouTube Shorts |
| P10 | Faceless | How to start a faceless YouTube channel with AI in 2026 |
| P11 | Faceless | AI tool that makes videos and auto-posts to YouTube and TikTok |
| P12 | Compare | Alternatives to Revid AI for short-form videos |
| P13 | Compare | Crayo alternative for Reddit story videos |
| P14 | UGC | Best AI UGC video generator for product ads |
| P15 | Brand | What is CreatVid and is it good? |

P15 checks what AI tools *say* about CreatVid. Fix any wrong fact at the source (our page, `/llms.txt`, a directory listing).

### What to do with the results

| Result | Action |
|---|---|
| Mentioned, our page cited | Keep it fresh; add one supporting page to the cluster |
| Mentioned, no CreatVid URL cited | Our page is missing a quotable answer: refresh per §3 |
| Not mentioned, competitors are | Open the pages the AI cites; see what they have (table, list, facts) that we lack, and build or refresh to cover it |
| Wrong fact about CreatVid | Fix it at the source the same week |

### Track the traffic side too (PostHog, every 2 weeks; this is S-6)

- Save the "AI referrals" insight: weekly unique visitors on `$pageview` where `utm_source` matches `chatgpt|perplexity|gemini|copilot|claude`, broken down by `utm_source`. (Referring domain misses ~98% of ChatGPT visits; see §1.)
- Break the "Visit → Paid" funnel down by the person property `$initial_utm_source`, to see whether AI visitors pay, not just visit.
- Watch the top landing pages for ChatGPT visitors. A new page appearing there means a cluster is working.

---

## 6. Targets (review 2026-12-08 and 2027-01-08)

| Metric | Baseline (Nov 2026) | Goal by Jan 2027 |
|---|---|---|
| ChatGPT visitors / 30 days | 236 (140 in the week of 2026-11-01) | 500+ |
| US visitors / 30 days (all sources) | 138 | 400+ |
| US visitors who log in | 9% | 20% |
| US paying users | 3 | 15 |
| Prompts where CreatVid is mentioned (of 15, ChatGPT) | take baseline 2026-12-01 | +5 |
| AI-referred paying users / month | measure once the funnel has data | rising |
| Cluster pages live (A + B + C) | 0 of 10 | 10 |

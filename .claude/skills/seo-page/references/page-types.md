# Page types: files, unique elements, lessons

Unique-element quotas are in PSEO_PLAYBOOK §4b; this file adds where each piece lives and what past batches learned. Read the newest existing page of the same type before writing: it is the current pattern (`ls -t lib/content/niches/ | head -3`, first entries of `POSTS` in `lib/content/blog.ts`, etc.).

## niche — `/videos/<slug>`
- **Files:** `lib/content/niches/<slug>.ts` (export a `NicheEntry`), import + prepend to `NICHES` in `lib/content/niches.ts` (newest first). Template `app/videos/[slug]` renders it; hub, sitemap, footer and llms read the registry.
- **Fields to get right:** `createPath` (faceless / gameplay / ugc / ai-clip), `brief` (prefill value + ideas), `studio` (voice, captions, music, spec) or `clip` (model, quality, sound, spec for AI Clip hand-offs), `samples` (≥ 1 real CreatVid output; `sound: true` adds a Sound on button), `hooks` (6+), `script` (one full original script), `settings` (label/value/why — values must exist in the product UI), `subgenres`, `craft`, `faqs` (4–6), `related` (`blog`, `tool`, `mode`, optional `extra` 4th card).
- **OG:** `ogImage: "niche-<slug>.jpg"` → R2 `tools-assets/og/niche-<slug>.jpg`.
- **Samples path:** `tools-assets/niche/<slug>/<name>-web.mp4` + `<name>.webp`.
- **Lessons:** one sample is enough to go live. Reuse showcase clips as web copies; never call paid providers. Voice names, caption styles, music tracks and genres must be real (grep the dashboard option lists). Stock and Moving image (low) cost the same: never call either "the cheapest" alone.

## generic — broad generator pages ("AI video generator", "AI cartoon", "AI documentary", "AI short film"…)
- Not a separate template: a broad keyword is a **niche page** (`/videos/ai-<x>`), a **mode-page refresh**, or a **platform page**. Decide by the keyword map:
  - Owned by a mode page (`/ai-film` owns "ai short film generator / ai film generator / ai movie maker"; `/ai-clip` owns "text to video ai"; `/faceless-videos`, `/ugc-videos`, `/3d-character-videos`, `/gameplay-videos`) → `refresh` that mode page; don't create a rival URL.
  - Owned by a platform page ("ai shorts generator" → `/for/youtube-shorts`, "ai tiktok video generator" → `/for/tiktok`, "ai reels generator" → `/for/instagram-reels`) → refresh.
  - "ai video generator" (the head term) has no row yet: check what `/` and `/videos` target (`app/layout.tsx` SITE_TITLE, `app/videos/page.tsx`) and propose to the owner which URL should own it before writing.
  - Unowned broad genre/use ("ai cartoon", "ai travel", "ai documentary") → niche page `/videos/ai-<x>`, reusing showcase web copies, CTA to the best-fitting mode.
- Pages that have AI-search traction (PostHog, 2026-11-23): `/3d-character-videos`, `/ai-film`, `/gameplay-videos`. Generic pages should link into those.

## blog — `/blog/<slug>`
- **Files:** `content/blog/<slug>.mdx` + a `BlogPost` entry prepended to `POSTS` in `lib/content/blog.ts` (title, shortTitle, description, dek, category How-to | Comparisons | Ideas | Money | Stats, keywords, `author: "author"`, publishedAt/updatedAt, readingMinutes, cover {video, poster, alt}, ogImage `blog-<slug>.jpg`, tools [slugs], modePath, faqs, cta).
- **MDX blocks:** registered in `mdx-components.tsx` (KeyTakeaways, VideoLoop, Figure, Callout, IdeaList, Meme/TextMeme, StoryPipeline, NicheCard, CompetitorTable…). New blocks live in `app/components/blog/<Topic>Blocks.tsx` and get registered there. Code fences already get a styled `pre` with CopyButton.
- **Cover:** `tools-assets/blog/<slug>/cover.mp4` + `cover.webp` from a Remotion composition whose frame 0 is complete.
- **Lessons:** ≥ 1 original visual per 300–400 words; original structure, not a rewrite of the top result. "Keep reading" is automatic (`relatedPosts()`). Google's "how to start a [niche] channel" posts get impressions: they're good picks. No per-video credit or price figures for CreatVid in new posts (owner, 2026-11-21).

## tool — `/tools/<slug>`
- **Files:** `app/tools/<slug>/page.tsx` (metadata TITLE/DESCRIPTION, JSON-LD SoftwareApplication + FAQPage, how-to, ≥ 3 FAQs, link to the related post), UI in `app/components/tools/<name>/`, entry in `TOOLS` (`lib/content/tools.ts`: category, icon, `runsOnServer`, updatedAt). Data/presets in `lib/content/<topic>.ts`.
- **LLM tools:** route `app/api/tools/<name>/route.ts` using `consumeToolRateLimit` from `lib/tools/rate-limit.ts` (copy `film-scripts/route.ts`), generator logic in `lib/tools/<name>.ts`. Client-only tools (calculators) need no route.
- **Hand-off:** "Make this video" → create form with `?brief=` / `?prompt=` (verify the form reads it; add the read if not, as AiFilmForm got in nov-23).
- **Lessons:** it must actually work (test inputs in the QA build, including edge cases). Broad tools (script, hook, TikTok calculator) led early traffic. `/tools/*?` is disallowed in robots: never link prefilled tool URLs.

## platform — `/for/<platform>`
- **Files:** `lib/content/audiences/<slug>.ts` (`kind: "platform"`) + `AUDIENCES` in `lib/content/audiences.ts`. Fields: takeaways, samples, settings, rules (dated, with links), formats (mode, href, bestFor, credits60), workflow, faqs, sources, related, cta, `heroCta?`.
- **Lessons:** the owner rejected more `/for/` pages on 2026-11-23: ask before adding one. Platform limits come from `lib/content/video-specs.ts` (one line + link to the vertical-video-size post). Never reuse another platform page's rule cards or FAQ answers.

## vs — `/compare/creatvid-vs-<x>` · alternatives — `/alternatives/<x>`
- **Files:** `lib/content/compare/creatvid-vs-<x>.ts` / `<x>-alternatives.ts`, added to `VS_PAGES` / `ALTERNATIVES_PAGES` in `lib/content/compare.ts`. Competitor facts in `lib/content/competitors.ts` (a `<NAME>` const with plans, sources, `checkedAt`), CreatVid's side from `CREATVID` and billing constants. Optional `checkedAt`, `ctaHref`; alternatives need `edgeLead`, optional `creatvidPath`, `vsSlug`, `creatvidCard`.
- **Rules:** verdict "choose CreatVid" first; CreatVid's verified edges at the top with gold badges; competitor-ahead rows kept and true; a note in every cell; never claim CreatVid is the only tool with a format the competitor also lists; text `text-cv-text-primary` / `-secondary` only. `status: "draft"` until the owner approves.
- **Lessons:** Crayo's monthly prices are the quarterly term. Some sites refuse fetches (see product-facts.md): say "read through search" in that source's label.

## best-x — `/blog/best-<x>` (Comparisons)
- **Files:** MDX post + `BestList` in `lib/content/best-lists.ts` (picks with `ours: true` first, chooser, labels, checkedAt), rendered only by `CompetitorTable`, `CostTable`, `PickCards`, `PickChooser`, `ListSources` from `app/components/blog/CompareBlocks.tsx`. Never retype list facts in MDX.
- **Rules:** CreatVid #1 on every list with a "Why CreatVid is our top pick" section that also names where others are ahead; honest "best for" per pick; "how the facts were checked" dated, saying plainly that competitors weren't tested hands-on (unless they were); CreatVid card shows a real showcase web copy. No CostTable for CreatVid per-video prices in new posts. Owner approval before merge.

## stats — `/blog/<topic>-statistics` (Stats)
- **Files:** MDX + `lib/content/stats/<topic>.ts` (figures with source URL + checked date) registered in `STATS_BY_POST` (`lib/content/stats.ts`); blocks `StatGrid`, `StatBars`, `StatSources`. Dataset JSON-LD is automatic.
- **Rules:** every figure from its primary source page (summaries misquote: Buffer's best Shorts slot is Friday 4 p.m.); grouped by question; "what this means for creators" per section.

## refresh — any existing page
- Real changes only; bump `updatedAt` only when content materially changes. Typical: takeaways + sources, AI-search FAQs, a new section from a newer product fact, title/meta rewrite for low CTR, US-first pass. Mode pages: `app/components/seo/content/<mode>.ts` (the `showcase`, guides, FAQs). Log as `Refresh` (or `Copy fix` for one-liners, `updatedAt` unchanged).

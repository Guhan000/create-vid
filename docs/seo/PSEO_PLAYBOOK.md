# CreatVid SEO & pSEO Playbook

The rulebook for publishing SEO pages: **2 pages a day**, every page good enough to deserve its spot in Google and different enough that it never competes with another CreatVid page.

- What to publish next → [CONTENT_QUEUE.md](CONTENT_QUEUE.md)
- Original keyword research → [launch-kit/seo-content-plan.md](../../launch-kit/seo-content-plan.md)

Read this before you create, edit or plan any public SEO page.

---

## 1. The one rule

> A page goes live only if someone searching its exact keyword would be glad they landed on it, and would learn or get something this page has that no other CreatVid page has.

Google doesn't penalize templates. It ignores pages that say nothing new ("Crawled – currently not indexed"). If many pages are ignored, the whole site can be trusted less. **Quality per page limits how fast we can grow, not volume.** If the checklist in §6 fails, the page waits.

---

## 2. Page types

Each page type has one template, one registry entry and one URL pattern. Pages of the same type look alike. **What they say must differ** (see §4).

| Type | URL | Hub | Template / registry | Job |
|---|---|---|---|---|
| **Niche generator** | `/videos/<niche>` e.g. `/videos/horror-story` | `/videos` (also lists the 4 formats) | `app/videos/[slug]` + `lib/content/niches.ts`, content in `lib/content/niches/<slug>.ts` | Rank for "AI [niche] video generator" and send visitors to the dashboard with the niche pre-filled |
| **Audience page** | `/for/<audience>` e.g. `/for/real-estate-agents` | `/for` | *to build* (§8). Registry `lib/content/audiences.ts` | Rank for "[audience] video maker / AI videos for [audience]" |
| **Video mode** | `/<mode>-videos` (existing) | footer "Product" | `ModePage` + `app/components/seo/content/<mode>.ts` | The main product pages. Add one only when a new generator ships |
| **Free tool** | `/tools/<slug>` | `/tools` | own page + `lib/content/tools.ts` | Backlinks + top-of-funnel traffic. Must actually work |
| **Blog post** | `/blog/<slug>` | `/blog` | MDX in `content/blog/` + `lib/content/blog.ts` | Answer "how / what / best / vs" searches, link to tools and money pages |

Registries drive the hub pages, the sitemap, the footer and related links. **Publishing a page = adding its registry entry + content.** Never hand-edit the sitemap or footer. Niche pages used to live at `/video-generators/...`; those URLs 308-redirect to `/videos/...` (`next.config.ts`). Keep the redirects.

### Choosing the type for a keyword

- "AI **[niche]** video generator / maker" → niche page
- "[video type] **for [audience]**", "[audience] video marketing tool" → audience page
- "how to…", "best…", "… ideas", "X vs Y", "X alternative", "does/can…" → blog post
- "free [utility] generator / calculator / maker" that we can actually build → tool
- Not sure → blog post (lowest risk of a thin page)

---

## 3. Cadence: 2 pages a day

**Weekly mix (14 pages):**

| Type | Per week | Why |
|---|---|---|
| Niche generator | 4 | Highest-intent programmatic pages |
| Blog post | 5 | Traffic + internal links into everything else |
| Audience page | 3 | Long-tail buying intent |
| Free tool | 1 | Costs the most to build; earns links |
| Mode / comparison / refresh | 1 | New mode when shipped, otherwise a "[competitor] alternative" post or a refresh of an old page |

**Pairing rule:** on any day, publish two pages that link to each other. Example: "scary story video generator" + the blog post "50 scary story ideas for Shorts". A new page should never be an island.

**Pace rules:**
- Keep it steady: 2/day every day beats 30 in one day. Never bulk-publish more than 5 pages in a day.
- Every 2 weeks, check Search Console (§7). If the share of not-indexed pages grows, **pause new niche/audience pages**. Improve the weak ones and keep publishing blog posts.
- Refreshing a weak page counts as one of the day's two pages.

---

## 4. No duplicate content: the rules

### 4a. One keyword → one URL (avoid cannibalization)

Every page owns **one primary keyword** and a small group of close variants, recorded in the keyword map in CONTENT_QUEUE.md. Before creating a page:

1. Search the keyword map for the keyword and its close variants.
2. If another page already owns it, **improve that page** instead of making a new one.
3. Near-synonyms ("horror story video" vs "scary story video") go to **one** page. Never create both.

### 4b. Unique-content quota per page type

The template provides the frame. The page must fill it with content that exists **only on that page**:

| Type | Required unique elements (all of them) |
|---|---|
| **Niche** | At least one real sample video made in CreatVid for this niche · 6+ niche hooks/titles · a full example script for this niche · best settings for the niche (mode, style, voice, gameplay) with reasons · the niche's specific content rules (e.g. true-crime sensitivity, finance disclaimers) · 4–6 niche-specific FAQs · form pre-filled with a niche brief |
| **Audience** | The audience's real use cases (3–5) with an example video idea for each · their objections and answers · a sample weekly content plan for them · posting platforms that fit them · 4–6 audience FAQs · their example in the hero |
| **Tool** | Working functionality · how-to · ≥3 tool-specific FAQs · link to the related blog post |
| **Blog** | Original structure and argument, not a rewrite of the top result · ≥1 original visual (screenshot, motion graphic, meme, product output) · specific examples · FAQ only if people actually ask those questions |

**Thresholds:**
- Niche/audience pages: at least **60% of the visible text must be unique** to the page, ignoring nav, footer and CTA boilerplate.
- Blogs: 100% original.
- Minimum length is set by what the reader needs, **not** a word count. As a guide: niche/audience pages ~800–1,200 unique words, blogs 1,200–2,500.

### 4c. Things never to do

- Swap only the keyword into the same paragraphs ("Create [niche] videos with AI…").
- Reuse the same FAQ answers across pages. Write each one for that page's reader.
- Publish a niche page without real sample output. No samples = not ready (ask the user, §9).
- Make up stats, testimonials, user counts, prices or results. Only real product facts (check `app/components/seo/content/*.ts` and the product code). Mark estimates as estimates.
- Make AI-sounding filler: "In today's fast-paced digital world", "unlock", "elevate", "game-changer", "dive in".
- Write location pages (`/for/real-estate-agents-in-austin`) or other combinations that change nothing real.
- Write competitor pages that are unfair or untrue. Comparisons must be accurate and dated.

### 4d. Overlap check

Before publishing a niche or audience page, compare its unique text with the 3 closest pages of the same type. When 10+ such pages exist, build `scripts/content-overlap.mjs` (§8), which flags any pair sharing >30% of its 5-word sequences. Rewrite until it passes.

---

## 5. Writing standard (all pages)

- **Answer first.** Put the direct answer or offer in the first 2 sentences. No warm-up.
- **Specific beats general.** Use real hooks, real settings, real numbers from the product, real examples.
- **Sound like a person.** Use short sentences and "you". The byline is "Author" (`lib/content/authors.ts`).
- **One H1, keyword near the front.** H2s are questions or tasks people actually search for.
- **Title tag** ≤ 60 chars, keyword first, then "| CreatVid". **Meta description** 140–155 chars, with a concrete benefit and no keyword stuffing.
- **Visuals that explain, with performance in mind.** Use the MDX blocks in `mdx-components.tsx`:
  - `StoryPipeline`/CSS graphics for processes
  - `VideoLoop` for product output
  - `Meme`/`TextMeme`: original only, no third-party templates
  - `Figure` for screenshots
  - Aim for ~1 visual per 300–400 words.
- **Policy-safe:** respect platform rules (YouTube's inauthentic-content policy, copyright, Reddit posts rewritten not copied). Never advise anything that gets users banned.
- **Dates:** `updatedAt` changes only when the content materially changes.

---

## 6. Publishing checklist (every page)

**Content**
- [ ] Keyword map checked: this URL is the only owner of its primary keyword.
- [ ] Searched the keyword with WebSearch: the page matches the intent of the top results (tool vs guide vs list) and adds something they lack.
- [ ] All unique elements from §4b present. Overlap check done for niche/audience pages.
- [ ] No invented facts, every product claim verified in code or content files.
- [ ] Title, meta, H1, slug set; keywords in the registry entry.

**Links**
- [ ] Linked from its hub (automatic via the registry) and from **≥2 related existing pages**. Update those pages in the same change.
- [ ] Links out to ≥1 money page (mode or niche) and ≥1 tool or blog post.

**Assets** (R2, see §7)
- [ ] Media uploaded to `assets/tools-assets/...`, referenced with `contentAssetUrl()`.
- [ ] OG image 1200×630 at `tools-assets/og/<type>-<slug>.jpg`.
- [ ] Posters ≤ 60 KB webp; loop videos ≤ 1.5 MB, H.264, no audio, start in view only (`VideoLoop`).
- [ ] Loop videos: frame 0 is a complete frame (title and main elements already on screen). Only the inner content cycles, so the loop point never blinks.
- [ ] `npm run check:assets` passes: every referenced file is live on R2. Don't merge while it reports MISSING.

**Build & QA**
- [ ] `npx tsc --noEmit`, `npx eslint <changed paths>`, `node scripts/check-design-tokens.mjs <changed paths>`, `npx next build` all pass.
- [ ] Screenshots at 1440 and 390 widths. Nothing overflows, columns align to `max-w-content`.
- [ ] JSON-LD present (Article / SoftwareApplication / FAQPage / BreadcrumbList as fitting).
- [ ] Route is public: `/blog`, `/tools` are allowlisted in `lib/supabase/middleware.ts`. `/videos` is allowlisted too. **Add `/for` when that section ships**, or it redirects to login.

**After publishing**
- [ ] Row moved from the queue to the Publish log in CONTENT_QUEUE.md with the date.
- [ ] After the deploy: `npm run indexnow` pings Bing and the other IndexNow engines with every sitemap URL whose `lastmod` is today (or pass URLs / `--since YYYY-MM-DD`). It refuses to ping until the key file is live.
- [ ] Indexing requested in Search Console for the new URL (user action; Google doesn't use IndexNow).

---

## 7. Assets & infrastructure conventions

| What | Where |
|---|---|
| Blog/tool/niche/audience media | R2 `assets/tools-assets/<type>/<slug>/<file>` via `contentAssetUrl()` (`lib/content/assets.ts`) |
| OG images for these pages | R2 `assets/tools-assets/og/<type>-<slug>.jpg` via `contentOgImage()` |
| Site-wide OG + favicons + logos | `public/` (ships with the code) |
| Motion-graphic sources | `remotion/blog/` (own entry, never the production bundle; shared tokens in `theme.ts`). Run `bash remotion/blog/render.sh [all\|reddit\|horror\|shorts]`, which writes to `remotion/blog/out/tools-assets/`, and upload that tree |

- Never overwrite a published file. Upload `cover-v2.mp4` and update the reference (files are cached as immutable).
- Order when replacing a file: render → upload the new name → `npm run check:assets` → then change the reference in code. `VideoLoop` falls back to the poster if a video fails to load, but a missing file is still a bug.
- R2 objects should carry `Cache-Control: public, max-age=31536000, immutable`.

**Monitoring (every 2 weeks, Search Console):**
- Indexed vs "Crawled – not indexed" by section (`/videos/`, `/for/`, `/blog/`, `/tools/`).
- Pages with impressions but CTR < 1% → rewrite the title and meta.
- Pages with 0 impressions after 8 weeks → improve, merge into a stronger page (301), or remove.
- Two pages ranking for the same query → merge them (cannibalization).

---

## 8. Build backlog (infrastructure, before or alongside publishing)

1. ~~**Niche template + registry**~~ **done 2026-10-07.** `status: "draft"` pages render at their URL with noindex and stay out of the hub list and sitemap (the footer lists them, at the user's request). Flip to `"live"` once one real sample is uploaded (one is enough). The MDX `<NicheCard slug>` links to the niche when it's live and to its mode page while it's a draft, so posts never need editing.
2. **Audience template + registry:** `lib/content/audiences.ts`, `app/for/[slug]/page.tsx`, hub `app/for/page.tsx`.
3. **Middleware allowlist:** `/videos` done. Add `/for` with the audience template.
4. **Sitemap + footer:** niches done (footer "Videos" column = 4 formats + every niche page, drafts included; Tools and Blog columns list every live tool and post). Add audiences later.
5. **`scripts/content-overlap.mjs`:** the shingle overlap check from §4d.
6. ~~**IndexNow ping**~~ **done 2026-10-18.** `npm run indexnow` (`scripts/indexnow.mjs`), key file `public/<key>.txt`. Never rename or delete the key file: engines re-check it on every ping.
7. **Header nav:** Generators · Tools · Blog · Pricing · FAQ. Don't add more top-level items. Audience pages go through the footer and internal links.

---

## 9. What only the user can provide

Ask for these. Don't guess or fake them.

- **Sample videos per niche/audience:** made in CreatVid, exported and uploaded to `tools-assets/<type>/<slug>/`. A niche page doesn't ship without them.
- **Search Console access/data** for the 2-week review.
- **Approval** for comparison/competitor posts (legal sensitivity) and for anything that states pricing.
- **Real numbers** (users, videos made) if a page wants social proof. Otherwise leave proof out.

---

## 10. Daily workflow (for Claude)

1. Open CONTENT_QUEUE.md and take the next 2 rows (a linked pair, §3).
2. Run WebSearch on each primary keyword: note the search intent, what the top 3 results cover, and what they miss.
3. Check the keyword map for conflicts (§4a).
4. Outline the unique elements (§4b). If samples or other user inputs are missing, say so and pick another row.
5. Write the content (§5), wire the registry entry, and add links from ≥2 existing pages.
6. Run the publishing checklist (§6).
7. Update CONTENT_QUEUE.md (queue → log, keyword map). Report what shipped and what the user must do: upload assets, request indexing.

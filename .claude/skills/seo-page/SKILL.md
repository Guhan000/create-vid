---
name: seo-page
description: Build CreatVid SEO pages end to end, following docs/seo/PSEO_PLAYBOOK.md and CONTENT_QUEUE.md. Covers every page type (niche /videos/<x>, broad "generic" generator pages like AI video / AI film / AI cartoon, blog posts, free tools, platform /for/<x>, vs /compare/creatvid-vs-<x>, /alternatives/<x>, best-X listicles, stats posts, mode-page refreshes), plus the R2 assets (showcase web copies, Remotion covers and OG cards, a batch manifest the owner uploads with one command). Use whenever the user asks for SEO/pSEO pages, "today's pages", a blog, tool, niche, comparison, alternative or listicle page, or refreshes of public SEO pages.
argument-hint: "[type] <keyword | queue id | next> [count]   e.g. niche \"ai video generator\" · blog B33 · next 2 · best-x \"best ai shorts generator\""
---

# /seo-page — build CreatVid SEO pages

`$ARGUMENTS` names what to build. Forms:
- `<type> "<keyword>"` — e.g. `niche "ai short film generator"`, `tool "youtube tag generator"`, `alternatives invideo`
- `<queue id>` — a row id from CONTENT_QUEUE (N41, T33, B56, V3, AL7, BX7, P4, S2…)
- `next [n]` — take the next n rows (default 2, a linked pair, playbook §3)
- nothing — ask which of the above, in one short question

Types: `niche` · `generic` · `blog` · `tool` · `platform` · `vs` · `alternatives` · `best-x` · `stats` · `refresh`.

The owner has already explained every rule below at least once. Don't make them repeat it: apply it.

## 0. Ground rules (owner decisions, all still in force)

- **Read first, every time:** `docs/seo/PSEO_PLAYBOOK.md` (whole file) and `docs/seo/CONTENT_QUEUE.md` §1 keyword map + the queue section for the type + the latest Publish log rows. Then [references/page-types.md](references/page-types.md) for the type and [references/product-facts.md](references/product-facts.md).
- **One keyword → one URL.** Search the keyword map (and close variants) before anything else. If another URL owns it, improve that page (a `refresh`) or pick the nearest unowned keyword, and say so in one line. Never ship a near-synonym page.
- **US creators first** (§5b): US English, USD, ET/PT times (give the owner IST too in chat), US examples and rules first.
- **No paid provider calls** (Replicate, ElevenLabs, fal, OpenAI renders) unless the owner asks for that specific call. Samples come from existing showcase clips or the owner's own files.
- **No invented facts.** Every product claim is checked in code (`lib/`, `app/dashboard/`, `app/components/seo/content/*.ts`, `lib/content/competitors.ts` `CREATVID`). Every number has a primary source with a checked date. Competitor facts come from their own site on the day (WebFetch / WebSearch), never memory.
- **Compare / alternatives / best-X:** argue for CreatVid with verifiable facts; CreatVid is #1 on every best-X list; vs/alternatives pages ship as `status: "draft"` (noindex, out of hub/sitemap/llms) until the owner approves; blog posts (best-X, stats) have no draft flag, so flag them in the report as "needs your approval before you merge". Either way, every page states a competitor price only with the owner's OK.
- **Byline** "Author" (`author: "author"`), never the owner's name.
- **Media** on R2 `assets/tools-assets/...` via `contentAssetUrl()` / `contentOgImage()`, never `public/`. Never overwrite a live file: new name (`-v2`).
- **Git:** never commit, branch, push or merge. Leave the work uncommitted and list the files.
- **Secrets / deploys:** never read `.env*`, never run wrangler / supabase writes / deploys. The owner runs the upload script.
- **Builds:** never `next build` in the owner's `.next` (their dev server may be running). Use the scratchpad copy recipe in step 6.

## 1. Pick and claim (per page)

1. Resolve `$ARGUMENTS` to rows. For a keyword with no row, choose the type with playbook §2 "Choosing the type" and give it the next free id in its queue.
2. Keyword-map check (§4a). Conflict → refresh or re-pick (tell the owner in one line, then continue).
3. **Add the keyword-map row now** (status `writing`), so parallel work can't claim it.
4. WebSearch the primary keyword (standard mode): note intent (tool vs guide vs list vs generator landing), what the top 3 results cover, and what they miss. The page must match the intent and add the missing piece.
5. Pairing (§3): if building two pages, make them link to each other.

## 2. Outline the unique elements

List the §4b unique elements for the type (see references/page-types.md, which adds what past batches learned). If a required input only the owner can give is missing (a real niche sample no showcase clip fits, competitor screenshots, approval), say so and either pick another row or build the page as `draft` and list the gap.

Pick samples with `node scripts/seo/clip-ledger.mjs` (least-used showcase clips first, never a clip already on a closely related page; heed the traps it prints). Frame-check a clip before you cut it (extract frames with ffmpeg into the scratchpad and look at them) — captions can carry inaccurate lines.

## 3. Write

Follow playbook §5 / §5a / §5b. Specifics that keep coming up:
- Answer in the first 2 sentences; H2s are real questions/tasks; first 40–80 words under each H2 answer it on their own.
- Title ≤ 60 chars before "| CreatVid", keyword first. Meta description 140–155 chars. H1 leads with the keyword.
- 3–5 `takeaways`, each standalone with a number or concrete fact and "CreatVid" by name. `sources` with checked dates.
- Facts that live in `lib/content/*.ts` or product constants are **rendered from there** (import the constant), never retyped.
- FAQs written for this page's reader only; never reuse another page's answers.
- Product hand-off: CTA goes to the right create form with a prefill the form actually reads (`?brief=` for Faceless / Gameplay / UGC, `?prompt=` for AI Clip and AI Film). Check the form reads it before promising a prefilled form.
- No filler (the PostToolUse hook flags it; fix what it reports, and check each `?` warning against the code rather than blindly rewriting).

## 4. Wire it

Registry entry + content file per references/page-types.md. Then:
- Link from **≥ 2 existing related pages** in the same change (guides lists in mode content files, `related` cards, `NicheCard` in posts, tool CTAs). Links out to ≥ 1 money page and ≥ 1 tool or post.
- New top-level section? Add it to `publicContentSections` in `lib/supabase/middleware.ts`. (Existing: /blog /tools /videos /compare /alternatives /for.)
- Never hand-edit the sitemap, footer or llms files: they read the registries.

## 5. Assets (render + one upload command for the owner)

Details in [references/assets.md](references/assets.md). In short:
1. Name the batch after today's date: `nov-24`, then `nov-24b` if that exists (check `ls scripts/seo-batches/` and the targets in `remotion/blog/render.sh`).
2. New Remotion compositions (OG cards 1200×630 `Still`, blog covers 1280×720 `Composition` with a complete frame 0) go in `remotion/blog/<Mon><DD>Covers.tsx`, registered in `remotion/blog/index.tsx`. Reuse `theme.ts` tokens and the existing `OgCopy` patterns.
3. Add an `if [[ "$WHAT" == all || "$WHAT" == <batch> ]]` block to `remotion/blog/render.sh` (and the target to its usage line) using the shared helpers `web_cut`, `small_poster`, `og_card`, `video`, `poster`, `og_from_cover`.
4. Render it yourself: `bash remotion/blog/render.sh <batch>` (free: Remotion + ffmpeg). Check sizes (posters ≤ 60 KB, loops ≤ 1.5 MB) and look at every poster/OG image with Read.
5. Write `scripts/seo-batches/<batch>.txt`: `# render: <batch>`, `# pages: …`, then one tools-assets path per line (only files that aren't live yet).
6. The owner uploads with `bash scripts/upload-seo-batch.sh <batch>` (uses their wrangler login, never overwrites, then runs `npm run check:assets`). Don't write a new per-day upload script.

## 6. Verify (don't report done until these pass)

- `npx tsc --noEmit` and `npx eslint <changed files>` and `node scripts/check-design-tokens.mjs <changed files>` and `node scripts/seo/check-page.mjs <changed content files>`.
- Build + screenshots in a scratchpad copy, never the owner's tree: `git ls-files -co --exclude-standard | grep -v '^\.env'` → copy into `$SCRATCH/site`, symlink `node_modules`, `npx next build --webpack`, `npx next start -p 3011` in the background, screenshot 1440 and 390 with the Remotion `openBrowser` + CDP recipe (memory: page-qa-screenshots; emulate `prefers-reduced-motion: reduce`), check `scrollWidth - innerWidth` = 0, JSON-LD present, `[0-9]<!-- -->[a-z]` absent in SSR HTML. Stop the server by PID after checking `/proc/<pid>/cwd` is the copy. Delete the copy.
- Optional but recommended for compare / best-X / long blogs: run the `seo-page-auditor` agent on the changed files for a fresh-eyes §6 pass and fix what it confirms.

## 7. Log and report

- CONTENT_QUEUE.md: keyword-map row → `live` (or `draft (needs approval)`), queue row → Publish log with today's date and the one-line note style of earlier rows (what's unique, samples used, linked from where, the batch). Add a `>` ownership note under the keyword map when the page splits intent with neighbors. (The Stop hook reminds you if this is missing.)
- Update the `seo-publishing-playbook` memory with only what was **new and non-obvious** this time (a product fact, a site that blocks fetches, a clip trap).
- Reply to the owner, short:
  1. Pages built (URL · type · primary keyword · status live/draft)
  2. What needs them: `bash scripts/upload-seo-batch.sh <batch>` · approvals · any sample they must supply · after deploy `npm run indexnow` and Search Console "Request indexing" for each URL
  3. Changed files (uncommitted)
  4. Anything you couldn't verify, plainly

## Several pages at once

For 2+ independent pages, you may hand each page to a `seo-page-builder` subagent (they share this skill), but only when the owner asked for parallel work or more than two pages; otherwise build them yourself in sequence. Claim all keyword-map rows first (step 1.3) so builders can't collide, give each builder its own batch suffix (`nov-24`, `nov-24b`), then merge their CONTENT_QUEUE edits and do one verify pass (step 6) over everything.

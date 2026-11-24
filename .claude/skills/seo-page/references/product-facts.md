# Product facts and traps that pages got wrong before

These were true when recorded. **Re-check each one in code before relying on it** (grep the named file); update this list when one changes.

## Product
- **Auto-post:** YouTube, TikTok, Instagram, Facebook, Threads (`CREATVID.publishTo` in `lib/content/competitors.ts`; use `andList(CREATVID.publishTo)`). X is switched off: never promise it. Nothing posts until the user schedules it.
- **YouTube auto-post** hard-codes `selfDeclaredMadeForKids: false` and `containsSyntheticMedia: true` (`workers/social-scheduler.ts`): pages about kids' content tell users to upload those themselves.
- **Instagram:** the scheduler sends `is_ai_generated=true` on every Reel (falls back without it only if Meta rejects the param). Professional accounts only.
- **Faceless:** no script editing before render (`scriptMode: false`), no media upload. Never promise "edit any line" or "upload your footage".
- **UGC:** creators are a fixed library of photos (no custom avatar of the user), but since pipeline v2 they can hold / set down / stand beside the seller's uploaded product. Showcase UGC clips script first-person experiences: never use them on ad pages (FTC fake-reviews rule).
- **AI Film:** ~8 words per spoken line (`lib/ai-film/timing.ts`); the form reads `?prompt=`. Faceless / Gameplay / UGC (AvatarVideoForm) read `?brief=`; AI Clip reads `?prompt=`.
- **Costs:** Stock and Moving image (low) cost the same (225 credits / 60 s): never call either "the cheapest" alone. New posts carry no CreatVid per-video credit or price figures (owner, 2026-11-21). Plan prices come from the billing constants, never typed.
- **Credit pricing:** AI Clip is priced per model by the second (`lib/ai-clip/credits.ts`), so never contrast a "fixed rate card" with a competitor's per-model credits. The true edge: every create form shows the video's credit cost before you render (`estimateVideoCredits` / `estimateAiClipCredits`).
- **Instagram AI label:** requested on every Reel, but the Worker retries without it if Meta rejects the parameter: say "requests", not "sets". YouTube (`containsSyntheticMedia`) and TikTok (`is_aigc`) are set.
- **No free plan.** Plans start at the Starter price (render it from `STARTER_PLAN` in `lib/content/video-costs.ts`).
- **Image tiers:** Low = FLUX Schnell, High = FLUX 2 Pro, Ultra = FLUX 2 Max. No FLUX 3.
- **Voices:** ElevenLabs narrators; render the language count from `CREATVID.voiceLanguages` (`NARRATION_LANGUAGE_COUNT_LABEL`), never type it.
- **TikTok Shop:** trade press reports its US rules ban AI voices in shoppable videos: no "TikTok Shop video generator" page.

## Research gotchas
- **Geo-block:** TikTok newsroom / support / Creator Academy return India's ban notice from this machine. Verify TikTok quotes by matching two independent copies via WebSearch.
- **Meta help pages** render empty; `about.instagram.com` posts load.
- **Fetch-blocked sites:** creatify.ai, heygen.com, www.makeugc.ai (bare makeugc.ai works), billo.app, pictory.ai, capcut.com, hooked.so/pricing. Facts read only through search get "read through search" in their source label. arcads.ai/pricing is a 404 (use help.arcads.ai).
- **More fetch results (2026-11-24):** opus.pro home refuses the fetch (opus.pro/pricing works); blog.youtube's news index is an empty shell and `support.google.com/youtube/answer/15541519` is a 404, so YouTube's Veo-in-Shorts facts come from its Sep 16, 2025 "Made on YouTube" post; ads.tiktok.com (Symphony) is geo-blocked, use search; buffer.com, invideo.io, revid.ai, fliki.ai load (Fliki's prices don't render).
- **Sale prices:** InVideo was in a Black Friday sale on 2026-11-24 (yearly per-seat prices only in the page text). Re-check any competitor price read during a sale before a page goes live.
- **Stats:** quote from the study's own page; summaries misquote.
- **Dated rules to re-check before quoting:** IRS limits (every November), ADA Title II captions dates, TikTok Shop rules, YouTube YPP thresholds (`lib/content/ypp.ts`), Meta AI-label rules.

## SEO/AEO signals
- ChatGPT is the converting free channel; it arrives as `$direct` + `utm_source=chatgpt.com` (use `utm_source` in PostHog).
- Cached-page TTFB and a young domain were the indexing limits, not content: don't bump `updatedAt` without real changes.

# CreatVid Studio: pivot guide (v2)

- **Status:** draft for owner review, 2026-12-03. Nothing here is built.
- **Costs:** from `lib/billing/provider-prices.ts` (price version 2026-11-02). Re-check them before shipping any price.
- **v2 changes:** three-layer product (presets → formats → studio), higher prices, full revamp, agent and MCP on every plan, long-form on higher tiers only, Classic removed later, first 10 presets.

### Owner decisions so far (2026-12-03)
| Topic | Decision |
|---|---|
| Prices | Can go up (new Dodo products; existing subscribers keep their plans) |
| Free tier | **None**: script, storyboard and renders are for paid plans only |
| Models | **Many models, user-selectable** (Seedance 2.0 / 2.5, Kling, Pruna, Wan, Veo…) through the provider layer; "Auto" is the default (§4.3) |
| Plan prices | $39 / $79 / $149 / $299 **approved** |
| Brand | Keep **CreatVid** |
| Scope | **Full revamp**: UI, design system, functionality |
| Director agent + MCP | **All plans** (credits are the limit) |
| Long-form | Higher tiers only (Pro, Studio) |
| Classic modes | Kept for now, removed later |

---

## 1. What it is

**"Make AI videos people share, then turn them into series people binge."**

| Layer | What | Job in the business |
|---|---|---|
| **1. Viral presets** | One click, 15–30s, shareable. Every preset creates a character or story hook | **Bring people in**: try it in 60s, post it, show off |
| **2. Story formats** | Micro drama, short film, trailer, brainrot series, pet adventures, story ad, long film (Pro+) | **Turn interest into a project** |
| **3. Studio** | Cast & world, series bible, storyboard, editor, long-form, release schedule, Director agent, MCP | **Keep people and charge more** |

- **The bridge:** every preset result has **[Make it a series]** and **[Next episode]** buttons. The key metric is preset → series conversion.
- **What we are not:** Higgsfield-style "every model, every effect". A preset is never just a visual trick. It always leaves behind a character or story you can continue.

---

## 2. How it could look (walkthrough)

### 2.1 Navigation (new shell)
```
[CreatVid]   Home   Presets   Series   Library   Schedule   ·   Classic ▾   ·   ⚡ 7,420 credits   [Director ✦]
```
- On mobile the same items go in the tab bar.
- The Director panel opens from any page.

### 2.2 Landing (logged out)
```
┌───────────────────────────────────────────────────────────────┐
│  Make AI series people binge.                                 │
│  One idea → a cast, a story, an episode a day on every app.   │
│  [ Describe your idea…                         ] [Start →]    │
│                                                               │
│  ▶ Brainrot Creature  ▶ Your Pet Starring In…  ▶ Micro Drama  │  ← autoplay real outputs
│  ▶ What If…           ▶ Trailer                ▶ Plot Twist   │
├───────────────────────────────────────────────────────────────┤
│  How it works: Pick a preset → Make it a series → Auto-post   │
│  Series wall: real series made here (watch pages)             │
│  Works in Claude / ChatGPT (MCP)                              │
│  Pricing (4 plans)                                            │
└───────────────────────────────────────────────────────────────┘
```

### 2.3 Onboarding (30 seconds, after signup)
1. "What are you making?" Viral clips / An AI series for TikTok-Reels-Shorts / Short films & trailers / Story ads.
2. "Where do you post?" Platform chips (preselects auto-post).
3. You land on Home with a matching preset shelf.

### 2.4 Home
```
┌───────────────────────────────────────────────────────────────┐
│ ✦ Director:  "Make a 5-episode revenge drama, 30s each,       │
│              post daily at 7pm ET"                 [Plan it]  │
├───────────────────────────────────────────────────────────────┤
│ Trending presets  ▸ [Brainrot] [Pet Movie] [What If] [POV] →  │
├───────────────────────────────────────────────────────────────┤
│ Your series                                                   │
│  [Cat Detective · Ep 4 due tomorrow · Next episode]           │
│  [Office Betrayal · Ep 2 rendering 62%]                       │
├───────────────────────────────────────────────────────────────┤
│ Recent videos · Scheduled posts this week                     │
└───────────────────────────────────────────────────────────────┘
```

### 2.5 Preset flow (Layer 1)
```
Presets → "Your Pet Starring In…"
  ┌ Upload pet photo ┐  Genre: [Heist] [Space] [Romance] [Action]
  Name: "Biscuit"    Quality: (Standard ~180 cr) (Cinema ~900 cr)
                                            [Generate · 180 cr]
→ ~3–5 min → Result page
  ▶ video     [Download] [Post now] [Schedule]
              [Make it a series →]  [Remix]  [Open in editor]
```

### 2.6 Make it a series (the bridge)
```
Series setup (auto-filled from the clip)
  Title: "Biscuit: Space Heist"    Format: 30s episodes, 9:16
  Cast:  Biscuit (saved from your photo) + [Add character]
  Bible: tone, world, plot so far (drafted, editable)
  Cadence: Daily at 7:00pm ET → TikTok, Reels, Shorts
                                    [Write episode 2 →]
```

### 2.7 Series workspace (Layer 3)
```
┌ Episodes ─┐┌ Story · Cast · Storyboard · Edit · Publish ───────┐
│ Ep1 ✓     ││ Storyboard (Ep 2)                                 │
│ Ep2 ●     ││ [shot1 img + line] [shot2] [shot3] [shot4] …      │
│ Ep3 draft ││ Edit any line or shot, then approve               │
│ + New     ││ Quality: Draft · Standard · High · Cinema         │
│           ││                         [Render · 400 cr]         │
└───────────┘└───────────────────────────────────────────────────┘
```
- **Edit tab:** timeline of shot cards. Drag, trim, "regenerate this shot", change a line and re-voice it, captions, music, export.
- **Publish tab:** schedule, platforms, the public watch page link.

### 2.8 Director agent and MCP
- **Director:** a side panel on every page. It plans, then shows the credit cost, then waits for [Confirm] before running anything that spends credits.
- **MCP:** Settings → "Connect to Claude / ChatGPT / Cursor" → OAuth. Then: "Make episode 5 of Cat Detective and schedule it for Friday."

### 2.9 Watch page (growth loop)
`creatvid.com/s/<series>`: all episodes in order, "Made with CreatVid", and a **[Make your own series]** button.

---

## 3. Modules and data model

| # | Module | Reuses today |
|---|---|---|
| 1 | Preset engine (presets as data: inputs, prompt template, defaults, model per tier, credits, series hook) | AI Clip, AI Film v3, `docs/presets/` |
| 2 | Story room (idea → logline → beats → script with dialogue) | `lib/ai-film/plan*.ts`, `video-script`, `video-genres` |
| 3 | Series bible (characters, world, plot so far, open threads; auto-updated) | `seriesFromId` (`lib/ai-film/prefill.ts`) |
| 4 | Cast & world library | `lib/references`, `lib/character-story`, voice lock |
| 5 | Storyboard (shot list + Schnell keyframes) | AI Film v3 planner |
| 6 | Render with tiers per shot or episode | AI Film v3 scene clips, chained keyframes; provider layer plan |
| 7 | Editor (shot-level timeline over an EDL) | Remotion composition, captions v2, music |
| 8 | Long-form, **Pro+** (season cut → chapter films) | Remotion Lambda chunked render, R2 |
| 9 | Publish (release schedule, watch page) | social scheduler worker, schedule timezone |
| 10 | Director agent (all plans) | new |
| 11 | MCP server (all plans) | new, Cloudflare Worker |
| — | Classic (faceless, UGC, 3D, gameplay) until removed | existing |

**Data model:**
- One migration plus `lib/types/database.ts` plus persistence helpers, in the same change, applied through the SQL editor.
- Tables:

```
studio_presets       id, slug, name, inputs jsonb, template jsonb, tiers jsonb, series_hook jsonb, active, sort
studio_projects      id, user_id, format, title, aspect, status, style_lock jsonb, source_preset, created_at
studio_series_bible  project_id, characters jsonb, world jsonb, plot_so_far text, open_threads jsonb, version
studio_cast          id, user_id, name, kind (character|location), reference_keys text[], voice_id, notes
studio_episodes      id, project_id, number, title, script jsonb, target_seconds, status, generation_id -> video_generations
studio_shots         id, episode_id, index, scene_index, prompt, dialogue jsonb, cast_ids uuid[], tier, duration_s, status
studio_shot_versions id, shot_id, provider, model, r2_key, cost_usd, credits, selected bool, created_at
studio_timeline      episode_id, edl jsonb, version
studio_release_plan  project_id, cadence, time_local, timezone, platforms text[], next_at
```

- `video_generations` stays the job record, so the queue, capacity gates, history and refunds keep working.

---

## 4. Unit economics

### 4.1 Cost per minute of finished video

**Fixed cost per minute (about $0.42):**
- Script and planning LLM: about $0.05
- Voice, about 900 characters at $0.10 per 1k: about $0.09
- Speech-to-text: under $0.01
- Music: $0.15
- Render and storage: $0.13

**Keyframes:** 15 shots on FLUX 2 Pro = $0.45.

| Tier | Video model | Video $/s | **All-in $/min** | Credits/min | Margin at $0.01 |
|---|---|---|---|---|---|
| Draft | p-video-2-pro 480p | 0.010 | ≈ $1.07 | 350 | 69% |
| Standard | p-video-2-pro 768p | 0.025 | ≈ $2.37 | 800 | 70% |
| High | p-video-2-pro 1080p quality | 0.095 | ≈ $6.57 | 2,200 | 70% |
| Cinema, Kling | kling-v4.0 720p | 0.157 | ≈ $10.30 | 3,500 | 71% |
| Cinema, Seedance | seedance-2.0 720p (native audio) | 0.18 | ≈ $11.70 | 3,900 | 70% |
| Long-form hybrid (Pro+) | 30% Standard motion + 70% stills | — | ≈ $1.32 | 450 | 71% |

### 4.2 Plans (new Dodo products; current subscribers keep theirs, marked legacy)

| Plan | Monthly | Annual (per mo) | Credits/mo | Roughly buys | Unlocks |
|---|---|---|---|---|---|
| **Starter** | $39 | $32 | 3,900 | ~20 Standard preset clips, or ~9 × 30s Standard episodes | presets, series (3), storyboard, auto-post, Director, MCP |
| **Creator** | $79 | $65 | 8,000 | ~18 × 30s episodes | unlimited series, full editor, High tier |
| **Pro** (featured) | $149 | $124 | 15,500 | ~38 × 30s episodes, or ~4 min Cinema | **long-form up to 20 min**, Cinema tier, priority queue |
| **Studio** | $299 | $249 | 32,000 | ~80 × 30s episodes, or ~8 min Cinema | **long-form up to 60 min**, top priority, API (later) |
| Top-ups | $50 = 4,000 | | | | as built |

- **Margin floor:** the worst case is Pro annual, about $0.0080 per credit. Standard at 800 credits/min = $6.40 retail vs $2.37 cost = **63%**. Keep 60% as the floor in code.
- **No free tier (decided).** Logged-out visitors still see value without any provider cost:
  - Real preset outputs on the landing page and preset pages.
  - A sample series workspace (read-only demo project).
  - Public watch pages.

### 4.3 Model catalog (provider layer)
- **Tiers** (Draft / Standard / High / Cinema) are what most users pick. Each tier has an **Auto** model and a list of selectable models.
- **Where models can be picked:** per preset, per episode or per shot. Higher tiers unlock more models.
- **Credits come from a formula, not a hand-made table:** `credits_per_second = ceil(provider_usd_per_second × 333)`, plus fixed costs.
  - That is about 70% margin at $0.01 per credit and about 62% at the cheapest credit ($0.0080).
  - A new model is a catalog row plus a price, not a pricing redesign.
- **Fallback:** if one provider fails, a model can switch to another provider for the same model, except on a moderation failure or while a job may still be billing (as in `docs/presets/phase-1-provider-layer-plan.md`).

| Model | Tiers | Price source | Status |
|---|---|---|---|
| Pruna p-video-2-pro (480p / 768p / 1080p quality) | Draft, Standard, High | `provider-prices.ts` | live today |
| Pruna p-video-2-pro-reference | Standard (cast continuity) | `provider-prices.ts` | live today |
| Wan 3 (480p / 720p / 1080p) | Draft, Standard, High | `provider-prices.ts` | priced, add |
| Seedance 2.0 / 2.0 Fast | Cinema (native audio) | `provider-prices.ts` | priced, add |
| **Seedance 2.5** | Cinema | **check provider price and route** | to verify |
| Kling v4.0 | Cinema | `provider-prices.ts` | priced, add |
| Veo 3.1 Fast | Cinema (premium realism) | **check price** | to verify |
| Grok Imagine Video | Standard | `provider-prices.ts` | optional |

- The owner runs the paid quality tests (`docs/presets/preset-model-test.md`) before a model goes live.
- Claude makes no paid provider calls.

---

## 5. First 10 presets

Costs are for a 15s clip unless noted.
- **Standard** (p-video-2-pro 768p): about $0.50 all-in → about 170 credits.
- **Cinema** (Seedance 2.0 720p with audio): about $2.80 → about 930 credits.

Every preset saves a cast member or a series hook.

| # | Preset | User input | Output | Default tier | Credits (Std / Cinema) | Series hook |
|---|---|---|---|---|---|---|
| 1 | **Brainrot Creature** | 2 things to fuse, or one word | 15s creature reveal + catchphrase | Standard | 170 / 930 | creature saved to cast → "Creature Chronicles" |
| 2 | **Your Pet Starring In…** | pet photo + genre (heist, space, romance, action) | 15s movie scene starring the pet | Standard (reference) | 180 / 950 | pet saved to cast → pet series |
| 3 | **What If…** | a what-if question | 30s narrated story (voice lock) | Standard | 330 / — | "What If" anthology, same narrator |
| 4 | **Micro Drama Cliffhanger** | one-line premise | 30s, 2 characters, dialogue, ends on a cliffhanger | Cinema | 400 / 1,850 | episode 2 continues the cliffhanger |
| 5 | **Trailer** | premise (your story, book, idea) | 30s trailer: title cards, trailer voice, music | Standard | 350 / 1,850 | becomes the pilot of a short film or series |
| 6 | **Villain Origin** | a character description | 20s dark origin scene with monologue | Standard | 230 / 1,250 | villain joins the cast |
| 7 | **Two Characters Argue** | two things (cat vs dog, iPhone vs Android) | 20s comedy argument with dialogue | Cinema | 230 / 1,250 | recurring duo series |
| 8 | **POV** | "POV: you're a …" | 15s first-person scene | Standard | 170 / 930 | POV series, same world |
| 9 | **Plot Twist** | an ordinary situation | 20s scene that ends with a twist | Standard | 230 / 1,250 | twist anthology |
| 10 | **History, Reimagined** | a historical event or figure | 30s cinematic retelling with narration | Standard | 330 / — | history series, same narrator |

**Rules:**
- Presets are data (`studio_presets`), so a new trend preset is a row plus a prompt template, not a deploy.
- No real-person likeness except the user's own photo with a consent checkbox. This also keeps clear of YouTube's "AI persona" category.
- Later presets: Product Story Ad, Fake Movie Scene, Anime Opening, Horror in 3 Shots.

---

## 6. Long-form (Pro and Studio only)
- **v0, Season cut:** stitch finished episodes into one 16:9 or 9:16 video with chapters and recap cards. Render cost only (about $0.13 per minute).
- **v1, Chapter films:**
  - Each chapter is a 1–3 minute job; the series bible keeps continuity.
  - One chunked Remotion Lambda render assembles them.
  - Hybrid tier by default; key scenes can be upgraded.
  - Stream media, never buffer.
- A 10-minute all-Standard film costs about $24 and sells for about 8,000 credits, which fits Pro and Studio.

## 7. Editor (shot-level, not Premiere)
- `@remotion/player` plus our own timeline over `studio_timeline.edl`. The same composition renders on Lambda.
- Remotion sells an "Editor Starter" template. Check its price and license before choosing to build or buy.
- **v0:**
  - Reorder, trim.
  - Regenerate a shot (with versions).
  - Edit a line, then re-voice it.
  - Swap the tier.
  - Captions v2, music, simple transitions.
  - Export 9:16 / 16:9.
- **Out of scope:** multi-track compositing, keyframing, grading.

## 8. Director agent and MCP (all plans)

**One tool set, used by both:**

| Tool | Purpose | Spends credits? |
|---|---|---|
| `list_presets`, `run_preset` | run a preset | yes |
| `list_projects`, `get_project` | read projects | no |
| `create_project`, `update_series_bible`, `create_cast_member` | set up a series | images only |
| `write_episode_script`, `generate_storyboard` | plan an episode | tiny |
| `estimate_credits` | show the cost | no |
| `render_episode`, `render_shot`, `revise_shot` | render | yes |
| `get_render_status` | progress | no |
| `assemble` | Pro+ (long-form) | render only |
| `schedule_release` | posting | no |

**Spend rules:**
- Every spending tool requires `max_credits` and an idempotency key.
- The agent always plans, then shows the cost, then waits for confirmation.
- Per-user rate limits and an audit log.

**MCP:**
- A remote MCP on a Cloudflare Worker (Agents SDK `McpAgent` + OAuth provider) with Supabase login.
- It calls the app through a service binding.
- Listing it in the Claude and ChatGPT connector directories is a distribution channel.

---

## 9. Full revamp: phases

Ask before each phase. Claude doesn't commit; the owner applies migrations and creates the Dodo products.

| Phase | Scope | Rough time |
|---|---|---|
| **R0: Decide and design** | Close the open decisions. New design system (tokens, type, components) and key screens: landing, home, preset, result, series workspace, editor, pricing. Validation starts in parallel (below) | days 1–5 |
| **R1: Foundation** | `studio_*` migration and types; provider layer with the model catalog and credit formula (§4.3; Pruna, Wan, Seedance and Kling first); new app shell (nav, tab bar, Director panel placeholder) behind `STUDIO_ENABLED` | days 6–12 |
| **R2: Presets** | Preset engine, the 10 presets, result page with "Make it a series", preset shelf on Home | days 13–19 |
| **R3: Series core** | Series setup, cast library, bible, story room, storyboard, render with tiers, single-shot regenerate, release schedule | days 20–30 |
| **R4: Editor + watch page** | Editor v0, public watch page, remix call to action | days 31–40 |
| **R5: Director + MCP** | Agent v0 (5 flows) and MCP server, both on every plan | days 41–50 |
| **R6: Launch** | Landing, pricing, new Dodo plans, legacy mapping for current subscribers; Supabase Pro + US-region move before traffic | days 51–60 |
| **R7: Long-form (Pro+)** | Season cut, then chapter films | days 61–75 |
| **R8: Classic removal** | Hide Classic from nav, then retire it; SEO pages redirect or repoint | later |

**Validation alongside R0–R3 (no code):**
- PostHog/SQL: how many AI Film users made a 2nd film.
- Email 10–15 AI Film users.
- Start **CreatVid Originals**: post the presets and one AI drama series daily on TikTok/Reels/Shorts at 7–9pm ET (5:30–7:30am IST).
- Owner re-tests AI Film v3.

## 10. KPIs (check 30 days after R6 launch)
| Metric | Today | Target |
|---|---|---|
| Visitor → signup | ~15–25% | hold |
| Pricing page → checkout started | — | track from launch |
| Signup → paid | ~3% | **6–8%** |
| Preset run → "Make it a series" | — | **≥ 15%** |
| Series users making episode 2+ | — | **≥ 30%** |
| Blended gross margin | 70–84% | ≥ 63% |
| Originals | 0 | 1+ post over 10k views a week |

**Adjust signal:**
- If preset → series stays under 5%, presets are the product: lean into Layer 1 and story ads.
- If series users stay but few arrive, the problem is acquisition: more presets and Originals.

## 11. Risks
- **Character consistency is the product:** AI Film v3 continuity must pass the owner's tests first.
- **Cinema cost spikes:** per-job caps, always estimate first, margin floor in code.
- **Full revamp is the largest scope so far:** keep old modes working under Classic and ship behind `STUDIO_ENABLED`.
- **Price increase:** grandfather current subscribers; the first preset output has to impress.
- **DB capacity:** Supabase Nano in Seoul before launch traffic.
- **Platform policy:** no real-person personas; the content is original and directed.

## 12. Still open
- Seedance 2.5 and Veo 3.1 Fast: confirm the provider, the route and the per-second price.
- Everything else is decided (see the table at the top). The next step is phase R0, with the owner's go-ahead.

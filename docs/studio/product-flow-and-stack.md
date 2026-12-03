# CreatVid Studio: inputs, user flow, Remotion and tech stack

- **Status:** draft for owner review, 2026-12-03. Companion to `studio-pivot-guide.md`.
- **Owner direction:** simple inputs, everything driven by prompts and scripts, no big per-mode forms.

---

## 1. Today vs Studio

| | Today | Studio |
|---|---|---|
| Entry points | 8 modes, each its own page and form (Faceless, AI Film, AI Clip, UGC, 3D, Gameplay, Fake text…) | **One box** everywhere: landing, Home, series, Director |
| Form size | Faceless form alone has ~86 labels; create forms total ~3,400 lines | Box + 3 chips + Generate |
| Prompt vs script | `analyze-input` guesses (the known quality issue) | The user picks **Idea** or **Script** (auto-suggested, always visible) |
| Settings | All chosen **before** generating (voice, music, captions, genre, style, transitions, length…) | Chosen **automatically**; changed **after**, on the plan or the video |
| Modes | A user-facing concept | Internal engines only. Users see presets and formats |

**The principle:** decide after, not before. The AI makes every choice. The user changes only what they don't like, on a real plan or a real video.

---

## 2. The one input box

```
┌───────────────────────────────────────────────────────────────┐
│ ( Idea ) ( Script )                                           │
│                                                               │
│  A detective cat solves a heist in a neon city…               │
│                                                               │
│ [Format: Auto ▾] [Length: 30s ▾] [Look: Auto ▾]   ⚙   [Make →]│
│                                              ≈ 400 credits    │
└───────────────────────────────────────────────────────────────┘
```

**What each part does:**
- **Idea:** a short prompt. The AI writes the script.
- **Script:** the user's own words, used **as written**. Dialogue lines stay exactly as written; the only change the AI may make is splitting them into shots.
- **Format** (Auto): Micro drama, Short film, Trailer, Narrated story, Series episode, Story ad, Long film (Pro+). Auto picks one from the text.
- **Length:** 15s / 30s / 60s / 90s, plus Long (Pro+). With Script it comes from the script (its natural length).
- **Look** (Auto): about 12 visual styles (cinematic, anime, 3D animated, pixar-like, noir…).
- **⚙ Advanced** (closed by default): quality tier and model (Auto / Draft / Standard / High / Cinema + model picker), aspect 9:16 or 16:9, language, voice lock.

**Not in the box:** music, captions, transitions, genre, voice delivery, camera. The plan decides them, and they're edited later.

**Presets** fill the box. Clicking "Brainrot Creature" puts a template prompt in the box ("A brainrot creature made of ___ and ___ that…") and sets the chips. There are no per-preset forms.

**Attachments (decided: yes):** a "+" for optional reference images (pet, product, character face, location). An attached image is saved as a cast member when it is a character or pet.

**✨ Rewrite (decided):** one button under the box, for both input types.
- **Idea:** "Improve my prompt". Adds hook, characters, setting, twist and genre beats; the user sees a diff and accepts or undoes it.
- **Script:** "Polish my script". Tightens it, fixes pacing to the chosen length and punches up dialogue. Again a diff with accept/undo.
- Without the button, a script is used **word for word**.

**🎙 Voice input:** a mic button in the box dictates the idea or script (speech-to-text, ElevenLabs Scribe, about $0.22 per hour, so effectively free).

---

## 3. User flow

```
 Landing box ──► Signup ──► Checkout (no free tier) ──► the idea is already in the box
                                                                │
 Home / Series / Director ──────────────────────────────────────┤
                                                                ▼
 1 INPUT    one box: Idea or Script + 3 chips  ──────────────────────────┐
                                                                         │
 2 PLAN     script + shot list + cast + music/caption picks   (no credits)│  "Quick" mode skips
            edit any line or shot, or tell the Director "make it darker"  │  this step (default
            [Render · 400 cr]                                             │  for 15–30s presets)
                                                                ◄────────┘
 3 RENDER   live progress; shots appear one by one; credits held, refunded on failure
                                                                │
 4 RESULT   ▶ video   [Download] [Post now] [Schedule]
            quick fixes: tap a shot → "regenerate / change line / new model"
            [Open in editor]  [Next episode]  [Make it a series]
                                                                │
 5 SERIES   cast + bible saved → next episode starts with the box pre-filled
            release cadence → auto-post
```

### 3.1 Two speeds
- **Quick** (default for presets and ≤30s ideas): input → render. You still see the credit estimate and confirm.
- **Review plan** (default for scripts, series episodes, 60s+, long-form): input → plan → render.
- A toggle next to [Make] lets the user switch between them.

### 3.2 Paying vs not paying (no free tier)
- **Logged out:** the landing box stores the idea → signup → pricing → after checkout, the plan is generated straight away from the stored idea. The person's own idea carries them through the paywall.
- **Logged in, not paying:** the full UI is visible (Home, presets, a demo series, watch pages). Pressing [Make] opens the pricing modal with their idea kept.

### 3.3 Edit after, not before
| What the user wants | Where |
|---|---|
| Different line or dialogue | Plan (before render) or tap the shot → "change line" (re-voice/re-render that shot only) |
| A shot looks wrong | Tap the shot → regenerate / new prompt / different model |
| Music, captions, pacing | Result page → quick settings, or the editor |
| Big changes ("make it a horror version") | Director → new plan, cost shown |

---

## 4. Screens (what the app becomes)

| Screen | Contents |
|---|---|
| **Landing** | Hero box ("Make AI series people binge"), autoplaying preset outputs, 3-step "how it works", series wall (watch pages), model strip (Seedance, Kling, Veo, Pruna…), "Works in Claude/ChatGPT", pricing, FAQ |
| **Home** | Box + Director, trending presets shelf, Your series (next episode due), recent videos, this week's schedule |
| **Presets** | Grid of presets with real outputs; click → box pre-filled |
| **Plan** | Script, shot cards (keyframe + line), cast, music/caption choices, credit total, [Render] |
| **Render / Result** | Progress → video + quick fixes + post/schedule + Next episode / Make it a series |
| **Series** | Episodes list; tabs Story · Cast · Plan · Edit · Publish |
| **Editor** | Shot timeline (reorder, trim, regenerate, re-voice), captions, music, export |
| **Library** | All videos and cast members |
| **Schedule** | Calendar of posts and episode releases |
| **Settings** | Account, billing, connected socials, **MCP connect**, API (Studio plan) |
| **Classic** | Old modes, unchanged, until removed |

**Navigation:** `Home · Presets · Series · Library · Schedule · (Classic) · ⚡ credits · Director ✦`. On mobile, the same items go in a tab bar.

---

## 5. How much Remotion

There are two jobs. **AI models make the pixels; Remotion assembles them.**

| Job | Who does it |
|---|---|
| Making each shot (picture, motion, native dialogue audio) | Video models through the provider layer |
| Voice lock / narration, speech-to-text for captions | ElevenLabs |
| **Stitching shots** in order, with trims and transitions | **Remotion** |
| **Audio mix:** clip audio + narration + music, ducking, loudness | **Remotion** (+ the existing audio-mastering step) |
| **Captions** (captions v2 styles) | **Remotion** |
| **Cards:** title, trailer cards, chapter titles, recap, end card | **Remotion** |
| **Export:** 9:16 and 16:9, long-form chunked render | **Remotion Lambda** |
| **Editor preview** (exactly what will be rendered) | **`@remotion/player`**, the same composition |
| Ken Burns stills, per-scene image animation (today's faceless) | Remotion, **Classic only**, retired with Classic |

**Recommendation:**
- One new composition, `StudioEpisode`, that reads the episode's edit list (EDL JSON) and does only stitching, mixing, captions, cards and export.
- The same composition powers the editor preview, so what users see is what they get.
- Today's `MainVideo`/`Scene` stays for Classic.
- **Cost:** about $0.12 per output minute plus a $0.01 license allowance per render (`RENDER_ALLOWANCE`), small next to video model costs.
- **Possible later speed-up:** a pure ffmpeg concat path for "no captions, no cards" exports. Not needed at launch.

**Share of the product:** Remotion is about 20% of the code. It does 100% of final assembly and powers the editor preview.

---

## 6. Tech stack

| Layer | Today | Studio | Why |
|---|---|---|---|
| Web app | Next.js 16 on Cloudflare (OpenNext), React 19 | **Keep** | works; deploy pipeline exists |
| UI | Tailwind v4, Radix, lucide **and** phosphor icons | Keep Tailwind + Radix; **new design tokens**; pick **one** icon set | full revamp, cleaner system |
| Auth + DB | Supabase (free/Nano, Seoul) | **Keep Supabase; upgrade to Pro and move to a US region before launch** | 21 tables, RLS and plpgsql billing; a Cloudflare move was rejected earlier; the DB froze in October |
| Jobs | Cloudflare Workflows + video-executor Worker + capacity DO; Inngest fallback | **CF Workflows for Studio** (episode = workflow, shot = step); Inngest kept only for Classic, dropped with it | one orchestration system, not two |
| Video models | Replicate + Pruna; Seedance/Kling via Replicate | **Provider layer**: Replicate, fal, Atlas, Pruna direct; Google (Veo) later; catalog + credit formula | many models, fallback routes, cheapest good route |
| LLM (script, plan, agent) | OpenAI (`gpt-6-luna`) via `openai` SDK | Keep, behind a small `lib/llm` interface | swap or AB-test models later without rewrites |
| Voice | ElevenLabs (TTS, STT, music) | Keep: voice lock, narration, captions STT; native model audio for dialogue | already integrated |
| Assembly | Remotion 4 on AWS Lambda | Keep, with the new `StudioEpisode` composition | §5 |
| Editor | — | `@remotion/player` + custom timeline (`dnd-kit` for drag) | same composition as the render |
| Director agent | — | Cloudflare **Agents SDK** (one Durable Object per user chat: state, streaming, tool calls) | already on Cloudflare; stateful chat without new infra |
| MCP | — | Cloudflare `McpAgent` + OAuth provider, Supabase login | same tool registry as the agent |
| Shared tools | — | `lib/studio/tools.ts`: **one tool registry** used by server actions, Director and MCP | one place for credit checks and rules |
| Storage | Cloudflare R2 | Keep | — |
| Payments | Dodo | Keep; new products $39/$79/$149/$299; current subscribers marked legacy | — |
| Social posting | social-scheduler Worker (5 platforms) | Keep, plus episode release cadence | — |
| Analytics | PostHog | Keep; new Studio events (preset_run, plan_viewed, render, series_created, episode_n) | KPIs in the pivot guide |

### 6.1 Code layout (new code beside the old)
```
app/(studio)/            new routes: home, presets, series/[id], plan/[id], editor/[id], schedule
lib/studio/              projects, episodes, shots, bible, cast, presets (data), tools.ts (registry)
lib/providers/           model catalog, adapters (replicate, fal, atlas, pruna), credit formula, fallback
lib/llm/                 one interface for script/plan/agent calls
remotion/studio/         StudioEpisode composition (EDL-driven)
workers/studio-agent.ts  Director agent (Agents SDK)  ·  workers/studio-mcp.ts  MCP server
```
- Old `app/dashboard/create/*`, `lib/ai-film`, `remotion/MainVideo` stay for Classic, and the Studio engines reuse AI Film v3 planning and shot code.
- Everything new sits behind `STUDIO_ENABLED`.

---

## 7. Modes → engines

| Old mode | In Studio |
|---|---|
| AI Film (v3) | **Core engine** for every story format and series episode |
| AI Clip | Engine for 15s single-shot presets |
| Faceless (moving/stock) | "Narrated story" format runs on the AI Film engine; old faceless stays in Classic, then is removed |
| UGC, 3D Character, Gameplay, Fake text | Classic only, removed later (UGC can come back as a "Story ad" format) |

---

## 8. Build order impact
This doc adds detail to R0–R3 in `studio-pivot-guide.md`:
- **R0:** design system plus these screens: landing box, Home, Plan, Result, Series, Editor, pricing modal.
- **R1:** `lib/studio`, `lib/providers`, `lib/llm`, tool registry, `StudioEpisode` composition, shell.
- **R2:** presets as box templates; Quick mode.
- **R3:** Plan screen (Review mode), series, cast, bible, release cadence.

---

## 9. Decisions (2026-12-03)
1. Attachments: **yes**.
2. Quick vs Review defaults: **as proposed**.
3. Scripts word for word: **yes**, plus a ✨ Rewrite button for both prompt and script.
4. Icon set: decided later. Phosphor is the likely pick.
5. Payments: **stay on Dodo for now** (§13).

---

## 10. Voices: custom voices and "direct from voice"

**Every cast member has a voice.** There are 4 ways to get one:

| Source | How | Provider |
|---|---|---|
| **Library** | pick from curated voices (preview on hover) | ElevenLabs voices |
| **Design** | describe it: "old gravelly pirate, slow, warm" → 3 options | ElevenLabs Voice Design (text → voice) |
| **Clone** | upload or record 1–2 minutes of **your own** voice; consent checkbox | ElevenLabs Instant Voice Clone |
| **Perform** | record the lines yourself → converted into the character's voice, keeping your timing and emotion | ElevenLabs speech-to-speech (Voice Changer) |

**Two ways to put a voice on screen.** Both need testing before we pick a default per shot type.
- **A. Dub after** (dialogue shots):
  - The video model generates the clip with native audio, so the lips already match.
  - We isolate the dialogue (ElevenLabs audio isolation) and convert it to the cast voice with speech-to-speech.
  - Remotion mixes it back with the clip's sound effects.
  - Timing is kept, so lip-sync survives.
- **B. Audio first** (narration and talking-to-camera shots):
  - ElevenLabs TTS (or the user's recording) makes the line first.
  - An audio-driven lip-sync / avatar model renders the shot (the Pruna avatar family today; Kling lip-sync etc. through the provider layer).

**Narration** (What If…, History) is TTS in the locked voice, as today. Remotion mixes it.

**Limits:**
- Cloned and designed voices use voice slots on our ElevenLabs account. Cap them per plan: Starter 1 / Creator 3 / Pro 10 / Studio 30 custom voices, and clean up deleted ones.
- Clone only your own voice: consent checkbox plus a stored attestation. Never real public figures.
- Credits: TTS and speech-to-speech are charged per character or per minute through the same credit formula. Check ElevenLabs' current speech-to-speech price before setting it.

---

## 11. MCP: which apps it works in

- **One remote MCP server** (Streamable HTTP + OAuth 2.1, on a Cloudflare Worker) works in any client that supports remote MCP:

| Client | How the user adds it | Notes |
|---|---|---|
| **Claude** (claude.ai, Desktop, mobile, Claude Code) | Settings → Connectors → add URL; or via the **Connectors Directory** once approved | Directory submission is through Claude's admin portal: HTTPS, Streamable HTTP, OAuth, and safety annotations on every tool (read-only / destructive hints). Reviewed, not automatic |
| **ChatGPT** | Connectors / apps (developer mode first; app directory later) | Check OpenAI's current submission rules when we get there |
| **OpenAI Codex** (CLI / IDE) | MCP server entry in Codex config | Same server |
| **Cursor, VS Code / Copilot, Windsurf, Zed, Gemini CLI** | MCP config (URL) | Same server |
| Clients without OAuth | API key in a header (key from Settings → API) | Same tools, same limits |

- **Tool rules:** spending tools need `max_credits` and an idempotency key, and are marked destructive. Read tools are marked read-only.
- **Results:** tools return the video link and watch page. Later: an in-chat video player via MCP Apps UI, where clients support it.
- **Local testing:** MCP Inspector against `wrangler dev`.

---

## 12. Database: stay on Supabase or move to Cloudflare

| Option | What it means | Effort | Monthly cost | Risk |
|---|---|---|---|---|
| **A. Supabase Pro, US region** (+ Cloudflare Hyperdrive in front) | Same code; fixes the October freeze and Seoul latency | ~1–2 days (new US project + data move, owner runs it) | ~$25+ | low |
| **B. Full Cloudflare** (D1 + Better Auth + Drizzle; credit ledger in a Durable Object per user) | Rewrite 38 plpgsql functions (credits, billing, locks) in TS, replace 27 RLS policies with app-layer checks, ~200 queries, ~60 auth calls; migrate users (password hashes, Google re-link), social tokens, Dodo webhooks | **~3–5 weeks** | ~$5–15 | **high**: billing and credits are the riskiest code |
| **C. Hybrid** (Neon/PlanetScale Postgres via Hyperdrive + Better Auth) | Keeps SQL and functions; swaps auth and hosting | ~2–3 weeks | ~$20–40 | medium |

**Owner decision (2026-12-03): B, full Cloudflare.**
- The move runs as its own phase track **M** (M0–M4), finished **before R1**, so Studio is built on D1 from day one.
- R0 (design) runs in parallel because it doesn't touch the DB.
- All data access goes through `lib/db` (Drizzle on D1). No database calls in components.

**M track (detailed plan written in M0 before any code):**
- **M0, Inventory and plan:**
  - List every table, plpgsql function, RLS policy, trigger, Supabase query and auth call, and decide port / rewrite / drop for each.
  - Decide whether Classic modes are **ported or retired at cutover**. Retiring them cuts much of the ~200 queries.
- **M1, Schema:** D1 schema in Drizzle + migrations (`wrangler d1 migrations`), `lib/db` repositories, local D1 via Miniflare.
- **M2, Auth:**
  - Better Auth on Workers + D1: email/password plus Google.
  - A custom password verifier accepts the existing Supabase bcrypt hashes, so users keep their passwords.
  - Google users re-link by verified email.
  - Session cookies replace `@supabase/ssr`, and the middleware is rewritten.
- **M3, Credits and billing:**
  - The 38 functions are rewritten in TS. The credit ledger lives in a Durable Object per user, for atomic hold/charge/refund.
  - Dodo webhooks, top-ups, affiliate and referral move over.
  - Property tests compare old and new ledger results.
- **M4, Data move and cutover:**
  - Export from Supabase, transform and import to D1 on a dry run in dev first.
  - Short write-freeze window, switch, verify balances and subscriptions.
  - Supabase stays read-only for 30 days as a rollback.
- **Risk controls:**
  - Billing logic is tested before cutover.
  - No live charges move until balances match 1:1.
  - The owner runs every prod command.

---

## 13. Payments: Dodo vs alternatives

Headline rates are from third-party 2026 comparisons; check each provider's pricing page before switching.

| Provider | Type | Headline fee | Notes |
|---|---|---|---|
| **Dodo** (current) | Merchant of record (handles sales tax/VAT) | ~4% + $0.40 (US domestic); international surcharge extra | already integrated; payouts to India supported |
| Creem | MoR | ~3.9% + $0.40 | marginally cheaper, mainly with non-US buyers |
| Polar (Pro) | MoR | $20/mo + ~3.8% + $0.40 | cheaper only at volume |
| Paddle / Lemon Squeezy | MoR | ~5% + $0.50 | pricier |
| Stripe direct | **Not** MoR | ~2.9% + $0.30 + Billing/Tax/intl add-ons (often ~4–5% all-in for global) | needs a US entity for an India-based founder (e.g. Stripe Atlas); you handle sales tax yourself |

**Stripe from India (checked 2026-12-03):**
- **Stripe India:**
  - New Indian accounts have been **invite-only since May 2024**.
  - Individuals can't take international payments. You need a proprietorship, LLP or company, an IEC, a single purpose code, KYC documents, and INR payouts.
  - It's **not a merchant of record**, so EU/UK VAT and US sales tax become your job.
  - After currency conversion it is not cheaper than Dodo.
- **Stripe US through Stripe Atlas:**
  - Stripe's own Indian-founder guide uses a US C corp owned by an Indian LLP. That brings ODI filings through the bank, annual reports, US corporate returns and Delaware franchise tax.
  - That's roughly **$2–5k a year** in setup and compliance, plus doing sales tax and VAT yourself.
  - At $39–299 plans the saving over Dodo is roughly $0.2–0.5 per payment. It only breaks even at tens of thousands of dollars in MRR, or when raising US funding (which needs a US C corp anyway).
- **Other Indian rails** (Razorpay International, Cashfree, PayPal): need an Indian entity and GST/export compliance, aren't merchants of record, and cost about the same or more after conversion.

**Verdict:**
- Stay on Dodo. For mostly-US buyers, it's among the cheapest merchant-of-record options.
- Switching saves at most about 0.1–1% and costs a billing rewrite plus re-subscribing customers.
- Revisit Stripe through a US LLC only at roughly $20k+ MRR.
- Keep billing behind `lib/billing` interfaces so a provider swap stays possible.

---

## 14. Environments: local dev, preview, prod

| | Local dev | Preview / staging | Prod |
|---|---|---|---|
| Web | `npm run dev` | Cloudflare preview deploy per branch | Cloudflare git build on merge to `main` |
| Workers (executor, workflow, agent, MCP, schedulers) | `wrangler dev` (Miniflare: local DO, R2, queues) | `wrangler versions upload` / preview env | `wrangler deploy` in the documented order |
| DB / auth | Supabase **dev project** (local `supabase start` is possible later; migration history is stale today) | Supabase dev project | Supabase prod (Pro, US) |
| Video / image / voice providers | **`PROVIDER_MODE=mock`**: fixture clips and audio, **$0** | real providers with `PROVIDER_MAX_USD_PER_DAY` cap | real |
| LLM | real, cheap model, or recorded fixtures | real | real |
| Remotion | Remotion Studio + local render | Lambda (dev site) | Lambda (prod site) |
| Payments | Dodo **test mode** | Dodo test mode | Dodo live |
| MCP | MCP Inspector → local worker | Claude/Codex pointed at the preview URL | public URL, directory listing |
| Seed | `scripts/studio-seed` → demo user, credits, a demo series | same | — |

**Rules:**
- `.dev.vars.example` per worker and `.env.example` for the app list every variable with no values. The owner fills in the real ones (Claude never reads env files).
- Migrations go dev → prod through the SQL editor, **before** merging.
- `docs/studio/environments.md` will hold the full matrix and the deploy order (written in R1).

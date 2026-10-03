# CreatVid Redesign Plan (v2, "premium SaaS")

Branch: `ui-redesign` · Created: 2026-10-03 · Spec: [`DESIGN.md`](../../DESIGN.md) · Visual reference: [`design-system.html`](./design-system.html)

**Goal:** keep the brand (obsidian + gold, CreatVid logo, Space Grotesk / Hanken Grotesk / JetBrains Mono) and raise
the craft to the level of Linear / Vercel / Raycast: one grid, one component vocabulary, every state designed,
every page aligned to the same edges. No new colors except semantic status colors.

**Rule for this project:** no page gets restyled until Phase 0 (tokens + primitives + page template) is merged.
Restyling pages on top of today's ad-hoc classes would just create a second inconsistent layer.

---

## 1. Audit: what's wrong today (measured, not guessed)

| # | Finding | Evidence | Severity |
|---|---|---|---|
| A1 | **No shared UI primitives.** Every page hand-rolls buttons, inputs, badges, dialogs. Primary button is re-declared with different heights (`h-10` vs `h-11`) and padding (`px-4` vs `px-[18px]`). | No `components/ui/`; `create/ui.tsx` only has form-section helpers | P0 |
| A2 | **21 different border radii** in use, including `rounded-[5px] [7px] [9px] [10px] [11px] [13px] [14px] [15px] [16px] [18px] [20px] [22px]`. | grep over `app/**/*.tsx` | P1 |
| A3 | **Radius tokens are inverted.** `@theme` maps `rounded-xl` to 22px, but `rounded-2xl` falls back to Tailwind's 16px, so "xl" renders bigger than "2xl". 56 + 23 usages are affected. | `app/globals.css` `@theme inline` | P1 |
| A4 | **22 arbitrary font sizes**, many below readable size: `8px, 8.5px, 9px, 9.5px, 10px, 10.5px, 11.5px, 12.5px, 13.5px, 14.5px, 15.5px`… | 300+ `text-[Npx]` usages | P1 |
| A5 | **Page titles aren't consistent:** Home `22px bold display`, Library `1.65rem`, Schedule `26px`, Billing/Account `text-2xl semibold` body font. | each `page.tsx` | P1 |
| A6 | **Hard-coded hex colors** (84 hits outside tokens) and Tailwind palette colors (`rose-*`, `emerald-*` …, 26 hits) for status. | `VideoHistoryCard` 29, `LandingFeatures` 20, `SchedulePostDashboard` 18 | P2 |
| A7 | **Giant components:** `FacelessVideoForm` 2,275 lines, `AvatarVideoForm` 1,480, `SchedulePostDashboard` 1,107, `DashboardShell` 833. Hard to keep consistent. | `wc -l` | P2 |
| A8 | **No `not-found`, `error`, `global-error`, or `loading` routes.** Users see Next defaults on failure and blank screens while server data loads. | `find app -name …` | P1 |
| A9 | **Unverifiable stats on landing:** "40M+ videos generated · 190+ countries · 4.9/5 creator rating" (`LandingShowcase.tsx`). Fake social proof undermines premium trust and is a legal risk. | `LandingStatsBand` | P0 |
| A10 | **IA overlap:** Home, History, and Library all list recent videos; Library adds stat tiles. Users can't tell the difference. | nav groups in `DashboardShell` | P1 |
| A11 | DESIGN.md was stale (listed Plus Jakarta Sans and gold borders; code uses Space/Hanken Grotesk and neutral borders). | Fixed in this PR | done |
| A12 | One broken-image detector hit in `VideoHistoryCard.tsx`; 3 font-family values outside the spec in `globals.css`. | impeccable detector | P2 |

**What's already good and must be kept:** token layer in `globals.css`, contrast tuned (tertiary text 5.1:1 on cards),
`:focus-visible` gold ring baseline, reduced-motion fallbacks on every `cv-animate-*`, skip link on landing, Radix
already installed, mode gradients and channel colors already chosen.

---

## 2. Information architecture (target)

```
Public                         Dashboard (sidebar)
/                Landing       Home              /dashboard
/pricing  (anchor #pricing)    Create            /dashboard/create/{faceless|avatar|talking-character|gameplay}
/privacy /terms /data-deletion Projects          /dashboard/history     (rename label "Projects", keep URL)
/auth/verify                   Schedule          /dashboard/schedule-post
login = popup (+ /?redirect=)  ─────────────
404 / error pages (new)        Billing & credits /dashboard/billing
                               Settings          /dashboard/account     (rename label "Settings")
```

- **Library** (`/dashboard/library`) is folded into **Projects** (stat summary row + filters) and Home (recent strip).
  Keep the route as a redirect to `/dashboard/history` so old links work. *Decision needed: see §7.*
- Sidebar groups drop from 5 headed groups (one item each) to: primary list (Home, Create, Projects, Schedule),
  divider, account list (Billing, Settings). Group headings removed; they added noise for 1-item groups.
- Topbar: page context left (breadcrumb for create: `Create / Faceless`), CreditPill + "New video" primary + account avatar right.

---

## 3. Page tracker

Status legend: ⬜ not started · 🟨 in progress · ✅ done (meets the Definition of Done in §5)

### Phase 0 · Foundations (blocks everything) — done 2026-10-03

Shipped: tokens v2 in `globals.css` (radius scale fixed and existing radii codemodded to tokens, product type scale
`text-caption…text-stat`, semantic + channel + mode tokens, `z-*` scale, `duration-*`/`ease-cv`, `max-w-page|workspace|form`),
primitives in `app/components/ui/`, page layout in `app/components/ui/layout/Page.tsx`, domain pieces in
`app/dashboard/components/shared/`, system routes, and `npm run lint:design` (report mode).
Baseline at end of Phase 0: **452 violations** in existing pages (122 sub-12px text, 115 arbitrary sizes, 145 hex, 58 palette, 12 z-index), 0 in new code.

| ID | Item | Files | Work | Status |
|---|---|---|---|---|
| F1 | Tokens v2 | `app/globals.css` | Fix radius scale (xs6 sm8 md10 lg14 xl20 2xl28), add product type scale utilities, semantic colors, `--cv-mode-*`, text-disabled, z-index scale, motion tokens, modal backdrop. Remove unused font weights from the Google Fonts import. | ✅ |
| F2 | UI primitives | `app/components/ui/*` (new) | Button, IconButton, Input, Textarea, Select, Field, SegmentedControl, OptionCard, Card, Badge/StatusPill, Tabs, Dialog (Radix), DropdownMenu, Toast, Tooltip, Skeleton, EmptyState, Avatar, Kbd | ✅ |
| F3 | Layout primitives | `app/components/ui/layout/*` | `PageContainer` (max width + gutters), `PageHeader`, `Section`, `Toolbar`, `SplitWorkspace` (form + sticky preview) | ✅ |
| F4 | Domain primitives | `app/dashboard/components/shared/*` | `PipelineSteps`, `VideoTile`, `CreditPill`, `ModeCard`, `ChannelDot` | ✅ (ModeCard moves to D2, it depends on Home sample clips) |
| F5 | Guardrail script | `scripts/check-design-tokens.mjs` + npm `lint:design` | Fails on `text-[Npx]`, `rounded-[Npx]`, hex literals, `rose-|emerald-|red-` palette classes in `app/dashboard/**` and `app/components/**` (allowlist for mode/channel token files) | ✅ |
| F6 | System routes | `app/not-found.tsx`, `app/error.tsx`, `app/global-error.tsx`, `app/dashboard/loading.tsx`, `app/dashboard/error.tsx` | Branded 404/500 + dashboard skeleton | ✅ |

### Phase 1 · Shell and core dashboard — built 2026-10-03

Shipped: shell split into `components/shell/{nav,Sidebar,Topbar,AccountMenu}`; Radix drawer on mobile; breadcrumb top bar
with CreditPill + New video (hidden on create routes); `--cv-gutter` shared by top bar and PageContainer. Home rebuilt
(ModeGrid, live In-progress with PipelineSteps, Recent projects → `?play=`). Projects = new `ProjectsView` (search, status
counts, format filter, sort, playback dialog, row menu with Download / Schedule / Retry / Delete wired to the existing
server actions, confirm dialogs, toasts). Library redirects. Removed `HistoryGrid`, `VideoHistoryCard`, `LibraryHome`,
`CreateModeGrid`.

| ID | Page / surface | Route / file | Today | Target | Pri | Status |
|---|---|---|---|---|---|---|
| D1 | **Dashboard shell** | `DashboardShell.tsx` (833 lines) | 5 nav groups, mixed sizes (`12.5px`, `11px`), custom account menu | Split into `Sidebar`, `Topbar`, `AccountMenu` (Radix dropdown), `MobileNav` (drawer). 240/64px sidebar, 56px topbar, CreditPill + New video in topbar. Collapsed state persists. | P0 | 🟨 built, needs signed-in visual check |
| D2 | **Home** | `/dashboard` · `page.tsx` | Welcome header + mode cards + recent strip, ad-hoc sizes, 8.5px chips | PageHeader ("Good evening, {name}") + 4 ModeCards (9:16, gradients from tokens) + "In progress" row with PipelineSteps (only if jobs running) + Recent projects (6 VideoTiles + "View all"). Empty state for new users = guided first video. | P0 | 🟨 built, needs signed-in visual check |
| D3 | **Projects** (was History + Library) | `/dashboard/history` · `HistoryGrid`, `VideoHistoryCard` | Two pages with overlapping content, 29 hex colors in card | Toolbar (search, mode filter, status filter, sort) + responsive VideoTile grid `auto-fill minmax(180px,1fr)`. Row actions in DropdownMenu (Download, Schedule, Duplicate, Delete with confirm). Skeleton + empty + no-results states. | P0 | 🟨 built, needs signed-in visual check |
| D4 | Library redirect | `/dashboard/library` | Separate page | `redirect('/dashboard/history')`; delete `LibraryHome.tsx` after D3 ships | P1 | 🟨 built, needs signed-in visual check |

### Phase 2 · Create flows (the money path) — restyled 2026-10-03

**Scope rule from here on: UI only.** No changes to state, handlers, validation, server actions, credit logic,
or interaction model (modals stay modals). Verified by diffing each form: outside class strings, the only changes are
one import and lint-ignore comments on caption color constants.

Known issue found (not fixed, functional): `FacelessVideoForm` sets `generateMessage` (including server errors from
Generate) but never renders it, so on Faceless/Gameplay a failed Generate shows no message. Avatar passes its hint to
`GenerateBar`. One-line fix (`hint={generateMessage}`) when you approve a functional change.

| ID | Page | Route / file | Today | Target | Pri | Status |
|---|---|---|---|---|---|---|
| C1 | **Create · Faceless** | `/dashboard/create/faceless` · `FacelessVideoForm` (2,275), `VideoPreviewPanel`, `PickerModal`, `GenerateBar` | One giant form, pickers in modals | `SplitWorkspace`: left = form in clear sections (Topic → Style → Voice → Music → Captions → Format), each a `FormSection` file; right = sticky 9:16 live preview + cost estimate + Generate. Voice/music pickers become inline OptionCard lists with preview play (modal only on mobile). After submit: preview panel becomes PipelineSteps with live status. | P0 | 🟨 restyled in place (UI-only rule). File split + inline pickers deferred: they would move logic |
| C2 | Create · Avatar / Talking Character | `/dashboard/create/avatar`, `/talking-character` · `AvatarVideoForm` (1,480) | Separate long form | Same `SplitWorkspace` and section components as C1; share Voice, Captions, Format sections. | P1 | 🟨 restyled in place |
| C3 | Create · Gameplay | `/dashboard/create/gameplay` · `GameplayVideoForm` | Separate styling | Same template; clip picker as OptionCard grid. | P1 | 🟨 restyled (shares the Faceless form) |
| C4 | Mode switcher | `CreateVideoTabs.tsx` | Custom tabs | Underline Tabs in the topbar breadcrumb area, or a compact mode select on mobile. | P1 | 🟨 restyled |
| C5 | Credit estimate + upgrade | `CreditEstimateCard`, `BillingAccessBoundary`, upgrade popup | Separate card styles | Inline estimate row above Generate ("Uses 12 credits · 188 left"). Not-enough-credits = inline warning Alert + "Get credits" button; Dialog only if user clicks it. | P1 | 🟨 GenerateBar restyled; credit flow untouched. `CreditEstimateCard` is unused |
| C6 | Generation status | `GenerationPanel.tsx`, toasts | Ad-hoc panel | `PipelineSteps` + success toast with "Open project" action; failure = danger Alert with retry. | P0 | 🟨 covered by Projects/Home PipelineSteps (Phase 1); submit flow untouched |

### Phase 3 · Distribution and account — restyled 2026-10-03 (UI-only)

Schedule, Billing (+ upgrade confirmation, access banner, toast) and Settings restyled. `npm run test:billing` passes.
Copy-only edits: "Schedule Post" → "Schedule post", fixed the truncated Schedule description, plan ribbons in sentence
case ("Current plan", "Most popular"), removed the "BILLING" eyebrow, Profile page titled "Settings".

| ID | Page | Route / file | Today | Target | Pri | Status |
|---|---|---|---|---|---|---|
| S1 | **Schedule** | `/dashboard/schedule-post` · `SchedulePostDashboard` (1,107) | Calendar + history + modal composer, rose-* errors | Split into `Calendar`, `UpcomingList`, `PublishHistory`, `ComposerPanel`. Composer opens as a right-side panel (sheet), not a centered modal. Channel connect state as a clear banner when no channel is connected. | P1 | 🟨 restyled in place (composer stays a modal; split deferred) |
| B1 | **Billing & credits** | `/dashboard/billing` · `BillingView`, `PaymentButton` | Pricing cards with 9.5px mono ribbons | Current plan card (plan, renewal date, manage button) + credit balance with usage history table + plan comparison with Monthly/Yearly SegmentedControl. Recommended plan uses gold-muted border, not a floating ribbon. | P1 | 🟨 restyled; billing tests pass |
| A1 | **Settings** (was Profile) | `/dashboard/account` | 2 cards, uppercase labels | Tabs: Profile · Connected accounts (YouTube etc.) · Notifications (later) · Danger zone (delete account → links to data deletion). `max-w 720` form layout. | P2 | 🟨 restyled as Settings › Profile (new tabs need functional work) |

### Phase 4 · Public surfaces — restyled 2026-10-03 (UI-only)

Verified with headless screenshots at 1440px and 390px (landing) and 1280px (privacy). Guardrail now supports a
file-level waiver (`design-tokens-ignore-file`) used only by `thumbnails.ts`, the illustration palette.
App-wide token violations: **452 → 3** (all in the unused `CreditEstimateCard`).

Open content questions: the hero badge "New · AI Clips…" and the Product video / AI Clips feature cards describe modes
that don't exist in the app; showcase tiles show view counts ("2.4M") on mock videos.

| ID | Page / section | File | Target | Pri | Status |
|---|---|---|---|---|---|
| L1 | Header | `LandingHeader` | 64px, sticky with backdrop only after scroll, nav: Features · How it works · Pricing · FAQ, Login (ghost) + Start free (primary). Mobile drawer. | P1 | 🟨 restyled |
| L2 | Hero + product shot | `LandingHero` | Merge hero and `LandingProductShot` into one fold: headline ≤ 2 lines, one sentence, one primary CTA + secondary "See examples", real dashboard screenshot or a live 9:16 output beside it. | P0 | 🟨 restyled; mock now mirrors real create tabs |
| L3 | Output showcase | `LandingMarqueeSection`, `LandingMarquee` | Keep the marquee of real outputs (it's the proof). Pause on hover/focus (already), add mode label on each tile. | P2 | 🟨 restyled |
| L4 | **Stats band** | `LandingShowcase › LandingStatsBand` | **Remove** until numbers are real. Replace with testimonial quotes or nothing. | P0 | ✅ removed from page (component kept) |
| L5 | Logo strip | `LandingLogoStrip` | Keep only if these are platforms you publish to ("Publish to YouTube, TikTok, Instagram"), not implied customers. | P1 | ✅ removed from page: "Trusted by 40,000+" + names incl. a real company |
| L6 | Modes / features | `LandingFeatures` (20 hex literals) | 4 modes as an asymmetric layout (Faceless large, the rest smaller), gradients from tokens, each with a real sample clip. Avoid 4 identical icon cards. | P1 | 🟨 restyled; mode gradients on tokens. ⚠ Product video + AI Clips cards advertise modes not in the app |
| L7 | How it works | `LandingHowItWorks` | Real 3-step sequence (numbers allowed here): Topic → Customize → Publish, each with a UI crop. | P2 | 🟨 restyled |
| L8 | Use cases | `LandingUseCases` | Tighten to 3 creator types with sample outputs. | P2 | 🟨 restyled |
| L9 | Pricing | `LandingPricing` | Shares plan data + PlanCard component with Billing (B1). One source of truth for prices. | P1 | 🟨 restyled; plain-language copy; only featured plan uses gold button |
| L10 | FAQ / CTA / Footer | `LandingFAQ`, `LandingCTA`, `LandingFooter` | Accessible accordion (button + aria-expanded), final CTA single line + button, footer 4 columns → 2 on mobile. | P2 | 🟨 restyled |
| P1 | Legal pages | `/privacy`, `/terms`, `/data-deletion` · `LegalPage` | Prose layout 68ch, sticky table of contents on desktop, last-updated date, same header/footer as landing. | P2 | ✅ restyled (68ch column, verified by screenshot) |
| P3 | 404 for logged-out users | `middleware.ts` / `lib/supabase/middleware.ts` | Unknown URLs currently redirect logged-out visitors to `/`; only signed-in users see the branded 404. Decide whether unknown public paths should 404. | P2 | ⬜ |
| P2 | Auth | `LoginPopup`, `/auth/verify` | Login dialog uses Dialog primitive: Google button, divider, email magic link, clear sent/error states. Verify page = centered card with resend + "wrong email?" | P1 | 🟨 popup + verify restyled; `/login` page not built (functional) |

### Phase 5 · QA and polish — 2026-10-03

**Lighthouse (production build, mobile, landing):** Performance 67 → 84–86 · Accessibility 100 · Best practices 100 · SEO 91.

**Fixed in this phase:** Google Fonts moved from a render-blocking CSS `@import` to `next/font` (self-hosted, preloaded,
variable fonts); `.open-next/**` added to ESLint ignores (bare `eslint` was crashing with out-of-memory); `npm run lint`
now also runs `lint:design:strict`; last 3 token violations fixed.

**Open (functional — need approval):**
1. Legacy dialogs (picker modals, Schedule composer, login popup, preview slide-overs) don't trap Tab focus and mostly
   don't restore focus on close; the Schedule composer ignores Escape. Fix: move them onto `app/components/ui/Dialog`.
2. `/robots.txt` (and any unknown path) redirects logged-out visitors to `/`, so crawlers get HTML. Needs a middleware
   allowlist for `robots.txt`/`sitemap.xml` + an `app/robots.ts`.
3. Landing sample videos are 4–12 MB each (≈9 MB loaded on first view). Asset fix: poster images + ~720p preview
   encodes in R2; then LCP should drop under 2.5s.

**Signed-in checklist (run in your browser; tick in the PR):**
- [ ] Sidebar: collapse/expand persists after reload; tooltips show when collapsed; mobile drawer opens/closes, Esc closes it
- [ ] Top bar: breadcrumb matches page; credit pill updates after a generation; "New video" hidden on Create pages
- [ ] Home: mode cards play clips; "In progress" appears while a job runs and updates; recent tile opens playback
- [ ] Projects: search, status/format filters, sort; menu → Play / Download / Schedule / Retry (failed) / Delete; toasts
- [ ] Faceless + Gameplay: all pickers open/close; Generate shows "Preparing…" then lands on Projects with highlight
- [ ] Avatar + Talking Character: same as above
- [ ] Schedule: connect state, calendar prev/next, composer pick → details → schedule; cancel a post
- [ ] Billing: interval toggle, Upgrade confirmation dialog, Manage billing
- [ ] Settings: email + credits show
- [ ] Repeat Home, Projects, Faceless at 360px and 768px widths; tab through each page with the keyboard only

| ID | Item | Status |
|---|---|---|
| Q1 | Keyboard pass: tab order, focus visible, Escape closes overlays, focus returns to trigger | 🟨 static sweep clean; legacy dialogs need focus trap (see below); signed-in pass = your checklist |
| Q2 | Screen sizes 360 / 768 / 1024 / 1440 for every route; no horizontal scroll | ✅ public pages at 360/390/768/1024/1440 (headless screenshots); dashboard = your checklist |
| Q3 | Contrast spot-check on every new component (tokens already pass AA) | ✅ token pairs verified (tertiary 5.1:1 on card; danger/success/info/warning ≥ 8:1) |
| Q4 | `npm run lint:design` clean; `npm run lint`; `npm run build` | ✅ `npm run lint` = eslint + strict token check, both 0 errors |
| Q5 | Lighthouse on `/` (LCP < 2.5s, CLS < 0.1); fonts trimmed and preloaded | ✅ fonts self-hosted via next/font: perf 67 → 84–86, FCP 3.1s → 0.9s; LCP 3.3s limited by video payload |
| Q6 | Copy pass: buttons say what they do, errors say how to fix | ✅ copy fixes landed per phase |

---

## 4. Do's and Don'ts (short version; full list in DESIGN.md §8)

**Do**
1. Use `app/components/ui/*` first. If a variant is missing, add it to the primitive, not to the page.
2. Start every dashboard page with `PageContainer` + `PageHeader`.
3. Pick sizes from the scale: type 12/13/14/16/18/20/24/30, spacing 4…96, radius xs…2xl.
4. One primary (gold) button per view.
5. Ship skeleton, empty, and error states with every list and async action.
6. Keep component files under ~400 lines; split by section.
7. Show generation progress with `PipelineSteps` wherever a job appears.
8. Check 360px and keyboard before marking a page ✅.

**Don't**
1. No `text-[Npx]`, `rounded-[Npx]`, off-grid padding, or hex literals in components.
2. No type under 12px; no half-pixel sizes; no display font in controls.
3. No gold on decoration, headings, or inactive states.
4. No Tailwind palette colors for status; use semantic tokens.
5. No nested cards, side-stripe accents, gradient text, glass panels.
6. No eyebrow labels above every section; no 01/02/03 unless it's a real sequence.
7. No invented metrics or testimonials.
8. No modal when inline or a side panel works.

---

## 5. Definition of Done (per page)

A page moves to ✅ only when all of these are true:

- [ ] Uses `PageContainer` / `PageHeader` (dashboard) or landing `Container` (public)
- [ ] Zero `text-[`, `rounded-[`, hex literals, palette colors (`lint:design` passes for its files)
- [ ] All interactive elements come from `ui/` primitives
- [ ] Loading (skeleton), empty, and error states implemented and reachable
- [ ] Works at 360, 768, 1024, 1440; touch targets ≥ 44px on mobile
- [ ] Keyboard-only usable; focus visible; overlays trap and restore focus
- [ ] One primary action; copy reviewed
- [ ] Before/after screenshots attached to the PR

---

## 6. Delivery sequence

| Step | Scope | PR |
|---|---|---|
| 1 | This plan + DESIGN.md v2 + visual reference | `docs: redesign plan and design system v2` |
| 2 | F1 tokens + F5 guardrail (report-only mode first) | `feat(ui): design tokens v2` |
| 3 | F2–F4 primitives + F6 system routes | `feat(ui): component primitives` |
| 4 | D1 shell, D2 Home | `feat(dashboard): shell and home v2` |
| 5 | D3/D4 Projects | `feat(dashboard): projects v2` |
| 6 | C1, C5, C6 Faceless create | `feat(create): faceless workspace v2` |
| 7 | C2–C4 other create modes | |
| 8 | S1, B1, A1 | |
| 9 | L1–L10, P1, P2 | |
| 10 | Q1–Q6, guardrail switched to failing mode in CI | |

Each step is mergeable on its own. Old and new pages can coexist because tokens stay backward-compatible
(existing `cv-*` utilities keep working; only the radius values change in step 2, which is a visible but safe shift).

---

## 7. Decisions (confirmed 2026-10-03)

1. **Library → Projects:** merge. `/dashboard/library` redirects to `/dashboard/history`.
2. **Stats band:** remove until the numbers are real.
3. **Login:** keep the popup; add a plain `/login` page for redirects and email links.
4. **Light theme:** no.

**Process:** each phase starts only after explicit go-ahead.

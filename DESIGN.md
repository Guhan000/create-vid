---
name: creatvid
version: 2.0
description: AI faceless-video studio. Obsidian surfaces, one gold key light, studio-tool precision.
source_of_truth: app/globals.css   # tokens below must mirror it; update both together
visual_reference: docs/redesign/design-system.html
colors:
  bg-deep: "#06060A"        # page ground, recessed wells, inputs
  bg-surface: "#0D0D12"     # sidebar, panels, sections
  bg-elevated: "#14141A"    # popovers, menus, modals, hover rows
  bg-card: "#1C1C24"        # cards and contained blocks (never nested)
  # selection: chips = solid accent + accent-ink text; cards/rows = cv-key (gradient to top rgba(229,184,58,.32) -> .14 over #15151C, white text)
  accent: "#E5B83A"         # primary action, selection, focus (= gold-bright)
  accent-hover: "#EFC24A"
  accent-pressed: "#C9A227" # (= gold)
  accent-ink: "#17130A"     # text/icons on accent fills
  accent-wash: "rgba(229,184,58,0.12)"  # running/scheduled status fills only (not selection)
  gold-muted: "rgba(201,162,39,0.38)"   # running status border, composer focus edge
  text-primary: "#F0F1F3"
  text-secondary: "#B7BBC2"
  text-tertiary: "#898E97"  # min 4.5:1 on bg-card; never go lighter-gray than this
  text-disabled: "#5B5F68"  # disabled controls only, never body copy
  border: "rgba(255,255,255,0.09)"
  border-strong: "rgba(255,255,255,0.18)"
  success: "#5FE27A"
  danger: "#FF8A84"
  warning: "#F2A65A"
  info: "#8AB4FF"
  channel-youtube: "#FF4D4D"
  channel-instagram: "#D6417F"
  channel-tiktok: "#4CC6E6"
  mode-faceless: "linear-gradient(165deg,#1b2b4d 0%,#0b1120 62%,#080a12 100%)"
  mode-avatar: "linear-gradient(165deg,#2e1c4a 0%,#160c26 62%,#0d0716 100%)"
  mode-talking-character: "linear-gradient(165deg,#123a33 0%,#0a201b 62%,#06140f 100%)"
  mode-gameplay: "linear-gradient(165deg,#3d2712 0%,#20130a 62%,#140b05 100%)"
typography:
  display: { fontFamily: "Space Grotesk", use: "landing headings, dashboard page titles, logo wordmark ONLY" }
  ui: { fontFamily: "Hanken Grotesk", use: "everything else: body, labels, buttons, inputs, section titles" }
  mono: { fontFamily: "JetBrains Mono", use: "numerals only: credits, durations, timestamps, counts, badges with codes" }
  product_scale_px: [12, 13, 14, 16, 18, 20, 24, 30]
  marketing_scale: { h1: "clamp(2.5rem, 4vw + 1rem, 4.5rem)", h2: "clamp(2rem, 2.5vw + 1rem, 3rem)", h3: "1.5rem", lead: "1.125rem" }
rounded:
  xs: "6px"    # badges, kbd, tiny chips, thumb overlays
  sm: "8px"    # menu items, small thumbs, segmented-control items
  md: "10px"   # buttons, inputs, selects (THE control radius)
  lg: "14px"   # cards, panels, video tiles
  xl: "20px"   # modals, drawers, hero media, player
  2xl: "28px"  # landing hero/product-shot shells only
  full: "9999px" # pills, avatars, status dots
spacing_px: [4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 96]
controls:
  height: { sm: "32px", md: "40px", lg: "48px" }
  touch_min: "44px"   # mobile hit area for every interactive element
layout:
  sidebar: { expanded: "240px", collapsed: "64px" }
  topbar: "56px"
  page_gutter: { mobile: "16px", tablet: "24px", desktop: "32px" }
  content_max: { default: "1200px", workspace: "1440px", form: "720px", prose: "68ch" }
  landing_container: "1200px"
  landing_section_padding: { mobile: "64px", desktop: "112px" }
z_index: { base: 0, sticky: 10, header: 20, dropdown: 30, overlay: 40, modal: 50, toast: 60, tooltip: 70 }
motion:
  duration: { fast: "120ms", base: "180ms", slow: "280ms" }
  ease_out: "cubic-bezier(0.25, 1, 0.5, 1)"   # ease-out-quart; no bounce, no elastic
  exit: "70% of enter duration"
---

# Design System: CreatVid v2

> The rendered version of this spec (swatches, type ramp, every component and state, the page template) is
> `docs/redesign/design-system.html`. The page-by-page rollout lives in `docs/redesign/REDESIGN_PLAN.md`.

## 1. North Star: "The Director's Cut"

CreatVid should feel like a film-studio tool someone paid for. The chrome is obsidian and recedes; the user's
video thumbnails and one gold key light are the only things that pull the eye. Every alignment, size, and
radius is chosen from a short list. Nothing is a one-off.

**What "premium" means here, concretely:**
1. **Fewer, stricter values.** 7 radii, 8 product type sizes, 11 spacing steps. If a value is not in this file, it's a bug.
2. **One grid, one gutter.** Every dashboard page uses the same container, the same page header, the same gutters.
3. **One component per job.** One Button, one Input, one Badge, one Dialog. Pages compose; they don't restyle.
4. **Every state designed.** Default, hover, focus, active, disabled, loading, empty, error, success.
5. **Calm motion.** 120–280 ms, ease-out-quart, state changes only in the product.

Register is split (see PRODUCT.md). **Landing** = brand register: fluid type, generous space, imagery-led.
**Dashboard** = product register: fixed rem scale, density allowed, familiarity over surprise (Linear, Vercel, Raycast are the bar).

## 2. Color

The palette is unchanged from v1. What changes is discipline.

### Grounds (tonal ladder, darkest to lightest)
`bg-deep` page → `bg-surface` sidebar/panels → `bg-elevated` popovers/menus/modals/row hover → `bg-card` cards.
Depth comes from stepping up this ladder, not from shadows. A child never uses the same step as its parent; nested
content steps **down** to `bg-deep/50`, never up to a second `bg-card`.

### Accent: The One Light Rule
`accent` (#E5B83A) appears only on: primary buttons, selected chips (solid gold), the selected-card key light (`cv-key`), the active
nav item marker, focus rings, the credits numeral, and in-progress generation. Never on decoration, icons-for-flavor, headings, or
links in body copy. Budget: under 10% of any screen.

**Selection = the key light** (v3, 2026-11; owner-picked "variant C" after five rounds of variants).
- `cv-key` utility: `linear-gradient(to top, rgba(229,184,58,.32), rgba(229,184,58,.14))` over `#15151C`
  (tokens `--cv-key-bottom/-top/-base`), white semibold text. Gold rises from below, the "one gold key light".
- Short option sets (delivery, filters, mode chips, aspect, quality, SegmentedControl): plain text inside a shared
  track (`bg surface` + `border`, radius md, 4px inset); the chosen one is **solid `accent` (#E5B83A) with
  `accent-ink` (#17130A) semibold text**, hover `accent-hover`, radius xs (owner change 2026-11-04: same gold as the
  tile check badge). Sublabels on a selected chip use `accent-ink/70`.
  Use `ChipTrack` / `ChoiceChip` (`app/components/ui/ChoiceChip.tsx`).
- Cards and rows (owner pick "A3", 2026-11-04): `selectableClasses(selected)` in `create/ui.tsx`. Quiet card with a
  hairline at rest; chosen = 2px inset brand-gold ring + `SelectedCheck`, the same recipe as image tiles, so every
  card selects the same way. `cv-key` is no longer used for selection. A play button on a chosen row turns solid gold.
- Image tiles (video type, style, genre): 2px inset brand-gold ring + gold check badge; label on the image scrim,
  no description.
- Tile galleries are **one row each** (`TileRail`, `app/dashboard/components/create/TileRail.tsx`), never a
  "Show all" grid (owner pick 2026-11-04). Fixed tile widths: video type 200px 16:9 (168 on phones), genre 120px 4:3
  (128), style 132px 3:4 (120). The row scrolls sideways with edge fades; desktop gets ‹ › arrows plus a count in the
  section header (`FormSection action`), touch just swipes. The selected tile starts in view; suggested styles lead.
- Create forms share one shape (Faceless, AI Film, AI Clip): one page scroll, form column + 320px sticky "Preview"
  rail at xl (`SampleRail`), prompt in the `Composer` with aspect / length / resolution in its toolbar, dashed
  `ComposerIdeas` under it, `PrefillNotice` for "try again / next episode". The Generate bar shows only status and
  errors, never "why it's disabled" hints.
- Option sets with several facts per option (AI Clip models) are a comparison list ("M1"): one row per option with
  columns (best for, length, resolution, live price) above a 672px container, stacked rows below it.
- AI Film ("B1"): References (list layout: thumb, role, name per row) and Sound side by side from a 672px container,
  then Style, then one "Output" row (dialogue language, quality, captions) that wraps with `auto-fit`.
  AI Clip ("C1"): Length is one row (label, slider, value); frames and references are one row of 108–112px squares.
- UGC / 3D Character / Gameplay follow the same shape: Composer toolbar (aspect, length, language), image-tile rails
  for creators (UGC), story looks (3D) and games (Gameplay, with a row of small 9:16 clip tiles under it), the quality
  toggle inline under the first section, and the four preview cards (Voice, Music, Captions, Motion) from
  `create/setting-previews.ts`. Story cast is two columns from a 576px container, with a dashed "add" slot. Free numeric ranges use the `cv-range` slider (gold fill via `--cv-range-fill`).
- All formats: a bordered button the height of the chip tray (icon-only on phones) opens the formats dialog; the
  current format gets the selected-tile recipe (gold ring + check).
- Suggestions/actions (e.g. Home idea chips) are dashed outline buttons, never styled like a choice.
- Rejected (don't reintroduce): translucent gold fills on chips (solid gold only), white fill, graphite keys, dots, gold edge + glow,
  a half-height key light.

**Pickers are side sheets** (`PickerModal`, default `variant="sheet"`): full height from the right (36rem; `wide` 48rem),
bottom sheet on phones, every control visible (filters as small selects, no hidden "More filters"), the choice and action
pinned in `PickerFooter`. `variant="dialog"` only for short confirmations (auto length).

**Setting media cards** (`SettingCard`): Voice / Music / Captions / Motion show a 16:10 preview of the current choice
(waveform + play, track art + play, caption lettering, moving transition), then label, value, one detail line.

### Text tiers
Primary for headings and values. Secondary for body and descriptions. Tertiary for metadata and captions.
Nothing lighter than tertiary carries information. `text-disabled` is for disabled controls only.

### Semantic (new in v2, replaces ad-hoc `rose-*`, `emerald-*`, `red-*` utilities)
| Role | Fg | Fill | Border | Used for |
|---|---|---|---|---|
| success | #5FE27A | 12% alpha | 28% alpha | Ready, Published, Paid |
| danger | #FF8A84 | 12% | 28% | Failed, destructive confirm, form errors |
| warning | #F2A65A | 12% | 28% | Low credits, expiring, needs attention |
| info | #8AB4FF | 12% | 28% | Neutral notices, tips |
| running | accent | accent-wash | gold-muted | Generating, Scheduled, Processing |
| idle | text-tertiary | white 4% | border | Draft, Queued |

Semantic colors appear as text + tinted fill inside a Badge, Alert, or field message. Never as large fills.

### Category colors (allowed exceptions)
- **Mode gradients** (Faceless blue, Avatar violet, Talking Character teal, Gameplay amber, AI Film crimson, AI Clip plum): only on 9:16 mode cards and
  mode thumbnails. Move them into tokens (`--cv-mode-*`); no hex literals in components.
- **Channel colors** (YouTube, Instagram, TikTok): only a 8px dot or a platform glyph. Never fills or text.
- **Avatar identity palette** (`--cv-avatar-1…5`: indigo, rose, teal, amber, violet): only as the background of a
  profile picture when the user has no photo, with a white person glyph. Picked deterministically from the email.
- **Brand glyphs** (`app/components/icons/BrandIcons.tsx`): filled gold `CoinIcon` wherever credits appear and
  `CrownIcon` for plans/upgrade.
- **Sidebar nav icons** (`app/dashboard/components/shell/nav.tsx`): Phosphor, `regular` at rest and `fill` + accent
  when active (the only filled/outline pair in the product). Import per icon (`@phosphor-icons/react/dist/csr/<Name>`).
  Every other icon stays Lucide outline.

## 3. Typography

| Token | Size / line | Weight | Font | Use |
|---|---|---|---|---|
| `text-page-title` | 24 / 32 | 600, -0.02em | Display | One per dashboard page (h1) |
| `text-section` | 18 / 26 | 600, -0.01em | UI | Section headings inside a page (h2) |
| `text-title` | 16 / 24 | 600 | UI | Card titles, dialog titles (h3) |
| `text-body` | 14 / 22 | 400 | UI | Default product text |
| `text-body-lg` | 16 / 26 | 400 | UI | Descriptions under page title, empty states |
| `text-label` | 13 / 18 | 500 | UI | Form labels, nav items, button text sm |
| `text-caption` | 12 / 16 | 500 | UI | Metadata, helper text, timestamps |
| `text-num` | any of above | 500–600 | Mono, tabular | Credits, durations, counts |
| `text-stat` | 30 / 36 | 600 | Mono | The one big number on a page (credits balance) |

Rules:
- **Minimum size is 12px.** The current 8px, 8.5px, 9px, 9.5px, 10px, 10.5px badge sizes all go to 12px (or 11px mono caps for status badges only).
- **No half pixels.** `text-[12.5px]`, `text-[13.5px]`, `text-[14.5px]`, `text-[10.5px]` are banned.
- **No arbitrary `text-[Npx]` at all** in dashboard code once Phase 0 lands. Use the scale utilities.
- Display font never appears in buttons, labels, inputs, table cells, or badges.
- Uppercase only for status badges and table column headers, 11–12px, tracking `0.06em`. Not for section eyebrows.
- `text-wrap: balance` on h1–h3; `text-wrap: pretty` on paragraphs; prose capped at 68ch.

Landing type is fluid (see frontmatter `marketing_scale`), max 72px, letter-spacing floor -0.04em.

## 4. Space, radius, and alignment

### Spacing
4px base. Steps: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 96. Tailwind equivalents: 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 24.
Banned: `px-[18px]`, `py-[3px]`, `gap-[5px]`, `p-3.5`, `py-2.5`, and other off-grid values. (`-0.5` steps only inside badges.)

Rhythm inside a page:
- Page header → first section: **32px**
- Between sections: **40px**
- Section title → its content: **16px**
- Inside cards: **20px** padding (compact list cards **16px**, feature/marketing cards **32px**)
- Between form fields: **20px**; label → control: **8px**; control → helper text: **6px**

### Radius
`xs 6 · sm 8 · md 10 · lg 14 · xl 20 · 2xl 28 · full`. Inner radius = outer radius − padding (a 14px card with
8px inset holds 6px children). **Fix in Phase 0:** today `@theme` maps `rounded-xl` to 22px while Tailwind's default
`rounded-2xl` is 16px, so "xl" renders bigger than "2xl". There are 21 different radii in use (`rounded-[9px]`,
`[11px]`, `[13px]`, `[15px]`...). All collapse to the 7 tokens above.

### Alignment rules
1. **One left edge.** Page title, section titles, card grids, and tables start on the same x. No component adds its own outer margin.
2. **Header rows align on center** (title block left, actions right, `items-center`), with actions wrapping under the title below 640px.
3. **Grids fill.** Pick column counts the item count fills; use `repeat(auto-fill, minmax(…))` for galleries. No lone orphan card in a row of 3 for fixed sets.
4. **Equal-height siblings.** Cards in a row share top padding, title baseline, and footer position (footer pinned with `mt-auto`).
5. **Icons** are 16px in body/controls, 20px in nav/empty states, `stroke-width 1.75`, optically centered with text using `items-center` (never `mt-[2px]` nudges).
6. **Numbers right-align** in tables and use tabular figures.
7. **9:16 media** always uses `aspect-[9/16]` with `object-cover` and `rounded-lg`; 16:9 likewise. No fixed pixel heights on media.

## 5. Elevation and layering
- At rest, nothing has a shadow. Depth = tonal step + 1px border.
- Overlays only: popover/menu `0 8px 24px rgba(0,0,0,.45)`, modal `0 24px 60px rgba(0,0,0,.55)`.
- Gold glow (`shadow-glow`) only on: focused primary input in the create flow, and the selected mode card. Nowhere else.
- Modal backdrop: `rgba(6,6,10,0.72)` + 4px blur. This is the only sanctioned blur in the product.
- Z-index uses the named scale in frontmatter. No `z-[100]`, `z-[999]`.

## 6. Components (build once in `app/components/ui/`)

Every component ships all states: default, hover, focus-visible, active, disabled, loading (where async), error (where input).

| Component | Variants / sizes | Key rules |
|---|---|---|
| **Button** | primary, secondary, ghost, danger · sm 32 / md 40 / lg 48 | Radius md. Primary = accent fill + accent-ink text. Secondary = bg-elevated + border-strong. Ghost = transparent, hover bg-elevated. Loading keeps width, swaps icon for spinner. Icon 16px, gap 8px. |
| **IconButton** | ghost, secondary · 32 / 40 | Square, radius md, required `aria-label`, tooltip on hover. |
| **Input / Textarea / Select** | md 40 (sm 32 in toolbars) | bg-deep, border, radius md, 14px text, 12px horizontal padding. Focus: border-strong + 2px accent ring at 35%. Error: danger border + message below. Placeholder ≥ tertiary. |
| **Field** | — | Label (13/500) → control → helper/error (12). Required marker is text "(required)" in tertiary, not a red star. |
| **SegmentedControl** | sm, md | Track bg-deep, selected item bg-elevated + text-primary. Not gold. Gold is for primary action. |
| **OptionCard** | with media / text only | For voice, style, music, video type picks. Selected = `cv-key` key light, white title; gold ring + check on image tiles. `labelPlacement="overlay"` for image-led galleries. |
| **Card / Panel** | default, interactive | bg-card (or bg-surface on bg-deep pages), border, radius lg, padding 20. Interactive hover: border-strong, no lift. |
| **Badge / StatusPill** | success, danger, warning, info, running, idle | 22px tall, radius full, 12px/500, dot + label. Running dot pulses (reduced-motion: static). |
| **Tabs** | underline | 2px accent underline on active, text-primary; inactive text-secondary. |
| **Dialog** | sm 440 / md 560 / lg 720 | Radix Dialog. Radius xl, bg-elevated, header 20 padding, footer actions right-aligned (cancel ghost, confirm primary). Mobile: bottom sheet. |
| **DropdownMenu** | — | Radix. bg-elevated, radius lg, items 32px tall radius sm, 8px inset. |
| **Toast** | success, danger, info | Bottom-right desktop / top mobile, 4s, one at a time, action link optional. |
| **Tooltip** | — | 12px, bg-elevated, radius sm, 400ms delay. |
| **Skeleton** | text, block, media 9:16 | bg-card with 1.6s shimmer; reduced-motion = static. Mirrors final layout exactly. |
| **EmptyState** | page, inline | Icon 20px in 40px rounded-md well, title 16, one-line body, one primary action. Teaches the next step. |
| **PageHeader** | — | h1 page-title + optional description (16, secondary, max 60ch) + actions slot right. Bottom border, 20px padding-bottom. |
| **PipelineSteps** | horizontal, vertical | Script → Voice → Visuals → Render → Ready. Done = success check, current = accent + spinner, pending = tertiary. Always visible while a job runs. |
| **VideoTile** | 9:16, 16:9 | Media with radius lg, status badge top-left, duration mono bottom-right, title + date below. Hover plays preview muted. |
| **CreditPill** | — | Coin icon + mono numeral in accent, bg-surface, radius full. Click → billing. |
| **Avatar** | 24 / 32 / 40 | Initials fallback in mono on bg-deep with gold-muted border. |

## 7. Motion
- Product: hover/press color 120ms; state change (tab, selection, accordion) 180ms; overlay enter 280ms (fade + 8px rise / scale .98), exit 200ms.
- Landing may orchestrate one hero load sequence and scroll reveals that start from a visible state.
- Ease: `cubic-bezier(0.25, 1, 0.5, 1)`. No bounce, no elastic, no `ease-in-out` loops on idle UI.
- Ambient loops (`cv-float`, `cv-drift`) are landing-only. Remove them from the dashboard.
- Every animation has a `prefers-reduced-motion` fallback (existing `cv-animate-*` pattern stays).

## 8. Do's and Don'ts

### Do
- **Do** import from `app/components/ui/` before writing any `className` for a button, input, badge, card, or dialog.
- **Do** start every dashboard page with `<PageContainer><PageHeader …/>`. Same gutter, same max width, same title size.
- **Do** use tokens: `bg-cv-*`, `text-cv-*`, `rounded-{xs…2xl}`, scale font utilities, spacing steps.
- **Do** design empty, loading (skeleton), and error states for every list, grid, and async action before calling a page done.
- **Do** keep one primary button per view. Everything else is secondary or ghost.
- **Do** show generation progress with PipelineSteps wherever a job appears (Home, Projects, Create preview).
- **Do** test every page at 360, 768, 1024, 1440 widths, keyboard-only, and with 200% text zoom.
- **Do** write copy from the user's side: "Generate video", "Schedule post", "Couldn't render. Try again or pick a shorter script."
- **Do** keep landing and dashboard on the same tokens; only scale and motion budget differ.

### Don't
- **Don't** write `text-[Npx]`, `rounded-[Npx]`, `px-[Npx]`, or hex literals in components. Add a token if it's genuinely missing.
- **Don't** use type below 12px. No half-pixel sizes.
- **Don't** use the display font for labels, buttons, data, or badges.
- **Don't** put gold on decoration, headings, inactive states, or more than ~10% of a screen.
- **Don't** use Tailwind palette colors (`rose-*`, `emerald-*`, `red-*`, `blue-*`). Use semantic tokens.
- **Don't** nest cards (`bg-card` inside `bg-card`) or add side-stripe borders as accents.
- **Don't** use gradient text, glassmorphism panels, or decorative blur outside the modal backdrop.
- **Don't** stack an uppercase tracked eyebrow above every heading, or number sections 01/02/03 unless it's a real sequence (How it works, PipelineSteps).
- **Don't** build hero-metric stat bands ("10M+ views · 50K creators") from numbers that aren't real.
- **Don't** reach for a modal first. Inline expansion, a side panel, or a page is usually better. Modals are for confirmations and focused pickers.
- **Don't** use spinners in the middle of content. Use skeletons that match the final layout.
- **Don't** let a component file pass ~400 lines. Split by section (the faceless form is 2,275 lines today).

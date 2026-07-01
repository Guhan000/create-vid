---
name: creatvid
description: AI faceless-video generation studio — obsidian surfaces, studio gold accents, editorial precision.
colors:
  bg-deep: "#06060A"
  bg-surface: "#0D0D12"
  bg-elevated: "#14141A"
  bg-card: "#1C1C24"
  studio-gold: "#C9A227"
  gold-bright: "#E5B83A"
  gold-dim: "#A68420"
  gold-hover: "#D4AE2C"
  gold-subtle: "rgba(201, 162, 39, 0.08)"
  gold-muted: "rgba(201, 162, 39, 0.38)"
  gold-glow: "rgba(201, 162, 39, 0.16)"
  paper-white: "#F4F4F5"
  muted-silver: "#C6C6CE"
  faint-silver: "#B6B6BF"
  border: "rgba(201, 162, 39, 0.12)"
  border-strong: "rgba(201, 162, 39, 0.30)"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.7
    letterSpacing: "-0.01em"
  label:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.55
    letterSpacing: "0.04em"
  mono:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "0.9em"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.studio-gold}"
    textColor: "{colors.bg-deep}"
    rounded: "{rounded.lg}"
    padding: "12px 24px"
  button-primary-hover:
    backgroundColor: "{colors.gold-hover}"
    textColor: "{colors.bg-deep}"
    rounded: "{rounded.lg}"
    padding: "12px 24px"
  card:
    backgroundColor: "{colors.bg-card}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.lg}"
    padding: "16px"
  chip:
    backgroundColor: "{colors.bg-deep}"
    textColor: "{colors.muted-silver}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
---

# Design System: creatvid

## 1. Overview

**Creative North Star: "The Director's Cut"**

creatvid's interface is confident, editorial, and precise — every choice deliberate, restraint read as expertise rather than caution. The surface is obsidian: layered near-black grounds (deep → surface → elevated → card) that recede so the studio-gold accent and the user's generated video content are the only things that pull the eye. Gold is used the way a colorist uses a single warm key light: rarely, and only where it marks something that matters — a primary action, a status of completion, a value worth noticing.

This system explicitly rejects the generic 2026 AI-tool SaaS look (cream/sand backgrounds, tiny uppercase eyebrows stacked above every section, hero-metric blocks, gradient text) and the cheap stock-video-tool feel (clip-art icons, gaudy multi-color gradients, novelty over craft). It also rejects cluttered, gamified, notification-heavy dashboard patterns — one primary task per screen, generation status always legible.

**Key Characteristics:**
- Obsidian tonal layering for depth, gold reserved for meaning
- Editorial type hierarchy: bold, tight-tracked display headings; relaxed, readable body copy
- Sparse, purposeful gold glows rather than default drop shadows
- Calm, single-task dashboard screens; brand-forward but restrained landing surfaces

## 2. Colors

A near-monochrome obsidian base with a single warm gold accent, used sparingly enough that its every appearance reads as a deliberate mark.

### Primary
- **Studio Gold** (#C9A227): the signature accent — primary buttons, active states, key numerals (credits, prices), focus rings. Used on a small fraction of any given screen; its rarity is the point.
- **Gold Bright** (#E5B83A): hover states and emphasized in-content numerals (e.g. credit values) that need to read as "notice this" without being an action.
- **Gold Dim** (#A68420) / **Gold Hover** (#D4AE2C): pressed and hover variants respectively, keeping interaction feedback within the same hue family.

### Neutral
- **Obsidian Black** (#06060A — `bg-deep`): the deepest ground, page background and recessed wells.
- **Near-Black Surface** (#0D0D12 — `bg-surface`): the default panel/section background, one step up from deep.
- **Elevated Charcoal** (#14141A — `bg-elevated`): actively elevated surfaces — modals, dropdowns, popovers.
- **Card Charcoal** (#1C1C24 — `bg-card`): the most raised surface, used for cards and contained content blocks.
- **Paper White** (#F4F4F5): primary text — headings, body defaults, primary values.
- **Muted Silver** (#C6C6CE): secondary text — body copy, descriptions, secondary labels.
- **Faint Silver** (#B6B6BF): tertiary text — captions, metadata, least-important labels.
- **Gold-tinted Border** (`rgba(201,162,39,0.12)`) / **Gold-tinted Border Strong** (`rgba(201,162,39,0.30)`): all borders carry a faint gold tint rather than neutral gray, keeping even structural lines on-brand.

### Named Rules
**The One Light Rule.** Studio Gold is the only saturated color in the system. It appears on primary actions, active/selected states, and numerals worth noticing — never as decoration, never covering more than a small fraction of any screen.

## 3. Typography

**Display Font:** Plus Jakarta Sans (with system-ui, sans-serif fallback)
**Body Font:** Plus Jakarta Sans (with system-ui, sans-serif fallback)
**Label/Mono Font:** Geist Mono (with ui-monospace, monospace fallback)

**Character:** One family carrying the whole system in multiple weights — editorial confidence without font-pairing noise. Geist Mono appears only for code/technical values (durations, IDs), reinforcing the studio's precision.

### Hierarchy
- **Display** (800, 3rem / 48px, line-height 1.15, tracking -0.04em): hero headings, landing page H1s.
- **Headline** (700, 1.875rem / 30px, line-height 1.15, tracking -0.025em): section headings (H2).
- **Title** (600, 1.25rem / 20px, line-height 1.3, tracking -0.01em): card titles, panel headers (H3).
- **Body** (400, 1rem / 16px, line-height 1.7): default paragraph text, capped at 65–75ch.
- **Label** (500, 0.875rem / 14px, tracking 0.04em): form labels and UI labels — wide tracking substitutes for small caps.

### Named Rules
**The Tightening Rule.** Letter-spacing tightens as size increases: display headings sit at -0.04em (the system floor — never tighter, letters would touch), while labels open up to +0.04em. Scale and spacing move in opposite directions on purpose.

## 4. Elevation

Hybrid system: depth comes primarily from tonal layering (four fixed steps from `bg-deep` to `bg-card`), reinforced by sparing gold-tinted glow shadows rather than the default neutral drop-shadow scale. A raised surface is "raised" because it's a lighter charcoal, not because of a shadow underneath it; gold glows are then layered on top as a lighting effect on interactive or emphasized elements, not as the primary depth cue.

### Shadow Vocabulary
- **Hero glow** (`--cv-gradient-hero`: layered radial gradients in `rgba(201,162,39,0.05–0.14)`): a soft gold aura anchored near the top of hero sections — ambient, not structural.
- **Interactive glow** (arbitrary `shadow-[0_...]` gold-tinted values used on primary buttons/active cards): confirms an element is interactive or focused; warm, diffuse, never a hard black shadow.

### Named Rules
**The Layering-First Rule.** Reach for the next `bg-*` step before reaching for a shadow. Shadows are for light, not for depth.

## 5. Components

Buttons, cards, and inputs share one grammar: charcoal surfaces, gold-tinted borders at rest, gold fill or glow only on the primary/active state.

### Buttons
- **Shape:** `rounded-lg` (12px) as the default; `rounded-full` for pill-shaped/icon-only or badge-adjacent buttons.
- **Primary:** Studio Gold (#C9A227) background, `bg-deep` (#06060A) text — the one high-contrast, fully-filled surface in the system. Padding 12px 24px.
- **Hover / Focus:** background shifts to Gold Hover (#D4AE2C); focus state adds a gold-tinted ring, not a generic blue outline.
- **Secondary / Ghost:** transparent or `bg-deep` background, gold-tinted border (`rgba(201,162,39,0.12–0.30)`), Muted Silver text; hover raises border opacity rather than filling the background.

### Chips / Badges
- **Style:** `rounded-full`, `bg-deep` background at reduced opacity (e.g. `/65`), gold-tinted border, small-caps-feel label via wide tracking rather than actual uppercase transform.
- **State:** value-carrying chips (credits, counts) use Gold Bright for the numeral inside an otherwise neutral chip.

### Cards / Containers
- **Corner Style:** `rounded-lg` (12px) as default; `rounded-xl` (16px) for larger feature cards; `rounded-2xl`/`3xl` reserved for hero-scale containers.
- **Background:** `bg-card` (#1C1C24) as the standard card surface; nested inner rows drop back to `bg-deep` at partial opacity to stay visually behind the card, never a second `bg-card` (no nested-card stacking).
- **Shadow Strategy:** none at rest; interactive glow only on hover or active selection (see Elevation).
- **Border:** gold-tinted border at rest (`rgba(201,162,39,0.12)`); no border at all is also valid when the surface-step contrast against its parent is sufficient.
- **Internal Padding:** 12–16px for compact dashboard cards, up to 24–32px for feature/marketing cards.

### Inputs / Fields
- **Style:** `bg-deep` or `bg-surface` background, gold-tinted border at rest, `rounded-lg`.
- **Focus:** border opacity steps up to `border-strong` (0.30) plus a subtle gold glow; no default browser outline.
- **Error / Disabled:** disabled drops to `faint-silver` text at reduced opacity; error state is the only place a non-gold accent color may appear, and should stay desaturated rather than a saturated red.

### Navigation
- Dark `bg-surface` or `bg-elevated` ground, Muted Silver default link color, Paper White or Studio Gold on active/current route. No heavy pill-background nav-active states — a gold underline or text-color shift is enough.

## 6. Do's and Don'ts

### Do:
- **Do** reserve Studio Gold for actions and values that matter — primary buttons, active states, numerals worth noticing.
- **Do** build depth with the four-step tonal ladder (`bg-deep → bg-surface → bg-elevated → bg-card`) before reaching for a shadow.
- **Do** keep display letter-spacing at or above -0.04em; tighter reads as cramped, not designed.
- **Do** cap body text at 65–75ch and use Muted Silver (#C6C6CE), never a lighter gray, for secondary copy — it's already tuned for strong contrast against every obsidian surface.
- **Do** give every animation a `prefers-reduced-motion` fallback (already the pattern for `cv-animate-*` utilities).

### Don't:
- **Don't** replicate the generic 2026 AI-tool SaaS look: no cream/sand backgrounds, no tiny uppercase tracked eyebrows above every section, no hero-metric-block templates, no gradient text.
- **Don't** use clip-art icons, gaudy multi-color gradients, or anything that reads bargain-bin rather than premium/cinematic.
- **Don't** build cluttered, gamified, notification-heavy dashboard patterns — one primary task per screen.
- **Don't** stack nested cards (`bg-card` inside `bg-card`); drop nested content back to `bg-deep` instead.
- **Don't** use `border-left`/`border-right` colored stripes as an accent treatment — full borders, background tints, or gold glow only.
- **Don't** introduce a second saturated accent color; error/warning states should desaturate rather than compete with Studio Gold.

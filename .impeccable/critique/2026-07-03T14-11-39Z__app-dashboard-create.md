---
target: dashboard create page
total_score: 21
p0_count: 0
p1_count: 2
timestamp: 2026-07-03T14-11-39Z
slug: app-dashboard-create
---
Method: dual-agent (A: 019f284f-6474-7b02-af8e-d995861006ec · B: 019f284f-7edd-7ee0-8d45-84bc8f40bfb7)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|---:|---:|---|
| 1 | Visibility of System Status | 2 | Submit state says `Starting...`, but the create page does not expose the generation pipeline stages after a credit-spending action. |
| 2 | Match System / Real World | 2 | Creator-facing labels are mixed with implementation language like R2, Pruna, and model-quality terminology. |
| 3 | User Control and Freedom | 2 | Voice, music, captions, and motion all use picker/modal paths; users can exit, but context switching is heavy. |
| 4 | Consistency and Standards | 2 | Generator options exist in source, but the visible switcher is commented out and the sidebar shows one generic Create Video entry. |
| 5 | Error Prevention | 2 | Generate disablement depends on form state, but the missing requirement is not strongly explained near the action. |
| 6 | Recognition Rather Than Recall | 3 | Selected summaries help, but users must open pickers to understand many option sets. |
| 7 | Flexibility and Efficiency | 2 | Recent voices help, but there is no saved preset/template path for repeat creators. |
| 8 | Aesthetic and Minimalist Design | 2 | The premium palette works, but many same-weight sections, cards, rings, and glows compete. |
| 9 | Error Recovery | 2 | Some picker errors exist, but generation recovery is presented as a small status message. |
| 10 | Help and Documentation | 2 | Microcopy exists, but it does not clearly explain mode maturity, quality tradeoffs, or the async pipeline. |
| **Total** |  | **21/40** | **Functional but cognitively heavy** |

## Anti-Patterns Verdict

**LLM assessment**: Moderate AI-slop risk. The page does not look like a generic cream-gradient AI SaaS template; the obsidian and gold system gives it an actual product identity. The slop is structural: repeated rounded option cards, many identical "Change" rows, placeholder preview blocks, and broad hover/glow treatment make the interface feel assembled from polished parts rather than shaped around the one job: create a publishable video from an idea.

**Deterministic scan**: Clean. The detector returned `[]` across `app/dashboard/create`, `CreateVideoTabs.tsx`, `DashboardShell.tsx`, `FacelessVideoForm.tsx`, `VideoPreviewPanel.tsx`, and `AvatarVideoForm.tsx`. No rule counts, file counts, or false positives.

**Visual overlays**: Not available. Browser automation was not exposed, Playwright/Puppeteer were not installed, and no reliable mutable injection path was available. No overlay was injected.

## Overall Impression

The create page has a credible dark studio surface and enough real controls to feel like a product. The biggest opportunity is not visual polish; it is hierarchy. Right now, the page asks users to configure a production system before it gives them confidence that a good video will come out.

## What's Working

- The sticky cost + Generate bar is a strong product decision. Cost and commitment stay visible near the final action in `FacelessVideoForm.tsx`.
- The preview rail/drawer pattern is appropriate for a dense creation flow: persistent on desktop, reachable from the header on smaller screens.
- The gold-on-obsidian visual language is consistent enough to feel like a dedicated creative tool, not a starter dashboard.

## Priority Issues

**[P1] Generator navigation is not visible enough**
Why it matters: `CreateVideoTabs.tsx` defines Faceless, Gameplay, Avatar, and Talking Character, but the tab UI is commented out. `DashboardShell.tsx` currently shows a single generic Create Video item. Users cannot clearly see which generator they are in or what other generator families exist.
Fix: Make generator switching explicit again, either as a clean expanded sidebar group or a restrained in-page switcher. Keep Faceless visually primary until the other generators are fully implemented.
Suggested command: `$impeccable clarify app/dashboard/create`

**[P1] The form exposes production settings before creative confidence**
Why it matters: Brief, video type, quality, aspect, duration, style, voice, music, captions, motion, preview, credits, and generate all compete in one flow. This makes the first successful generation feel more like configuration than creation.
Fix: Lead with brief + recommended path + preview. Move deep style, caption colors, transitions, transforms, and advanced audio decisions into progressive controls or saved presets.
Suggested command: `$impeccable distill app/dashboard/create`

**[P2] Picker/modals are doing too much interaction work**
Why it matters: Voice, music, captions, and visual motion all become separate picker workflows. The voice picker can justify richer controls, but the rest should not all require the same level of navigation.
Fix: Keep voice as the rich picker. Simplify music, captions, and motion into compact inline summaries with lightweight editing, or expose advanced filters only after search intent.
Suggested command: `$impeccable layout app/dashboard/components/faceless/FacelessVideoForm.tsx`

**[P2] Async generation status is underdesigned**
Why it matters: The product's core value is a multi-stage pipeline, but after Generate the UI mostly says `Starting...`. Users are spending credits and need reassurance that script, voice, captions, visuals, and render are progressing.
Fix: Add a post-submit handoff or inline pipeline state that names the next stage and makes retry/recovery obvious if something fails.
Suggested command: `$impeccable harden app/dashboard/create`

**[P3] Preview is visually clean but too silent**
Why it matters: `VideoPreviewPanel.tsx` defines example labels, titles, and descriptions, but the rendered panel only shows the video. That matches the user's desire to avoid extra text, but it loses useful clarity for Moving AI vs Full AI vs Stock, especially for new users.
Fix: Keep the video dominant. Add only a compact mode label or short metadata line if users need to understand why the preview changed.
Suggested command: `$impeccable clarify app/dashboard/components/faceless/VideoPreviewPanel.tsx`

## Persona Red Flags

**Solo Faceless Creator**: Wants to paste an idea and generate quickly. Red flag: too many equal-weight decisions appear before the first result, especially video type, quality, style, voice, music, captions, and motion.

**Small Agency Operator**: Needs repeatable output. Red flag: there is no visible preset/template path, so repeated modal configuration slows batch production.

**New Trial User**: Needs to know what is real. Red flag: Avatar, Talking Character, and Gameplay are reachable in code, but maturity is not clearly communicated in the visible IA. Implementation copy like R2/Pruna can make unfinished surfaces feel accidental.

## Minor Observations

- The header says "Welcome" plus email, but this screen should orient around the creation task.
- Several selected states combine gold tint, ring, and glow. Accent starts to feel decorative instead of reserved for current state and primary action.
- Avatar copy exposes infrastructure: "Loaded from your R2 avatars/ folder" and "Pruna will animate."
- The preview button is coupled to the form through a custom window event. It works, but the architecture is less obvious than a shared layout state.
- The detector found no banned visual patterns, so the remaining issues are mostly UX hierarchy and product clarity.

## Questions to Consider

- What is the minimum set of choices a creator needs before their first successful generation?
- Should Faceless feel like the flagship studio workflow while other generators are clearly secondary until implemented?
- Would saved presets reduce the need for first-run decisions across style, captions, music, and motion?
- Is the interface selling technical control, or confidence that the video will look publishable?

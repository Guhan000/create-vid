# Product

## Register

split

## Users

Short-form content creators (solo creators, small teams, faceless-channel operators) who want professional-quality video without appearing on camera or doing manual editing. They come in with a topic idea and expect a finished, publishable video out the other end. On the marketing surface they're evaluating whether the output quality justifies switching from manual editing or other AI tools. On the dashboard surface they're mid-workflow: submitting a topic, watching an async multi-stage generation job (script → TTS → scene visuals → render), reviewing history, managing billing/scheduling.

## Product Purpose

creatvid is an AI video generation SaaS that turns a topic into a faceless short-form video: GPT-4o writes the script, ElevenLabs synthesizes narration and captions, Replicate generates scene visuals, and Remotion renders the final composition. Success looks like a creator submitting a topic and receiving a video that looks like it took a professional editor hours, without them touching a timeline.

## Brand Personality

Premium, cinematic, confident. The interface should feel like a film studio tool, not a generic AI utility — output quality implied by the chrome itself, gold-on-obsidian signaling craft and production value rather than cheapness or novelty.

## Anti-references

- Generic 2026 AI-tool SaaS look: cream/sand backgrounds, tiny uppercase tracked eyebrows above every section, hero-metric templates, gradient text, identical icon-card grids. If it's guessable as "AI made this," it's failed.
- Cheap/stock video-tool feel: no clip-art iconography, no gaudy multi-color gradients, nothing that reads bargain-bin or novelty rather than premium.
- Cluttered, gamified, notification-heavy dashboards. The product surface stays calm and focused — one primary task per screen, generation status always legible.

## Design Principles

1. **Premium output, effortless input.** The interface should feel like it's producing more value than the user put in — friction in the flow undercuts the core promise.
2. **Cinematic restraint over SaaS decoration.** Gold accents are used deliberately, not as default scaffolding; the interface never visually competes with the video content being created.
3. **Always show where you are in the pipeline.** Generation is a multi-stage async job (script → TTS → scene visuals → render); the user should never wonder what's happening or what's next.
4. **Split register, one identity.** Landing (brand-forward, conversion-driven) and dashboard (product-forward, task-driven) share the same gold-on-obsidian system, but each is judged by its own register's rules — don't force landing-page flourish into the dashboard or dashboard restraint onto the landing page.
5. **Reject AI-tool sameness.** Actively avoid the current AI-generated-site tells (cream backgrounds, eyebrows, hero-metric blocks) — the surface should read as designed, not generated.

## Accessibility & Inclusion

WCAG AA (≥4.5:1 body text, ≥3:1 large text) is the enforced bar going forward. Existing tokens in `globals.css` happen to be tuned toward AAA (≥7:1) — that's fine to keep where it doesn't cost flexibility, but AA is what new work is held to; don't over-constrain muted/secondary text colors chasing AAA by default. Standard reduced-motion support required on all animation (`prefers-reduced-motion`).

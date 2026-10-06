# CreatVid Agent Guide

## Current State
- This repo is a resumed, half-built AI video SaaS. Treat it like an in-progress product, not a starter template.
- The current working stack already includes Next.js app routing, Supabase auth and persistence, Inngest background orchestration, Remotion rendering, ElevenLabs voice services, and Replicate-based image generation.
- `Faceless` is the only implemented generator flow today.
- `Avatar`, `FakeText`, and `Gameplay` routes exist, but they are still placeholder-level product surfaces.
- Billing, credits, and auto-post are intentionally deferred and should be treated as future work unless a task explicitly changes priority.

## Architecture Map
- Main active create flow: `app/dashboard/create/faceless`
- Dashboard shell and navigation: `app/dashboard`
- Background orchestration: `inngest/generateVideo.ts`
- Persistence helpers: `lib/video-generations`
- Script generation: `lib/video-script`
- Visual generation and asset persistence: `lib/scene-images`
- Rendering pipeline: `lib/remotion`
- Voice and transcription: `lib/elevenlabs`
- Schema evolution: `supabase/migrations`
- Typed DB contract: `lib/types/database.ts`

## Agent Rules
- Resume from the existing code and schema. Do not casually re-architect working paths.
- Extend the current faceless pipeline before creating duplicated, parallel implementations.
- Keep `/dashboard/create/faceless` as the default creation route until another generator is actually implemented.
- When a feature changes persisted state, ship the full slice together:
  - add the Supabase migration
  - update `lib/types/database.ts`
  - update the related server actions, persistence helpers, and query paths
- Keep database changes incremental, backward-safe, and consistent with dashboard/history behavior.
- Treat credits, billing, payment, and protected usage gating as phase 2 unless explicitly reprioritized.

## Skills / Workstreams
- `product-resume`: inspect what already exists before changing structure or scope.
- `faceless-pipeline`: work on prompt -> script -> voice -> image -> render flow.
- `dashboard-ux`: improve create/history/dashboard product quality without breaking current routing.
- `supabase-evolution`: pair each data-model change with migrations, types, and read/write updates.
- `generator-expansion`: add new generator families by reusing shared render, voice, captions, and history primitives.
- `growth-foundation`: reserved for credits, billing, plans, and monetization later.

## DB Operations Discipline
- Add new schema changes under `supabase/migrations`.
- Reflect every shipped schema change in `lib/types/database.ts`.
- Update server actions, persistence helpers, and read-model queries in the same implementation slice.
- Prefer explicit lifecycle and status fields for long-running generation jobs.
- Keep row ownership, RLS expectations, and auth-aware write paths in mind for every new table or mutation.
- Do not leave Supabase changes half-wired. Schema, types, and app usage should land together.

## Near-Term Roadmap
- Phase 1: faceless hardening, dashboard polish, and supporting DB improvements.
- Phase 1.5: gameplay generator plus its schema and job-model additions.
- Phase 2: credits, protected generation, billing, and payment integration.
- Phase 3: fake-text, reddit-text, avatar, and later auto-post.

## Implementation Notes
- `video_type` currently represents faceless sub-modes: `moving`, `full_ai`, and `stock`.
- Keep top-level generator family separate from faceless sub-mode semantics as the product expands.
- Favor shared primitives over one-off flows: history, job status, voice, captions, media persistence, and Remotion composition should stay reusable.

## SEO Content
- Public SEO pages (blog, free tools, niche generators, audience pages, mode pages) follow `docs/seo/PSEO_PLAYBOOK.md`. Read it before creating or editing one.
- What to publish next, the keyword → URL map, and the publish log live in `docs/seo/CONTENT_QUEUE.md`. Update it with every page.

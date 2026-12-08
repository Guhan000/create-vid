# Rules for the cloud runs

| Run | Plan | Branch | Created from | Progress log |
|---|---|---|---|---|
| R2a → R2b → R3 | `docs/studio/r2-r3-plan.md` | `studio-r2-r3` | `revamp-v1` | `docs/studio/r2-r3-progress.md` |
| R4 (editor + watch page) | `docs/studio/r4-plan.md` | `studio-r4` | `studio-r2-r3`, then `git merge --no-edit origin/revamp-v1` (brings in the R4 plan) | `docs/studio/r4-progress.md` |
| R7 (long videos) | `docs/studio/r7-plan.md` | `studio-r7` | `revamp-v1` | `docs/studio/r7-progress.md` |

Below, "the branch", "the plan" and "the progress log" mean the row of the run you were asked to do.

You are building the plan in a cloud session with no access to the owner's accounts. The owner approved the whole plan at once, so **don't stop to ask between steps or phases**. Follow these rules exactly. They override anything else you would do by default.

## 1. Branch and commits
- Work on **the branch** from the table, created as shown. Push it after every step. **Never push to `main`, `revamp-v1` or another run's branch, never open or merge a pull request**, and never force-push.
- One commit per plan step (A1 … C7, E1 … W3), after its checks pass. Message: `Studio R2a A1: <what changed>` or `Studio R4 E1: <what changed>`, a short body in plain English, and the last line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Stage files by name (`git add <paths>`), never `git add -A` or `git add .`. Never commit `wrangler.jsonc`, `.env*`, `.dev.vars*` or anything under `tmp/`.

## 2. Never do these
- No deploys of any kind:
  - no `wrangler deploy`, `wrangler secret`, `wrangler d1|r2|kv|versions|login`
  - no `npm run deploy*`
  - no `remotion lambda …`, no `npm run remotion:lambda:*`
- No calls to paid or account APIs: Atlas, Replicate, ElevenLabs, OpenRouter, Pexels, Pixabay, Supabase, Dodo, Cloudflare. There are no keys here, so build every provider behind a mock and test with the mock.
- Don't read or create `.env*` or `.dev.vars*` files.
- Don't touch Classic (prod) code: `lib/video-*`, `lib/ai-film`, `lib/ai-clip`, `lib/stock-video`, `inngest/`, `remotion/` outside `remotion/studio/`, `supabase/`, the Classic dashboard routes. Copy logic into Studio modules when you need it.
- Don't apply migrations to any database. Write the SQL file, the drizzle schema and the snapshot. The owner applies them.
- Don't reword a user's prompt to get past a provider's content filter. Celebrity or fan-IP beats never route to Loopling.

## 2b. Packages
- No new npm packages, except **`@remotion/player` pinned to exactly `4.0.448`** for the R4 run (`npm install --save-exact @remotion/player@4.0.448`). It must match `remotion`. Commit `package.json` and `package-lock.json` with that step.

## 3. Checks before every commit
```bash
npx tsc --noEmit -p .
npx eslint <changed paths>
npm run test:studio-engine
npm run test:studio-providers
npm run test:studio-db
```
- At the end of each phase (after A7, B5, C7), also run `npm run build`. If it fails only because an environment variable is missing in this sandbox, write that in the progress log and go on. Don't add fake values to make it pass.
- New behaviour gets tests in the existing style (`tests/engine/*.test.mjs`, `tests/db/*.test.mjs`).
- Never weaken or delete an existing assertion to make a test pass, unless the plan changes that behaviour on purpose; say so in the commit body.

## 4. Code and design rules
- Studio code lives in `lib/engine`, `lib/studio`, `lib/providers`, `lib/llm`, `lib/db`, `db/migrations`, `remotion/studio`, `app/(app)`, `workers/studio-engine.ts`, `tests/engine`, `tests/db`, `docs/studio`. R7 adds no new top-level folders. R4 also adds the public pages `app/v/` and `app/s/`, and may change `middleware.ts` (or `proxy.ts`) **only** to let `/v/*` and `/s/*` through without sign-in.
- **Remotion code uses relative imports** (no `@/`).
- Worker code: no Node-only APIs. Stream media, never buffer whole files.
- Every schema change = migration SQL + `lib/db/schema/studio.ts` + drizzle snapshot + the code that uses it, in the same commit.
- UI follows the v5 design that's already there:
  - graphite + gold
  - Phosphor **fill** icons
  - classes from `app/(app)/_components/ui.ts`
  - `OptionMenu` for Create-box pills
  - hairlines, not boxes

  Copy matches what's already there:
  - plain, short English
  - US spelling
  - no jargon (say "clip", not "beat")
  - no em dashes in UI text
  - no "free trial" claims
- Watch the JSX apostrophe bug: write `&apos;` with no space before the next word, or use a `{"…"}` string.
- Server-side checks for anything that spends credits: tier lock (`tierBlocked`), the user's own uploads only (`ownUpload`), and credit holds that settle or refund.
- Mock mode must cost $0 and never touch the daily spend cap.

## 5. When the plan doesn't say
Pick the simplest choice that fits the plan's defaults (§0), write it under **"Decisions made in the run"** in the progress log, and keep going. Stop only if a step can't be done without breaking a rule above. In that case, write why in the progress log, skip that step, and continue with the next one that doesn't depend on it.

## 6. Progress log
**Heartbeat (R7 on):** at the start of every step, and again whenever you have worked about 30 minutes without pushing, commit and push one line at the top of the progress log: `In progress: <step> since <UTC time>`. Restarts treat a branch with a push in the last 60 minutes as busy and stop, so this keeps two sessions from building the same step.

Keep the progress log up to date, and commit it with each step:
- a table of steps: done / skipped, with the commit hash and one line each
- decisions made in the run
- things the owner must do (migrations, settings, model ids to confirm, redeploys)
- known gaps

After a pause (usage limit), read this file and `git log` first, then continue from the next step not done.

## 7. When every step of the plan is done
- Add the owner's verification checklist (from the end of the plan) to the progress log, with exact commands:
  - applying the new migrations to dev D1 with `npx wrangler d1 … --remote`
  - the engine redeploy with the new settings
  - the Studio Remotion site redeploy (`creatvid-studio-dev` only)
- Push, and stop. Don't merge anything.

# UGC Product Reference: deploy and test runbook

Plan: [`../ugc-product-reference-plan.md`](../ugc-product-reference-plan.md). All 8 phases are built (2026-11-16).

## What ships

| Piece | Changed | Needs |
|---|---|---|
| Database | new `product_references` table; new `video_generations.product_reference` column | **1 migration** (SQL editor) |
| Next app | UGC form Product section, `/api/references?purpose=product`, `analyzeProductPhoto` / `listRecentProducts`, create gate, credit line | merge to `main` |
| Executor Worker | `compose_product_frame`, `check_product_take`, `plan_product_shots`, `generate_product_shot`, product render loader, product-aware script, cost tracking | `npm run video-executor:deploy` |
| Workflow Worker | compose → (take ∥ product shots) → take check; product render flag | `npm run video-workflow:deploy` |
| Remotion site | product cutaways, 2.5D `ProductCard`, `ProductEndCard`, product-aware reframes | `npm run remotion:lambda:deploy-site` |

**Env and flags:**
- **No new env vars and no feature flag.**
- Product mode needs pipeline v2. It appears for every user that `VIDEO_PIPELINE_V2` already gives v2.
- Existing secrets it uses: `REPLICATE_API_TOKEN`, `OPENAI_API_KEY` (model: `OPENAI_VISUAL_QA_MODEL` / `OPENAI_SCRIPT_MODEL`), `R2_*`.
- Optional: `AUDIO_MASTERING_URL` + `AUDIO_MASTERING_TOKEN` (the media-inspection service). Without them, the take check and shot QA are skipped and logged, and videos still finish.

**Safe before or after the migration:**
- UGC videos **without** a product never touch the new column.
- The script step tolerates the column being missing.
- **With** a product, the migration must exist.

## 0. Local checks (before any deploy)

```bash
npx tsc --noEmit
npm run lint                    # 13 design-token warnings in CaptionPickerContent.tsx / PricingPlans.tsx predate this work
npm run test:ugc-product        # 83 product tests (6 files)
npm run test:video-render       # real Chromium render (product card/end card changed the composition)
npm run test:video-script && npm run test:video-quality && npm run test:video-audio && npm run test:tooling
for f in natural-duration presenter-pro continuity-genre v2-migrations deviation-fixes character-story captions-v2; do node tests/video-script/$f.test.mjs || break; done
npm run video-executor:check    # executor bundle (node resolution, no browser-only APIs)
npm run build
```

**Failures that predate this work (unchanged on a clean tree):**
- `test:pipeline-v2`: the first file's "creation options store auto on v2…" test. The other files pass when run one by one, as above.
- `test:ai-modes`: the ReferenceSlots / AI Film UI / AI Clip UI markup tests.
- `tests/billing/ui.test.mjs`: needs a `ToastProvider`.

---

## 1. DEV

### 1a. Migration (dev Supabase → SQL editor)
Paste and run the whole file:
```
supabase/migrations/20261116120000_ugc_product_reference.sql
```
It is additive and safe to run twice. To verify, run this; expect `product_references | product_reference`:
```sql
select to_regclass('public.product_references') as table_name,
       (select column_name from information_schema.columns
         where table_schema = 'public' and table_name = 'video_generations' and column_name = 'product_reference') as column_name;
```

### 1b. Remotion site
```bash
npm run remotion:lambda:deploy-site    # with the AWS/Remotion credentials loaded, as for earlier deploys
```
- The site name is fixed (`creat-vid`), and dev and prod share it, so this also updates prod renders.
- That's safe: every new prop is optional, so non-product renders draw exactly as before (`test:video-render`).
- Confirm the printed URL equals `REMOTION_SERVE_URL`.

### 1c. Run the pipeline locally
```bash
# terminal 1
npm run dev
# terminal 2 (the executor runs inside the Next route in dev)
npm run video-workflow:dev
```

### 1d. Test on dev (your account must be on pipeline v2)
Open `/dashboard/create/ugc` → **Product** section. Test these six:

| Product | Pose to expect | Check |
|---|---|---|
| Lotion / serum (real label) | Auto · Hold it | label readable in the first frame, held at shoulder/chest, mouth visible |
| Phone | Hold it | screen side facing camera, fingers natural |
| Perfume (glass) | Hold it | glass looks transparent, no opaque copy |
| Sneaker + side photo | Both hands | an orbit shot is allowed (angle photo) |
| Laptop | On a table | product on a desk, creator gestures |
| Car | Next to it | waist-up shot beside the car, face large |

Also try these failure cases:
- a selfie (blocked)
- two products in one photo (blocked)
- a photo under 512 px (refused at upload)
- a vape (blocked category)
- a screenshot (warning)
- End card on/off
- a brief that asks for a price ("$25 today") versus one that doesn't (the script must not invent a price)

After each video, inspect it in the SQL editor:
```sql
select id, status, credit_cost, provider_cost_usd,
       product_reference->>'interaction'                              as pose,
       product_reference->'composite'->>'attempt'                     as composite_attempt,
       product_reference->'composite'->'verdict'->>'score'            as composite_score,
       product_reference->'takeCheck'                                  as take_check,
       jsonb_array_length(product_reference->'shots')                  as shots,
       (select count(*) from jsonb_array_elements(product_reference->'shots') s where s->>'fallback' = 'card') as cards,
       product_reference->'fallbacks'                                  as fallbacks
from video_generations
where product_reference is not null
order by created_at desc limit 10;
```
- **Good:** `composite_attempt` 1, `shots` 2/3/4 for 30/60/90s, `cards` 0, `fallbacks` `[]`.
- **What `fallbacks` means:**
  - `accepted_attempt_2`: the creator-with-product frame needed its one retry image.
  - `soft_accept:<checks>`: no frame passed every check; the best one with the right face, a clear mouth and a recognisable product was used.
  - `ladder_exhausted`: every image changed the face or hid the mouth, so the unchanged creator was used. The product then appears only in shots, or in free 2.5D cards when shots are off.
  - `qa_rejected_*` / `card`: a shot fell back to the 2.5D card.
  - `qa_unavailable` / `take_check_skipped`: the media-inspection service (`AUDIO_MASTERING_URL`/`_TOKEN`) is not configured here; the checks are skipped.
- **Image budget per video:** at most 3 creator-with-product images (2, then 1 retry), always in the chosen pose. Plus 1 still per shot (2/3/4), plus at most one re-roll per shot. FLUX product images wait up to 4 minutes and resume the same prediction, never a duplicate.
- **3D product shots toggle:**
  - Off: only the creator-with-product take, for a flat +100 credits.
  - Hold videos use in-hand close-ups, never product-on-a-table clips.

---

## 2. PROD (in this order)

### 2a. Migration (prod Supabase → SQL editor), BEFORE merging
Run the same file, then the same verify query as in 1a:
```
supabase/migrations/20261116120000_ugc_product_reference.sql
```

### 2b. Remotion site (skip if already done in 1b)
```bash
npm run remotion:lambda:deploy-site
```

### 2c. Executor Worker
No new secrets: skip `video-executor:secrets:prod` unless `.env.prod` changed.
```bash
npm run video-executor:check
npm run video-executor:deploy
```

### 2d. Workflow Worker
```bash
WRANGLER_SEND_METRICS=false NODE_OPTIONS=--dns-result-order=ipv4first \
  npx wrangler deploy --dry-run --config wrangler.video-workflow.jsonc
npm run video-workflow:deploy
```
Instances already running finish on their old steps. New steps only run for payloads with a `product`.

### 2e. Next app
Commit on a branch, open a PR to `main` and merge. The Cloudflare git build deploys it.
```bash
git checkout -b ugc-product-reference
git add -A && git commit -m "UGC product reference: creator holds or stands beside the user's product, 3D product shots"
git push -u origin ugc-product-reference
gh pr create --base main --title "UGC product reference" --body "See docs/ugc-product-reference-plan.md and docs/ugc-product/runbook.md"
# after review:
gh pr merge --merge
```

### 2f. Smoke checks right after
```bash
set -a; source .env.prod; set +a
curl -s "$VIDEO_WORKFLOW_URL/health"                                           # {"ok":true,...}
curl -s https://creatvid.com | grep -o 'https://creatvid.com/[^"]*' | head -3  # canonicals are creatvid.com
npm run video-executor:tail                                                    # watch one product video end to end
```
Then make one 30s High product video (a lotion) on your account and run the 1d SQL.

---

## 3. Monitoring

**PostHog:**
- `product_photo_checked`: status, blocked, category, suggested pose, issue codes.
- `video_generation_requested`: now has `product_attached` and `product_pose`.
- `video_generation_completed` / `_failed`: now have `product_composite`, `product_composite_attempt`, `product_shots`, `product_cards`, `product_take_warped`, `product_fallbacks` and `product_end_card`.

**Margin:** `provider_cost_usd` now includes the product images (FLUX 2 Max at 2 MP) and the product shot clips (counted from their jobs). The add-on is High +200/+300/+400 and Ultra +275/+400/+525 for 30/60/90s, about a 56–63% margin at $0.0083/credit. Compare with:
```sql
select generator_family, count(*), avg(credit_cost) as credits, avg(provider_cost_usd) as cost_usd
from video_generations
where product_reference is not null and status = 'completed' and created_at > now() - interval '7 days'
group by 1;
```

## 4. Rollback

| Problem | Do this | Notes |
|---|---|---|
| Product videos look wrong | revert the PR merge on `main` | the form section disappears; existing rows are kept |
| A workflow issue | `git revert` the workflow change and `npm run video-workflow:deploy` | non-product videos never ran the new steps |
| A render issue | redeploy the Remotion site from the previous commit | non-product props never set the new fields |
| DB | keep the migration | it is additive and harmless when unused |

# UGC Product Reference: implementation plan

**Status (2026-11-16): all 8 phases built**, plus the post-dev-test fixes below. Deploy and test with [`ugc-product/runbook.md`](ugc-product/runbook.md).

**Fixes after the first dev test (2026-11-16):**
- The FLUX 90s timeout created duplicate same-seed images. Product images now wait 4 minutes and resume the same prediction, and the candidates settle independently.
- The pose is never switched (hold → table was removed). At most 3 frame images: 2, then 1 retry.
- The judge no longer rejects on label print. Product, hands, realism and size need 3 or more; face and mouth still need 4. A soft accept runs before the product is dropped.
- The prompt is edit-style ("copy the person exactly, change one arm"), with a hand-relative size cue, for identity and scale.
- Hold videos get in-hand shots (new `in_hand` kind), never surface shots. There is no extra shot when the frame fails.
- New "3D product shots" toggle. Off costs a flat +100 credits; if the frame fails with shots off, free 2.5D cards keep the product in the video. The owner runs all migrations and deploys after every phase is done.

**No feature flag and no new env vars** (owner, 2026-11-16).
- Product uploads use `/api/references?purpose=product`, open to every signed-in user and still rate limited.
- Analysis reuses `OPENAI_VISUAL_QA_MODEL` / `OPENAI_SCRIPT_MODEL`.
- Product mode needs pipeline v2 (the existing `VIDEO_PIPELINE_V2` rollout). The form shows the Product section only on v2 UGC.

**Built in Phases 3–4:**
- `app/dashboard/components/avatar/ProductFields.tsx`, in `AvatarVideoForm.tsx` (v2 UGC only):
  - main photo + 2 angle slots, using `FrameSlot` with `uploadPath`
  - the photo check after each upload
  - detected card, name, pose chips (Auto = detected pose)
  - warnings, blocking issues, end-card toggle, recent products
  - Generate waits while uploads or the check are running, and is disabled for a blocked product
- `lib/ugc-product/create.ts`: the create-action gate. It uses the owner's row only, re-analyses a pending product, re-verifies keys, refuses blocked products, and resolves the pose and name. `app/dashboard/create/ugc/actions.ts` stores `product_reference`, adds the `ugc_product` credit line and passes `payload.product`.
- Credits: `UGC_PRODUCT_CREDITS` in `lib/billing/credits.ts`, High 200/300/400 and Ultra 275/400/525.
- `lib/ugc-product/composite.ts` (executor action `compose_product_frame`):
  - FLUX 2 Max at 2 MP × 2 seeded candidates → judge → best approved
  - fallback ladder: attempt 2 with fixes → attempt 3 with an easier pose → unchanged preset
  - judge outage: first frame accepted
  - blocked at generate: permanent error, refunded by the DB trigger
  - idempotent on retry
- `lib/ugc-product/take-check.ts` (`check_product_take`): log-only.
- Workflow: compose before the take. The take uses the composite plus the take clause (executor `productClause`). The check runs after. **Videos without a product run the exact same steps.**

**Built in Phases 5–6:**
- **Script** (`lib/ugc-product/script.ts`; wired into `generate-script-pack.ts` and `lib/video-generations/generate-script.ts`):
  - a PRODUCT data block and UGC-ad rules (pose-aware lines, sensitive-category rules, end-card CTA)
  - a per-scene `productBeat`, in the JSON schema only for product videos (topped up evenly, never on the first or last scene)
  - a deterministic claims guard (price, discount, certification, medical, result, ranking), with one revision when the brief or label doesn't support a claim
  - the wrapper reads `product_reference` only for v2 UGC, and treats a missing column (before the migration) as no product
  - the "say it like" pronunciation field is deferred
- **Shots** (`lib/ugc-product/shots.ts` plan + prompts, `lib/ugc-product/shot-video.ts` generation; executor actions `plan_product_shots` and `generate_product_shot`):
  - one shot per beat (2/3/4, +1 without a composite, at most 5), run one at a time next to the take
  - FLUX 2 Max still → P-Video 2 Pro Reference 5s at 768p in cost mode (Ultra → 1080p via `storeProClip`)
  - 8-frame product QA; a failing shot is re-rolled once, then becomes the card fallback
  - a failed shot step records a card and never fails the video
  - results go to `product_reference.shots`, each with its `voiceover`, so the renderer can find the shot's moment in the transcript
## Decisions (owner, 2026-11-16)

| # | Decision |
|---|---|
| 1 | **FLUX 2 Max** makes every product image: the composite first frame and the product-shot stills. No model bake-off. |
| 2 | No first-frame preview before paying. |
| 3 | No automatic refund when the product falls back to "creator without product". |
| 4 | No take re-roll when the product warps. We measure and log it, and cover it with product shots. |
| 5 | The end card (product + name + CTA) is an optional toggle, off by default. |
| 6 | Credit add-on (Claude's call, confirmed in Phase 8): **High +200 / +300 / +400**, **Ultra +275 / +400 / +525** for 30/60/90s (§9). |

## Goal

The user attaches a product photo to a UGC video.
- **Small product** (lotion, serum, phone, perfume): the creator holds it, shows the label and talks about it.
- **Big product** (car, sofa, treadmill): the creator can't hold it, so they stand next to it and gesture toward it.
- **The product looks 3D and alive.** It moves naturally in the creator's hand. Short cinematic product shots (slow orbit, push-in, macro, in use) cut in over the voice.
- **No change for normal UGC.** With no product attached, every code path, prompt, render prop and price stays exactly as it is today. Tests guard this.

Out of scope for v1, possible later on the same module:
- 3D Character mode
- apparel try-on
- AI-rendered app screens
- product-URL import
- background removal and upscaling (see §4)

**Built in Phases 7–8:**
- **Renderer** (`lib/remotion/product-edit.ts`, used by `build-input-props.ts`):
  - crops keep the face and product box in frame
  - product shots cut in during their line, muted, as hard cuts, while the take's voice continues: 1.5–3s each, never in the first 2.5s or last 2s, at most 30% of the runtime, moved over a warped moment when there is one
  - a failed shot becomes the 2.5D `ProductCard`; the optional `ProductEndCard` covers the last 2.5s
  - **renders without a product are byte-identical** (tested)
- **Data loading:** the executor's `build_remotion_input` loads the product via `lib/ugc-product/render-input.ts` when the workflow sets `productGenerationId`.
- **Cost tracking:** product shot clips (counted from their jobs) and 2 MP product images are now in `provider_cost_usd`.
- **PostHog:** `product_photo_checked`, plus product properties on `video_generation_completed` / `_failed`.
- **Tests:** 80 product tests, plus real Remotion stills of the card and end card checked by eye.

---

## 1. Already built (foundation, uncommitted)

| File | What it does |
|---|---|
| `lib/ugc-product/composite-prompt.ts` | FLUX 2 Max prompts for the composite frame per pose (hold / hold_two_hands / table / beside), user-text cleaning, size phrase, and the **take clause** (how the creator handles the product during the take) |
| `lib/ugc-product/judge.ts` | Vision judge: scores a candidate frame (identity, product, label, hands, scale, mouth, realism), approves or rejects it, picks the best one, and returns face and product boxes. Also checks the take frame by frame for warping. |
| `tests/ugc-product/foundation.test.mjs` | 11 tests (`npm run test:ugc-product`), including a guard that today's UGC take prompt is unchanged |

---

## 2. How it works

```
upload photo ─► analysis (vision, before any charge) ─► user confirms pose / name
                                                              │ Generate (charged)
        ┌─────────────────────────────────────────────────────┤
        ▼                                                     ▼
 script (product-aware, productBeat per scene)         composite frame: FLUX 2 Max × 2
        │                                              [creator, product, angles]
        ▼                                              → judge → best (or fallback ladder)
 voice (ElevenLabs) / Pruna script ───────────────────────────┤
        │                                                     ▼
        │                               Pro-avatar take from the composite + take clause
        │         (in parallel) product shots: FLUX 2 Max hero still → p-video-2-pro-reference 5s
        ▼                                                     ▼
 renderer: product-aware reframes of the take + cutaways over the voice (+ optional end card)
```

**Lever A: composite first frame.** The Pro avatar model animates a single image, so the product has to be in frame 0.
- FLUX 2 Max takes the creator preset as image 1, the product photo as image 2, and any angle photos as images 3–4.
- It returns the same creator holding or standing beside the product: 2 MP, at the video's aspect ratio.
- We make **2 seeded candidates in parallel**. The judge scores both and the best one that passes wins.
- The judge's face and product boxes drive the reframing later.

**Lever B: directed take.** `composePresenterTakePrompt` gets the take clause.
- The creator holds the product steady and tilts it toward the lens on key lines. That natural motion is what makes it read as 3D.
- The creator never opens, applies, eats, drinks or spins the product, and never covers the mouth. Those demos would break lip sync, so they move to Lever C.

**Lever C: 3D product shots.** 2/3/4 shots for 30/60/90s, each 1.5–3s on screen.
1. FLUX 2 Max makes a hero still, with the product photo as a reference, in a setting that matches the creator's world.
2. `p-video-2-pro-reference` animates it for 5s at 768p in cost mode, with the still as the first frame and the product photos as references.
3. The shot types:
   - `push_in`: the default for products with dense labels
   - `orbit`: only with an angle photo or a simple, symmetric product
   - `macro`
   - `in_use`: hands only
   - `lifestyle`
4. The shots run **in parallel with the take**, so they add little waiting time.
5. A shot that fails QA is re-rolled once. If it fails again, the renderer uses the **2.5D ProductCard**: the product photo with a perspective tilt, slow push, light sweep and shadow. It is deterministic and the label stays crisp.

---

## 3. Poses by product size

The analysis suggests the pose. The user can change it with a chip: **Auto** · Hold it · On a table · Next to it.

| Pose | Products | First frame | Take | Shots |
|---|---|---|---|---|
| `hold` | ≤ ~35 cm: skincare, cosmetics, bottles, phone, supplements, perfume | Held by the shoulder or chest, front to camera; **framing unchanged** | Steady, small tilts | push_in, macro, in_use |
| `hold_two_hands` | Shoes, bag, headphones, book, small appliance | Both hands at chest | Lifts it gently on key lines | orbit*, macro |
| `table` | Laptop, speaker, coffee machine, lamp, kits | On a table in front of or beside the creator | Gestures, light touch | orbit*, lifestyle |
| `beside` | Car, bike, sofa, treadmill, fridge | New waist-up shot next to the product in a matching setting; face kept large | Open-hand gesture, one glance | orbit*, lifestyle, in_use |

\* orbit only when an angle photo exists or the product has little printed text.

---

## 4. Photo rules (instead of background removal and upscaling)

FLUX 2 Max handles product photos that still have their background. So v1 adds **no new image providers**, which means no unverified models. Quality comes from **strict rules at upload**:

| Check | Where | Result |
|---|---|---|
| Type, size, animation | existing `checkReferenceImage` | rejected |
| Shortest side < 512 px | new product rule | rejected: "Use a sharper photo (at least 512 px)" |
| Shortest side < 1024 px | new | warning: "Labels may look soft" |
| Not a product / several products / a person in the photo / a collage | analysis | **Replace photo** required (a face in the photo can leak into the creator's face) |
| Product is small in the frame, blurry, dark, has a watermark, or is a screenshot | analysis | warning plus "Use anyway" |
| Blocked category | analysis | rejected before any charge |

Later (v1.1), if the logs show cluttered photos hurting results: a crop to the analysis box in the existing ffmpeg container, and a background remover. Its schema would first be checked for free with `scripts/fetch-ai-clip-schemas.mjs --models <id> --out docs/ugc-product`.

---

## 5. Data model (one migration, in the same commit as `lib/types/database.ts` and the persist helpers)

**New table `product_references`.** This is the user's product library, so a repeat ad doesn't need a re-upload.
- Columns:
  - `id uuid pk`, `user_id uuid` (references `auth.users`)
  - `object_key text` (`references/{user}/{uuid}.ext`), `angle_object_keys text[]` (≤ 2)
  - `name text`, `interaction text`
  - `analysis jsonb`, `analysis_model text`
  - `status text` (`ready` | `blocked`)
  - `created_at`, `last_used_at`
- RLS: the owner can select and delete. Inserts and updates go through the service role (server actions).
- Index on `(user_id, last_used_at desc)`.

**New column `video_generations.product_reference jsonb null`.** It stays null for normal UGC. Its shape:
```ts
type GenerationProduct = {
  productId: string;
  name: string;
  interaction: ProductInteraction;
  imageUrl: string;
  angleUrls: string[];
  analysis: ProductAnalysisSummary;   // category, sizeCm, material, visibleText, policy
  endCard: boolean;
  composite: null | { url; objectKey; predictionId; seed; verdict; faceBox; productBox; attempt };
  takeCheck: null | { frames; warped; minConsistency };
  shots: Array<{ sceneIndex; beat; kind; stillUrl; videoUrl; predictionId; qa; fallback: "card" | null }>;
  fallbacks: Array<{ stage: "composite" | "shot" | "analysis"; reason: string; at: string }>;
};
```

Product shots live in `product_reference.shots`, **not** in `scenes`. That keeps the presenter-take contract (one scene → one take) untouched.

**Workflow payload** (`lib/video-workflow/types.ts`): an optional `product?: { productId, name, interaction, imageUrl, angleUrls, analysis, endCard }`. Product mode requires pipeline v2.

---

## 6. Phases (ask before each)

### Phase 1: Foundation and flag
- ~~Flag~~: dropped by the owner. There is no flag; see Status.
- **Migration:** `supabase/migrations/2026111xxxxxxx_ugc_product_reference.sql`, with the table, column, RLS and index from §5. It must be idempotent (`if not exists`).
- **Types and persistence:** `lib/types/database.ts` gets the row types. `lib/ugc-product/store.ts` covers create, get (owner-scoped), list recent and touch `last_used_at`. `lib/video-generations/persist.ts` gets `saveGenerationProduct(generationId, patch)`, a jsonb merge.
- **Upload gate:** `app/api/references/route.ts` with `?purpose=product` skips only the AI modes gate and adds a 512 px floor. Every other check is unchanged.
- **Tests:** flag parsing, a migration shape check (like `v2-migrations.test.mjs`), and a check that the upload gate is unchanged when the flag is off.
- **Owner:** run the migration in the SQL editor (dev, then prod).

### Phase 2: Product photo analysis
- **`lib/ugc-product/analysis.ts`:** one vision call (`textModel("visual_qa")`, strict JSON schema) returning:
  - `isProduct`, `productCount`, `mainProductBox`
  - `category`, `sizeClass`, `sizeCm`, `material`
  - `visibleText` (exact), `suggestedName`, `look`
  - `suggestedInteraction`, `suggestedSetting`
  - `quality` flags
  - `policy` (`blocked` | `sensitive` | `ok` + reason)

  The schema, validation and the size → pose mapping are pure and tested.
- **Server action `analyzeProductImage({ objectKey, angleKeys })`:**
  1. Run `resolveUserImages`, which checks ownership and existence.
  2. Apply the min-size rule.
  3. Check the per-user limit (`consume_tool_rate_limits`, bucket `ugc-product:analyze`, 30/day).
  4. Call the analysis.
  5. Save a `product_references` row.
  6. Return the summary, warnings and suggested pose.
- **Policy:**
  - **Blocked:** weapons, drugs, tobacco/vape, adult, prescription medicine.
  - **Sensitive:** alcohol, supplements, skincare, finance. Allowed, with a tighter claims guard in Phase 5, and the product is never consumed on camera.
- **If OpenAI is down,** the row is saved as `pending` with pose Auto = Hold. The workflow analyzes again before any paid image call and fails cleanly, with a refund through the existing failed-generation path, if the product turns out to be blocked.
- **Tests:** schema validation, policy mapping, pose mapping, limit and ownership errors (Supabase mocked, like `references.test.mjs`).

### Phase 3: UGC form
- **`app/dashboard/components/avatar/ProductFields.tsx`**, shown only when the flag is on and the pipeline is v2:
  - a main photo slot plus 2 angle slots, using `ReferenceSlots` patterns
  - a "Detected" card ("Body lotion · handheld → creator holds it"), with warnings and Replace / Use anyway
  - a name field (60 characters)
  - the pose chip
  - an "End card" toggle, off by default
  - "Recent products" (from `product_references`)
- **`AvatarVideoForm.tsx`:** a new "Product" section after the Brief. Generate waits for uploads and analysis to finish. The estimate shows a "Product placement + 3D shots" line.
- **`app/dashboard/create/ugc/actions.ts`:** an optional `product: { productId, interaction?, name?, endCard? }`. It:
  1. loads the row (owner-scoped)
  2. rejects it if blocked
  3. checks the image keys again with `resolveUserImages`
  4. requires pipeline v2
  5. adds the credit line
  6. stores `product_reference`
  7. passes `payload.product`

  **With no product, the action takes exactly the same path as today.**
- **Design:** follows the black and gold UI v3 tokens (`DESIGN.md`), mobile first.

### Phase 4: Composite frame and directed take (end-to-end product-in-hand)
- **Executor action `compose_product_frame`** in `lib/ugc-product/composite.ts`:
  1. Make 2 candidates in parallel with `generateFluxImageUrl` (FLUX 2 Max, `referenceImages: [creator, product, ...angles]`, `resolution: "2 MP"`, seeds `stableSeed(id:n)`, job keys `product:composite:a{attempt}:c{n}`, so they are resumable and never paid twice).
  2. Run `judgeCompositeCandidate` on each candidate and take `pickBestComposite`.
  3. Persist the winner to R2 (`buildGenerationAssetKey`).
- **Fallback ladder:**
  1. Attempt 2 adds the judge's defects to the prompt ("fix: …") with new seeds.
  2. Then the pose is switched (`hold`/`hold_two_hands` → `table`; `beside` → the unchanged creator).
  3. Then the **unchanged preset**, with the product shown only in shots (+1 shot).

  The video never fails because of the product. Each step is recorded in `fallbacks[]`.
- **Safety:** a moderation rejection counts as a failed candidate. We reuse the existing neutral-rewrite logic, but never drop the product reference.
- **If the judge is unavailable** (OpenAI down), we accept candidate 1 and log `fallbacks: judge_unavailable`. Quality comes first, but we don't fail a paid video.
- **Workflow** (`workers/video-generation-workflow.ts`): when `payload.product` is set (v2 avatar only), run `compose_product_frame` after the script and before the take. Then `generate_presenter_take` gets `imageUrl` = the composite instead of the preset (the executor already accepts `imageUrl`), and `presetPrompt` = preset prompt + `buildTakeProductClause`.
- **Take check:** after the take, `inspectRemoteMedia` samples frames and `judgeTakeFrames` writes `takeCheck`. It is log-only (decision 4). Phase 7 uses it to place shots over warped moments.
- **Tests:**
  - composite flow with fake FLUX and judge: approval, re-roll, every ladder step, a resumed job not paid twice
  - workflow: with no product, the step list is unchanged; with a product, the take uses the composite URL
- **Owner:** deploy the executor, then the workflow.

### Phase 5: Product-aware script
- **`lib/video-script/generate-script-pack.ts`:** when the payload has a product, add a product block:
  - name, category, visible label text, pose, the user's brief
  - UGC-ad structure: hook 0–3s with the product visible → problem → product moment → 2–3 benefits → result → CTA
- **Scene field `productBeat?: "hero" | "detail" | "in_use" | "lifestyle" | null`** in `lib/video-script/types.ts`. It is optional, so old rows are unaffected.
- **Claims guard:**
  - Use only the brief and the printed label.
  - Never invent prices, discounts, certifications, medical claims, results or comparisons.
  - Sensitive categories get compliant phrasing.
  - `lib/video-quality/script-review.ts` gets a `product_claims` check.
- **Optional "say it like" pronunciation field.** ElevenLabs only; Pruna reads the script as written.
- **Tests:** prompt contains the product block only when a product is set (non-product prompt byte-identical), `productBeat` validation, claims-check cases.

### Phase 6: 3D product shots
- **`lib/ugc-product/shots.ts`** (pure): plans 2/3/4 shots from the scenes that have a `productBeat`, picks the shot type (orbit only when allowed), and writes the prompts. Prompts follow the Pruna reference style from memory `pruna-prompt-format`: shot type first, "the bottle from the first image", precise framing, "no people; hands only", an explicit audio line (muted anyway).
- **Executor action `generate_product_shot`:**
  1. FLUX 2 Max hero still (2 MP, product references, setting from the analysis) → R2.
  2. `buildPVideo2ProReferenceInput`: still as the first frame, product photos as references, 5s, 768p, cost mode. Ultra adds `p-video-upscale` to 1080p.
  3. R2, streamed (never `arrayBuffer`).
  4. QA: `inspectRemoteMedia` samples 3 frames and `judgeTakeFrames` checks them against the product.
  5. On failure, re-roll once with a new seed, then fall back to `"card"`.
- **Workflow:** shots run in `inReplicateBatches` (limit 2) **in parallel with** the presenter take. Results go to `product_reference.shots`.
- **Capacity:** shot jobs count toward the generation's Replicate concurrency (`lib/video-workflow/capacity.ts`). No change to queue logic.
- **Tests:** shot planning (counts, orbit rule, never in the first or last scene), shot flow with fake providers, card fallback.

### Phase 7: Renderer
- **`lib/remotion/v2-effects.ts` `presenterShots()`:** an optional `product` arg with the face and product boxes and the product-beat frame windows.
  - Product beats get a **medium framing that keeps the product in frame**.
  - Non-product beats may use the face close-up.
  - **Without the arg, the output is identical to today.**
- **`lib/remotion/build-input-props.ts`:** cutaway segments replace the take's picture during product beats, cut at sentence boundaries, 1.5–3s each.
  - Never in the first 2.5s or on the last line.
  - At most 30% of the runtime.
  - Placed over warped moments from `takeCheck` when possible.
  - The voice keeps playing from `takeVoiceUrl`. Shots are muted.
- **`remotion/ProductCard.tsx`:** the 2.5D fallback.
- **`remotion/ProductEndCard.tsx`:** product, name and CTA from the script, shown only when `endCard` is set.
- **Types:** `lib/remotion/types.ts` gets optional `productShots` and `productEndCard`.
- **Tests:** render-props snapshot for a non-product UGC fixture (unchanged), product fixture placement rules, render smoke test.
- **Owner:** redeploy the Remotion site.

### Phase 8: Billing, hardening, launch
- **`lib/billing/credits.ts`:** a `product` line on the avatar estimate, with the numbers from §9. **No change without a product** (the existing economics tests plus a new guard).
- **Unit economics** (`lib/billing/unit-economics.ts`, `tests/billing/economics.test.mjs`): FLUX 2 Max images and reference shots added. The margin is asserted ≥ 55% at $0.0083 per credit.
- **PostHog events** (`posthog-only-tracking` rules; never on billing or video paths):
  - `product_uploaded`
  - `product_analysis_warning`
  - `product_fallback_taken`
  - `product_video_completed`
- **Failure-matrix tests (§8), `docs/ugc-product/runbook.md`** (deploy order, flag, how to read the `fallbacks` log), and memory updates.
- **Owner:** test lotion, phone, perfume, sneaker, laptop and car on dev, then deploy.

**Deploy order at the end:**
1. Migration (dev, then prod)
2. Executor secrets
3. Executor
4. Workflow
5. Remotion site
6. Merge to main (Cloudflare build)

---

## 7. Not breaking anything

- All new logic lives in `lib/ugc-product/`. Existing functions only gain **optional** params.
- With no product attached, the step list, prompts, render props and credits are byte-identical. Guard tests cover the take prompt (done), the script prompt, the render props and the credit estimate.
- No flag. It's hidden until the form ships. Pipeline v2 only. Pipeline v1 UGC and 3D Character are untouched.
- Executor rules:
  - no static SDK imports (the startup test stays green)
  - stream media
  - every paid call is behind a `WorkflowJobKey`, so it is never paid twice
- No paid test generations by Claude. Fake providers in tests. The owner tests on dev behind the allowlist.

---

## 8. Failure scenarios

| Scenario | Handling |
|---|---|
| Not a product / several products / a person / a collage | Replace photo required (Phase 2) |
| Low resolution | < 512 px rejected; < 1024 px warned |
| Blurry, dark, watermark, screenshot, small in frame | Warning + Use anyway |
| Transparent / glass / chrome | Material line in the prompt; push_in instead of orbit |
| Dense label text | No orbit without an angle photo; the judge weighs the label |
| Blocked category | Rejected before any charge; checked again in the workflow |
| Sensitive category | Claims guard; never consumed on camera |
| Wrong size guess | Pose chip; the prompt uses the cm estimate |
| Composite changes the face, product, label or hands, or covers the mouth | Judge rejects → attempt 2 with the defects as fixes → fallback ladder |
| FLUX safety rejection | Counts as a failed candidate → neutral rewrite → ladder |
| Judge / OpenAI down | Accept candidate 1, log it |
| Product warps in the take | Logged (`takeCheck`); cutaways placed over the warped moment |
| A shot garbles the label or shows people | Re-roll once → 2.5D card |
| Provider down or rate-limited | Existing retry, backoff and job resume; ladder or card after the last attempt |
| Workflow retry after a paid step | Job keys resume, never pay twice |
| Tampered or expired upload key | `resolveUserImages` rejects it before charge |
| Analysis abuse | 30/day per user on top of the upload limits |
| Aspect mismatch | Composite made at the video aspect |
| Pruna voice runs long | Existing `guardSpokenLength` |

---

## 9. Cost and credits

Provider cost per video (FLUX 2 Max ≈ $0.10 at 2 MP, reference clip $0.025/s + $0.005 per reference image):

| | 30s | 60s | 90s |
|---|---|---|---|
| Analysis + composite (2 × FLUX 2 Max) + judge | $0.23 | $0.23 | $0.23 |
| Shots (still + 5s clip + refs + QA ≈ $0.25 each) | 2 → $0.50 | 3 → $0.75 | 4 → $1.00 |
| **High total** | **≈ $0.73** | **≈ $0.98** | **≈ $1.23** |
| Ultra (+1080p upscale ≈ $0.10/shot) | ≈ $0.93 | ≈ $1.28 | ≈ $1.63 |

Add-on at the lowest credit value ($0.0083):

| | 30s | 60s | 90s |
|---|---|---|---|
| High | **+200** (~56% margin) | **+300** (~61%) | **+400** (~63%) |
| Ultra | **+275** (~59%) | **+400** (~61%) | **+525** (~63%) |

Re-rolls and attempt 2 are an average-case allowance. Phase 8 confirms these numbers against real costs from the dev tests.

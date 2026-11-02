# Video capacity queue: test and rollout

How the queue works: `docs/video-pipeline-v2.md` → "Capacity queue".
Load model: `npm run video-queue:simulate` (real ledger, virtual clock).

## 1. Before deploying (local, free)

```bash
npm run test:video-queue        # migration, ledger, workflow slots, dashboard (34 tests)
npm run test:video-queue-load   # 50/200 bursts, steady load, overload (~30 s)
npm run test:video-audio        # voice + music previews
npm run video-queue:simulate    # prints the wait report below
```

Simulated waits (ElevenLabs Creator pool, 60% Faceless / 25% UGC / 15% AI Film):

| Scenario | Wait p50 | Wait max | Timeouts | Starter p50 | Ultra p50 |
|---|---|---|---|---|---|
| 50 at once | 1.2 min | 3.8 min | 0 | 3.5 min | 0 |
| 200 at once | 11.4 min | 25.5 min | 0 | 17.2 min | 0.3 min |
| 200 at once, ElevenLabs Pro (`VOICE_UNITS=20`) | 4.5 min | 15.5 min | 0 | 10.4 min | 0.2 min |
| 5 videos/min for an hour | 0 | 0.2 min | 0 | 0 | 0 |
| 12 videos/min for 30 min | 0.3 min | 24.6 min | 0 | 7.3 min | 0 |

## 2. Deploy to dev (in this order)

1. **Migration** `supabase/migrations/20261102130000_video_queue_state.sql` (done on dev).
2. **Executor:** `npm run video-executor:deploy` (new actions `get_capacity_profile`,
   `set_queue_state`, `clear_queue_state`).
3. **Workflow:**
   `WRANGLER_SEND_METRICS=false NODE_OPTIONS=--dns-result-order=ipv4first npx wrangler deploy --dry-run --config wrangler.video-workflow.jsonc`,
   then `npm run video-workflow:deploy` (adds the Durable Object).
4. **Next app** (dashboard queue display + R2 previews).
5. **Credit scheduler** (stalled sweep skips waiting videos; 70-min queue backstop).

## 3. Test on dev

**A. Nothing changed for normal use (mode `shadow`, the default)**
- [ ] Make one video of each type: Faceless (Moving, Animated AI, Stock),
      Gameplay, UGC, 3D Character, AI Film, AI Clip. All complete as before.
- [ ] Voice and music previews play instantly on every create page (music stops at 10 s).
- [ ] `curl -H "Authorization: Bearer $VIDEO_WORKFLOW_TRIGGER_SECRET" "$VIDEO_WORKFLOW_URL/capacity"`
      shows `mode: "shadow"`, `granted` / `released` counts rising, `avgHoldMs` per gate,
      `inflightUnits` back to 0 when idle.

**B. Force a queue (tiny pool, mode `on`)**
1. In `wrangler.video-workflow.jsonc` set `"VIDEO_CAPACITY_MODE": "on"` and
   `"VIDEO_CAPACITY_VOICE_UNITS": "2"` (room for one v3 call), redeploy the workflow.
2. Start 3 Faceless videos within a few seconds (two accounts if you can: one
   Pro, one Starter).
- [ ] Home "In progress" shows a clock on the Voice step and
      "CreatVid is busy right now. Your video is #2 in line for a voice slot ...".
- [ ] Projects tiles show "Queued · #N".
- [ ] Each video starts by itself when the one ahead finishes; all three complete.
- [ ] The Pro account's video got its voice slot before the Starter one's
      (when both were waiting at the same time).
- [ ] `/capacity` shows `waiting` > 0 while they wait, `avgWaitMs` afterwards.
- [ ] Worker logs: `video_capacity_queued`, then `video_capacity_acquire`.

**C. Timeout and refund (optional, takes an hour)**
- With the tiny pool, start a video and keep the pool busy (or temporarily set
  `VIDEO_CAPACITY_VOICE_UNITS` to `1` and start several Faceless v3 videos). A video
  still waiting after 60 minutes fails with "...waited more than 60 minutes in the
  queue... Your credits have been refunded. (code: queue_timeout)" and its credits return.

**D. Fail open**
- [ ] Set `"VIDEO_CAPACITY_MODE": "off"`, redeploy: videos run with no slot steps.
- Restore `VIDEO_CAPACITY_VOICE_UNITS` to `10` and the mode you want afterwards.

## 4. Production rollout

1. Run the migration on **prod** (SQL editor) before merging to main.
2. Merge; deploy executor → workflow (mode **`shadow`**, voice units **10**) → Next app → credit scheduler.
3. Leave shadow on for 1-2 days. Check `/capacity` daily:
   - `wouldWait` per gate = how often a gate was full (would have queued).
   - `avgHoldMs` (voice should be ~20-60 s) feeds the "starts in ~N min" estimate.
   - `video_capacity_fail_open` in logs should be ~0.
4. Switch to **`on`** (`VIDEO_CAPACITY_MODE`) and redeploy the workflow only.
5. When ElevenLabs is upgraded to Pro: `VIDEO_CAPACITY_VOICE_UNITS` = `20`, redeploy the workflow.

## 5. Watching it

- `/capacity`: per gate `inflightUnits`/`limit`, `waiting`, `avgHoldMs`, `avgWaitMs`, `maxWaitMs`, `expired`.
- Logs: `video_capacity_queued` (someone waited), `video_capacity_fail_open`,
  `video_capacity_bookkeeping_failed`, `queue_timeout_sweep_completed` (scheduler).
- Upgrade signal: `avgWaitMs` for voice regularly above 3-5 minutes, or any `queue_timeout`.

## 6. Rollback

- Fastest: `VIDEO_CAPACITY_MODE` = `"off"` and redeploy the workflow (seconds; no code change).
  Videos already waiting simply continue on their next check.
- Previews do not depend on the queue. The migration's columns are inert when unused.

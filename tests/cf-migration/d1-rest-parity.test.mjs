// Phase 3b parity: the lib/db functions themselves, called through supabase-js exactly as the app
// calls them, on Supabase and on D1:
//   Supabase: PGlite with the Supabase migrations, answered the way PostgREST answers (pg-rest.mjs),
//             with the real roles, grants and row-level security policies.
//   D1:       a local D1 behind lib/db/d1/rest.ts (createD1Client).
// Every step's data, count, status and error code must match, and so must all 21 tables afterwards.
// Every exported lib/db function must be called by some scenario. Offline: nothing remote is touched.
//   node tests/cf-migration/d1-rest-parity.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { createLocalSupabase } from "../../scripts/cf-migration/local-postgres.mjs";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import { createLocalD1 } from "./d1-local.mjs";
import { DAY, fixedId as id, HOUR, makeBaseEngines, MIN, normalise } from "./parity-common.mjs";
import { createPgRestFetch } from "./pg-rest.mjs";

const lib = await loadScriptModule("tests/cf-migration/lib-db-entry.ts");
const pg = await createLocalSupabase(process.cwd(), { supabaseGrants: true });
const d1 = await createLocalD1();
test.after(async () => {
  await pg.close();
  await d1.dispose();
});

const MODULES = ["affiliate", "assetReviews", "billing", "credits", "productReferences", "profiles", "rateLimits",
  "scheduledPosts", "socialAccounts", "videoGenerations", "videoJobs"];
const TABLES = Object.keys(lib.d1.COLUMN_KINDS).sort();

const FIXED = {
  userA: id(1), userB: id(2),
  v1: id(11), v2: id(12), v3: id(13), v4: id(14), v5: id(15), v6: id(16), missing: id(19),
  g1: id(21), g2: id(22), g3: id(23), g4: id(24), g5: id(25),
  ytA: id(31), ytOld: id(32), ttA: id(33), igB: id(34),
};
const LABEL_OF = new Map(Object.entries(FIXED).map(([name, value]) => [value, name]));
const { userA: A, userB: B } = FIXED;

const base = makeBaseEngines({ lib: lib.d1, pg, d1, tables: TABLES, labelOf: LABEL_OF });
const noAuth = { accessToken: async () => "test" };
const ENGINES = [
  { ...base.postgres, client: (userId) => lib.createClient("https://pg.invalid", "test", { global: { fetch: createPgRestFetch(pg, lib.d1, { userId }) }, ...noAuth }) },
  { ...base.cloudflare, client: (userId) => lib.d1.createD1Client(d1.db, { userId }) },
];

// Every exported lib/db function, wrapped to record that a scenario called it.
const called = new Set();
const fns = Object.fromEntries(MODULES.map((mod) => [mod, Object.fromEntries(Object.entries(lib[mod])
  .filter(([, value]) => typeof value === "function")
  .map(([name, fn]) => [name, (...args) => {
    called.add(`${mod}.${name}`);
    return fn(...args);
  }]))]));

/** Codes whose message is the same text on both. For the rest Postgres names the constraint and SQLite does not. */
const SAME_MESSAGE = new Set(["P0001", "PGRST116", "PGRST204", "42501", "22P02"]);
const errorShape = (e) => (e ? { code: e.code ?? null, ...(SAME_MESSAGE.has(e.code) ? { message: e.message } : {}) } : null);

function context(engine, t0) {
  const steps = [];
  const at = (offset = 0) => new Date(t0 + offset).toISOString();
  const service = engine.client(null);
  const users = new Map();
  const clientFor = (userId) => {
    if (!userId) return service;
    if (!users.has(userId)) users.set(userId, engine.client(userId));
    return users.get(userId);
  };
  return {
    at,
    steps,
    users: (...ids) => engine.users(...ids),
    seed: (table, rows) => engine.seed(table, rows),
    set: (table, where, patch) => engine.set(table, where, patch),
    /** Calls lib/db functions with the service client, or a signed-in user's (`as`). Returns `data`. */
    async run(step, fn, { as = null, unordered = false, map = (data) => data } = {}) {
      try {
        const result = await fn(fns, clientFor(as));
        steps.push({ step, as: as && LABEL_OF.get(as), unordered, data: map(result.data ?? null), count: result.count ?? null,
          status: result.status, error: errorShape(result.error) });
        return result.data;
      } catch (error) {
        steps.push({ step, as: as && LABEL_OF.get(as), thrown: { name: error?.name, ...errorShape(error) } });
        return undefined;
      }
    },
  };
}

const scenarios = [];
const scenario = (name, run) => scenarios.push({ name, run });

async function runOn(engine, sc) {
  await engine.reset();
  const t0 = Date.now();
  const s = context(engine, t0);
  await sc.run(s);
  const out = normalise(await engine.snapshot(), s.steps, t0, { tables: TABLES, kinds: lib.d1.COLUMN_KINDS, labelOf: LABEL_OF });
  // A list read without ORDER BY comes back in no promised order: compare it as a set.
  for (const step of out.steps) {
    if (step.unordered && Array.isArray(step.data)) step.data = [...step.data].sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y)));
  }
  return out;
}

const VIDEO = { prompt: "A short video", duration_seconds: 30, aspect: "9:16", generator_family: "faceless", video_type: "moving" };

// ---- scenarios ----

scenario("video reads: columns, ordering, single / maybeSingle, counts, bad ids, other users' rows", async (s) => {
  await s.users(A, B);
  await s.seed("video_generations", [
    { ...VIDEO, id: FIXED.v1, user_id: A, title: "one", status: "completed", video_url: "https://x/1.mp4", scenes: [{ n: 1 }],
      created_at: s.at(-5 * HOUR), completed_at: s.at(-3 * HOUR) },
    { ...VIDEO, id: FIXED.v2, user_id: A, title: "two", status: "completed", created_at: s.at(-4 * HOUR), completed_at: s.at(-2 * HOUR) },
    { ...VIDEO, id: FIXED.v3, user_id: A, title: "three", status: "running", created_at: s.at(-3 * HOUR) },
    { ...VIDEO, id: FIXED.v4, user_id: A, title: "four", status: "failed", generator_family: "ai_film", video_type: null, created_at: s.at(-2 * HOUR) },
    { ...VIDEO, id: FIXED.v5, user_id: B, title: "five", status: "completed", video_url: "https://x/5.mp4", created_at: s.at(-HOUR) },
    // Completed with no completed_at: Postgres sorts it first in a descending order (NULLS FIRST).
    { ...VIDEO, id: FIXED.v6, user_id: A, title: "six", status: "completed", video_url: "https://x/6.mp4", created_at: s.at(-6 * HOUR) },
  ]);
  const v = (m) => m.videoGenerations;
  await s.run("get", (m, db) => v(m).getVideoGeneration(db, FIXED.v1));
  await s.run("get missing", (m, db) => v(m).getVideoGeneration(db, FIXED.missing));
  await s.run("get bad uuid", (m, db) => v(m).getVideoGeneration(db, "not-a-uuid"));
  await s.run("get upper-case uuid", (m, db) => v(m).getVideoGenerationFields(db, FIXED.v1.toUpperCase(), ["id", "title"]));
  await s.run("fields", (m, db) => v(m).getVideoGenerationFields(db, FIXED.v1, ["id", "title", "status", "scenes", "completed_at"]));
  await s.run("fields unknown column", (m, db) => v(m).getVideoGenerationFields(db, FIXED.v1, ["id", "nope"]));
  await s.run("owned fields, other user", (m, db) => v(m).getOwnedVideoGenerationFields(db, FIXED.v1, B, ["id"]));
  await s.run("owned fields", (m, db) => v(m).getOwnedVideoGenerationFields(db, FIXED.v1, A, ["id", "user_id"]));
  await s.run("fields for any user", (m, db) => v(m).getVideoGenerationFieldsForUser(db, FIXED.v5, undefined, ["id", "user_id"]));
  await s.run("fields for user", (m, db) => v(m).getVideoGenerationFieldsForUser(db, FIXED.v5, A, ["id"]));
  await s.run("family", (m, db) => v(m).findOwnedVideoOfFamily(db, FIXED.v4, A, "ai_film", ["id", "generator_family", "status"]));
  await s.run("family wrong", (m, db) => v(m).findOwnedVideoOfFamily(db, FIXED.v4, A, "faceless", ["id"]));
  await s.run("completed family", (m, db) => v(m).findOwnedCompletedVideoOfFamily(db, FIXED.v1, A, "faceless"));
  await s.run("completed family, failed", (m, db) => v(m).findOwnedCompletedVideoOfFamily(db, FIXED.v4, A, "ai_film"));
  await s.run("history", (m, db) => v(m).listVideoHistory(db, A, ["id", "title", "created_at", "status"]));
  await s.run("schedulable", (m, db) => v(m).listSchedulableVideos(db, A));
  await s.run("for scheduling", (m, db) => v(m).getOwnedVideoForScheduling(db, FIXED.v1, A));
  await s.run("for scheduling, other user", (m, db) => v(m).getOwnedVideoForScheduling(db, FIXED.v5, A));
  await s.run("count", (m, db) => v(m).countVideoGenerations(db));
  // A signed-in user's client sees only the user's rows (row-level security).
  await s.run("user: own", (m, db) => v(m).getVideoGeneration(db, FIXED.v1), { as: A });
  await s.run("user: other's", (m, db) => v(m).getVideoGeneration(db, FIXED.v5), { as: A });
  await s.run("user: history of other", (m, db) => v(m).listVideoHistory(db, B, ["id"]), { as: A });
  await s.run("user: count", (m, db) => v(m).countVideoGenerations(db), { as: B });
});

const months = (s, n, offset = 0) => lib.d1.addMonths(s.at(offset), n);

/** A customer, an active monthly subscription and its paid term, through the lib/db functions. */
async function activePlan(s, user, { plan = "starter", sub = `sub_${LABEL_OF.get(user)}`, payment = `pay_${LABEL_OF.get(user)}` } = {}) {
  const cus = `cus_${LABEL_OF.get(user)}`;
  await s.run("customer", (m, db) => m.billing.insertBillingCustomerIfMissing(db, { provider: "dodo", user_id: user, customer_id: cus }));
  await s.seed("billing_subscriptions", [{
    provider: "dodo", subscription_id: sub, user_id: user, customer_id: cus, product_id: `prod_${plan}`, status: "active",
    cancel_at_period_end: false, period_start: s.at(-HOUR), period_end: months(s, 1, -HOUR), observed_at: s.at(-HOUR),
    plan_id: plan, billing_interval: "monthly",
  }]);
  return s.run("paid term", (m, db) => m.billing.applyProviderPaidTerm(db, {
    p_user_id: user, p_provider: "dodo", p_payment_reference: payment, p_plan_id: plan, p_interval: "monthly",
    p_starts_at: s.at(-HOUR), p_ends_at: months(s, 1, -HOUR),
  }));
}

const createVideo = (s, user, gen, amount = 100, extra = {}) => s.run(`create ${LABEL_OF.get(gen)}`, (m, db) => m.credits.createGenerationWithCredits(db, {
  p_user_id: user, p_generation_id: gen, p_amount: amount, p_lines: [{ item: "base", credits: amount }],
  p_generation: { ...VIDEO, ...extra }, p_rate_version: "v2",
}));

scenario("video writes: patches, write-once columns, running only, queue, stalls, status credits, deletes", async (s) => {
  await s.users(A, B);
  await activePlan(s, A);
  const v = (m) => m.videoGenerations;
  for (const gen of [FIXED.g1, FIXED.g2, FIXED.g3, FIXED.g4, FIXED.g5]) await createVideo(s, A, gen);
  await createVideo(s, A, FIXED.g1); // the same id again
  await createVideo(s, B, FIXED.missing, 100); // no credits
  await s.run("account", (m, db) => m.credits.getCreditAccount(db, A));
  await s.run("account owner", (m, db) => m.credits.getCreditAccountOwner(db, A));
  await s.run("account none", (m, db) => m.credits.getCreditAccount(db, B));
  await s.run("user: own account", (m, db) => m.credits.getCreditAccount(db, A), { as: A });
  await s.run("user: other account", (m, db) => m.credits.getCreditAccount(db, A), { as: B });
  await s.run("refresh", (m, db) => m.credits.refreshCreditAccount(db, { p_user_id: A }));

  await s.run("patch", (m, db) => v(m).updateVideoGeneration(db, FIXED.g1, { title: "Renamed", current_step: "voicing", scenes: [{ n: 1 }], updated_at: "2000-01-01T00:00:00.000Z" }));
  await s.run("write once", (m, db) => v(m).updateVideoGenerationIfUnset(db, FIXED.g1, "script_rollout", { script_rollout: { version: 1, cohort: "control" } }));
  await s.run("write once again", (m, db) => v(m).updateVideoGenerationIfUnset(db, FIXED.g1, "script_rollout", { script_rollout: { version: 1, cohort: "candidate" } }));
  await s.run("owned write once, other user", (m, db) => v(m).updateOwnedVideoGenerationIfUnset(db, FIXED.g1, B, "story_plan", { story_plan: { x: 1 } }));
  await s.run("owned write once", (m, db) => v(m).updateOwnedVideoGenerationIfUnset(db, FIXED.g1, A, "story_plan", { story_plan: { x: 2 } }));
  await s.run("running only", (m, db) => v(m).updateRunningVideoGeneration(db, FIXED.g1, { current_step: "rendering" }));
  await s.run("queue", (m, db) => v(m).updateVideoGeneration(db, FIXED.g2, { queue_state: { gate: "render", position: 3 }, queued_at: s.at(-2 * HOUR) }));
  await s.run("clear queue", (m, db) => v(m).clearVideoGenerationQueue(db, FIXED.g2));
  await s.run("clear queue again", (m, db) => v(m).clearVideoGenerationQueue(db, FIXED.g2));
  await s.run("queue g4 long ago", (m, db) => v(m).updateVideoGeneration(db, FIXED.g4, { queue_state: { gate: "media", position: 1 }, queued_at: s.at(-3 * HOUR) }));
  await s.run("queue g5 just now", (m, db) => v(m).updateVideoGeneration(db, FIXED.g5, { queue_state: { gate: "voice", position: 2 }, queued_at: s.at(-MIN) }));
  await s.run("queue timed out", (m, db) => v(m).failQueueTimedOutVideoGenerations(db, s.at(-HOUR), "Queue timed out"), { unordered: true });
  await s.run("complete", (m, db) => v(m).updateVideoGeneration(db, FIXED.g1, { status: "completed", video_url: "https://x/g1.mp4", completed_at: s.at() }));
  await s.run("running only, completed", (m, db) => v(m).updateRunningVideoGeneration(db, FIXED.g1, { status: "failed" }));
  await s.run("completed is immutable", (m, db) => v(m).updateVideoGeneration(db, FIXED.g1, { status: "failed" }));
  await s.run("unknown column", (m, db) => v(m).updateVideoGeneration(db, FIXED.g1, { nope: 1 }));
  await s.run("user: may not write videos", (m, db) => v(m).updateVideoGeneration(db, FIXED.g3, { title: "mine" }), { as: A });
  // One stalled video: with several, each refund's balance_after depends on the order the rows are
  // visited, which neither database promises.
  await s.run("queue g2 again", (m, db) => v(m).updateVideoGeneration(db, FIXED.g2, { queue_state: { gate: "voice", position: 1 }, queued_at: s.at(-MIN) }));
  await s.run("stalled, aborted", (m, db) => v(m).failStalledVideoGenerations(db, s.at(MIN), "Stalled", { signal: AbortSignal.abort() }));
  await s.run("stalled", (m, db) => v(m).failStalledVideoGenerations(db, s.at(MIN), "Stalled"), { unordered: true });
  await s.run("refund twice", (m, db) => m.credits.refundGenerationCredits(db, { p_user_id: A, p_generation_id: FIXED.g3, p_reason: "again" }));
  await s.run("refund the queued one", (m, db) => m.credits.refundGenerationCredits(db, { p_user_id: A, p_generation_id: FIXED.g5, p_reason: "manual" }));
  await s.run("due sweep", (m, db) => m.credits.refreshDueCreditAccounts(db, { p_limit: 10 }));
  await s.run("due sweep, aborted", (m, db) => m.credits.refreshDueCreditAccounts(db, { p_limit: 10 }, { signal: AbortSignal.abort() }));
  await s.run("delete running", (m, db) => v(m).deleteOwnedFinishedVideoGeneration(db, FIXED.g5, A));
  await s.run("delete, other user", (m, db) => v(m).deleteOwnedFinishedVideoGeneration(db, FIXED.g3, B));
  await s.run("delete", (m, db) => v(m).deleteOwnedFinishedVideoGeneration(db, FIXED.g3, A));
  await s.run("after", (m, db) => v(m).getVideoGenerationFields(db, FIXED.g1, ["id", "status", "title", "script_rollout", "story_plan", "current_step", "updated_at"]));
});

scenario("social accounts and scheduled posts: claims, retries, stale uploads, cancels, user access", async (s) => {
  await s.users(A, B);
  await s.seed("video_generations", [
    { ...VIDEO, id: FIXED.v1, user_id: A, title: "one", status: "completed", video_url: "https://x/1.mp4", completed_at: s.at(-HOUR) },
    { ...VIDEO, id: FIXED.v5, user_id: B, title: "five", status: "completed", video_url: "https://x/5.mp4", completed_at: s.at(-HOUR) },
  ]);
  const a = (m) => m.socialAccounts;
  const p = (m) => m.scheduledPosts;
  const account = (id, platform, extra) => ({ id, user_id: A, platform, access_token_encrypted: "enc", ...extra });
  await s.run("insert yt", (m, db) => a(m).insertSocialAccount(db, account(FIXED.ytA, "youtube", {
    platform_account_id: "UC1", display_name: "A tube", refresh_token_encrypted: "r1", scopes: ["s1", "s2"], metadata: { k: 1 },
    created_at: s.at(-3 * HOUR), updated_at: s.at(-3 * HOUR), last_verified_at: s.at(-2 * DAY) })));
  await s.run("insert old yt", (m, db) => a(m).insertSocialAccount(db, account(FIXED.ytOld, "youtube", {
    status: "needs_reauth", created_at: s.at(-2 * HOUR), last_verified_at: s.at(-3 * DAY) })));
  await s.run("insert tiktok", (m, db) => a(m).insertSocialAccount(db, account(FIXED.ttA, "tiktok", {
    platform_account_id: "tt1", created_at: s.at(-HOUR), last_verified_at: s.at() })));
  await s.run("insert duplicate id", (m, db) => a(m).insertSocialAccount(db, account(FIXED.ttA, "tiktok", {})));
  await s.run("insert bad platform", (m, db) => a(m).insertSocialAccount(db, account(FIXED.missing, "myspace", {})));
  await s.run("user: insert for someone else", (m, db) => a(m).insertSocialAccount(db, { ...account(FIXED.igB, "instagram", {}), user_id: A }), { as: B });
  await s.run("user: insert own", (m, db) => a(m).insertSocialAccount(db, { ...account(FIXED.igB, "instagram", { created_at: s.at(-HOUR) }), user_id: B }), { as: B });
  await s.run("list", (m, db) => a(m).listSocialAccounts(db, A));
  await s.run("user: list other's", (m, db) => a(m).listSocialAccounts(db, A), { as: B });
  await s.run("find", (m, db) => a(m).findSocialAccountId(db, A, "youtube", "UC1"));
  await s.run("find none", (m, db) => a(m).findSocialAccountId(db, A, "youtube", "nope"));
  await s.run("youtube by channel", (m, db) => a(m).findYouTubeAccount(db, A, "UC1"));
  await s.run("youtube without channel", (m, db) => a(m).findYouTubeAccount(db, A, null));
  await s.run("owned", (m, db) => a(m).getOwnedSocialAccount(db, FIXED.ytA, A, "youtube"));
  await s.run("owned wrong platform", (m, db) => a(m).getOwnedSocialAccount(db, FIXED.ytA, A, "tiktok"));
  await s.run("owned connected, needs reauth", (m, db) => a(m).getOwnedConnectedSocialAccount(db, FIXED.ytOld, A, "youtube"));
  await s.run("owned connected", (m, db) => a(m).getOwnedConnectedSocialAccount(db, FIXED.ytA, A, "youtube"));
  await s.run("get", (m, db) => a(m).getSocialAccount(db, FIXED.ttA));
  await s.run("count others", (m, db) => a(m).countOtherSocialAccounts(db, A, "youtube", FIXED.ytA));
  await s.run("to recheck", (m, db) => a(m).listYouTubeAccountsToRecheck(db, s.at(-DAY)));
  await s.run("update", (m, db) => a(m).updateSocialAccount(db, FIXED.ttA, { display_name: "tt", metadata: { open_id: "o" } }));
  await s.run("update returning", (m, db) => a(m).updateSocialAccountReturning(db, FIXED.ytA, { status: "connected", last_verified_at: s.at() }));
  await s.run("update returning, missing", (m, db) => a(m).updateSocialAccountReturning(db, FIXED.missing, { status: "connected" }));
  await s.run("user: update other's", (m, db) => a(m).updateSocialAccount(db, FIXED.ytA, { display_name: "hijack" }), { as: B });

  const yt = { platform: "youtube", socialAccountId: FIXED.ytA, settings: { privacy: "unlisted" } };
  const tt = { platform: "tiktok", socialAccountId: FIXED.ttA, settings: {} };
  const post = (label, targets, scheduledAt, as) => s.run(label, (m, db) => p(m).createScheduledPostWithTargets(db, {
    p_video_generation_id: FIXED.v1, p_title: " Post ", p_description: "d", p_scheduled_at: scheduledAt, p_timezone: "UTC",
    p_youtube_privacy_status: "unlisted", p_targets: targets }), { as });
  const post1 = await post("post", [yt, tt], s.at(DAY), A);
  const post2 = await post("post soon", [tt], s.at(2 * HOUR), A);
  await post("post, service client", [tt], s.at(DAY), null);
  await post("post, other user's video", [tt], s.at(DAY), B);
  await s.run("posts", (m, db) => p(m).listScheduledPosts(db, A));
  await s.run("user: own posts", (m, db) => p(m).listScheduledPosts(db, A), { as: A });
  await s.run("user: other's posts", (m, db) => p(m).listScheduledPosts(db, A), { as: B });
  await s.run("upcoming", (m, db) => p(m).countUpcomingScheduledPosts(db, A, s.at()));
  await s.run("due", (m, db) => p(m).listDueScheduledPosts(db, s.at(3 * HOUR), 10));
  await s.run("post row", (m, db) => p(m).getScheduledPost(db, post1));
  await s.run("targets", (m, db) => p(m).listScheduledTargets(db, A), { unordered: true });
  const pending = (await s.run("pending", (m, db) => p(m).listPendingTargets(db, post1), { unordered: true })) ?? [];
  const ytTarget = pending.find((t) => t.platform === "youtube")?.id;
  const ttTarget = pending.find((t) => t.platform === "tiktok")?.id;
  await s.run("target", (m, db) => p(m).getScheduledTarget(db, ytTarget));
  await s.run("claim", (m, db) => p(m).claimPendingTarget(db, ytTarget));
  await s.run("claim again", (m, db) => p(m).claimPendingTarget(db, ytTarget));
  await s.run("claim upload", (m, db) => p(m).claimTargetForUpload(db, ytTarget, 1, s.at()));
  await s.run("claim upload again", (m, db) => p(m).claimTargetForUpload(db, ytTarget, 2, s.at()));
  await s.run("fail tiktok", (m, db) => p(m).updateScheduledTarget(db, ttTarget, { status: "failed", error_message: "boom" }));
  await s.run("retry, other user", (m, db) => p(m).retryFailedTarget(db, ttTarget, B));
  await s.run("retry", (m, db) => p(m).retryFailedTarget(db, ttTarget, A));
  await s.run("retry again", (m, db) => p(m).retryFailedTarget(db, ttTarget, A));
  const post2Target = ((await s.run("pending soon", (m, db) => p(m).listPendingTargets(db, post2))) ?? [])[0]?.id;
  await s.run("uploading, no attempt time", (m, db) => p(m).updateScheduledTarget(db, post2Target, { status: "uploading" }));
  await s.run("stale uploads", (m, db) => p(m).requeueStaleUploads(db, s.at(MIN), "Upload stalled"), { unordered: true });
  await s.run("recompute", (m, db) => p(m).recomputeScheduledPostStatus(db, { p_scheduled_post_id: post1 }));
  await s.run("user: recompute own", (m, db) => p(m).recomputeScheduledPostStatus(db, { p_scheduled_post_id: post1 }), { as: A });
  await s.run("user: recompute other's", (m, db) => p(m).recomputeScheduledPostStatus(db, { p_scheduled_post_id: post1 }), { as: B });
  await s.run("posts of account", (m, db) => p(m).listPostIdsForAccount(db, FIXED.ttA, A), { unordered: true });
  await s.run("user: update other's target", (m, db) => p(m).updateScheduledTarget(db, ytTarget, { error_message: "x" }), { as: B });
  await s.run("user: update own target", (m, db) => p(m).updateScheduledTarget(db, ytTarget, { error_message: "mine" }), { as: A });
  await s.run("cancel post", (m, db) => p(m).cancelTargetsForPost(db, post1, A));
  await s.run("cancel account", (m, db) => p(m).cancelTargetsForAccount(db, FIXED.ttA, A));
  await s.run("detach", (m, db) => p(m).detachTargetsFromAccount(db, FIXED.ytA, A, { social_account_id: null, error_message: "Account disconnected" }));
  await s.run("delete, other user", (m, db) => a(m).deleteOwnedSocialAccount(db, FIXED.ttA, B, "tiktok"));
  await s.run("delete owned", (m, db) => a(m).deleteOwnedSocialAccount(db, FIXED.ttA, A, "tiktok"));
  await s.run("delete", (m, db) => a(m).deleteSocialAccount(db, FIXED.ytOld));
});

scenario("billing tables: customers, subscriptions, checkouts, plan changes, terms, webhooks, top-ups", async (s) => {
  await s.users(A, B);
  const b = (m) => m.billing;
  const termId = await activePlan(s, A);
  await s.run("customer again", (m, db) => b(m).insertBillingCustomerIfMissing(db, { provider: "dodo", user_id: A, customer_id: "cus_other" }));
  await s.run("customer id", (m, db) => b(m).getBillingCustomerId(db, "dodo", A));
  await s.run("require customer, none", (m, db) => b(m).requireBillingCustomerId(db, "dodo", B));
  await s.run("require customer", (m, db) => b(m).requireBillingCustomerId(db, "dodo", A));
  await s.run("user: customers are server only", (m, db) => b(m).getBillingCustomerId(db, "dodo", A), { as: A });
  await s.seed("billing_subscriptions", ["on_hold", "cancelled"].map((status) => ({
    provider: "dodo", subscription_id: `sub_${status}`, user_id: A, customer_id: "cus_userA", product_id: "prod_starter", status,
    cancel_at_period_end: false, period_start: s.at(-DAY), period_end: s.at(DAY), observed_at: s.at(-DAY), plan_id: "starter", billing_interval: "monthly",
  })));
  await s.run("subscriptions", (m, db) => b(m).listSubscriptionIds(db, "dodo", A), { unordered: true });
  await s.run("open subscriptions", (m, db) => b(m).listOpenSubscriptionIds(db, "dodo", A), { unordered: true });
  await s.run("on hold", (m, db) => b(m).listOnHoldSubscriptions(db, "dodo", A), { unordered: true });
  await s.run("active", (m, db) => b(m).listActiveSubscriptions(db, "dodo", A), { unordered: true });
  await s.run("user: own active", (m, db) => b(m).listActiveSubscriptions(db, "dodo", A), { as: A, unordered: true });
  await s.run("user: other's active", (m, db) => b(m).listActiveSubscriptions(db, "dodo", A), { as: B });
  await s.run("sync", (m, db) => b(m).syncBillingSubscription(db, { p_snapshot: {
    provider: "dodo", subscription_id: "sub_userA", customer_id: "cus_userA", product_id: "prod_starter", status: "active",
    cancel_at_period_end: false, period_start: s.at(-HOUR), period_end: months(s, 1, -HOUR), observed_at: s.at(-30 * MIN),
    plan_id: "starter", billing_interval: "monthly" } }));
  await s.run("payment state", (m, db) => b(m).recordSubscriptionPaymentState(db, {
    p_provider: "dodo", p_subscription_id: "sub_userA", p_payment_id: "pay_userA", p_created_at: s.at(), p_success: true }));
  await s.run("access", (m, db) => b(m).getBillingAccess(db, { p_user_id: A }));
  await s.run("user: server-only function", (m, db) => b(m).getBillingAccess(db, { p_user_id: A }), { as: A });
  await s.run("term by payment", (m, db) => b(m).findPaidTermByPayment(db, "dodo", "pay_userA"));
  await s.run("term", (m, db) => b(m).getPaidTerm(db, termId));
  await s.run("term missing", (m, db) => b(m).getPaidTerm(db, FIXED.missing));

  const attempt = await s.run("checkout", (m, db) => b(m).beginBillingCheckout(db, { p_provider: "dodo", p_user_id: B, p_product_id: "prod_starter" }));
  await s.run("checkout state", (m, db) => b(m).getCheckoutAttemptState(db, "dodo", B));
  const key = { provider: "dodo", userId: B, requestId: attempt?.request_id };
  await s.run("checkout session", (m, db) => b(m).updateCheckoutAttempt(db, key, { session_id: "cs_1", checkout_url: "https://pay/1" }));
  await s.run("checkout bad column", (m, db) => b(m).updateCheckoutAttempt(db, key, { bogus: 1 }));
  await s.run("checkout product", (m, db) => b(m).getCheckoutAttemptProduct(db, "dodo", B));

  const begin = (label) => s.run(label, (m, db) => b(m).beginSubscriptionUpgrade(db, {
    p_provider: "dodo", p_subscription_id: "sub_userA", p_user_id: A, p_plan_id: "creator", p_interval: "monthly", p_product_id: "prod_creator" }));
  const change = await begin("upgrade");
  await s.run("pending target", (m, db) => b(m).getPendingPlanChangeTarget(db, "dodo", A));
  await s.run("pending changes", (m, db) => b(m).listPendingPlanChanges(db, "dodo", A), { unordered: true });
  await s.run("pending for subscription", (m, db) => b(m).getPendingPlanChangeForSubscription(db, "dodo", "sub_userA", A));
  await s.run("change", (m, db) => b(m).getPlanChange(db, change?.id, "dodo"));
  await s.run("change wrong provider", (m, db) => b(m).getPlanChange(db, change?.id, "stripe"));
  await s.run("change payment url", (m, db) => b(m).updatePlanChange(db, change?.id, { payment_id: "pay_up", payment_url: "https://pay/up" }));
  await s.run("user: own plan changes", (m, db) => b(m).listPendingPlanChanges(db, "dodo", A), { as: A, unordered: true });
  await s.run("close change", (m, db) => b(m).closePendingPlanChange(db, change?.id));
  const change2 = await begin("upgrade again");
  await s.run("apply upgrade", (m, db) => b(m).applyNativeSubscriptionUpgrade(db, {
    p_request_id: change2?.id, p_payment_id: "pay_up2", p_amount: change2?.amount, p_starts_at: s.at(), p_ends_at: months(s, 1) }));

  await s.run("webhook unseen", (m, db) => b(m).findWebhookEvent(db, "dodo", "evt_1"));
  await s.run("webhook processed", (m, db) => b(m).markWebhookEventProcessed(db, { provider: "dodo", event_id: "evt_1", event_type: "payment.succeeded" }));
  await s.run("webhook processed again", (m, db) => b(m).markWebhookEventProcessed(db, { provider: "dodo", event_id: "evt_1", event_type: "other" }));
  await s.run("webhook seen", (m, db) => b(m).findWebhookEvent(db, "dodo", "evt_1"));

  const topup = (label) => s.run(label, (m, db) => b(m).beginTopupCheckout(db, { p_provider: "dodo", p_user_id: A, p_quantity: 1 }));
  const t1 = await topup("top-up");
  await s.run("open top-ups, no session yet", (m, db) => b(m).listRecentOpenTopups(db, "dodo", A, s.at(-HOUR)));
  await s.run("top-up session", (m, db) => b(m).updateTopup(db, t1?.id, { session_id: "cs_t1", checkout_url: "https://pay/t1" }));
  await s.run("open top-ups", (m, db) => b(m).listRecentOpenTopups(db, "dodo", A, s.at(-HOUR)));
  await s.run("top-up for payment", (m, db) => b(m).getTopupForPayment(db, t1?.id));
  await s.run("user: other's top-up", (m, db) => b(m).getTopupForPayment(db, t1?.id), { as: B });
  await s.run("close without session, has one", (m, db) => b(m).closeTopupWithoutSession(db, t1?.id));
  await s.run("grant", (m, db) => b(m).grantTopupCredits(db, {
    p_provider: "dodo", p_payment_id: "pay_t1", p_topup_id: t1?.id, p_user_id: A, p_quantity: t1?.quantity, p_amount_cents: t1?.amount_cents }));
  await s.run("close granted", (m, db) => b(m).closePendingTopup(db, t1?.id));
  const t2 = await topup("top-up 2");
  await s.run("close without session", (m, db) => b(m).closeTopupWithoutSession(db, t2?.id));
  const t3 = await topup("top-up 3");
  await s.run("close open", (m, db) => b(m).closeOpenTopup(db, t3?.id));
  const t4 = await topup("top-up 4");
  await s.run("close pending", (m, db) => b(m).closePendingTopup(db, t4?.id));
  await s.run("top-up state", (m, db) => b(m).getTopupState(db, { p_user_id: A }));
  await s.run("top-up bad status", (m, db) => b(m).updateTopup(db, t4?.id, { status: "lost" }));

  await s.run("reverse", (m, db) => b(m).reverseProviderPayment(db, { p_provider: "dodo", p_payment_id: "pay_userA", p_reason: "refund" }));
  await s.run("reversal", (m, db) => b(m).findPaymentReversal(db, "dodo", "pay_userA"));
  await s.run("no reversal", (m, db) => b(m).findPaymentReversal(db, "dodo", "pay_none"));
});

scenario("profiles, referrals, asset reviews, provider jobs, products, rate limits", async (s) => {
  await s.users(A, B);
  await s.seed("video_generations", [{ ...VIDEO, id: FIXED.v1, user_id: A, status: "running" }]);
  await s.run("profile", (m, db) => m.profiles.upsertProfile(db, { id: A, email: "new@example.com", full_name: "Ann", updated_at: s.at() }));
  await s.run("user: profile", (m, db) => m.profiles.upsertProfile(db, { id: A, full_name: "Me" }), { as: A });

  const r = (m) => m.affiliate;
  await s.run("referral", (m, db) => r(m).insertReferralIfMissing(db, { user_id: A, referral_id: "ref_1", source: "signup" }));
  await s.run("referral again", (m, db) => r(m).insertReferralIfMissing(db, { user_id: A, referral_id: "ref_2", source: "checkout" }));
  await s.run("referral bad id", (m, db) => r(m).insertReferralIfMissing(db, { user_id: B, referral_id: "bad id!", source: "signup" }));
  await s.run("signup state", (m, db) => r(m).getReferralSignupState(db, A));
  await s.run("signup reported", (m, db) => r(m).markReferralSignupReported(db, A, s.at(-MIN)));
  await s.run("signup reported again", (m, db) => r(m).markReferralSignupReported(db, A, s.at()));
  await s.run("referral id", (m, db) => r(m).getReferralId(db, A));
  await s.run("referral id none", (m, db) => r(m).getReferralId(db, B));

  const ar = (m) => m.assetReviews;
  const review = (asset, scene, ok) => ({ generation_id: FIXED.v1, user_id: A, asset_id: asset, scene_index: scene, asset_url: `https://x/${asset}`, review: { version: 1, status: ok ? "approved" : "rejected" } });
  await s.run("review 2", (m, db) => ar(m).upsertAssetReview(db, review("s2", 2, true)));
  await s.run("review 1", (m, db) => ar(m).upsertAssetReview(db, review("s1", 1, true)));
  await s.run("review 2 again", (m, db) => ar(m).upsertAssetReview(db, review("s2", 2, false)));
  await s.run("reviews", (m, db) => ar(m).listAssetReviews(db, FIXED.v1), { unordered: true });
  await s.run("owned reviews", (m, db) => ar(m).listOwnedAssetReviews(db, FIXED.v1, A));
  await s.run("user: own reviews", (m, db) => ar(m).listOwnedAssetReviews(db, FIXED.v1, A), { as: A });
  await s.run("user: other's reviews", (m, db) => ar(m).listAssetReviews(db, FIXED.v1), { as: B });
  await s.run("user: may not write reviews", (m, db) => ar(m).upsertAssetReview(db, review("s3", 3, true)), { as: A });

  const j = (m) => m.videoJobs;
  const job = (external) => ({ generation_id: FIXED.v1, job_key: "scene-1", provider: "replicate", external_id: external, model_id: "m1", data: { a: 1 } });
  await s.run("job", (m, db) => j(m).upsertVideoJob(db, job("r1")));
  await s.run("job again", (m, db) => j(m).upsertVideoJob(db, { ...job("r2"), model_id: "m2" }));
  await s.run("job 2", (m, db) => j(m).upsertVideoJob(db, { ...job("r3"), job_key: "voice" }));
  await s.run("get job", (m, db) => j(m).getVideoJob(db, FIXED.v1, "scene-1"));
  await s.run("job models", (m, db) => j(m).listVideoJobModels(db, FIXED.v1), { unordered: true });
  await s.run("delete job", (m, db) => j(m).deleteVideoJob(db, FIXED.v1, "scene-1"));
  await s.run("job gone", (m, db) => j(m).getVideoJob(db, FIXED.v1, "scene-1"));
  await s.run("user: jobs are server only", (m, db) => j(m).getVideoJob(db, FIXED.v1, "voice"), { as: A });

  const pr = (m) => m.productReferences;
  const key = (n, ext = "png") => `references/${A}/${id(100 + n)}.${ext}`;
  const product = await s.run("product", (m, db) => pr(m).upsertProduct(db, { user_id: A, object_key: key(1), name: "Mug", angle_object_keys: [key(11)], last_used_at: s.at(-HOUR) }));
  await s.run("product again", (m, db) => pr(m).upsertProduct(db, { user_id: A, object_key: key(1), name: "Mug 2", interaction: "hold", last_used_at: s.at(-HOUR) }));
  await s.run("product 2", (m, db) => pr(m).upsertProduct(db, { user_id: A, object_key: key(2, "webp"), name: "Cup", last_used_at: s.at(-2 * HOUR) }));
  await s.run("product bad interaction", (m, db) => pr(m).upsertProduct(db, { user_id: A, object_key: key(3), interaction: "juggle" }));
  await s.run("product bad key", (m, db) => pr(m).upsertProduct(db, { user_id: A, object_key: key(4, "gif") }));
  await s.run("product too many angles", (m, db) => pr(m).upsertProduct(db, { user_id: A, object_key: key(5), angle_object_keys: [key(6), key(7), key(8)] }));
  await s.run("by key", (m, db) => pr(m).findProductByObjectKey(db, A, key(1)));
  await s.run("by id", (m, db) => pr(m).findProduct(db, A, product?.id));
  await s.run("by id, other user", (m, db) => pr(m).findProduct(db, B, product?.id));
  await s.run("recent, limit clamps to 1", (m, db) => pr(m).listRecentProducts(db, A, 0));
  await s.run("mark used", (m, db) => pr(m).updateProduct(db, A, product?.id, { status: "ready", analysis: { tags: ["mug"] }, last_used_at: s.at() }));
  await s.run("update, other user", (m, db) => pr(m).updateProduct(db, B, product?.id, { status: "blocked" }));
  await s.run("recent", (m, db) => pr(m).listRecentProducts(db, A, 99));
  await s.run("user: products are server only", (m, db) => pr(m).listRecentProducts(db, A, 5), { as: A });

  // The retry delay depends on the exact second each engine ran; compare whether there is one.
  const map = (data) => (data && "retry_after_seconds" in data ? { ...data, retry_after_seconds: data.retry_after_seconds > 0 } : data);
  const buckets = [{ key: "ip:1", limit: 2, window_seconds: 60 }, { key: "user:1", limit: 5, window_seconds: 3600 }];
  for (let i = 0; i < 3; i += 1) await s.run(`rate limit ${i + 1}`, (m, db) => m.rateLimits.consumeToolRateLimits(db, { p_buckets: buckets }), { map });
  await s.run("rate limit, no buckets", (m, db) => m.rateLimits.consumeToolRateLimits(db, { p_buckets: [] }), { map });
});

// ---- run ----

for (const sc of scenarios) {
  test(sc.name, async () => {
    const results = [];
    for (const engine of ENGINES) results.push(await runOn(engine, sc));
    const [expected, actual] = results;
    if (process.env.PARITY_DEBUG) console.log(JSON.stringify(expected.steps, null, 1));
    for (let i = 0; i < Math.max(expected.steps.length, actual.steps.length); i += 1) {
      assert.deepEqual(actual.steps[i], expected.steps[i], `step ${i + 1} (${expected.steps[i]?.step ?? actual.steps[i]?.step})`);
    }
    for (const t of TABLES) assert.deepEqual(actual.tables[t], expected.tables[t], `table ${t}`);
  });
}

test("every lib/db function is exercised", () => {
  const all = MODULES.flatMap((mod) => Object.entries(lib[mod]).filter(([, v]) => typeof v === "function").map(([name]) => `${mod}.${name}`));
  const missed = all.filter((name) => !called.has(name));
  assert.deepEqual(missed, [], `not called by any scenario: ${missed.join(", ")}`);
});

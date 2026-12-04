// Studio M3c on an in-memory D1: auto-post scheduling (create + status
// roll-up), migration 0003 keeping existing targets, rate limits, and the
// Studio credit cron.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = "false";
process.env.WRANGLER_SEND_METRICS = "false";
const proxy = await getPlatformProxy({ configPath: "wrangler.studio-test.jsonc", persist: false, envFiles: [] });

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

try {
  const d1 = proxy.env.DB;
  const migrations = readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort();
  async function migrate(files) {
    for (const file of files) {
      for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) {
        if (stmt.trim()) await d1.prepare(stmt).run();
      }
    }
  }
  const one = (sql, ...a) => d1.prepare(sql).bind(...a).first();
  const run = (sql, ...a) => d1.prepare(sql).bind(...a).run();
  let n = 0;
  async function newUser() {
    const id = crypto.randomUUID();
    await run("insert into user (id, email) values (?, ?)", id, `s${++n}@example.test`);
    return id;
  }
  async function account(userId, platform, status = "connected") {
    const id = crypto.randomUUID();
    await run("insert into social_accounts (id, user_id, platform, platform_account_id, access_token_encrypted, status) values (?, ?, ?, ?, 'enc', ?)", id, userId, platform, `acct_${id.slice(0, 8)}`, status);
    return id;
  }
  async function legacyVideo(userId, videoKey = "videos/x.mp4") {
    const id = crypto.randomUUID();
    await run("insert into legacy_videos (id, user_id, generator_family, aspect, video_key) values (?, ?, 'faceless', '9:16', ?)", id, userId, videoKey);
    return id;
  }

  // ------------------------------------------------------------ migration 0003
  const split = migrations.findIndex((f) => f.startsWith("0003_"));
  assert.ok(split > 0, "migration 0003 exists");
  await migrate(migrations.slice(0, split));
  const OLD = await newUser();
  const oldVideo = await legacyVideo(OLD);
  const oldAcct = await account(OLD, "youtube");
  const oldPost = crypto.randomUUID(), oldTarget = crypto.randomUUID();
  await run("insert into scheduled_posts (id, user_id, legacy_video_id, title, scheduled_at) values (?, ?, ?, 'old', '2026-12-10T00:00:00.000Z')", oldPost, OLD, oldVideo);
  await run("insert into scheduled_post_targets (id, scheduled_post_id, user_id, platform, social_account_id, status, settings) values (?, ?, ?, 'youtube', ?, 'published', '{\"a\":1}')", oldTarget, oldPost, OLD, oldAcct);
  await migrate(migrations.slice(split));

  await test("migration 0003 rebuilds scheduled_posts without losing its targets", async () => {
    assert.equal((await one("select title from scheduled_posts where id = ?", oldPost)).title, "old");
    const t = await one("select * from scheduled_post_targets where id = ?", oldTarget);
    assert.equal(t.scheduled_post_id, oldPost);
    assert.equal(t.settings, '{"a":1}');
    assert.equal(await one("select name from sqlite_master where name = '__keep_scheduled_post_targets'"), null);
    // Cascade still works through the rebuilt table.
    await run("delete from scheduled_posts where id = ?", oldPost);
    assert.equal(await one("select 1 as x from scheduled_post_targets where id = ?", oldTarget), null);
  });

  await test("schema parity: partially_published allowed; one target per platform; one row per provider account", async () => {
    const u = await newUser();
    const post = crypto.randomUUID();
    await run("insert into scheduled_posts (id, user_id, legacy_video_id, title, scheduled_at, status) values (?, ?, ?, 't', '2026-12-10T00:00:00.000Z', 'partially_published')", post, u, await legacyVideo(u));
    await run("insert into scheduled_post_targets (id, scheduled_post_id, user_id, platform) values (?, ?, ?, 'x')", crypto.randomUUID(), post, u);
    await assert.rejects(run("insert into scheduled_post_targets (id, scheduled_post_id, user_id, platform) values (?, ?, ?, 'x')", crypto.randomUUID(), post, u), /UNIQUE/);
    await run("insert into social_accounts (id, user_id, platform, platform_account_id, access_token_encrypted) values (?, ?, 'tiktok', 'same', 'e')", crypto.randomUUID(), u);
    await assert.rejects(run("insert into social_accounts (id, user_id, platform, platform_account_id, access_token_encrypted) values (?, ?, 'tiktok', 'same', 'e')", crypto.randomUUID(), u), /UNIQUE/);
    await run("insert into social_accounts (id, user_id, platform, platform_account_id, access_token_encrypted) values (?, ?, 'tiktok', 'other', 'e')", crypto.randomUUID(), u);
  });

  // ------------------------------------------------------------ scheduling
  const S = await loadScriptModule("lib/social/schedule-d1.ts");
  const U = await newUser();
  const video = await legacyVideo(U);
  const yt = await account(U, "youtube"), tt = await account(U, "tiktok");
  const base = { legacyVideoId: video, title: "  My video  ", description: null, scheduledAt: "2026-12-20T15:00:00Z", timezone: "", youtubePrivacyStatus: "public" };
  let postId;

  await test("create: post + one pending target per platform, trimmed title, UTC default zone", async () => {
    postId = await S.createScheduledPostD1(d1, U, { ...base, targets: [
      { platform: "youtube", socialAccountId: yt, settings: { title: "x" } },
      { platform: "tiktok", socialAccountId: tt },
    ] });
    const p = await one("select * from scheduled_posts where id = ?", postId);
    assert.equal(p.title, "My video");
    assert.equal(p.timezone, "UTC");
    assert.equal(p.status, "scheduled");
    assert.equal(p.scheduled_at, "2026-12-20T15:00:00.000Z");
    const targets = (await d1.prepare("select platform, status, settings from scheduled_post_targets where scheduled_post_id = ? order by platform").bind(postId).all()).results;
    assert.deepEqual(targets.map((t) => [t.platform, t.status]), [["tiktok", "pending"], ["youtube", "pending"]]);
    assert.equal(targets[1].settings, '{"title":"x"}');
  });

  await test("create: refused with the same messages as Supabase", async () => {
    const t = (platform, id) => ({ platform, socialAccountId: id });
    await assert.rejects(S.createScheduledPostD1(d1, "", { ...base, targets: [t("youtube", yt)] }), /Authentication required/);
    await assert.rejects(S.createScheduledPostD1(d1, U, { ...base, targets: [] }), /between one and six/);
    await assert.rejects(S.createScheduledPostD1(d1, U, { ...base, targets: [t("youtube", yt), t("youtube", yt)] }), /one account per platform/);
    await assert.rejects(S.createScheduledPostD1(d1, U, { ...base, targets: [t("myspace", yt)] }), /Unsupported social platform/);
    await assert.rejects(S.createScheduledPostD1(d1, U, { ...base, targets: [t("tiktok", yt)] }), /account is unavailable/);
    const other = await newUser();
    await assert.rejects(S.createScheduledPostD1(d1, other, { ...base, targets: [t("youtube", yt)] }), /completed rendered video/);
    await assert.rejects(S.createScheduledPostD1(d1, other, { ...base, legacyVideoId: await legacyVideo(other), targets: [t("youtube", yt)] }), /account is unavailable/);
    await assert.rejects(S.createScheduledPostD1(d1, U, { ...base, legacyVideoId: await legacyVideo(U, null), targets: [t("youtube", yt)] }), /completed rendered video/);
    const gone = await account(U, "facebook", "needs_reauth");
    await assert.rejects(S.createScheduledPostD1(d1, U, { ...base, targets: [t("facebook", gone)] }), /account is unavailable/);
  });

  await test("create: a Studio episode needs a finished episode render", async () => {
    const project = crypto.randomUUID(), episode = crypto.randomUUID();
    await run("insert into studio_projects (id, user_id, format, title) values (?, ?, 'series', 'P')", project, U);
    await run("insert into studio_episodes (id, user_id, project_id, number, target_seconds) values (?, ?, ?, 1, 60)", episode, U, project);
    const args = { title: "Ep 1", scheduledAt: "2026-12-21T00:00:00Z", youtubePrivacyStatus: "unlisted", episodeId: episode, targets: [{ platform: "youtube", socialAccountId: yt }] };
    await assert.rejects(S.createScheduledPostD1(d1, U, args), /completed rendered video/);
    await run("insert into renders (id, user_id, episode_id, kind, status, r2_key) values (?, ?, ?, 'episode', 'succeeded', 'renders/e1.mp4')", crypto.randomUUID(), U, episode);
    const id = await S.createScheduledPostD1(d1, U, args);
    assert.equal((await one("select episode_id from scheduled_posts where id = ?", id)).episode_id, episode);
  });

  await test("status roll-up matches recompute_scheduled_post_status", async () => {
    const set = (platform, status, extra = {}) => run(
      "update scheduled_post_targets set status = ?, error_message = ?, published_at = ? where scheduled_post_id = ? and platform = ?",
      status, extra.error ?? null, extra.at ?? null, postId, platform,
    );
    const cases = [
      [["pending", "pending"], "scheduled"],
      [["queued", "pending"], "queued"],
      [["uploading", "queued"], "uploading"],
      [["published", "pending"], "scheduled"],
      [["cancelled", "cancelled"], "cancelled"],
      [["failed", "cancelled"], "failed"],
    ];
    for (const [[a, b], want] of cases) {
      await set("youtube", a); await set("tiktok", b);
      assert.equal(await S.recomputeScheduledPostStatusD1(d1, postId), want, `${a}+${b}`);
    }
    await set("youtube", "published", { at: "2026-12-20T15:01:00.000Z" });
    await set("tiktok", "failed", { error: "TikTok rejected the video" });
    assert.equal(await S.recomputeScheduledPostStatusD1(d1, postId), "partially_published");
    let p = await one("select error_message, published_at from scheduled_posts where id = ?", postId);
    assert.equal(p.error_message, "TikTok rejected the video");
    assert.equal(p.published_at, "2026-12-20T15:01:00.000Z");
    await set("tiktok", "published", { at: "2026-12-20T15:02:00.000Z" });
    assert.equal(await S.recomputeScheduledPostStatusD1(d1, postId), "published");
    p = await one("select error_message, published_at from scheduled_posts where id = ?", postId);
    assert.equal(p.error_message, null);
    assert.equal(p.published_at, "2026-12-20T15:02:00.000Z");
    await run("delete from scheduled_post_targets where scheduled_post_id = ?", postId);
    assert.equal(await S.recomputeScheduledPostStatusD1(d1, postId), "failed");
    await assert.rejects(S.recomputeScheduledPostStatusD1(d1, crypto.randomUUID()), /not found/);
  });

  // ------------------------------------------------------------ rate limits
  const R = await loadScriptModule("lib/tools/rate-limit-d1.ts");
  const at = new Date("2026-12-03T10:00:30Z");
  const buckets = (v) => [
    { key: `tool:burst:${v}`, limit: 2, window_seconds: 60 },
    { key: `tool:day:${v}`, limit: 3, window_seconds: 86_400 },
    { key: "tool:global", limit: 100, window_seconds: 86_400 },
  ];

  await test("rate limit: counts every bucket or none; retry-after is the fullest window", async () => {
    assert.deepEqual(await R.consumeRateLimitsD1(d1, buckets("a"), at), { allowed: true, retry_after_seconds: 0, remaining: 1 });
    assert.deepEqual(await R.consumeRateLimitsD1(d1, buckets("a"), at), { allowed: true, retry_after_seconds: 0, remaining: 0 });
    const denied = await R.consumeRateLimitsD1(d1, buckets("a"), at);
    assert.deepEqual(denied, { allowed: false, retry_after_seconds: 30, remaining: 0 });
    // The refused request was not counted against the day or global buckets.
    assert.equal((await one("select hits from tool_rate_limits where bucket = 'tool:day:a'")).hits, 2);
    assert.equal((await one("select hits from tool_rate_limits where bucket = 'tool:global'")).hits, 2);
    // Next minute: burst resets, the daily bucket (3) is what stops the 4th.
    const later = new Date("2026-12-03T10:01:05Z");
    assert.equal((await R.consumeRateLimitsD1(d1, buckets("a"), later)).allowed, true);
    const day = await R.consumeRateLimitsD1(d1, buckets("a"), later);
    assert.equal(day.allowed, false);
    assert.equal(day.retry_after_seconds, Math.ceil((Date.parse("2026-12-04T00:00:00Z") - later.getTime()) / 1000));
    await assert.rejects(R.consumeRateLimitsD1(d1, []), /non-empty/);
    await assert.rejects(R.consumeRateLimitsD1(d1, [{ key: "k", limit: 0, window_seconds: 60 }]), /invalid bucket/);
  });

  await test("rate limit: 25 requests at once against a limit of 5 admit exactly 5", async () => {
    const b = [{ key: "race:burst", limit: 5, window_seconds: 3600 }];
    const results = await Promise.all(Array.from({ length: 25 }, () => R.consumeRateLimitsD1(d1, b, at)));
    assert.equal(results.filter((r) => r.allowed).length, 5);
    assert.equal((await one("select hits from tool_rate_limits where bucket = 'race:burst'")).hits, 5);
  });

  // ------------------------------------------------------------ studio cron
  await test("studio cron: refreshes accounts whose plan period ended", async () => {
    const L = await loadScriptModule("lib/credits/ledger.ts");
    const C = await loadScriptModule("workers/studio-cron.ts");
    const u = await newUser();
    await L.applyProviderPaidTerm(d1, {
      userId: u, provider: "dodo", paymentReference: `pay_cron_${u}`, planId: "creator", interval: "monthly",
      startsAt: "2026-11-01T00:00:00Z", endsAt: "2026-12-01T00:00:00Z",
    }, { now: new Date("2026-11-02T00:00:00Z") });
    assert.equal((await one("select balance from credit_accounts where user_id = ?", u)).balance, 4900);
    const r = await C.refreshDueStudioCredits(d1, new Date("2026-12-05T00:00:00Z"));
    assert.ok(r.processed >= 1 && !r.capped);
    const a = await one("select balance, credit_period_id from credit_accounts where user_id = ?", u);
    assert.equal(a.balance, 0, "unused plan credits expire with the period");
    assert.equal(a.credit_period_id, null);
    assert.equal((await C.refreshDueStudioCredits(d1, new Date("2026-12-05T00:00:00Z"))).processed, 0);
  });

  // ------------------------------------------------------------ app schedule screen (userDb().social)
  const { userDb } = await loadScriptModule("lib/db/index.ts");
  const SD = await loadScriptModule("lib/social/schedule-d1.ts");
  const when = "2027-01-10T15:00:00.000Z";

  await test("social scope: save updates the same provider account; other users can't see it", async () => {
    const u = await newUser(), other = await newUser();
    const db = userDb(d1, u).social;
    const values = { platform: "youtube", platformAccountId: "chan_1", displayName: "One", accessTokenEncrypted: "e1", refreshTokenEncrypted: "r1", expiresAt: null, scopes: ["a"], status: "connected", lastVerifiedAt: when, metadata: { picture: "p" } };
    const first = await db.saveAccount(null, values);
    const found = await db.findAccount("youtube", "chan_1");
    assert.equal(found.id, first.id);
    const again = await db.saveAccount(found.id, { ...values, displayName: "Renamed" });
    assert.equal(again.id, first.id);
    assert.equal((await db.accounts()).length, 1);
    assert.equal((await db.account(first.id)).displayName, "Renamed");
    assert.equal(await userDb(d1, other).social.account(first.id), undefined);
    assert.equal((await userDb(d1, other).social.accounts()).length, 0);
    assert.equal(await userDb(d1, other).social.saveAccount(first.id, { ...values, platformAccountId: "theirs" }).then((r) => r.id === first.id), false, "another user's id inserts a new row instead");
  });

  await test("social scope: disconnect cancels open targets, keeps published ones, unlinks, re-rolls", async () => {
    const u = await newUser();
    const db = userDb(d1, u).social;
    const yt = await account(u, "youtube"), ig = await account(u, "instagram");
    const video = await legacyVideo(u);
    const post = await SD.createScheduledPostD1(d1, u, { legacyVideoId: video, title: "t", scheduledAt: when, youtubePrivacyStatus: "public", targets: [{ platform: "youtube", socialAccountId: yt }, { platform: "instagram", socialAccountId: ig }] });
    await run("update scheduled_post_targets set status = 'published' where scheduled_post_id = ? and platform = 'instagram'", post);
    const affected = await db.removeAccount(yt);
    assert.deepEqual(affected, [post]);
    for (const id of affected) await SD.recomputeScheduledPostStatusD1(d1, id);
    const t = await one("select status, social_account_id from scheduled_post_targets where scheduled_post_id = ? and platform = 'youtube'", post);
    assert.equal(t.status, "cancelled");
    assert.equal(t.social_account_id, null);
    assert.equal((await one("select status from scheduled_post_targets where scheduled_post_id = ? and platform = 'instagram'", post)).status, "published");
    assert.equal(await db.account(yt), undefined);
    assert.equal((await one("select status from scheduled_posts where id = ?", post)).status, "partially_published");
  });

  await test("social scope: cancel and retry are owner-only and status-gated", async () => {
    const u = await newUser(), other = await newUser();
    const db = userDb(d1, u).social;
    const yt = await account(u, "youtube");
    const post = await SD.createScheduledPostD1(d1, u, { legacyVideoId: await legacyVideo(u), title: "t", scheduledAt: when, youtubePrivacyStatus: "public", targets: [{ platform: "youtube", socialAccountId: yt }] });
    const target = (await one("select id from scheduled_post_targets where scheduled_post_id = ?", post)).id;
    assert.equal(await db.retryTarget(target), null, "only failed targets retry");
    await run("update scheduled_post_targets set status = 'failed', error_message = 'boom' where id = ?", target);
    assert.equal(await userDb(d1, other).social.retryTarget(target), null);
    assert.equal(await db.retryTarget(target), post);
    assert.equal((await one("select status, error_message from scheduled_post_targets where id = ?", target)).status, "pending");
    assert.equal(await userDb(d1, other).social.cancelPost(post), false);
    assert.equal(await db.cancelPost(post), true);
    await SD.recomputeScheduledPostStatusD1(d1, post);
    assert.equal((await one("select status from scheduled_posts where id = ?", post)).status, "cancelled");
    const listed = await db.posts();
    assert.equal(listed.find((p) => p.id === post).targets.length, 1);
    assert.equal((await userDb(d1, other).social.posts()).length, 0);
  });
} finally {
  await proxy.dispose();
}
console.log(failed ? `\n${failed} failed` : "\nall social/limits/cron tests passed");
process.exitCode = failed ? 1 : 0;

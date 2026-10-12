import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("migration keeps targets independent and scheduling transactional", async () => {
  const [sql, metaSql] = await Promise.all([
    read("supabase/migrations/20261011120000_expand_social_scheduling_platforms.sql"),
    read("supabase/migrations/20261012120000_add_facebook_threads_scheduling.sql"),
  ]);
  assert.match(sql, /partially_published/);
  assert.match(sql, /settings jsonb not null/);
  assert.match(sql, /attempt_count integer not null/);
  assert.match(sql, /unique index[\s\S]+scheduled_post_id, platform/);
  assert.match(sql, /create_scheduled_post_with_targets/);
  assert.match(sql, /auth\.uid\(\)/);
  assert.match(sql, /status = 'completed'[\s\S]+video_url is not null/);
  assert.match(sql, /platform = v_target->>'platform'/);
  assert.match(metaSql, /'facebook', 'threads'/);
  assert.match(metaSql, /v_target_count > 5/);
});

test("provider OAuth requests only the publishing scopes", async () => {
  const [instagram, facebook, threads, tiktok] = await Promise.all([
    read("lib/social/instagram.ts"),
    read("lib/social/facebook.ts"),
    read("lib/social/threads.ts"),
    read("lib/social/tiktok.ts"),
  ]);
  assert.match(instagram, /instagram_business_basic/);
  assert.match(instagram, /instagram_business_content_publish/);
  assert.doesNotMatch(instagram, /instagram_business_manage_messages/);
  assert.match(facebook, /pages_show_list/);
  assert.match(facebook, /pages_read_engagement/);
  assert.match(facebook, /pages_manage_posts/);
  assert.match(facebook, /FACEBOOK_LOGIN_CONFIG_ID/);
  assert.match(facebook, /config_id/);
  assert.match(facebook, /revokeFacebookConnection/);
  assert.match(facebook, /\/me\/permissions/);
  assert.match(threads, /threads_basic/);
  assert.match(threads, /threads_content_publish/);
  assert.match(tiktok, /user\.info\.basic/);
  assert.match(tiktok, /video\.publish/);
  assert.match(tiktok, /creator_info\/query/);
});

test("server action enforces flags and uses the atomic RPC", async () => {
  const actions = await read("app/dashboard/schedule-post/actions.ts");
  assert.match(actions, /isSocialPlatformEnabled\(target\.platform, user\.id\)/);
  assert.match(actions, /new Set\(input\.targets\.map/);
  assert.match(actions, /create_scheduled_post_with_targets/);
  assert.match(actions, /consentedAt: new Date\(\)\.toISOString\(\)/);
  assert.match(actions, /isAigc: true/);
  assert.match(actions, /revokeFacebookConnection/);
  assert.match(actions, /count: "exact", head: true/);
});

test("public legal pages disclose every connected publishing platform", async () => {
  const [privacy, deletion, terms] = await Promise.all([
    read("app/privacy/page.tsx"),
    read("app/data-deletion/page.tsx"),
    read("app/terms/page.tsx"),
  ]);
  for (const platform of ["YouTube", "Facebook", "Instagram", "Threads", "TikTok"]) {
    assert.match(privacy, new RegExp(platform));
    assert.match(deletion, new RegExp(platform));
    assert.match(terms, new RegExp(platform));
  }
  assert.match(privacy, /encrypted Page and user access tokens/);
  assert.match(deletion, /disconnecting the final Page/);
});

test("dashboard exposes all five platforms and target-level retry", async () => {
  const ui = await read("app/dashboard/schedule-post/SchedulePostDashboard.tsx");
  assert.match(ui, /getTikTokPostingOptions/);
  assert.match(ui, /Choose visibility/);
  assert.match(ui, /Music Usage Confirmation/);
  assert.match(ui, /AI-generated/);
  assert.match(ui, /retryScheduledTarget/);
  assert.match(ui, /facebookTitle/);
  assert.match(ui, /threadsText/);
});

test("Worker publishes all platforms with durable target state", async () => {
  const worker = await read("workers/social-scheduler.ts");
  assert.match(worker, /message\.platform === "youtube"/);
  assert.match(worker, /message\.platform === "instagram"/);
  assert.match(worker, /message\.platform === "facebook"/);
  assert.match(worker, /message\.platform === "threads"/);
  assert.match(worker, /publishToTikTok/);
  assert.match(worker, /media_type: "REELS"/);
  assert.match(worker, /source: "PULL_FROM_URL"/);
  assert.match(worker, /video_reels/);
  assert.match(worker, /facebookSessionStartedAt/);
  assert.match(worker, /facebookUploadMode: "binary"/);
  assert.match(worker, /SOCIAL_MEDIA_BUCKET\.get/);
  assert.match(worker, /file_size: String\(video\.size\)/);
  assert.match(worker, /waitForFacebookUpload/);
  assert.match(worker, /readBoundedResponseText/);
  assert.match(worker, /threads_publish/);
  assert.match(worker, /is_aigc: true/);
  assert.match(worker, /recompute_scheduled_post_status/);
  assert.match(worker, /attempt_count/);
});

test("Worker deployment has media storage and a dead-letter queue", async () => {
  const [config, validator] = await Promise.all([
    read("wrangler.social-scheduler.jsonc"),
    read("scripts/validate-worker-secrets.mjs"),
  ]);
  assert.match(config, /creatvid-social-posts-dlq/);
  assert.match(config, /SOCIAL_MEDIA_BUCKET/);
  assert.match(config, /SOCIAL_MEDIA_PUBLIC_BASE_URL/);
  for (const secret of ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"]) {
    assert.match(validator, new RegExp(secret));
  }
});

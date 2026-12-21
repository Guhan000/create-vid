import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("migration keeps targets independent and scheduling transactional", async () => {
  const [sql, metaSql, xSql] = await Promise.all([
    read("supabase/migrations/20261011120000_expand_social_scheduling_platforms.sql"),
    read("supabase/migrations/20261012120000_add_facebook_threads_scheduling.sql"),
    read("supabase/migrations/20261013120000_add_x_scheduling.sql"),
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
  assert.match(xSql, /'tiktok', 'x'/);
  assert.match(xSql, /v_target_count > 6/);
  assert.match(xSql, /platform = v_target->>'platform'/);
});

test("provider OAuth requests only the publishing scopes", async () => {
  const [instagram, facebook, threads, tiktok, x] = await Promise.all([
    read("lib/social/instagram.ts"),
    read("lib/social/facebook.ts"),
    read("lib/social/threads.ts"),
    read("lib/social/tiktok.ts"),
    read("lib/social/x.ts"),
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
  assert.match(tiktok, /refreshExpiresAt/);
  for (const scope of ["tweet.read", "tweet.write", "users.read", "media.write", "offline.access"]) {
    assert.match(x, new RegExp(scope.replace(".", "\\.")));
  }
  assert.match(x, /code_challenge_method/);
  assert.match(x, /S256/);
  assert.match(x, /oauth2\/token/);
  assert.match(x, /oauth2\/revoke/);
  assert.match(x, /users\/me/);
});

test("server action enforces flags and uses the atomic RPC", async () => {
  const actions = await read("app/dashboard/schedule-post/actions.ts");
  assert.match(actions, /isSocialPlatformEnabled\(target\.platform, user\.id\)/);
  assert.match(actions, /new Set\(input\.targets\.map/);
  // Queries live in lib/db (docs/cf-migration/plan.md); the action calls them.
  const scheduleDb = await read("lib/db/scheduled-posts.ts");
  const socialAccountsDb = await read("lib/db/social-accounts.ts");
  assert.match(actions, /scheduleDb\.createScheduledPostWithTargets\(/);
  assert.match(scheduleDb, /rpc\("create_scheduled_post_with_targets", args\)/);
  assert.match(actions, /consentedAt: new Date\(\)\.toISOString\(\)/);
  assert.match(actions, /isAigc: true/);
  assert.match(actions, /revokeFacebookConnection/);
  assert.match(actions, /socialAccountsDb\.countOtherSocialAccounts\(supabase, user\.id, "facebook", accountId\)/);
  assert.match(socialAccountsDb, /count: "exact", head: true/);
  assert.match(actions, /revokeXConnection/);
  assert.match(actions, /madeWithAi: true/);
  // X stays off for everyone, whatever SOCIAL_X_ENABLED says.
  const platforms = await read("lib/social/platforms.ts");
  assert.match(platforms, /if \(platform === "x"\) return false;/);
  assert.match(platforms, /x: false,/);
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
  // X is not offered, so the legal pages no longer list it.
  for (const page of [privacy, deletion, terms]) assert.doesNotMatch(page, /\bX\b/);
  assert.match(privacy, /encrypted Page and user access tokens/);
  assert.match(deletion, /disconnecting the final Page/);
});

test("dashboard exposes the five active platforms, keeps X dormant, and supports target-level retry", async () => {
  const [ui, shared] = await Promise.all([
    read("app/dashboard/schedule-post/SchedulePostDashboard.tsx"),
    read("app/dashboard/schedule-post/components/schedule-ui.tsx"),
  ]);
  // The visible platform list lives in the shared schedule UI module; the dashboard renders from it.
  assert.match(shared, /VISIBLE_PLATFORMS[^=]*= \["youtube", "instagram", "facebook", "threads", "tiktok"\]/);
  assert.doesNotMatch(shared, /VISIBLE_PLATFORMS[^=]*= \[[^\]]*"x"/);
  assert.match(ui, /import \{[^}]*\bVISIBLE_PLATFORMS\b[^}]*\} from "\.\/components\/schedule-ui"/);
  assert.match(ui, /VISIBLE_PLATFORMS\.map\(/);
  assert.match(ui, /getTikTokPostingOptions/);
  assert.match(ui, /Choose visibility/);
  assert.match(ui, /Music Usage Confirmation/);
  assert.match(ui, /AI-generated/);
  assert.match(ui, /retryScheduledTarget/);
  assert.match(ui, /facebookTitle/);
  assert.match(ui, /threadsText/);
  assert.match(ui, /xText/);
  assert.match(ui, /madeWithAi: true/);
});

test("Worker publishes all platforms with durable target state", async () => {
  const worker = await read("workers/social-scheduler.ts");
  assert.match(worker, /message\.platform === "youtube"/);
  assert.match(worker, /message\.platform === "instagram"/);
  assert.match(worker, /message\.platform === "facebook"/);
  assert.match(worker, /message\.platform === "threads"/);
  assert.match(worker, /publishToTikTok/);
  assert.match(worker, /message\.platform === "x"/);
  assert.match(worker, /publishToX/);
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
  // Instagram's AI info label goes on every Reel container; only a rejection that
  // names the flag itself falls back to posting without it.
  assert.match(worker, /INSTAGRAM_AI_LABEL_PARAM = "is_ai_generated"/);
  assert.match(worker, /body\.set\(INSTAGRAM_AI_LABEL_PARAM, "true"\)/);
  assert.match(worker, /let created = await createContainer\(true\)/);
  assert.match(worker, /isRejectedInstagramAiLabel\(created\.message\)[\s\S]{0,400}createContainer\(false\)/);
  assert.match(worker, /includes\(INSTAGRAM_AI_LABEL_PARAM\)/);
  assert.match(worker, /creator_info\/query/);
  assert.match(worker, /privacy_level_options/);
  assert.match(worker, /commercial-content|brand_content_toggle/);
  assert.match(worker, /media\/upload\/initialize/);
  assert.match(worker, /media\/upload\/\$\{encodeURIComponent\(input\.mediaId\)\}\/append/);
  assert.match(worker, /media\/upload\/\$\{encodeURIComponent\(mediaId\)\}\/finalize/);
  assert.match(worker, /command", "STATUS"/);
  assert.match(worker, /media_ids: \[mediaId\]/);
  assert.match(worker, /made_with_ai: true/);
  assert.match(worker, /recomputeScheduledPostStatus\(client, \{ p_scheduled_post_id: loaded\.post\.id \}\)/);
  assert.match(await read("lib/db/scheduled-posts.ts"), /rpc\("recompute_scheduled_post_status", args\)/);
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
  for (const secret of ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET", "X_CLIENT_ID", "X_CLIENT_SECRET"]) {
    assert.match(validator, new RegExp(secret));
  }
});

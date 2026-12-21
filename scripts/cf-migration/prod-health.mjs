// Health check after the move to Cloudflare D1 (read-only). Run it any time, e.g. daily in the first
// weeks, or when something seems off:
//
//   node scripts/cf-migration/prod-health.mjs
//   node scripts/cf-migration/prod-health.mjs --staging https://creatvid-d1-dev.<sub>.workers.dev
//
// 1. Site: the home page loads, sign-in answers (the app is the D1 build), maintenance is off.
// 2. Database (one read-only `wrangler d1 execute`, counts and times only, never user data):
//    sign-ups and sign-ins, videos (failed, stuck), payment webhooks, scheduled posts (overdue,
//    stuck, failed). Activity times show the Workers are writing to D1.
// Ends with OK, or WARN/FAIL lines saying what to look at. Exit code 1 on FAIL.
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const ago = (modifier) => `strftime('%Y-%m-%dT%H:%M:%fZ','now','${modifier}')`;
const DAY = ago("-1 day");

/** One SELECT per area, each returning one row. Aggregates only. */
export const HEALTH_QUERIES = {
  users: `SELECT (SELECT COUNT(*) FROM "user") AS users,
    (SELECT COUNT(*) FROM "user" WHERE "createdAt" >= ${DAY}) AS new_users_24h,
    (SELECT COUNT(*) FROM "session" WHERE "createdAt" >= ${DAY}) AS sign_ins_24h,
    (SELECT MAX("createdAt") FROM "session") AS last_sign_in`,
  videos: `SELECT COALESCE(SUM(created_at >= ${DAY}), 0) AS started_24h,
    COALESCE(SUM(created_at >= ${DAY} AND status = 'completed'), 0) AS completed_24h,
    COALESCE(SUM(created_at >= ${DAY} AND status = 'failed'), 0) AS failed_24h,
    COALESCE(SUM(status = 'running'), 0) AS running_now,
    COALESCE(SUM(status = 'running' AND updated_at < ${ago("-3 hours")}), 0) AS stuck_running,
    MAX(updated_at) AS last_video_activity
    FROM video_generations`,
  payments: `SELECT (SELECT COUNT(*) FROM billing_webhook_events WHERE processed_at >= ${DAY}) AS webhooks_24h,
    (SELECT MAX(processed_at) FROM billing_webhook_events) AS last_webhook,
    (SELECT COUNT(*) FROM credit_transactions WHERE created_at >= ${DAY}) AS credit_changes_24h,
    (SELECT COUNT(*) FROM billing_subscriptions WHERE status = 'active') AS active_subscriptions`,
  posts: `SELECT (SELECT COUNT(*) FROM scheduled_posts WHERE status = 'scheduled' AND scheduled_at < ${ago("-30 minutes")}) AS overdue_posts,
    (SELECT COUNT(*) FROM scheduled_post_targets WHERE status IN ('queued', 'uploading') AND updated_at < ${ago("-1 hour")}) AS stuck_publishing,
    (SELECT COUNT(*) FROM scheduled_post_targets WHERE status = 'published' AND published_at >= ${DAY}) AS published_24h,
    (SELECT COUNT(*) FROM scheduled_post_targets WHERE status = 'failed' AND updated_at >= ${DAY}) AS failed_24h,
    (SELECT COUNT(*) FROM scheduled_posts WHERE status = 'scheduled' AND scheduled_at >= ${NOW}) AS upcoming_posts`,
};

/** Turns the query rows (and site checks) into report lines: [level, text]. */
export function evaluate({ users, videos, payments, posts }, site = []) {
  const lines = [...site];
  lines.push(["INFO", `users ${users.users} (new in 24h: ${users.new_users_24h}), sign-ins in 24h: ${users.sign_ins_24h}, last sign-in: ${users.last_sign_in ?? "none"}`]);
  lines.push(["INFO", `videos in 24h: ${videos.started_24h} started, ${videos.completed_24h} completed, ${videos.failed_24h} failed; running now: ${videos.running_now}; last activity: ${videos.last_video_activity ?? "none"}`]);
  if (videos.stuck_running > 0) {
    lines.push(["WARN", `${videos.stuck_running} video(s) running for over 3 hours. The credit scheduler should fail + refund them; if this stays, check: npx wrangler tail creatvid-credit-scheduler --format pretty`]);
  }
  if (videos.failed_24h >= 3 && videos.failed_24h > videos.started_24h * 0.3) {
    lines.push(["WARN", `${videos.failed_24h} of ${videos.started_24h} videos failed in 24h. Look at: npx wrangler tail creatvid-video-executor --format pretty`]);
  }
  lines.push(["INFO", `payments: ${payments.webhooks_24h} Dodo webhooks in 24h (last: ${payments.last_webhook ?? "none"}), ${payments.credit_changes_24h} credit changes, ${payments.active_subscriptions} active subscriptions`]);
  lines.push(["INFO", `posts: ${posts.published_24h} published and ${posts.failed_24h} failed in 24h, ${posts.upcoming_posts} upcoming`]);
  if (posts.overdue_posts > 0) {
    lines.push(["WARN", `${posts.overdue_posts} scheduled post(s) more than 30 minutes overdue. Check: npx wrangler tail creatvid-social-scheduler --format pretty`]);
  }
  if (posts.stuck_publishing > 0) {
    lines.push(["WARN", `${posts.stuck_publishing} post target(s) stuck publishing for over 1 hour. Check the social scheduler log (as above)`]);
  }
  return lines;
}

/** Site checks: [level, text] lines. */
export async function checkSite(baseUrl, fetchImpl = fetch) {
  const lines = [];
  const get = async (path) => {
    try {
      return await fetchImpl(new URL(path, baseUrl), { redirect: "manual", headers: { "cache-control": "no-cache" } });
    } catch (error) {
      return { status: 0, error, text: async () => "" };
    }
  };
  const home = await get("/");
  lines.push(home.status === 200 ? ["OK", "home page loads"] : ["FAIL", `home page answered ${home.status || "nothing"}`]);
  const session = await get("/api/auth/get-session");
  if (session.status === 200) lines.push(["OK", "sign-in service answers (the app is the D1 build)"]);
  else if (session.status === 404) lines.push(["FAIL", "sign-in service missing (404): the app was built without DB_BACKEND=d1. Check Cloudflare → creatvid → Settings → Build"]);
  else if (session.status === 503) lines.push(["FAIL", "sign-in service says maintenance (503): MAINTENANCE_MODE is still on"]);
  else lines.push(["FAIL", `sign-in service answered ${session.status || "nothing"}`]);
  const dashboard = await get("/dashboard");
  if (dashboard.status === 503) lines.push(["WARN", "dashboard shows the maintenance page: remove MAINTENANCE_MODE when you mean to be open"]);
  else if (dashboard.status >= 500 || dashboard.status === 0) lines.push(["FAIL", `dashboard answered ${dashboard.status || "nothing"}`]);
  else lines.push(["OK", "dashboard is open (signed-out visitors are sent to sign in)"]);
  return lines;
}

/** `wrangler d1 execute --json` prints one result per statement: [{ results: [row] }, …]. */
export function parseWranglerJson(stdout, names) {
  const start = stdout.indexOf("[");
  if (start < 0) throw new Error("no JSON in wrangler output");
  const parsed = JSON.parse(stdout.slice(start));
  if (!Array.isArray(parsed) || parsed.length !== names.length) throw new Error(`expected ${names.length} results from wrangler, got ${Array.isArray(parsed) ? parsed.length : "none"}`);
  return Object.fromEntries(names.map((name, i) => [name, parsed[i].results?.[0] ?? {}]));
}

function queryRemote({ database, env }) {
  const names = Object.keys(HEALTH_QUERIES);
  const sql = names.map((name) => `${HEALTH_QUERIES[name].replace(/\s+/g, " ")};`).join(" ");
  const result = spawnSync("npx", ["wrangler", "d1", "execute", database, "--remote", "--env", env, "--json", "--command", sql], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.status !== 0) throw new Error(`wrangler d1 execute failed:\n${(result.stderr || result.stdout).trim().split("\n").slice(-6).join("\n")}`);
  return parseWranglerJson(result.stdout, names);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const i = process.argv.indexOf("--staging");
  const staging = i > 0 ? process.argv[i + 1] : undefined;
  if (i > 0 && !staging) throw new Error("--staging needs the staging address");
  const target = staging
    ? { site: staging, database: "creatvid-db-dev", env: "d1-dev" }
    : { site: "https://creatvid.com", database: "creatvid-db-prod", env: "production-d1" };

  console.log(`Checking ${target.site} and ${target.database} (read-only) …\n`);
  const site = await checkSite(target.site);
  let lines;
  try {
    lines = evaluate(queryRemote(target), site);
  } catch (error) {
    lines = [...site, ["FAIL", `database check: ${error.message}`]];
  }
  for (const [level, text] of lines) console.log(`${level.padEnd(4)}  ${text}`);
  const fails = lines.filter(([level]) => level === "FAIL").length;
  const warns = lines.filter(([level]) => level === "WARN").length;
  console.log(`\n${fails ? `FAIL: ${fails} problem(s)` : warns ? `OK with ${warns} warning(s)` : "OK: all checks passed"}`);
  process.exitCode = fails ? 1 : 0;
}

// A local, in-memory D1 (workerd via wrangler's getPlatformProxy) with the CreatVid schema applied.
// Uses tests/cf-migration/wrangler.test.jsonc: no remote database, nothing deployed.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getPlatformProxy } from "wrangler";

// The data tests use a stand-in "user" table with just the id. withAuth: Better Auth's real tables
// (db/migrations/0003_auth.sql), for the auth and Worker tests.
export const USER_STUB = 'CREATE TABLE "user" (id TEXT PRIMARY KEY) STRICT;';
export const MIGRATIONS = ["db/migrations/0001_app_tables.sql", "db/migrations/0002_d1_support.sql"];
export const AUTH_MIGRATION = "db/migrations/0003_auth.sql";

/** Splits a migration into statements (a trigger body ends with END;). */
export function splitSql(sql) {
  const statements = [];
  let buffer = "";
  for (const line of sql.split("\n")) {
    if (!buffer && (line.startsWith("--") || line.trim() === "")) continue;
    buffer += `${line}\n`;
    const inTrigger = /^CREATE TRIGGER/.test(buffer);
    if (/;\s*$/.test(line) && (!inTrigger || /END;\s*$/.test(line))) {
      statements.push(buffer.trim());
      buffer = "";
    }
  }
  if (buffer.trim()) statements.push(buffer.trim());
  return statements;
}

/** Child tables first, so deletes never break a foreign key. */
export const DELETE_ORDER = [
  "scheduled_post_targets", "scheduled_posts", "video_asset_reviews", "video_generation_jobs", "video_generations",
  "social_accounts", "credit_accounts", "credit_transactions", "credit_periods", "billing_plan_changes", "billing_paid_terms",
  "billing_subscriptions", "billing_customers", "billing_topups", "billing_checkout_attempts", "billing_payment_reversals",
  "billing_webhook_events", "product_references", "profiles", "referral_attributions", "tool_rate_limits", "d1_locks", '"user"',
];
const AUTH_TABLES = ['"session"', '"account"', '"verification"'];

export async function createLocalD1({ withAuth = false } = {}) {
  const configPath = fileURLToPath(new URL("./wrangler.test.jsonc", import.meta.url));
  const proxy = await getPlatformProxy({ configPath, persist: false });
  const db = proxy.env.DB;
  const files = withAuth ? [...MIGRATIONS, AUTH_MIGRATION] : MIGRATIONS;
  const sql = [...(withAuth ? [] : [USER_STUB]), ...files.map((file) => readFileSync(file, "utf8"))].join("\n");
  await db.batch(splitSql(sql).map((statement) => db.prepare(statement)));
  const order = withAuth ? [...AUTH_TABLES, ...DELETE_ORDER] : DELETE_ORDER;
  return {
    db,
    reset: () => db.batch(order.map((table) => db.prepare(`DELETE FROM ${table}`))),
    dispose: () => proxy.dispose(),
  };
}

#!/usr/bin/env node
/**
 * Supabase users → Studio D1 `user` rows (M2). Same UUIDs, so every later
 * import (credits, billing, posts, legacy videos) keeps pointing at the right
 * person. Offline: reads a JSON export, writes a SQL file. It never connects
 * to Supabase or Cloudflare.
 *
 * Steps (owner): see docs/studio/m2-auth.md.
 *   1. Run the export query in the Supabase SQL editor; save the single
 *      json_agg result cell as tmp/studio-import/users.json
 *   2. node scripts/studio/import-users.mjs tmp/studio-import/users.json
 *   3. Load tmp/studio-import/users.sql into D1 with `wrangler d1 execute`
 *
 * Re-running is safe: rows upsert by id. Google accounts are not copied;
 * Better Auth links Google to the user by verified email on first sign-in.
 * tmp/ is git-ignored: the export holds emails, keep it out of the repo.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A SQL string literal that is safe for any statement splitter (D1's file
 * import cuts on ";" and line breaks). A value containing a newline, CR or
 * semicolon is written as hex and cast back to text, which SQLite decodes to
 * the exact same UTF-8 string; one flat expression whatever its length (D1
 * caps expression depth at 100, so concatenating pieces doesn't scale).
 */
export function sqlString(value) {
  const s = String(value);
  if (!/[\n\r;]/.test(s)) return `'${s.replace(/'/g, "''")}'`;
  return `CAST(X'${Buffer.from(s, "utf8").toString("hex")}' AS TEXT)`;
}

const q = (v) => (v === null || v === undefined ? "NULL" : sqlString(v));
const ms = (iso) => {
  const t = Date.parse(iso ?? "");
  return Number.isFinite(t) ? t : Date.now();
};

/** Accepts the raw array, or the SQL editor's [{ json_agg: [...] }] shape. */
export function readRows(json) {
  let data = json;
  if (Array.isArray(data) && data.length === 1 && data[0] && Array.isArray(data[0].json_agg)) data = data[0].json_agg;
  if (data && !Array.isArray(data) && Array.isArray(data.json_agg)) data = data.json_agg;
  if (!Array.isArray(data)) throw new Error("Expected a JSON array of users (or the json_agg cell).");
  return data;
}

export function buildUserImport(rows) {
  const seen = new Map();
  const skipped = [];
  const values = [];
  for (const r of rows) {
    const id = String(r?.id ?? "").toLowerCase();
    const email = String(r?.email ?? "").trim().toLowerCase();
    if (!UUID.test(id) || !email.includes("@")) {
      skipped.push({ id, reason: "bad id or email" });
      continue;
    }
    if (seen.has(email)) {
      skipped.push({ id, reason: `duplicate email (kept ${seen.get(email)})` });
      continue;
    }
    seen.set(email, id);
    const interval = ["monthly", "yearly"].includes(r.current_billing_interval) ? r.current_billing_interval : null;
    values.push(
      `(${q(id)}, ${q(r.name ?? "")}, ${q(email)}, ${r.email_verified ? 1 : 0}, ${q(r.image)}, ${q(r.current_plan_id)}, ${q(interval)}, ${ms(r.created_at)}, ${ms(r.updated_at ?? r.created_at)})`,
    );
  }
  const statements = [];
  for (let i = 0; i < values.length; i += 50) {
    statements.push(
      `INSERT INTO "user" (id, name, email, email_verified, image, current_plan_id, current_billing_interval, created_at, updated_at) VALUES ${values.slice(i, i + 50).join(", ")} ` +
        `ON CONFLICT(id) DO UPDATE SET name = excluded.name, email = excluded.email, email_verified = max("user".email_verified, excluded.email_verified), image = excluded.image, current_plan_id = excluded.current_plan_id, current_billing_interval = excluded.current_billing_interval, updated_at = excluded.updated_at`,
    );
  }
  return {
    sql: `${statements.map((st) => `${st};`).join("\n")}\n`,
    statements,
    ids: [...seen.values()],
    imported: values.length,
    skipped,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [input, output = "tmp/studio-import/users.sql"] = process.argv.slice(2);
  if (!input) {
    console.error("usage: node scripts/studio/import-users.mjs <users.json> [out.sql]");
    process.exit(1);
  }
  const { sql, imported, skipped } = buildUserImport(readRows(JSON.parse(readFileSync(input, "utf8"))));
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, sql);
  console.log(`users: ${imported} → ${output}`);
  if (skipped.length) {
    console.log(`skipped: ${skipped.length}`);
    for (const s of skipped) console.log(`  ${s.id || "?"}: ${s.reason}`);
  }
}

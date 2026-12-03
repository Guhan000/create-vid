#!/usr/bin/env node
/**
 * Supabase export → one SQL file for Studio D1 (M3d; the same script at M4).
 * Offline: reads tmp/studio-export/<dir>/ (from export-supabase.mjs), writes
 * <dir>/import.sql. It never connects to Supabase or Cloudflare.
 *
 *   node scripts/studio/import-data.mjs tmp/studio-export/<dir>
 *   node scripts/studio/verify-import.mjs tmp/studio-export/<dir>     (in-memory D1 check)
 *   npx wrangler d1 execute creatvid-dev --remote -c wrangler.studio-dev.jsonc --file tmp/studio-export/<dir>/import.sql
 *
 * The SQL first CLEARS the imported tables and all users (sessions too: you
 * sign in again), so D1 becomes an exact copy of the export. Use --no-reset
 * to only add rows.
 *
 * Column mapping is driven by the D1 schema (lib/db/schema): every column
 * that exists on both sides is copied, with timestamps normalized to ISO
 * (ms, Z), booleans to 0/1 and JSON to text. Supabase columns D1 doesn't have
 * are listed in the report, never dropped silently. Two tables are mapped by
 * hand: legacy_videos (from finished video_generations) and scheduled_posts
 * (video_generation_id → legacy_video_id).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { loadScriptModule } from "../load-script-module.mjs";
import { DATA_TABLES, D1_IMPORT_TABLES_CHILD_FIRST } from "./data-tables.mjs";
import { buildUserImport, readRows } from "./import-users.mjs";

const require = createRequire(import.meta.url);
const CHUNK_ROWS = 50;
const CHUNK_BYTES = 60_000;
const TIME_COL = /(_at|^period_start|^period_end|_period_start|_period_end)$/;

/** D1 column metadata for every table, from the Drizzle schema. */
export async function loadD1Schema() {
  const schema = await loadScriptModule("lib/db/schema/index.ts");
  const { getTableConfig, SQLiteTable } = require("drizzle-orm/sqlite-core");
  const tables = {};
  for (const value of Object.values(schema)) {
    if (!(value instanceof SQLiteTable)) continue;
    const cfg = getTableConfig(value);
    tables[cfg.name] = cfg.columns.map((c) => ({ name: c.name, type: c.columnType, notNull: c.notNull, hasDefault: c.hasDefault }));
  }
  return tables;
}

export function readExport(dir) {
  const read = (f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
  const tables = {};
  for (const t of DATA_TABLES) tables[t.name] = existsSync(`${dir}/${t.name}.json`) ? read(`${t.name}.json`) : [];
  return {
    meta: existsSync(`${dir}/meta.json`) ? read("meta.json") : {},
    users: readRows(read("users.json")),
    tables,
    access: existsSync(`${dir}/rpc_billing_access.json`) ? read("rpc_billing_access.json") : {},
    topup: existsSync(`${dir}/rpc_topup_state.json`) ? read("rpc_topup_state.json") : {},
  };
}

const quote = (s) => `'${String(s).replace(/'/g, "''")}'`;

function toIso(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new Error(`Invalid timestamp: ${String(value)}`);
  return d.toISOString();
}

/** One Supabase value → a SQL literal for this D1 column. */
function literal(col, value) {
  if (value === null || value === undefined) return "NULL";
  switch (col.type) {
    case "SQLiteBoolean": return value ? "1" : "0";
    case "SQLiteTimestamp": return String(new Date(value).getTime());
    case "SQLiteTextJson": return quote(JSON.stringify(value));
    case "SQLiteInteger": {
      const n = typeof value === "boolean" ? Number(value) : Number(value);
      if (!Number.isFinite(n)) throw new Error(`${col.name}: not a number (${String(value)})`);
      return String(Math.trunc(n));
    }
    case "SQLiteReal": {
      const n = Number(value);
      if (!Number.isFinite(n)) throw new Error(`${col.name}: not a number (${String(value)})`);
      return String(n);
    }
    default:
      if (TIME_COL.test(col.name)) return quote(toIso(value));
      return quote(typeof value === "object" ? JSON.stringify(value) : value);
  }
}

/** R2 object key from a public URL (the Library streams by key). */
function keyFromUrl(url) {
  try { return decodeURIComponent(new URL(url).pathname.replace(/^\/+/, "")) || null; } catch { return null; }
}

function legacyRows(generations, referenced) {
  const out = [];
  for (const g of generations) {
    const finished = g.status === "completed" && (g.video_object_key || g.video_url);
    if (!finished && !referenced.has(g.id)) continue;
    const seconds = Number(g.video_duration_secs ?? g.duration_seconds);
    out.push({
      id: g.id, user_id: g.user_id, generator_family: g.generator_family ?? "faceless", video_type: g.video_type ?? null,
      title: g.title ?? "", prompt: g.prompt ?? "", aspect: g.aspect ?? "9:16",
      duration_seconds: Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : null,
      video_key: g.video_object_key ?? (g.video_url ? keyFromUrl(g.video_url) : null), thumbnail_key: null,
      metadata: { sourceStatus: g.status, videoUrl: g.video_url ?? null, sizeBytes: g.video_size_bytes ?? null, durationSecs: g.video_duration_secs ?? null },
      created_at: g.created_at,
    });
  }
  return out;
}

/**
 * Builds the import. Returns the SQL, the statements (for the in-memory
 * check) and a report: per table exported / imported / skipped, Supabase
 * columns with no D1 home, and required D1 columns the export lacks.
 */
export function buildDataImport(exp, d1Schema, { reset = true } = {}) {
  const report = { tables: {}, problems: [] };
  const statements = [];
  if (reset) {
    statements.push("PRAGMA defer_foreign_keys = on");
    for (const t of ["session", "account", "verification", ...D1_IMPORT_TABLES_CHILD_FIRST, "tool_rate_limits"]) statements.push(`DELETE FROM ${t}`);
    statements.push('DELETE FROM "user"');
  }
  const users = buildUserImport(exp.users);
  statements.push(...users.statements);
  report.tables.user = { exported: exp.users.length, imported: users.imported, skipped: users.skipped.length };
  if (users.skipped.length) report.problems.push(...users.skipped.map((s) => `user ${s.id || "?"} skipped: ${s.reason}`));
  const userIds = new Set(users.ids);

  const t = exp.tables;
  const referenced = new Set((t.scheduled_posts ?? []).map((p) => p.video_generation_id).filter(Boolean));
  const sources = [
    ...DATA_TABLES.filter((d) => !["video_generations", "scheduled_posts", "scheduled_post_targets"].includes(d.name)).map((d) => [d.name, t[d.name] ?? []]),
    ["legacy_videos", legacyRows(t.video_generations ?? [], referenced)],
    ["scheduled_posts", (t.scheduled_posts ?? []).map(({ video_generation_id, ...p }) => ({ ...p, legacy_video_id: video_generation_id ?? null, episode_id: null }))],
    ["scheduled_post_targets", t.scheduled_post_targets ?? []],
  ];

  for (const [name, rows] of sources) {
    const cols = d1Schema[name];
    if (!cols) throw new Error(`D1 schema has no table ${name}`);
    const entry = { exported: rows.length, imported: 0, skipped: 0, droppedColumns: [], missingRequired: [] };
    report.tables[name] = entry;
    if (!rows.length) continue;
    const present = new Set(rows.flatMap((r) => Object.keys(r)));
    const use = cols.filter((c) => present.has(c.name));
    entry.droppedColumns = [...present].filter((k) => !cols.some((c) => c.name === k)).sort();
    entry.missingRequired = cols.filter((c) => !present.has(c.name) && c.notNull && !c.hasDefault).map((c) => c.name);
    if (entry.missingRequired.length) {
      report.problems.push(`${name}: export lacks required D1 column(s) ${entry.missingRequired.join(", ")}`);
      continue;
    }
    const values = [];
    for (const r of rows) {
      if ("user_id" in r && r.user_id !== null && !userIds.has(r.user_id)) {
        entry.skipped++;
        continue;
      }
      try {
        values.push(`(${use.map((c) => literal(c, r[c.name])).join(", ")})`);
      } catch (cause) {
        entry.skipped++;
        report.problems.push(`${name} row ${r.id ?? r.user_id ?? "?"}: ${cause.message}`);
      }
    }
    entry.imported = values.length;
    if (entry.skipped) report.problems.push(`${name}: ${entry.skipped} row(s) skipped (owner not imported or bad value)`);
    const head = `INSERT INTO ${name} (${use.map((c) => c.name).join(", ")}) VALUES\n`;
    for (let i = 0; i < values.length;) {
      const chunk = [];
      let bytes = head.length;
      while (i < values.length && chunk.length < CHUNK_ROWS && (chunk.length === 0 || bytes + values[i].length < CHUNK_BYTES)) {
        bytes += values[i].length + 2;
        chunk.push(values[i++]);
      }
      statements.push(`${head}${chunk.join(",\n")}`);
    }
  }
  const sql = `-- Studio D1 data import from Supabase ${exp.meta?.ref ?? "?"} (exported ${exp.meta?.startedAt ?? "?"})\n` +
    `-- ${reset ? "CLEARS users and imported tables first." : "Adds rows only (--no-reset)."}\n` +
    statements.map((s) => `${s};`).join("\n") + "\n";
  return { sql, statements, report };
}

export function printReport(report) {
  console.log("table                       exported  imported  skipped");
  for (const [name, e] of Object.entries(report.tables)) {
    console.log(`${name.padEnd(28)}${String(e.exported).padStart(8)}${String(e.imported).padStart(10)}${String(e.skipped).padStart(9)}`);
  }
  const dropped = Object.entries(report.tables).filter(([, e]) => e.droppedColumns?.length);
  if (dropped.length) {
    console.log("\nSupabase columns not copied (no D1 column):");
    for (const [name, e] of dropped) console.log(`  ${name}: ${e.droppedColumns.join(", ")}`);
  }
  if (report.problems.length) {
    console.log("\nProblems:");
    for (const p of report.problems) console.log(`  - ${p}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) {
    console.error("usage: node scripts/studio/import-data.mjs tmp/studio-export/<dir> [--no-reset]");
    process.exit(1);
  }
  const { sql, report } = buildDataImport(readExport(dir), await loadD1Schema(), { reset: !process.argv.includes("--no-reset") });
  writeFileSync(`${dir}/import.sql`, sql);
  printReport(report);
  console.log(`\nWrote ${dir}/import.sql. Next: node scripts/studio/verify-import.mjs ${dir}`);
}

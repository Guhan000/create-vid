// Generates db/migrations/0001_app_tables.sql: the Cloudflare D1 (SQLite) version
// of the 21 Supabase tables, from the schema the Supabase migrations build
// (local PGlite copy, see local-postgres.mjs). Re-run after a new Supabase
// migration lands on main:
//
//   node scripts/cf-migration/generate-d1-schema.mjs           # write the file
//   node scripts/cf-migration/generate-d1-schema.mjs --check   # exit 1 if it is out of date
//
// Mapping (docs/cf-migration/plan.md §2):
//   uuid, text            → TEXT          timestamptz → TEXT, ISO-8601 UTC "YYYY-MM-DDTHH:MM:SS.sssZ"
//   integer, smallint,    → INTEGER       jsonb       → TEXT holding JSON (json_valid check)
//   bigint                                text[]      → TEXT holding a JSON array
//   numeric               → REAL          boolean     → INTEGER 0/1
//   auth.users(id)        → "user"(id)    (Better Auth's user table, Phase 4)
// Tables are STRICT, so a value of the wrong type is rejected like in Postgres.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createLocalSupabase } from "./local-postgres.mjs";

export const OUTPUT = "db/migrations/0001_app_tables.sql";
export const COLUMNS_OUTPUT = "lib/db/d1/columns.ts";

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
const UUID_V4 = "lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2) || '-'"
  + " || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6)))";

// Hand-written SQLite versions of the Postgres checks that use jsonb operators or
// regular expressions. Rules followed:
//   x @> '{"k": v}'            → coalesce(json_extract(x, '$.k') = v, 0)   (@> is never NULL; numbers also
//                                  check json_type, because SQLite reads JSON true as 1)
//   x ->> 'k'                  → json_extract(x, '$.k')                    (NULL when missing, like ->>)
//   jsonb_typeof(x -> 'k')     → json_type(x, '$.k')                       ('number' → 'integer'/'real')
//   a IS DISTINCT FROM b       → a IS NOT b
//   pg_column_size(jsonb) <= n → length(CAST(x AS BLOB)) <= n              (text bytes, not jsonb bytes)
//   regex                      → GLOB with the same character classes
const HEX_CHARS = "0123456789abcdefABCDEF-";
const qualityReport = (col, stage) => `(${col} IS NULL OR (coalesce(json_extract(${col}, '$.stage') = '${stage}', 0)`
  + ` AND coalesce(json_type(${col}, '$.version') IN ('integer', 'real') AND json_extract(${col}, '$.version') = 1, 0) AND NOT (json_type(${col}, '$.checks') IS NOT 'array')`
  + ` AND coalesce(json_extract(${col}, '$.status') IN ('passed', 'failed', 'needs_review'), 0)))`;
const objectWithin = (col, bytes) => `(${col} IS NULL OR (json_type(${col}) = 'object' AND length(CAST(${col} AS BLOB)) <= ${bytes}))`;
const mastering = (col, kind) => `(${col} IS NULL OR (coalesce(json_extract(${col}, '$.kind') = '${kind}', 0)`
  + ` AND coalesce(json_type(${col}, '$.version') IN ('integer', 'real') AND json_extract(${col}, '$.version') = 1, 0) AND NOT (json_type(${col}, '$.after') IS NOT 'object')))`;
const versionedObject = (col) => `(${col} IS NULL OR (json_type(${col}) = 'object' AND coalesce(json_type(${col}, '$.version') IN ('integer', 'real') AND json_extract(${col}, '$.version') = 1, 0)))`;

export const CHECK_OVERRIDES = {
  "video_generations.final_quality_report_valid": qualityReport("final_quality_report", "final"),
  "video_generations.pre_render_quality_report_valid": qualityReport("pre_render_quality_report", "pre_render"),
  "video_generations.script_quality_report_valid": qualityReport("script_quality_report", "script"),
  "video_generations.video_generations_ai_clip_settings_check": objectWithin("ai_clip_settings", 16384),
  "video_generations.video_generations_ai_film_plan_check": objectWithin("ai_film_plan", 262144),
  "video_generations.video_generations_ai_film_settings_check": objectWithin("ai_film_settings", 16384),
  "video_generations.video_generations_story_plan_check": objectWithin("story_plan", 262144),
  "video_generations.video_generations_story_settings_check": objectWithin("story_settings", 16384),
  "video_generations.video_generations_audio_mastering_check": mastering("audio_mastering", "video"),
  "video_generations.video_generations_voice_mastering_check": mastering("voice_mastering", "voice"),
  "video_generations.video_generations_audio_timeline_check": "(audio_timeline IS NULL OR (json_type(audio_timeline) = 'object'"
    + " AND coalesce(json_type(audio_timeline, '$.version') IN ('integer', 'real') AND json_extract(audio_timeline, '$.version') = 1, 0)"
    + " AND coalesce(json_extract(audio_timeline, '$.timebase') = 'source_audio_seconds', 0)))",
  "video_generations.video_generations_edits_check": "(edit_decision_list IS NULL OR (coalesce(json_type(edit_decision_list, '$.fps') IN ('integer', 'real') AND json_extract(edit_decision_list, '$.fps') = 30, 0)"
    + " AND coalesce(json_type(edit_decision_list, '$.version') IN ('integer', 'real') AND json_extract(edit_decision_list, '$.version') = 1, 0)"
    + " AND NOT (json_type(edit_decision_list, '$.shots') IS NOT 'array')))",
  "video_generations.video_generations_music_generation_check": versionedObject("music_generation"),
  "video_generations.video_generations_voice_direction_check": versionedObject("voice_direction"),
  // NOT VALID in Postgres (old rows were not checked); the import reports any row that fails it.
  "video_generations.video_generations_music_settings_palette_check":
    "(json_type(music_settings, '$.palette') IS NULL OR json_type(music_settings, '$.palette') = 'object')",
  "video_generations.video_generations_production_plan_check": "(production_plan IS NULL OR (json_type(production_plan) = 'object'"
    + " AND (coalesce(json_type(production_plan, '$.version') IN ('integer', 'real') AND json_extract(production_plan, '$.version') = 1, 0) OR coalesce(json_type(production_plan, '$.version') IN ('integer', 'real') AND json_extract(production_plan, '$.version') = 2, 0))))",
  "video_generations.video_generations_queue_state_check": "((queue_state IS NULL AND queued_at IS NULL) OR (queue_state IS NOT NULL"
    + " AND queued_at IS NOT NULL AND json_type(queue_state) = 'object'"
    + " AND json_extract(queue_state, '$.gate') IN ('voice', 'transcription', 'media', 'render')"
    + " AND json_type(queue_state, '$.position') IN ('integer', 'real') AND json_extract(queue_state, '$.position') >= 1))",
  "video_generations.video_generations_rollout_check": "(script_rollout IS NULL OR (coalesce(json_type(script_rollout, '$.version') IN ('integer', 'real') AND json_extract(script_rollout, '$.version') = 1, 0)"
    + " AND coalesce(json_extract(script_rollout, '$.cohort') IN ('control', 'candidate', 'shadow'), 0)))",
  "video_generations.video_generations_visual_anchor_check": "(visual_anchor IS NULL OR (coalesce(json_type(visual_anchor, '$.version') IN ('integer', 'real') AND json_extract(visual_anchor, '$.version') = 1, 0)"
    + " AND NOT (json_type(visual_anchor, '$.image') IS NOT 'object')"
    + " AND coalesce(json_extract(visual_anchor, '$.reviewStatus') IN ('pending', 'approved'), 0)"
    + " AND (json_extract(visual_anchor, '$.reviewStatus') <> 'approved'"
    + " OR coalesce(json_extract(visual_anchor, '$.image.qualityReview.status') = 'approved', 0))))",
  "video_asset_reviews.video_asset_reviews_review_check": "(coalesce(json_type(review, '$.version') IN ('integer', 'real') AND json_extract(review, '$.version') = 1, 0)"
    + " AND coalesce(json_extract(review, '$.status') IN ('approved', 'rejected'), 0))",
  "product_references.product_references_angles_max": "(coalesce(json_array_length(angle_object_keys), 0) <= 2)",
  // ^references/[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\.(png|jpg|webp)$ without GLOB: D1 refuses LIKE/GLOB
  // patterns over 50 bytes ("LIKE or GLOB pattern too complex").
  "product_references.product_references_object_key_format": "(substr(object_key, 1, 11) = 'references/'"
    + ` AND length(substr(object_key, 12, 36)) = 36 AND rtrim(substr(object_key, 12, 36), '${HEX_CHARS}') = ''`
    + " AND substr(object_key, 48, 1) = '/'"
    + ` AND length(substr(object_key, 49, 36)) = 36 AND rtrim(substr(object_key, 49, 36), '${HEX_CHARS}') = ''`
    + " AND substr(object_key, 85) IN ('.png', '.jpg', '.webp'))",
  "referral_attributions.referral_attributions_referral_id_check":
    "(length(referral_id) BETWEEN 1 AND 128 AND referral_id NOT GLOB '*[^A-Za-z0-9_-]*')",
};

// The other Postgres triggers, by hand. SQLite cannot change NEW in a BEFORE trigger, so
// clear_video_generation_queue_state becomes an AFTER trigger that clears the columns.
const PORTED_TRIGGERS = `-- video_generations_clear_queue_state: a generation that is not running has no queue state.
CREATE TRIGGER video_generations_clear_queue_state_insert AFTER INSERT ON video_generations FOR EACH ROW
WHEN NEW.status IS NOT 'running' AND (NEW.queue_state IS NOT NULL OR NEW.queued_at IS NOT NULL)
BEGIN UPDATE video_generations SET queue_state = NULL, queued_at = NULL WHERE rowid = NEW.rowid; END;

CREATE TRIGGER video_generations_clear_queue_state_update AFTER UPDATE ON video_generations FOR EACH ROW
WHEN NEW.status IS NOT 'running' AND (NEW.queue_state IS NOT NULL OR NEW.queued_at IS NOT NULL)
BEGIN UPDATE video_generations SET queue_state = NULL, queued_at = NULL WHERE rowid = NEW.rowid; END;

-- video_generation_finalize_credits, the parts that are plain SQL: the status guards and settling the
-- debit when a generation completes. The rest (refresh_credit_account, and refund_generation_credits
-- when a generation fails) is done by the D1 code in the same batch as the status change (Phase 3).
CREATE TRIGGER video_generations_completed_immutable BEFORE UPDATE OF status ON video_generations FOR EACH ROW
WHEN OLD.status = 'completed' AND NEW.status IS NOT 'completed'
BEGIN SELECT RAISE(ABORT, 'Completed generation is immutable'); END;

CREATE TRIGGER video_generations_failed_not_completed BEFORE UPDATE OF status ON video_generations FOR EACH ROW
WHEN OLD.status = 'failed' AND NEW.status = 'completed'
BEGIN SELECT RAISE(ABORT, 'Retry with a new generation ID'); END;

CREATE TRIGGER video_generations_refunded_not_completed BEFORE UPDATE OF status ON video_generations FOR EACH ROW
WHEN NEW.status = 'completed' AND OLD.status IS NOT 'completed' AND EXISTS (SELECT 1 FROM credit_transactions
  WHERE user_id = NEW.user_id AND source = 'video_generation' AND type = 'debit' AND reference_id = NEW.id
  AND charge_state = 'refunded')
BEGIN SELECT RAISE(ABORT, 'Cannot complete a refunded generation'); END;

CREATE TRIGGER video_generations_settle_debit AFTER UPDATE OF status ON video_generations FOR EACH ROW
WHEN NEW.status = 'completed' AND OLD.status IS NOT 'completed'
BEGIN UPDATE credit_transactions SET charge_state = 'settled' WHERE user_id = NEW.user_id
  AND source = 'video_generation' AND type = 'debit' AND reference_id = NEW.id; END;

-- on_auth_user_created (profile row for a new user) moves to Better Auth's user create hook (Phase 4).`;

const UNTRANSLATABLE = /@>|->|~|jsonb_|pg_|array_length|ARRAY\[|::/;

/** Postgres check expression → SQLite, for the plain cases (lists, ranges, lengths). */
export function translateCheck(expr) {
  let out = expr
    .replace(/\((-?\d+(?:\.\d+)?)\)::numeric/g, "$1")
    .replace(/('(?:[^']|'')*')::(text|character varying)/g, "$1")
    .replace(/ = ANY \(ARRAY\[([^\]]*)\]\)/g, " IN ($1)")
    .replace(/\bchar_length\(/g, "length(")
    .replace(/ IS DISTINCT FROM /g, " IS NOT ");
  if (UNTRANSLATABLE.test(out)) return null;
  return out;
}

function columnType(pgType) {
  if (pgType === "uuid" || pgType === "text" || pgType.startsWith("character varying") || pgType === "timestamp with time zone"
    || pgType === "date" || pgType === "jsonb" || pgType === "json" || pgType === "text[]") return "TEXT";
  if (pgType === "integer" || pgType === "smallint" || pgType === "bigint" || pgType === "boolean") return "INTEGER";
  if (pgType.startsWith("numeric") || pgType === "double precision" || pgType === "real") return "REAL";
  throw new Error(`No D1 type for Postgres type ${pgType}`);
}

function columnDefault(pgDefault, pgType) {
  if (pgDefault == null) return null;
  if (pgDefault === "now()") return `(${NOW})`;
  if (pgDefault === "gen_random_uuid()") return `(${UUID_V4})`;
  if (pgDefault === "true") return "1";
  if (pgDefault === "false") return "0";
  if (/^-?\d+(\.\d+)?$/.test(pgDefault)) return pgDefault;
  const interval = pgDefault.match(/^\(now\(\) \+ '(\d+):00:00'::interval\)$/);
  if (interval) return `(strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+${Number(interval[1])} hours'))`;
  const literal = pgDefault.match(/^('(?:[^']|'')*')::(text|jsonb|json|text\[\])$/);
  if (literal) {
    if (literal[2] === "text[]") {
      if (literal[1] !== "'{}'") throw new Error(`Array default not handled: ${pgDefault}`);
      return "'[]'";
    }
    if (literal[2] === "jsonb" || literal[2] === "json") return `'${JSON.stringify(JSON.parse(literal[1].slice(1, -1).replace(/''/g, "'"))).replace(/'/g, "''")}'`;
    return literal[1];
  }
  throw new Error(`No D1 default for ${pgDefault} (${pgType})`);
}

function columnChecks(name, pgType) {
  if (pgType === "jsonb" || pgType === "json") return `CHECK (json_valid(${name}))`;
  if (pgType === "text[]") return `CHECK (json_type(${name}) = 'array')`;
  if (pgType === "boolean") return `CHECK (${name} IN (0, 1))`;
  return null;
}

const quoteRef = (table) => (table === "auth.users" ? '"user"' : table.replace(/^public\./, ""));

function translateConstraint(table, c) {
  const def = c.def;
  if (/^NOT NULL /.test(def)) return null;
  if (/^(PRIMARY KEY|UNIQUE) \(/.test(def)) return `CONSTRAINT ${c.name} ${def}`;
  if (/^FOREIGN KEY/.test(def)) {
    return `CONSTRAINT ${c.name} ${def.replace(/REFERENCES ([a-z_.]+)\(/, (_, t) => `REFERENCES ${quoteRef(t)}(`)}`;
  }
  const check = def.match(/^CHECK \((.*)\)( NOT VALID)?$/s);
  if (check) {
    const key = `${table}.${c.name}`;
    const sql = CHECK_OVERRIDES[key] ?? translateCheck(check[1]);
    if (!sql) throw new Error(`Check ${key} needs a hand-written SQLite version in CHECK_OVERRIDES:\n  ${def}`);
    return `CONSTRAINT ${c.name} CHECK (${sql})`;
  }
  throw new Error(`Constraint not handled: ${table}.${c.name} ${def}`);
}

function translateIndex(indexdef) {
  const m = indexdef.match(/^CREATE (UNIQUE )?INDEX (\w+) ON public\.(\w+) USING btree \((.*?)\)(?: WHERE \((.*)\))?$/);
  if (!m) throw new Error(`Index not handled: ${indexdef}`);
  const [, unique, name, table, rawCols, where] = m;
  const cols = translateCheck(rawCols);
  if (!cols) throw new Error(`Index columns not handled: ${indexdef}`);
  let sql = `CREATE ${unique ?? ""}INDEX ${name} ON ${table} (${cols})`;
  if (where) {
    const cond = translateCheck(where);
    if (!cond) throw new Error(`Index condition not handled: ${indexdef}`);
    sql += ` WHERE ${cond}`;
  }
  return `${sql};`;
}

function updatedAtTables(report) {
  return report.triggers
    .filter((tr) => tr.table.startsWith("public.") && /EXECUTE FUNCTION set_updated_at\(\)/.test(tr.def))
    .map((tr) => tr.table.slice("public.".length)).sort();
}

function updatedAtTrigger(table) {
  return [
    // Like Postgres set_updated_at: always now(), even when the update set a value. Comparing with
    // now (fixed within one statement) also stops the trigger's own update from firing it again.
    `CREATE TRIGGER ${table}_set_updated_at AFTER UPDATE ON ${table} FOR EACH ROW WHEN NEW.updated_at IS NOT ${NOW}`,
    `BEGIN UPDATE ${table} SET updated_at = ${NOW} WHERE rowid = NEW.rowid; END;`,
  ].join("\n");
}

const COMMANDS = ["select", "insert", "update", "delete"];

/**
 * What a signed-in user (role `authenticated`) may do to each table, from the table grants and the
 * row-level security policies the migrations leave behind:
 *   "denied"           no grant: Postgres errors with "permission denied for table ..."
 *   "no_rows"          granted, but no policy: nothing is visible or changed
 *   { owner, ... }     only rows where `owner` = the user's id
 */
async function readUserAccess(db) {
  const tables = (await db.query(`select tablename from pg_tables where schemaname = 'public' order by 1`)).rows.map((r) => r.tablename);
  const policies = (await db.query(`select tablename, cmd, roles::text as roles, permissive, qual, with_check
    from pg_policies where schemaname = 'public'`)).rows;
  const access = {};
  for (const table of tables) {
    access[table] = {};
    for (const cmd of COMMANDS) {
      const { rows: [grant] } = await db.query(
        cmd === "delete"
          ? "select has_table_privilege('authenticated', $1, $2) as t, false as c"
          : "select has_table_privilege('authenticated', $1, $2) as t, has_any_column_privilege('authenticated', $1, $2) as c",
        [`public.${table}`, cmd.toUpperCase()]);
      if (!grant.t && !grant.c) { access[table][cmd] = "denied"; continue; }
      const matching = policies.filter((p) => p.tablename === table && (p.cmd === cmd.toUpperCase() || p.cmd === "ALL")
        && /public|authenticated/.test(p.roles));
      if (matching.length === 0) { access[table][cmd] = "no_rows"; continue; }
      if (matching.length > 1 || matching[0].permissive !== "PERMISSIVE") {
        throw new Error(`${table} ${cmd}: several or restrictive policies; port them by hand in generate-d1-schema.mjs`);
      }
      const expr = (cmd === "insert" ? matching[0].with_check : matching[0].qual).replace(/\s+/g, " ");
      const uid = String.raw`(?:auth\.uid\(\)|\( ?SELECT auth\.uid\(\) AS uid\))`;
      const simple = expr.match(new RegExp(`^\\(*${uid} = (\\w+)\\)*$`)) ?? expr.match(new RegExp(`^\\(*(\\w+) = ${uid}\\)*$`));
      if (simple) { access[table][cmd] = { owner: simple[1] }; continue; }
      if (table === "video_asset_reviews" && /user_id = .*auth\.uid.* AND \(EXISTS \( SELECT 1 FROM video_generations g WHERE \(\(g\.id = video_asset_reviews\.generation_id\) AND \(g\.user_id = /.test(expr)) {
        access[table][cmd] = { owner: "user_id", ownedGeneration: "generation_id" };
        continue;
      }
      throw new Error(`${table} ${cmd}: policy not recognised, port it by hand: ${expr}`);
    }
  }
  const args = {};
  const { rows: fns } = await db.query(`select p.proname, p.pronargs, p.pronargdefaults, p.proargnames,
      coalesce(p.proargmodes::text[], array_fill('i'::text, array[p.pronargs])) as modes
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prorettype <> 'trigger'::regtype order by 1`);
  for (const fn of fns) {
    if (args[fn.proname]) throw new Error(`${fn.proname} is overloaded; PostgREST picks by argument names, port by hand`);
    const names = fn.proargnames.filter((_, i) => ["i", "b", "v"].includes(fn.modes[i]));
    args[fn.proname] = { args: names, required: names.slice(0, names.length - fn.pronargdefaults) };
  }
  const rpcs = (await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prorettype <> 'trigger'::regtype and has_function_privilege('authenticated', p.oid, 'EXECUTE')
    order by 1`)).rows.map((r) => r.proname);
  return { access, rpcs, args };
}

async function readReport() {
  const db = await createLocalSupabase(process.cwd(), { supabaseGrants: true });
  const { rows } = await db.query(readFileSync("docs/cf-migration/phase0-check.sql", "utf8"));
  const report = rows[0].phase0_report;
  report.userAccess = await readUserAccess(db);
  await db.close();
  return report;
}

function columnKind(pgType) {
  if (pgType === "boolean") return "bool";
  if (pgType === "jsonb" || pgType === "json") return "json";
  if (pgType === "text[]") return "array";
  if (pgType === "timestamp with time zone") return "time";
  if (pgType === "uuid") return "uuid";
  const type = columnType(pgType);
  return type === "INTEGER" ? "int" : type === "REAL" ? "real" : "text";
}

/** lib/db/d1/columns.ts: how the D1 code encodes and decodes each column. */
export function generateColumnsTs(report) {
  const lines = [
    "// Generated by scripts/cf-migration/generate-d1-schema.mjs from supabase/migrations. Do not edit by hand.",
    "// How each column is stored in D1: bool = INTEGER 0/1, json/array = JSON text, time = ISO-8601 UTC text,",
    "// uuid = lower-case text.",
    'export type ColumnKind = "text" | "uuid" | "int" | "real" | "bool" | "json" | "array" | "time";',
    "",
    "export const COLUMN_KINDS = {",
  ];
  for (const table of Object.keys(report.tables).sort()) {
    const cols = report.tables[table].columns.map((c) => `${c.name}: "${columnKind(c.type)}"`);
    lines.push(`  ${table}: { ${cols.join(", ")} },`);
  }
  lines.push("} as const satisfies Record<string, Record<string, ColumnKind>>;", "", "export type D1Table = keyof typeof COLUMN_KINDS;", "");
  lines.push("/** Primary key columns (the default conflict target of an upsert). */", "export const PRIMARY_KEYS: Record<D1Table, readonly string[]> = {");
  for (const table of Object.keys(report.tables).sort()) {
    const pk = report.tables[table].constraints.find((c) => c.def.startsWith("PRIMARY KEY"));
    lines.push(`  ${table}: ${JSON.stringify(pk.def.match(/\((.*)\)/)[1].split(", "))},`);
  }
  lines.push("};", "");
  lines.push(
    "/** What a signed-in user may do to each table: the Postgres grants plus row-level security policies. */",
    'export type UserAccess = "denied" | "no_rows" | { owner: string; ownedGeneration?: string };',
    'export const USER_ACCESS: Record<D1Table, Record<"select" | "insert" | "update" | "delete", UserAccess>> = {',
  );
  for (const table of Object.keys(report.tables).sort()) {
    lines.push(`  ${table}: ${JSON.stringify(report.userAccess.access[table]).replace(/"(\w+)":/g, "$1: ").replace(/,/g, ", ")},`);
  }
  lines.push("};", "", "/** Tables whose updated_at is set to now() on every update (the set_updated_at triggers). */",
    `export const UPDATED_AT_TABLES: readonly string[] = ${JSON.stringify(updatedAtTables(report)).replace(/,/g, ", ")};`, "");
  lines.push("/** Each database function's argument names, and those without a default. */",
    "export const RPC_ARGS: Record<string, { args: readonly string[]; required: readonly string[] }> = {");
  for (const [name, a] of Object.entries(report.userAccess.args)) {
    lines.push(`  ${name}: { args: ${JSON.stringify(a.args).replace(/,/g, ", ")}, required: ${JSON.stringify(a.required).replace(/,/g, ", ")} },`);
  }
  lines.push("};", "");
  lines.push("/** Database functions a signed-in user may call. */",
    `export const USER_RPCS: readonly string[] = ${JSON.stringify(report.userAccess.rpcs).replace(/,/g, ", ")};`, "");
  return lines.join("\n");
}

/** Reads the schema the Supabase migrations build and returns the D1 SQL. */
export async function generateSchemaSql(report) {
  report ??= await readReport();
  const out = [
    "-- Generated by scripts/cf-migration/generate-d1-schema.mjs from supabase/migrations. Do not edit by hand:",
    "-- change the generator (or add a Supabase migration on main) and re-run it.",
    "-- The 21 CreatVid tables for Cloudflare D1. Foreign keys to users point at Better Auth's \"user\" table (Phase 4).",
    "",
  ];
  for (const table of Object.keys(report.tables).sort()) {
    const t = report.tables[table];
    const lines = [];
    for (const col of t.columns) {
      if (col.generated) throw new Error(`Generated column not handled: ${table}.${col.name}`);
      const parts = [col.name, columnType(col.type)];
      if (col.not_null) parts.push("NOT NULL");
      const dflt = columnDefault(col.default, col.type);
      if (dflt) parts.push(`DEFAULT ${dflt}`);
      const check = columnChecks(col.name, col.type);
      if (check) parts.push(check);
      lines.push(`  ${parts.join(" ")}`);
    }
    const constraints = (t.constraints ?? []).map((c) => translateConstraint(table, c)).filter(Boolean);
    // Keys first, then foreign keys, then checks: easier to read.
    const order = (s) => (/ PRIMARY KEY /.test(s) ? 0 : / UNIQUE /.test(s) ? 1 : / FOREIGN KEY /.test(s) ? 2 : 3);
    constraints.sort((a, b) => order(a) - order(b) || a.localeCompare(b));
    for (const c of constraints) lines.push(`  ${c}`);
    out.push(`CREATE TABLE ${table} (\n${lines.join(",\n")}\n) STRICT;`, "");
    const constraintNames = new Set((t.constraints ?? []).map((c) => c.name));
    for (const idx of (t.indexes ?? []).toSorted()) {
      const name = idx.match(/INDEX (\w+) ON/)[1];
      if (constraintNames.has(name)) continue; // backs a PRIMARY KEY / UNIQUE constraint
      out.push(translateIndex(idx));
    }
    out.push("");
  }
  const triggerTables = updatedAtTables(report);
  out.push("-- updated_at is set to now() on every update, like the Postgres set_updated_at() triggers.");
  for (const table of triggerTables) out.push(updatedAtTrigger(table), "");
  const others = report.triggers.filter((tr) => !/set_updated_at\(\)/.test(tr.def)).map((tr) => `${tr.table}.${tr.name}`).sort();
  const expected = ["auth.users.on_auth_user_created", "public.video_generations.video_generation_finalize_credits",
    "public.video_generations.video_generations_clear_queue_state"];
  if (others.join() !== expected.join()) {
    throw new Error(`Postgres triggers changed (${others.join(", ")}): port the new ones in generate-d1-schema.mjs`);
  }
  out.push(PORTED_TRIGGERS);
  return `${out.join("\n").trimEnd()}\n`;
}

/** Both generated files, from one read of the schema. */
export async function generateAll() {
  const report = await readReport();
  return { [OUTPUT]: await generateSchemaSql(report), [COLUMNS_OUTPUT]: generateColumnsTs(report) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = await generateAll();
  let stale = false;
  for (const [path, content] of Object.entries(files)) {
    if (process.argv.includes("--check")) {
      let current = "";
      try { current = readFileSync(path, "utf8"); } catch { /* missing */ }
      if (current !== content) {
        console.error(`${path} is out of date. Run: node scripts/cf-migration/generate-d1-schema.mjs`);
        stale = true;
      } else {
        console.log(`${path} is up to date.`);
      }
    } else {
      mkdirSync(path.slice(0, path.lastIndexOf("/")), { recursive: true });
      writeFileSync(path, content);
      console.log(`wrote ${path}`);
    }
  }
  if (stale) process.exit(1);
}

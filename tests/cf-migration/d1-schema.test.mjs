// Phase 2 checks for the Cloudflare D1 schema (db/migrations/0001_app_tables.sql).
// Runs fully offline: Postgres = PGlite built from supabase/migrations, D1 = node:sqlite in memory.
//   node tests/cf-migration/d1-schema.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { createLocalSupabase } from "../../scripts/cf-migration/local-postgres.mjs";
import { COLUMNS_OUTPUT, OUTPUT, generateAll } from "../../scripts/cf-migration/generate-d1-schema.mjs";

const D1_SQL = readFileSync(OUTPUT, "utf8");
// Better Auth's "user" table arrives in Phase 4; until then a stand-in with just the id.
const USER_STUB = 'CREATE TABLE "user" (id TEXT PRIMARY KEY) STRICT;';

function openD1() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;"); // D1 always enforces foreign keys
  db.exec(USER_STUB);
  db.exec(D1_SQL);
  db.exec(readFileSync("db/migrations/0002_d1_support.sql", "utf8"));
  return db;
}

const pg = await createLocalSupabase();
const report = (await pg.query(readFileSync("docs/cf-migration/phase0-check.sql", "utf8"))).rows[0].phase0_report;
const tables = report.tables;
test.after(() => pg.close());

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

test("the D1 migration and column map match what the generator builds from supabase/migrations", async () => {
  const files = await generateAll();
  assert.equal(D1_SQL, files[OUTPUT], "run: node scripts/cf-migration/generate-d1-schema.mjs");
  assert.equal(readFileSync(COLUMNS_OUTPUT, "utf8"), files[COLUMNS_OUTPUT], "run: node scripts/cf-migration/generate-d1-schema.mjs");
});

test("same tables, columns, NOT NULLs, keys and indexes as Postgres; within D1 limits", () => {
  const db = openD1();
  const d1Tables = db.prepare("SELECT name, sql FROM sqlite_schema WHERE type = 'table' AND name <> 'user' AND name NOT LIKE 'd1\\_%' ESCAPE '\\'").all();
  assert.deepEqual(d1Tables.map((t) => t.name).sort(), Object.keys(tables).sort());
  for (const { name, sql } of d1Tables) {
    assert.match(sql, /\) STRICT$/, `${name} is STRICT`);
    const pgTable = tables[name];
    const cols = db.prepare(`PRAGMA table_info(${name})`).all();
    assert.deepEqual(cols.map((c) => c.name), pgTable.columns.map((c) => c.name), `${name} columns`);
    for (const col of pgTable.columns) {
      const d1 = cols.find((c) => c.name === col.name);
      assert.equal(Boolean(d1.notnull), Boolean(col.not_null), `${name}.${col.name} NOT NULL`);
      assert.equal(d1.dflt_value == null, col.default == null, `${name}.${col.name} has a default`);
    }
    assert.ok(cols.length <= 100, `${name}: D1 allows at most 100 columns`);
    const pk = cols.filter((c) => c.pk).sort((a, b) => a.pk - b.pk).map((c) => c.name);
    const pgPk = pgTable.constraints.find((c) => c.def.startsWith("PRIMARY KEY"));
    assert.deepEqual(pk, pgPk.def.match(/\((.*)\)/)[1].split(", "), `${name} primary key`);
    const fks = db.prepare(`PRAGMA foreign_key_list(${name})`).all();
    const pgFks = pgTable.constraints.filter((c) => c.def.startsWith("FOREIGN KEY"));
    assert.equal(new Set(fks.map((f) => f.id)).size, pgFks.length, `${name} foreign keys`);
    for (const fk of pgFks) {
      const onDelete = fk.def.match(/ON DELETE (CASCADE|SET NULL)/)?.[1] ?? "NO ACTION";
      const target = fk.def.match(/REFERENCES ([a-z_.]+)\(/)[1].replace("auth.users", "user");
      assert.ok(fks.some((f) => f.table === target && f.on_delete === onDelete), `${name}: ${fk.def}`);
    }
    // Every Postgres index and unique constraint exists under the same name with the same columns.
    const d1Indexes = new Map(db.prepare(`PRAGMA index_list(${name})`).all().map((i) => [i.name, i]));
    for (const c of pgTable.constraints.filter((c) => c.def.startsWith("UNIQUE"))) {
      const cols = c.def.match(/\((.*)\)/)[1].split(", ");
      const found = [...d1Indexes.values()].some((i) => i.unique && i.origin === "u"
        && db.prepare(`PRAGMA index_info(${i.name})`).all().map((x) => x.name).join() === cols.join());
      assert.ok(found, `${name}: ${c.def}`);
    }
    const constraintNames = new Set(pgTable.constraints.map((c) => c.name));
    for (const idx of pgTable.indexes) {
      const idxName = idx.match(/INDEX (\w+) ON/)[1];
      if (constraintNames.has(idxName)) continue;
      const d1 = d1Indexes.get(idxName);
      assert.ok(d1, `${name}: index ${idxName}`);
      assert.equal(Boolean(d1.unique), idx.startsWith("CREATE UNIQUE"), `${idxName} unique`);
      assert.equal(Boolean(d1.partial), / WHERE /.test(idx), `${idxName} partial`);
    }
  }
  for (const statement of D1_SQL.split(/;\n/)) {
    assert.ok(Buffer.byteLength(statement) < 100_000, "D1 allows at most 100 KB per statement");
  }
  // D1 refuses LIKE / GLOB patterns over 50 bytes at run time ("pattern too complex"); node:sqlite does not.
  for (const [, pattern] of D1_SQL.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/g)) {
    assert.ok(Buffer.byteLength(pattern) <= 50, `D1 allows LIKE/GLOB patterns of at most 50 bytes: ${pattern.slice(0, 60)}…`);
  }
  // D1 binds at most 100 parameters per statement; a full-row write binds one per column plus its filters.
  for (const { name } of d1Tables) {
    const n = db.prepare(`PRAGMA table_info(${name})`).all().length;
    assert.ok(n <= 95, `${name} has ${n} columns: a full-row write would come close to D1's 100 bound parameters`);
  }
  db.close();
});

test("every user-data table carries user_id (repository functions filter on it instead of RLS)", () => {
  const withoutUserId = Object.keys(tables).filter((t) => !tables[t].columns.some((c) => c.name === "user_id")).sort();
  // profiles is keyed by the user id itself; the rest are service-only tables with no user rows.
  assert.deepEqual(withoutUserId, ["billing_payment_reversals", "billing_webhook_events", "profiles", "tool_rate_limits",
    "video_generation_jobs"]);
  for (const t of Object.keys(tables).filter((t) => !withoutUserId.includes(t))) {
    assert.ok(tables[t].columns.find((c) => c.name === "user_id").not_null, `${t}.user_id is NOT NULL`);
  }
});

// ---------------------------------------------------------------------------------------------
// Differential test of every CHECK constraint: the same candidate rows go through the Postgres
// expression (PGlite) and the SQLite expression; both must accept or reject each row alike.

const JSON_SEEDS = {
  final_quality_report: ["passed", "failed", "needs_review"].map((status) => ({ stage: "final", version: 1, checks: [], status })),
  pre_render_quality_report: [{ stage: "pre_render", version: 1, checks: [{ id: "a" }], status: "passed" }],
  script_quality_report: [{ stage: "script", version: 1, checks: [], status: "needs_review" }],
  audio_mastering: [{ kind: "video", version: 1, after: { lufs: -14 } }],
  voice_mastering: [{ kind: "voice", version: 1, after: {} }],
  audio_timeline: [{ version: 1, timebase: "source_audio_seconds", words: [] }],
  edit_decision_list: [{ fps: 30, version: 1, shots: [] }],
  music_generation: [{ version: 1 }],
  voice_direction: [{ version: 1, style: "calm" }],
  music_settings: [{ volume: 0.2 }, { volume: 0.2, palette: { mood: "dark" } }],
  production_plan: [{ version: 1 }, { version: 2, shots: [] }],
  queue_state: [{ gate: "voice", position: 1 }, { gate: "render", position: 2.5 }, { gate: "media", position: 3 }],
  script_rollout: ["control", "candidate", "shadow"].map((cohort) => ({ version: 1, cohort })),
  visual_anchor: [
    { version: 1, image: { qualityReview: { status: "approved" } }, reviewStatus: "approved" },
    { version: 1, image: {}, reviewStatus: "pending" },
  ],
  review: [{ version: 1, status: "approved" }, { version: 1, status: "rejected" }],
  ai_clip_settings: [{ a: 1 }, { big: "x".repeat(5_000) }, { huge: "x".repeat(40_000) }],
  ai_film_settings: [{ a: 1 }, { huge: "x".repeat(40_000) }],
  story_settings: [{ a: 1 }, { huge: "x".repeat(40_000) }],
  ai_film_plan: [{ shots: [] }, { huge: "x".repeat(300_000) }],
  story_plan: [{ shots: [] }, { huge: "x".repeat(300_000) }],
};
const RAW_ONE_POINT_ZERO = "__raw_1.0__";
const KEY_VARIANTS = [undefined, null, "x", "1", 1, 2, RAW_ONE_POINT_ZERO, 0, true, false, [], {}, -1, 30];

/** The seed plus each key removed or replaced, two levels deep, plus non-object values. */
function jsonVariants(seeds) {
  const out = [];
  const visit = (value, path) => {
    out.push(path.length === 0 ? value : null);
    for (const [key, child] of Object.entries(value)) {
      for (const replacement of KEY_VARIANTS) out.push(setPath(value, [key], replacement));
      if (child && typeof child === "object" && !Array.isArray(child) && path.length < 1) {
        for (const nested of jsonVariants([child])) out.push(setPath(value, [key], nested));
      }
    }
  };
  for (const seed of seeds) visit(seed, []);
  out.push({}, [], [1], "text", 1, true);
  return out.filter((v) => v !== null);
}
function setPath(obj, [key], value) {
  const copy = { ...obj };
  if (value === undefined) delete copy[key];
  else copy[key] = value;
  return copy;
}
const toJsonText = (value) => JSON.stringify(value).replaceAll(`"${RAW_ONE_POINT_ZERO}"`, "1.0");

const TEXT_SPECIAL = {
  object_key: [
    `references/${"a".repeat(8)}-aaaa-4aaa-8aaa-${"a".repeat(12)}/${"B".repeat(8)}-BBBB-4BBB-8BBB-${"B".repeat(12)}.png`,
    `references/${"0".repeat(36)}/${"f".repeat(36)}.jpg`, `references/${"0".repeat(36)}/${"f".repeat(36)}.webp`,
    `references/${"0".repeat(36)}/${"f".repeat(36)}.gif`, `references/${"0".repeat(35)}/${"f".repeat(36)}.png`,
    `references/${"0".repeat(36)}/${"g".repeat(36)}.png`, `refs/${"0".repeat(36)}/${"f".repeat(36)}.png`,
    `references/${"0".repeat(36)}/${"f".repeat(36)}.png.png`, `references/${"0".repeat(36)}/${"f".repeat(36)}xpng`,
  ],
  referral_id: ["abc_-9Z", "a", "a b", "ä", "a/b", "x".repeat(128), "x".repeat(129), "a*b", "a?b", "a[b"],
};
const LENGTHS = [0, 1, 2, 3, 60, 61, 64, 65, 80, 81, 128, 129, 200, 201, 300, 301];

function candidates(table, col, def) {
  const type = col.type;
  if (type === "jsonb" || type === "json") return jsonVariants(JSON_SEEDS[col.name] ?? [{ a: 1 }]).map(toJsonText);
  if (type === "text[]") return [[], ["a"], ["a", "b"], ["a", "b", "c"]].map((v) => JSON.stringify(v));
  if (type === "boolean") return [true, false];
  if (type === "timestamp with time zone") return ["2026-01-01T00:00:00.000Z", "2026-02-01T00:00:00.000Z"];
  if (type === "uuid") return ["6f1c1e8a-3f0e-4b8e-9a51-0c6e1f2a3b4c"];
  const literals = [...def.matchAll(/'((?:[^']|'')*)'/g)].map((m) => m[1].replace(/''/g, "'"));
  const numbers = [...def.matchAll(/(?<![\w.'])(-?\d+(?:\.\d+)?)(?![\w.'])/g)].map((m) => Number(m[1]));
  if (type === "integer" || type === "smallint" || type === "bigint") {
    const ints = new Set([-1, 0, 1, 2]);
    for (const n of numbers) if (Number.isInteger(n) && Math.abs(n) < 1e6) [n - 1, n, n + 1].forEach((x) => ints.add(x));
    for (const n of numbers) for (const m of numbers) if (Math.abs(n * m) < 1e7) ints.add(n * m); // quantity × 4000
    return [...ints];
  }
  if (type.startsWith("numeric")) return [-1, -0.0001, 0, 0.5, 1, 1.5, 100.1234];
  return [...new Set([...literals, ...(TEXT_SPECIAL[col.name] ?? []), "zzz", ...LENGTHS.map((n) => "x".repeat(n))])];
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

function candidateRows(table, columns, def) {
  const lists = columns.map((col) => [undefined, ...candidates(table, col, def)]); // undefined = SQL NULL
  const total = lists.reduce((n, l) => n * l.length, 1);
  const pick = (choose) => {
    const row = {};
    columns.forEach((col, i) => { const v = choose(lists[i], i); if (v !== undefined) row[col.name] = v; });
    return row;
  };
  if (total <= 4000) {
    const rows = [];
    const walk = (i, acc) => {
      if (i === lists.length) { rows.push(pick((_, j) => acc[j])); return; }
      for (const v of lists[i]) walk(i + 1, [...acc, v]);
    };
    walk(0, []);
    return rows;
  }
  const rand = seededRandom(total);
  return Array.from({ length: 4000 }, () => pick((list) => list[Math.floor(rand() * list.length)]));
}

const isJsonType = (type) => type === "jsonb" || type === "json" || type === "text[]";
/** A row as JSON text: JSON-typed values are embedded as JSON, the rest as plain values. */
function rowJson(row, colsByName) {
  const parts = Object.entries(row).map(([k, v]) => `${JSON.stringify(k)}:${isJsonType(colsByName[k].type) ? v : JSON.stringify(v)}`);
  return `{${parts.join(",")}}`;
}

test("every CHECK constraint accepts and rejects the same rows in D1 as in Postgres", async () => {
  const db = openD1();
  let compared = 0;
  const mismatches = [];
  const oneSided = [];
  for (const [table, t] of Object.entries(tables)) {
    const d1Checks = new Map([...db.prepare("SELECT sql FROM sqlite_schema WHERE name = ?").get(table).sql
      .matchAll(/CONSTRAINT (\w+) CHECK \((.*)\)(?:,\n|\n\))/g)].map((m) => [m[1], m[2]]));
    const colsByName = Object.fromEntries(t.columns.map((c) => [c.name, c]));
    for (const c of t.constraints.filter((c) => c.def.startsWith("CHECK"))) {
      const pgExpr = c.def.replace(/^CHECK \(/, "").replace(/\)( NOT VALID)?$/, "");
      const d1Expr = d1Checks.get(c.name);
      assert.ok(d1Expr, `${table}.${c.name} exists in D1`);
      const bare = pgExpr.replace(/'(?:[^']|'')*'/g, "''"); // column names, not quoted JSON keys
      const used = t.columns.filter((col) => new RegExp(`\\b${col.name}\\b`).test(bare));
      const rows = candidateRows(table, used, c.def);
      const jsonRows = rows.map((row) => rowJson(row, colsByName));
      const { rows: pgResults } = await pg.query(
        `SELECT __ord, (${pgExpr}) AS ok FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY AS __e(__v, __ord)
         CROSS JOIN LATERAL jsonb_populate_record(NULL::public.${table}, __e.__v) AS r ORDER BY __ord`,
        [`[${jsonRows.join(",")}]`],
      );
      const select = used.map((col) => `(?1 ${isJsonType(col.type) ? "->" : "->>"} '$."${col.name}"') AS ${col.name}`);
      const stmt = db.prepare(`SELECT (${d1Expr}) AS ok FROM (SELECT ${select.join(", ") || "1"})`);
      const outcomes = new Set(pgResults.map((r) => r.ok !== false));
      if (outcomes.size < 2) oneSided.push(`${table}.${c.name}`);
      jsonRows.forEach((json, i) => {
        const pgPass = pgResults[i].ok !== false;
        const d1Pass = stmt.get(json).ok !== 0;
        compared += 1;
        if (pgPass !== d1Pass) mismatches.push(`${table}.${c.name} postgres=${pgPass} d1=${d1Pass} row=${json.slice(0, 300)}`);
      });
    }
  }
  db.close();
  assert.deepEqual(mismatches.slice(0, 15), [], `${mismatches.length} of ${compared} rows disagree`);
  assert.deepEqual(oneSided, [], "every check gets rows Postgres accepts and rows it rejects");
  assert.ok(compared > 3000, `compared ${compared} rows`);
});

// ---------------------------------------------------------------------------------------------
// Behaviour of the D1 schema itself.

const USER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
function seeded() {
  const db = openD1();
  db.prepare('INSERT INTO "user" (id) VALUES (?), (?)').run(USER, OTHER);
  return db;
}
const insertVideo = (db, extra = {}) => {
  const row = { user_id: USER, prompt: "p", duration_seconds: 30, aspect: "9:16", ...extra };
  const cols = Object.keys(row);
  return db.prepare(`INSERT INTO video_generations (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")}) RETURNING *`)
    .get(...Object.values(row));
};
const insertDebit = (db, referenceId, extra = {}) => {
  const row = { user_id: USER, amount: -10, balance_after: 90, type: "debit", source: "video_generation",
    reference_id: referenceId, charge_state: "reserved", ...extra };
  const cols = Object.keys(row);
  return db.prepare(`INSERT INTO credit_transactions (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")}) RETURNING *`)
    .get(...Object.values(row));
};

test("defaults: UUID v4 ids, ISO-8601 UTC timestamps, same JSON and literal defaults as Postgres", () => {
  const db = seeded();
  const video = insertVideo(db);
  assert.match(video.id, UUID_RE);
  assert.notEqual(insertVideo(db).id, video.id);
  assert.match(video.created_at, ISO_RE);
  assert.ok(Math.abs(Date.parse(video.created_at) - Date.now()) < 60_000);
  for (const col of tables.video_generations.columns.filter((c) => /::(jsonb|text)$/.test(c.default ?? ""))) {
    const literal = col.default.match(/^'((?:[^']|'')*)'::/)[1].replace(/''/g, "'");
    if (col.type === "jsonb") assert.deepEqual(JSON.parse(video[col.name]), JSON.parse(literal), col.name);
    else assert.equal(video[col.name], literal, col.name);
  }
  db.prepare("INSERT INTO social_accounts (user_id, platform, access_token_encrypted) VALUES (?, 'youtube', 'x')").run(USER);
  assert.equal(db.prepare("SELECT scopes FROM social_accounts").get().scopes, "[]");
  db.prepare("INSERT INTO billing_topups (provider, user_id, quantity, credits, amount_cents) VALUES ('dodo', ?, 1, 4000, 5000)").run(USER);
  const topup = db.prepare("SELECT created_at, expires_at FROM billing_topups").get();
  assert.equal(Date.parse(topup.expires_at) - Date.parse(topup.created_at), 2 * 3600_000);
  db.close();
});

test("STRICT typing and JSON validity are enforced", () => {
  const db = seeded();
  assert.throws(() => insertVideo(db, { duration_seconds: "thirty" }), /cannot store TEXT value in INTEGER column/);
  assert.throws(() => insertVideo(db, { caption_settings: "{not json" }), /CHECK constraint failed/);
  assert.throws(() => insertVideo(db, { script_mode: 2 }), /CHECK constraint failed/);
  assert.throws(() => db.prepare("INSERT INTO social_accounts (user_id, platform, access_token_encrypted, scopes) VALUES (?, 'youtube', 'x', '{}')").run(USER),
    /CHECK constraint failed/);
  assert.throws(() => insertVideo(db, { user_id: "33333333-3333-4333-8333-333333333333" }), /FOREIGN KEY constraint failed/, "unknown user");
  db.close();
});

// Postgres set_updated_at() assigns now() on every update, even one that sets updated_at itself.
test("updated_at is set to now on every update, like set_updated_at()", () => {
  const db = seeded();
  const video = insertVideo(db, { updated_at: "2000-01-01T00:00:00.000Z" });
  db.prepare("UPDATE video_generations SET prompt = 'q' WHERE id = ?").run(video.id);
  const bumped = db.prepare("SELECT updated_at FROM video_generations WHERE id = ?").get(video.id).updated_at;
  assert.match(bumped, ISO_RE);
  assert.notEqual(bumped, "2000-01-01T00:00:00.000Z");
  db.prepare("UPDATE video_generations SET prompt = 'r', updated_at = '2001-01-01T00:00:00.000Z' WHERE id = ?").run(video.id);
  const overridden = db.prepare("SELECT updated_at FROM video_generations WHERE id = ?").get(video.id).updated_at;
  assert.match(overridden, ISO_RE);
  assert.ok(overridden >= bumped, `${overridden} should be now, not the value the update set`);
  db.close();
});

test("foreign keys cascade and set null like Postgres", () => {
  const db = seeded();
  const video = insertVideo(db);
  const debit = insertDebit(db, video.id);
  db.prepare("UPDATE video_generations SET credit_transaction_id = ? WHERE id = ?").run(debit.id, video.id);
  const account = db.prepare("INSERT INTO social_accounts (user_id, platform, access_token_encrypted) VALUES (?, 'youtube', 'x') RETURNING id").get(USER);
  const post = db.prepare("INSERT INTO scheduled_posts (user_id, video_generation_id, title, scheduled_at) VALUES (?, ?, 't', '2026-12-21T00:00:00.000Z') RETURNING id").get(USER, video.id);
  db.prepare("INSERT INTO scheduled_post_targets (scheduled_post_id, user_id, platform, social_account_id) VALUES (?, ?, 'youtube', ?)").run(post.id, USER, account.id);
  db.prepare("INSERT INTO profiles (id) VALUES (?)").run(USER);

  db.prepare("DELETE FROM social_accounts WHERE id = ?").run(account.id);
  assert.equal(db.prepare("SELECT social_account_id FROM scheduled_post_targets").get().social_account_id, null);
  db.prepare("DELETE FROM credit_transactions WHERE id = ?").run(debit.id);
  assert.equal(db.prepare("SELECT credit_transaction_id FROM video_generations").get().credit_transaction_id, null);
  db.prepare("DELETE FROM video_generations WHERE id = ?").run(video.id);
  assert.equal(db.prepare("SELECT count(*) n FROM scheduled_posts").get().n, 0);
  assert.equal(db.prepare("SELECT count(*) n FROM scheduled_post_targets").get().n, 0);
  db.prepare('DELETE FROM "user" WHERE id = ?').run(USER);
  assert.equal(db.prepare("SELECT count(*) n FROM profiles").get().n, 0);
  db.close();
});

test("partial unique indexes keep credit grants and social accounts idempotent", () => {
  const db = seeded();
  insertDebit(db, "gen-1");
  assert.throws(() => insertDebit(db, "gen-1"), /UNIQUE constraint failed/);
  insertDebit(db, "gen-1", { type: "refund", source: "video_generation_refund", amount: 10, charge_state: null });
  assert.throws(() => insertDebit(db, "gen-1", { type: "refund", source: "video_generation_refund", amount: 10, charge_state: null }), /UNIQUE/);
  insertDebit(db, "gen-1", { user_id: OTHER });
  insertDebit(db, null);
  insertDebit(db, null);
  insertDebit(db, null, { type: "grant", source: "signup_bonus", amount: 50, charge_state: null });
  assert.throws(() => insertDebit(db, null, { type: "grant", source: "signup_bonus", amount: 50, charge_state: null }), /UNIQUE/);

  const social = db.prepare("INSERT INTO social_accounts (user_id, platform, access_token_encrypted) VALUES (?, 'tiktok', 'x')");
  social.run(USER);
  assert.throws(() => social.run(USER), /UNIQUE/, "one account without platform_account_id per platform");
  db.close();
});

test("queue state is cleared when a generation stops running", () => {
  const db = seeded();
  const queue = JSON.stringify({ gate: "render", position: 1 });
  const running = insertVideo(db, { queue_state: queue, queued_at: "2026-12-20T00:00:00.000Z" });
  assert.equal(running.queue_state, queue);
  db.prepare("UPDATE video_generations SET status = 'failed' WHERE id = ?").run(running.id);
  const after = db.prepare("SELECT queue_state, queued_at FROM video_generations WHERE id = ?").get(running.id);
  assert.deepEqual({ ...after }, { queue_state: null, queued_at: null });
  const inserted = insertVideo(db, { status: "failed", queue_state: queue, queued_at: "2026-12-20T00:00:00.000Z" });
  assert.equal(db.prepare("SELECT queue_state FROM video_generations WHERE id = ?").get(inserted.id).queue_state, null);
  db.close();
});

test("completion guards and settlement work like finalize_generation_credits", () => {
  const db = seeded();
  const setStatus = (id, status) => db.prepare("UPDATE video_generations SET status = ? WHERE id = ?").run(status, id);
  const chargeState = (ref) => db.prepare("SELECT charge_state FROM credit_transactions WHERE reference_id = ? AND type = 'debit'").get(ref).charge_state;

  const ok = insertVideo(db);
  insertDebit(db, ok.id);
  setStatus(ok.id, "completed");
  assert.equal(chargeState(ok.id), "settled");
  setStatus(ok.id, "completed"); // same status is allowed
  assert.throws(() => setStatus(ok.id, "failed"), /Completed generation is immutable/);
  assert.throws(() => setStatus(ok.id, "running"), /Completed generation is immutable/);

  const failed = insertVideo(db, { status: "failed" });
  assert.throws(() => setStatus(failed.id, "completed"), /Retry with a new generation ID/);

  const refunded = insertVideo(db);
  insertDebit(db, refunded.id, { charge_state: "refunded" });
  assert.throws(() => setStatus(refunded.id, "completed"), /Cannot complete a refunded generation/);

  const other = insertVideo(db, { user_id: OTHER });
  insertDebit(db, other.id);
  insertDebit(db, other.id, { user_id: OTHER });
  setStatus(other.id, "completed");
  assert.equal(db.prepare("SELECT charge_state FROM credit_transactions WHERE reference_id = ? AND user_id = ?").get(other.id, USER).charge_state,
    "reserved", "only the owner's debit is settled");
  db.close();
});

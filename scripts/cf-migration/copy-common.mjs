// Phase 6 copy tools, shared part: table order, Supabase user → Better Auth user mapping, the SQL
// import file, and the 1:1 comparison. Reports name tables, keys and columns, never values (the
// data is people's personal data).
import { loadScriptModule } from "../load-script-module.mjs";

export const EXPORT_FORMAT = "creatvid-supabase-export/1";

/** Parents before children, so every foreign key already exists when its row is inserted. */
export const INSERT_ORDER = [
  "profiles", "referral_attributions", "tool_rate_limits", "billing_webhook_events", "billing_payment_reversals",
  "billing_checkout_attempts", "billing_customers", "billing_subscriptions", "billing_paid_terms", "billing_plan_changes",
  "billing_topups", "credit_periods", "credit_accounts", "credit_transactions", "product_references", "social_accounts",
  "video_generations", "video_generation_jobs", "video_asset_reviews", "scheduled_posts", "scheduled_post_targets",
];

let libPromise;
export const loadCopyLib = () => (libPromise ??= loadScriptModule("scripts/cf-migration/copy-entry.ts"));

const clean = (value) => (typeof value === "string" && value.trim() ? value.trim() : null);

/**
 * The Better Auth rows for one exported Supabase user: "user" (same id, lower-case email, verified
 * when Supabase had confirmed the email) and one "account" per Google identity (a magic-link user
 * has no account row in Better Auth, so email identities need none).
 */
export function mapAuthUser(lib, u) {
  if (!u.email) throw new Error(`user ${u.id} has no email; Better Auth needs one`);
  const meta = u.user_metadata ?? {};
  const createdAt = lib.isoTime(u.created_at);
  const user = {
    id: lib.uuidText(u.id),
    name: clean(meta.full_name) ?? clean(meta.name) ?? "",
    email: u.email.trim().toLowerCase(),
    emailVerified: u.email_confirmed_at ? 1 : 0,
    image: clean(meta.avatar_url) ?? clean(meta.picture),
    createdAt,
    updatedAt: lib.isoTime(u.updated_at ?? u.created_at),
    signupProvider: clean(u.app_metadata?.provider) ?? clean(u.identities?.[0]?.provider) ?? "email",
  };
  const accounts = (u.identities ?? [])
    .filter((identity) => identity.provider === "google")
    .map((identity) => {
      const accountId = clean(identity.provider_id) ?? clean(identity.id) ?? clean(identity.identity_data?.sub);
      if (!accountId) throw new Error(`user ${u.id} has a Google identity without a Google id`);
      return {
        id: identity.identity_id ? lib.uuidText(identity.identity_id) : crypto.randomUUID(),
        accountId,
        providerId: "google",
        userId: user.id,
        createdAt: lib.isoTime(identity.created_at ?? u.created_at),
        updatedAt: lib.isoTime(identity.updated_at ?? identity.created_at ?? u.created_at),
      };
    });
  return { user, accounts };
}

/**
 * Splits SQL text into statements, aware of quotes ('…', "…", including ;, -- and newlines inside
 * them), line and block comments, and trigger bodies (CREATE TRIGGER … END;).
 */
export function splitSqlStatements(text) {
  const statements = [];
  let start = 0;
  let i = 0;
  const push = (end) => {
    const statement = text.slice(start, end).trim();
    if (statement && !/^(--[^\n]*\n?\s*)+$/.test(statement)) statements.push(statement);
    start = end;
  };
  while (i < text.length) {
    const c = text[i];
    if (c === "'" || c === '"') {
      i++;
      while (i < text.length) {
        if (text[i] === c && text[i + 1] === c) i += 2;
        else if (text[i] === c) break;
        else i++;
      }
      i++;
    } else if (c === "-" && text[i + 1] === "-") {
      while (i < text.length && text[i] !== "\n") i++;
    } else if (c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end < 0 ? text.length : end + 2;
    } else if (c === ";") {
      const current = text.slice(start, i).replace(/--[^\n]*/g, "").trim();
      if (!/^CREATE\s+(TEMP\s+|TEMPORARY\s+)?TRIGGER\b/i.test(current) || /\bEND$/i.test(current)) push(i + 1);
      i++;
    } else {
      i++;
    }
  }
  push(text.length);
  return statements.map((s) => s.replace(/^(\s*--[^\n]*\n)+/, "").trim()).filter(Boolean);
}

/** A SQLite literal (the import file is plain SQL so `wrangler d1 execute --file` can run it). */
export function sqlLiteral(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`cannot store ${value}`);
    return String(value);
  }
  const text = String(value);
  if (text.includes("\u0000")) throw new Error("text with a NUL character cannot be imported as SQL");
  return `'${text.replace(/'/g, "''")}'`;
}

const quoteId = (name) => `"${name.replace(/"/g, '""')}"`;
const insertSql = (table, row) => {
  const columns = Object.keys(row);
  return `INSERT INTO ${quoteId(table)} (${columns.map(quoteId).join(", ")}) VALUES (${columns.map((c) => sqlLiteral(row[c])).join(", ")});`;
};

/** Every app row of an export, encoded exactly as the app's D1 layer stores it. */
export function encodedTableRows(lib, table, rows) {
  const kinds = lib.COLUMN_KINDS[table];
  return rows.map((row) => {
    for (const column of Object.keys(row)) {
      if (!(column in kinds)) throw new Error(`${table}.${column} is in the export but not in the D1 schema`);
    }
    for (const column of Object.keys(kinds)) {
      if (!(column in row)) throw new Error(`${table}.${column} is missing from the export (every column is exported)`);
    }
    return Object.fromEntries(Object.keys(kinds).map((column) => [column, lib.encodeColumn(table, column, row[column])]));
  });
}

/** Statements to empty every copied table (children first): only for re-running on dev. */
export function resetStatements() {
  return [...[...INSERT_ORDER].reverse(), "session", "account", "verification", "user"]
    .map((table) => `DELETE FROM ${quoteId(table)};`);
}

/** The import as SQL statements plus row counts. */
export function buildImport(lib, exported, { reset = false } = {}) {
  if (exported.format !== EXPORT_FORMAT) throw new Error(`not a ${EXPORT_FORMAT} file`);
  const statements = ["PRAGMA defer_foreign_keys = on;"];
  if (reset) statements.push(...resetStatements());
  const counts = { user: 0, account: 0 };
  for (const authUser of exported.auth.users) {
    const { user, accounts } = mapAuthUser(lib, authUser);
    statements.push(insertSql("user", user));
    counts.user++;
    for (const account of accounts) {
      statements.push(insertSql("account", account));
      counts.account++;
    }
  }
  for (const table of INSERT_ORDER) {
    const rows = exported.tables[table];
    if (!Array.isArray(rows)) throw new Error(`the export has no table ${table}`);
    for (const row of encodedTableRows(lib, table, rows)) statements.push(insertSql(table, row));
    counts[table] = rows.length;
  }
  for (const statement of statements) {
    if (statement.length > 100_000) throw new Error("a row is over D1's 100 KB statement limit");
  }
  return { statements, counts };
}

/** Reads every copied table from a D1 database (binding API). */
export async function readD1(db) {
  const all = async (sql) => (await db.prepare(sql).all()).results;
  const out = { user: await all('SELECT * FROM "user"'), account: await all('SELECT * FROM "account"'), tables: {} };
  for (const table of INSERT_ORDER) out.tables[table] = await all(`SELECT * FROM ${quoteId(table)}`);
  return out;
}

/**
 * Compares an export with what D1 holds: same rows (by primary key), every column equal to the
 * app's encoding of the Supabase value, nothing extra; plus the users and their Google links.
 */
export function compareExport(lib, exported, d1) {
  const problems = [];
  const counts = [];
  const keyOf = (table, row) => lib.PRIMARY_KEYS[table].map((c) => row[c]).join("|");

  const expectedUsers = new Map();
  const expectedAccounts = new Set();
  for (const authUser of exported.auth.users) {
    const { user, accounts } = mapAuthUser(lib, authUser);
    expectedUsers.set(user.id, user);
    for (const a of accounts) expectedAccounts.add(`${a.userId}|${a.providerId}|${a.accountId}`);
  }
  const actualUsers = new Map(d1.user.map((u) => [u.id, u]));
  for (const [id, want] of expectedUsers) {
    const got = actualUsers.get(id);
    if (!got) { problems.push(`user ${id}: missing`); continue; }
    for (const column of ["email", "emailVerified", "createdAt", "signupProvider", "name", "image"]) {
      if ((got[column] ?? null) !== (want[column] ?? null)) problems.push(`user ${id}: ${column} differs`);
    }
  }
  for (const id of actualUsers.keys()) if (!expectedUsers.has(id)) problems.push(`user ${id}: not in the export`);
  const actualAccounts = new Set(d1.account.map((a) => `${a.userId}|${a.providerId}|${a.accountId}`));
  for (const key of expectedAccounts) if (!actualAccounts.has(key)) problems.push(`account ${key.split("|").slice(0, 2).join(" ")}: Google link missing`);
  for (const key of actualAccounts) if (!expectedAccounts.has(key)) problems.push(`account ${key.split("|").slice(0, 2).join(" ")}: not in the export`);
  counts.push({ table: "user", source: expectedUsers.size, d1: actualUsers.size });
  counts.push({ table: "account (Google)", source: expectedAccounts.size, d1: actualAccounts.size });

  for (const table of INSERT_ORDER) {
    const want = new Map(encodedTableRows(lib, table, exported.tables[table]).map((row) => [keyOf(table, row), row]));
    const got = new Map((d1.tables[table] ?? []).map((row) => [keyOf(table, row), row]));
    counts.push({ table, source: want.size, d1: got.size });
    for (const [key, row] of want) {
      const actual = got.get(key);
      if (!actual) { problems.push(`${table} ${key}: missing`); continue; }
      for (const column of Object.keys(row)) {
        if (!sameValue(row[column], actual[column])) problems.push(`${table} ${key}: ${column} differs`);
      }
    }
    for (const key of got.keys()) if (!want.has(key)) problems.push(`${table} ${key}: not in the export`);
  }
  return { ok: problems.length === 0, problems, counts, summary: summarize(lib, exported, d1) };
}

function sameValue(want, got) {
  if (want === null || got === null || got === undefined) return want === (got ?? null);
  if (typeof want === "number" || typeof got === "number") return Number(want) === Number(got);
  return want === got;
}

/** The numbers a person would check by hand: credits, subscriptions, videos. */
function summarize(lib, exported, d1) {
  const sum = (rows, column) => rows.reduce((total, row) => total + Number(row[column] ?? 0), 0);
  const countBy = (rows, column) => Object.fromEntries(Object.entries(rows.reduce((acc, row) => ((acc[row[column]] = (acc[row[column]] ?? 0) + 1), acc), {})).sort());
  const side = (tables, users, googleLinks) => ({
    users: users,
    googleLinks,
    credits: sum(tables.credit_accounts, "balance"),
    subscriptionCredits: sum(tables.credit_accounts, "subscription_balance"),
    subscriptions: countBy(tables.billing_subscriptions, "status"),
    videos: countBy(tables.video_generations, "status"),
    scheduledPosts: countBy(tables.scheduled_posts, "status"),
    socialAccounts: tables.social_accounts.length,
  });
  const sourceGoogle = exported.auth.users.reduce((n, u) => n + (u.identities ?? []).filter((i) => i.provider === "google").length, 0);
  const d1Google = d1.account.filter((a) => a.providerId === "google").length;
  return { source: side(exported.tables, exported.auth.users.length, sourceGoogle), d1: side(d1.tables, d1.user.length, d1Google) };
}

// A small PostgREST server in front of D1, for the requests lib/db makes. supabase-js builds the
// request exactly as it does for Supabase (lib/db/d1/client.ts gives it this as its `fetch`), and the
// response goes back through the same library code, so results, `.single()`, `.maybeSingle()`,
// `throwOnError()` and aborts behave as before. Anything outside the subset lib/db uses is refused
// with an error instead of being guessed.
//
// Row-level security: a client made for a signed-in user (userId set) gets what the Postgres grants
// and policies allow that user (USER_ACCESS, generated from the migrations). The service client
// (userId null) sees everything, like service_role.
import * as billing from "./billing";
import { COLUMN_KINDS, PRIMARY_KEYS, RPC_ARGS, UPDATED_AT_TABLES, USER_ACCESS, USER_RPCS, type D1Table, type UserAccess } from "./columns";
import * as credits from "./credits";
import {
  DbFunctionError, decodeRow, encodeColumn, isoTime, runWork, uuidText,
  type D1DatabaseLike, type D1Value, type DbRecord, type WorkOptions,
} from "./runtime";
import * as scheduling from "./scheduling";
import type { Database } from "../../types/database";

type VideoRow = Database["public"]["Tables"]["video_generations"]["Row"];

// ---- the request, parsed ----

export type CompareOp = "eq" | "neq" | "gt" | "gte" | "lt" | "lte";
export type RestFilter =
  | { kind: "compare"; column: string; op: CompareOp; value: string; negate: boolean }
  | { kind: "in"; column: string; values: string[]; negate: boolean }
  | { kind: "is"; column: string; value: null | boolean; negate: boolean }
  | { kind: "or"; filters: RestFilter[] };

/** `nulls` only when the request names it; otherwise Postgres decides (NULLS LAST ascending, FIRST descending). */
export interface RestOrder { column: string; ascending: boolean; nulls: "first" | "last" | null }

export interface RestRequest {
  method: "GET" | "HEAD" | "POST" | "PATCH" | "DELETE";
  /** The table, or null for a function call. */
  table: string | null;
  rpc: string | null;
  /** Columns to return; null when the request wants no rows back (return=minimal). */
  select: string[] | null;
  filters: RestFilter[];
  order: RestOrder[];
  limit: number | null;
  offset: number | null;
  /** Accept: application/vnd.pgrst.object+json (`.single()`, and `.maybeSingle()` on writes). */
  single: boolean;
  count: boolean;
  body: unknown;
  /** Upserts: the conflict columns, and whether a conflict updates or skips the row. */
  onConflict: string[] | null;
  resolution: "merge" | "ignore" | null;
  /** Insert of an array: the `columns` list; missing keys become null unless missing=default. */
  columns: string[] | null;
  missingDefault: boolean;
}

/** An error in PostgREST's shape: HTTP status plus the JSON body supabase-js turns into `error`. */
export class RestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: string | null = null,
    readonly hint: string | null = null,
  ) {
    super(message);
    this.name = "RestError";
  }
}

const unsupported = (what: string): never => {
  throw new RestError(400, "PGRST100", `Not supported by the D1 backend: ${what}`);
};

/** Splits on commas outside double quotes and parentheses. */
function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quoted = false;
  let current = "";
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    if (!quoted && ch === "(") depth += 1;
    if (!quoted && ch === ")") depth -= 1;
    if (!quoted && depth === 0 && ch === ",") {
      parts.push(current);
      current = "";
    } else current += ch;
  }
  parts.push(current);
  return parts;
}

const unquote = (value: string) => (value.length >= 2 && value.startsWith('"') && value.endsWith('"')
  ? value.slice(1, -1).replace(/\\(.)/g, "$1") : value);

const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

function parseCondition(column: string, text: string): RestFilter {
  if (!IDENTIFIER.test(column)) unsupported(`filter on "${column}"`);
  let negate = false;
  let rest = text;
  if (rest.startsWith("not.")) {
    negate = true;
    rest = rest.slice(4);
  }
  const dot = rest.indexOf(".");
  if (dot < 0) unsupported(`filter ${column}=${text}`);
  const op = rest.slice(0, dot);
  const value = rest.slice(dot + 1);
  if (op === "eq" || op === "neq" || op === "gt" || op === "gte" || op === "lt" || op === "lte") {
    return { kind: "compare", column, op, value, negate };
  }
  if (op === "in") {
    if (!value.startsWith("(") || !value.endsWith(")")) unsupported(`filter ${column}=${text}`);
    const inner = value.slice(1, -1);
    return { kind: "in", column, values: inner === "" ? [] : splitTopLevel(inner).map(unquote), negate };
  }
  if (op === "is") {
    const map: Record<string, null | boolean> = { null: null, true: true, false: false };
    if (!(value in map)) unsupported(`filter ${column}=${text}`);
    return { kind: "is", column, value: map[value], negate };
  }
  return unsupported(`operator "${op}"`);
}

function parseOr(text: string): RestFilter {
  if (!text.startsWith("(") || !text.endsWith(")")) unsupported(`or=${text}`);
  const filters = splitTopLevel(text.slice(1, -1)).map((item) => {
    const dot = item.indexOf(".");
    if (dot < 0) unsupported(`or item ${item}`);
    const column = item.slice(0, dot);
    if (column === "or" || column === "and" || column === "not") unsupported(`nested ${column}`);
    return parseCondition(column, item.slice(dot + 1));
  });
  return { kind: "or", filters };
}

function parseSelect(value: string | null): string[] | null {
  if (value === null) return null;
  if (value === "*") return ["*"];
  return value.split(",").map((column) => {
    if (!IDENTIFIER.test(column)) unsupported(`select "${column}"`);
    return column;
  });
}

function parseOrder(value: string | null): RestOrder[] {
  if (!value) return [];
  return value.split(",").map((term) => {
    const [column, direction = "asc", nulls] = term.split(".");
    if (!IDENTIFIER.test(column)) unsupported(`order ${term}`);
    if (direction !== "asc" && direction !== "desc") unsupported(`order ${term}`);
    if (nulls !== undefined && nulls !== "nullsfirst" && nulls !== "nullslast") unsupported(`order ${term}`);
    return { column, ascending: direction === "asc", nulls: nulls === undefined ? null : nulls === "nullsfirst" ? "first" : "last" };
  });
}

/** Query parameters that are not filters. */
const OPTION_PARAMS = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);

/** Reads a request as supabase-js sends it to PostgREST. */
export function parseRestRequest(input: string, init: { method?: string; headers?: HeadersInit; body?: unknown } = {}): RestRequest {
  const url = new URL(input);
  const headers = new Headers(init.headers);
  const method = (init.method ?? "GET").toUpperCase() as RestRequest["method"];
  if (!["GET", "HEAD", "POST", "PATCH", "DELETE"].includes(method)) unsupported(`method ${method}`);
  const path = url.pathname.replace(/^\/rest\/v1\//, "");
  const rpc = path.startsWith("rpc/") ? path.slice(4) : null;
  const table = rpc ? null : path;
  if (!rpc && (!table || table.includes("/"))) unsupported(`path ${url.pathname}`);

  const prefer = (headers.get("Prefer") ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  const has = (token: string) => prefer.includes(token);
  for (const token of prefer) {
    if (!/^(return=(representation|minimal)|count=exact|resolution=(merge|ignore)-duplicates|missing=default)$/.test(token)) {
      unsupported(`Prefer ${token}`);
    }
  }

  const filters: RestFilter[] = [];
  for (const [key, value] of url.searchParams) {
    if (OPTION_PARAMS.has(key)) continue;
    if (rpc) unsupported(`function arguments in the URL (${key})`);
    if (key === "or") filters.push(parseOr(value));
    else if (key === "and" || key.includes(".")) unsupported(`parameter ${key}`);
    else filters.push(parseCondition(key, value));
  }

  const limitParam = url.searchParams.get("limit");
  const limit = limitParam === null ? null : Number(limitParam);
  if (limit !== null && (!Number.isInteger(limit) || limit < 0)) unsupported(`limit ${limitParam}`);
  // .range(from, to): limit + offset (the copy tools page through tables with it).
  const offsetParam = url.searchParams.get("offset");
  const offset = offsetParam === null ? null : Number(offsetParam);
  if (offset !== null && (!Number.isInteger(offset) || offset < 0)) unsupported(`offset ${offsetParam}`);
  const returnsRows = method === "GET" || method === "HEAD" || has("return=representation");
  const rawBody = init.body;
  const body = typeof rawBody === "string" && rawBody !== "" ? JSON.parse(rawBody) : undefined;
  const onConflict = url.searchParams.get("on_conflict");
  const columns = url.searchParams.get("columns");
  return {
    method,
    table,
    rpc,
    select: rpc ? null : returnsRows ? parseSelect(url.searchParams.get("select") ?? "*") : null,
    filters,
    order: parseOrder(url.searchParams.get("order")),
    limit,
    offset,
    single: headers.get("Accept") === "application/vnd.pgrst.object+json",
    count: has("count=exact"),
    body,
    onConflict: onConflict ? onConflict.split(",").map((c) => c.trim()) : null,
    resolution: has("resolution=merge-duplicates") ? "merge" : has("resolution=ignore-duplicates") ? "ignore" : null,
    columns: columns ? columns.split(",").map((c) => unquote(c)) : null,
    missingDefault: has("missing=default"),
  };
}

// ---- SQL building ----

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
type Sql = { sql: string; params: D1Value[] };
type Command = "select" | "insert" | "update" | "delete";

function assertTable(name: string): D1Table {
  if (!(name in COLUMN_KINDS)) {
    throw new RestError(404, "PGRST205", `Could not find the table 'public.${name}' in the schema cache`);
  }
  return name as D1Table;
}

function kindOf(table: D1Table, column: string): string | undefined {
  return (COLUMN_KINDS[table] as Record<string, string>)[column];
}

/** A filter or select column that does not exist: Postgres error 42703. */
function assertColumn(table: D1Table, column: string): void {
  if (!kindOf(table, column)) throw new RestError(400, "42703", `column ${table}.${column} does not exist`);
}

/** A written column that does not exist: PostgREST error PGRST204. */
function assertWriteColumn(table: D1Table, column: string): void {
  if (!kindOf(table, column)) {
    throw new RestError(400, "PGRST204", `Could not find the '${column}' column of '${table}' in the schema cache`);
  }
}

/** A filter value from the URL (always text) as the column's D1 value. */
function filterValue(table: D1Table, column: string, text: string): D1Value {
  const kind = kindOf(table, column);
  if (kind === "int" || kind === "real") {
    const n = Number(text);
    if (text.trim() === "" || !Number.isFinite(n) || (kind === "int" && !Number.isInteger(n))) {
      throw new RestError(400, "22P02", `invalid input syntax for type ${kind === "int" ? "integer" : "numeric"}: "${text}"`);
    }
    return n;
  }
  if (kind === "bool") {
    const v = text.toLowerCase();
    if (["true", "t", "1", "yes", "on"].includes(v)) return 1;
    if (["false", "f", "0", "no", "off"].includes(v)) return 0;
    throw new RestError(400, "22P02", `invalid input syntax for type boolean: "${text}"`);
  }
  if (kind === "time") {
    if (Number.isNaN(new Date(text).getTime())) {
      throw new RestError(400, "22007", `invalid input syntax for type timestamp with time zone: "${text}"`);
    }
    return isoTime(text);
  }
  if (kind === "uuid") {
    try {
      return uuidText(text);
    } catch {
      throw new RestError(400, "22P02", `invalid input syntax for type uuid: "${text}"`);
    }
  }
  if (kind === "json" || kind === "array") return unsupported(`comparing the JSON column ${column}`);
  return text;
}

const OPS: Record<CompareOp, string> = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };

function filterSql(table: D1Table, filter: RestFilter, params: D1Value[]): string {
  if (filter.kind === "or") {
    if (filter.filters.length === 0) return "1";
    return `(${filter.filters.map((f) => filterSql(table, f, params)).join(" OR ")})`;
  }
  assertColumn(table, filter.column);
  let sql: string;
  if (filter.kind === "compare") {
    params.push(filterValue(table, filter.column, filter.value));
    sql = `${filter.column} ${OPS[filter.op]} ?`;
  } else if (filter.kind === "in") {
    if (filter.values.length === 0) sql = "0";
    else {
      for (const value of filter.values) params.push(filterValue(table, filter.column, value));
      sql = `${filter.column} IN (${filter.values.map(() => "?").join(", ")})`;
    }
  } else {
    if (filter.value !== null && kindOf(table, filter.column) !== "bool") {
      throw new RestError(400, "42804", `argument of IS ${filter.value ? "TRUE" : "FALSE"} must be type boolean`);
    }
    sql = `${filter.column} IS ${filter.value === null ? "NULL" : filter.value ? "1" : "0"}`;
  }
  return filter.negate ? `NOT (${sql})` : sql;
}

/** The row-level security part of WHERE for a signed-in user, or null when every row is visible. */
function policySql(table: D1Table, access: UserAccess, userId: string, params: D1Value[]): string | null {
  if (access === "denied" || access === "no_rows") return "0";
  params.push(userId);
  let sql = `${access.owner} = ?`;
  if (access.ownedGeneration) {
    params.push(userId);
    sql += ` AND EXISTS (SELECT 1 FROM video_generations g WHERE g.id = ${table}.${access.ownedGeneration} AND g.user_id = ?)`;
  }
  return sql;
}

// ---- the server ----

export interface D1RestOptions {
  /** The signed-in user the client acts for; null is the service client (sees everything). */
  userId: string | null;
  /**
   * A signed-out visitor (Supabase's anon role): every table and function is refused. Stricter than
   * Postgres, where anon reads came back empty; no lib/db caller queries before checking the user.
   */
  anonymous?: boolean;
  /** Clock for the database functions; tests pass a fixed one. */
  now?: () => Date;
}

export interface RestOutcome {
  status: number;
  rows?: DbRecord[];
  count?: number;
  /** A function's return value. */
  value?: unknown;
}

const CANNOT_COERCE = "Cannot coerce the result to a single JSON object";
const singleError = (n: number) => new RestError(406, "PGRST116", CANNOT_COERCE, `The result contains ${n} rows`);

export class D1Rest {
  constructor(readonly db: D1DatabaseLike, readonly options: D1RestOptions) {}

  private access(table: D1Table, command: Command): UserAccess | null {
    if (this.options.anonymous) throw new RestError(401, "42501", `permission denied for table ${table}`);
    if (this.options.userId == null) return null;
    const access = USER_ACCESS[table][command];
    if (access === "denied") throw new RestError(403, "42501", `permission denied for table ${table}`);
    return access;
  }

  private where(table: D1Table, command: Command, filters: RestFilter[]): Sql {
    const params: D1Value[] = [];
    const parts = filters.map((f) => filterSql(table, f, params));
    const access = this.access(table, command);
    if (access) {
      const policy = policySql(table, access, this.options.userId as string, params);
      if (policy) parts.push(policy);
    }
    return { sql: parts.length ? ` WHERE ${parts.join(" AND ")}` : "", params };
  }

  private columns(table: D1Table, select: string[]): string {
    if (select.length === 1 && select[0] === "*") return "*";
    for (const column of select) assertColumn(table, column);
    return select.join(", ");
  }

  private decode(table: D1Table, rows: DbRecord[] | undefined): DbRecord[] {
    return (rows ?? []).map((row) => decodeRow(table, row));
  }

  /** New rows must belong to the signed-in user (a policy's WITH CHECK). */
  private checkOwner(table: D1Table, access: UserAccess | null, rows: DbRecord[]): void {
    if (!access) return;
    const owner = access === "no_rows" || access === "denied" ? null : access.owner;
    for (const row of rows) {
      if (!owner || row[owner] !== this.options.userId) {
        throw new RestError(403, "42501", `new row violates row-level security policy for table "${table}"`);
      }
    }
  }

  async handle(req: RestRequest, signal?: AbortSignal | null): Promise<RestOutcome> {
    signal?.throwIfAborted();
    if (req.rpc) return this.rpc(req.rpc, req.body, signal);
    const table = assertTable(req.table as string);
    if (req.method === "GET" || req.method === "HEAD") return this.read(table, req);
    if (req.method === "POST") return this.insert(table, req);
    if (req.method === "PATCH") return this.update(table, req);
    return this.remove(table, req);
  }

  private async read(table: D1Table, req: RestRequest): Promise<RestOutcome> {
    const where = this.where(table, "select", req.filters);
    let count: number | undefined;
    if (req.count) {
      const row = await this.db.prepare(`SELECT count(*) AS n FROM ${table}${where.sql}`).bind(...where.params).all<{ n: number }>();
      count = row.results?.[0]?.n ?? 0;
    }
    if (req.method === "HEAD") return { status: 200, count };
    const order = req.order.map((o) => {
      assertColumn(table, o.column);
      // SQLite puts NULLs first ascending; Postgres last ascending and first descending.
      const nulls = o.nulls ?? (o.ascending ? "last" : "first");
      return `${o.column} ${o.ascending ? "ASC" : "DESC"} NULLS ${nulls.toUpperCase()}`;
    });
    const sql = `SELECT ${this.columns(table, req.select ?? ["*"])} FROM ${table}${where.sql}`
      + (order.length ? ` ORDER BY ${order.join(", ")}` : "")
      + (req.limit !== null ? ` LIMIT ${req.limit}` : req.offset !== null ? " LIMIT -1" : "")
      + (req.offset !== null ? ` OFFSET ${req.offset}` : "");
    const result = await this.db.prepare(sql).bind(...where.params).all<DbRecord>();
    const rows = this.decode(table, result.results);
    if (req.single && rows.length !== 1) throw singleError(rows.length);
    return { status: 200, rows, count };
  }

  private async insert(table: D1Table, req: RestRequest): Promise<RestOutcome> {
    const access = this.access(table, "insert");
    const input = Array.isArray(req.body) ? (req.body as DbRecord[]) : [req.body as DbRecord];
    if (input.some((row) => row === null || typeof row !== "object" || Array.isArray(row))) unsupported("a body that is not an object");
    const rows = input.map((row) => {
      if (!req.columns) return row;
      // An array insert sends `columns`: a key one row lacks is null, or the default with missing=default.
      const out: DbRecord = {};
      for (const column of req.columns) {
        if (column in row) out[column] = row[column];
        else if (!req.missingDefault) out[column] = null;
      }
      return out;
    });
    for (const row of rows) for (const column of Object.keys(row)) assertWriteColumn(table, column);
    this.checkOwner(table, access, rows);
    if (req.single && rows.length > 1) throw singleError(rows.length);

    const conflict = req.onConflict ?? (req.resolution ? [...PRIMARY_KEYS[table]] : null);
    for (const column of conflict ?? []) assertColumn(table, column);
    const returning = req.select ? ` RETURNING ${this.columns(table, req.select)}` : "";
    const statements = rows.map((row) => {
      const cols = Object.keys(row);
      let sql = cols.length
        ? `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`
        : `INSERT INTO ${table} DEFAULT VALUES`;
      if (req.resolution === "ignore") sql += ` ON CONFLICT (${conflict!.join(", ")}) DO NOTHING`;
      if (req.resolution === "merge") {
        const set = cols.map((c) => `${c} = excluded.${c}`);
        if (UPDATED_AT_TABLES.includes(table)) set.push(`updated_at = ${NOW}`);
        sql += set.length ? ` ON CONFLICT (${conflict!.join(", ")}) DO UPDATE SET ${set.join(", ")}` : ` ON CONFLICT (${conflict!.join(", ")}) DO NOTHING`;
      }
      return this.db.prepare(sql + returning).bind(...cols.map((c) => encodeColumn(table, c, row[c])));
    });
    const results = await this.db.batch(statements);
    const returned = results.flatMap((r) => this.decode(table, r.results as DbRecord[] | undefined));
    if (req.single && returned.length !== 1) throw singleError(returned.length);
    return { status: 201, rows: req.select ? returned : undefined };
  }

  private patchFor(table: D1Table, access: UserAccess | null, body: unknown): DbRecord {
    if (body === null || typeof body !== "object" || Array.isArray(body)) unsupported("an update body that is not an object");
    const patch = body as DbRecord;
    for (const column of Object.keys(patch)) assertWriteColumn(table, column);
    if (access && access !== "no_rows" && access !== "denied" && access.owner in patch) this.checkOwner(table, access, [patch]);
    return patch;
  }

  private async update(table: D1Table, req: RestRequest): Promise<RestOutcome> {
    const access = this.access(table, "update");
    const patch = this.patchFor(table, access, req.body);
    if (table === "video_generations" && "status" in patch) return this.updateVideoStatus(req, patch);

    const where = this.where(table, "update", req.filters);
    const set: string[] = [];
    const params: D1Value[] = [];
    for (const [column, value] of Object.entries(patch)) {
      if (column === "updated_at" && UPDATED_AT_TABLES.includes(table)) continue;
      // video_generations: a row that is not running keeps no queue state (the clear_queue_state trigger).
      if (table === "video_generations" && (column === "queue_state" || column === "queued_at")) {
        set.push(`${column} = CASE WHEN status IS NOT 'running' THEN NULL ELSE ? END`);
      } else set.push(`${column} = ?`);
      params.push(encodeColumn(table, column, value));
    }
    if (UPDATED_AT_TABLES.includes(table)) set.push(`updated_at = ${NOW}`);
    if (set.length === 0) return { status: req.select ? 200 : 204, rows: req.select ? [] : undefined };
    const returning = ` RETURNING ${req.select ? this.columns(table, req.select) : "1 AS x"}`;
    const update = this.db.prepare(`UPDATE ${table} SET ${set.join(", ")}${where.sql}${returning}`).bind(...params, ...where.params);
    const rows = await this.guardedSingle(table, req, where, update);
    return { status: req.select ? 200 : 204, rows: req.select ? rows : undefined };
  }

  /**
   * A write with `.single()` / `.maybeSingle()` that matches more than one row is rolled back, as
   * PostgREST does: the guard aborts the batch before the write.
   */
  private async guardedSingle(table: D1Table, req: RestRequest, where: Sql, statement: ReturnType<D1DatabaseLike["prepare"]>): Promise<DbRecord[]> {
    if (!req.single) {
      const result = await statement.all<DbRecord>();
      return this.decode(table, result.results);
    }
    const guard = this.db.prepare(`INSERT INTO d1_guard (optimistic_conflict) SELECT 1 WHERE (SELECT count(*) FROM ${table}${where.sql}) > 1`)
      .bind(...where.params);
    try {
      const results = await this.db.batch([guard, statement]);
      const rows = this.decode(table, results[1]?.results as DbRecord[] | undefined);
      if (rows.length !== 1) throw singleError(rows.length);
      return rows;
    } catch (error) {
      if (!/optimistic_conflict/.test(String((error as Error)?.message))) throw error;
      const counted = await this.db.prepare(`SELECT count(*) AS n FROM ${table}${where.sql}`).bind(...where.params).all<{ n: number }>();
      throw singleError(counted.results?.[0]?.n ?? 2);
    }
  }

  /**
   * A status change of video_generations also settles or refunds the credit hold (the Postgres
   * trigger video_generation_finalize_credits), in the same atomic batch.
   */
  private async updateVideoStatus(req: RestRequest, patch: DbRecord): Promise<RestOutcome> {
    const table = "video_generations";
    const where = this.where(table, "update", req.filters);
    const workOptions: WorkOptions = { now: this.options.now };
    const ids = await runWork(this.db, async (w) => {
      const rows = await w.rows<Pick<VideoRow, "id" | "user_id" | "status">>(table, `SELECT * FROM ${table}${where.sql}`, ...where.params);
      if (req.single && rows.length !== 1) throw singleError(rows.length);
      for (const row of rows) {
        await credits.finalizeGenerationStatusIn(w, row, patch.status as string);
        // Only if the status is still the one read: a concurrent change makes the operation retry.
        w.update(table, { id: row.id, status: row.status }, patch);
        w.expectChanges(1);
      }
      return rows.map((row) => row.id);
    }, workOptions);
    if (!req.select) return { status: 204 };
    if (ids.length === 0) return { status: 200, rows: [] };
    const result = await this.db.prepare(`SELECT ${this.columns(table, req.select)}, id AS __id FROM ${table} WHERE id IN (${ids.map(() => "?").join(", ")})`)
      .bind(...ids).all<DbRecord>();
    const byId = new Map((result.results ?? []).map((row) => [row.__id, row]));
    const rows = ids.map((id) => byId.get(id)).filter((row): row is DbRecord => !!row).map((row) => {
      const rest = { ...row };
      delete rest.__id;
      return decodeRow(table, rest);
    });
    return { status: 200, rows };
  }

  private async remove(table: D1Table, req: RestRequest): Promise<RestOutcome> {
    const where = this.where(table, "delete", req.filters);
    const returning = ` RETURNING ${req.select ? this.columns(table, req.select) : "1 AS x"}`;
    const statement = this.db.prepare(`DELETE FROM ${table}${where.sql}${returning}`).bind(...where.params);
    const rows = await this.guardedSingle(table, req, where, statement);
    return { status: req.select ? 200 : 204, rows: req.select ? rows : undefined };
  }

  private async rpc(name: string, body: unknown, signal?: AbortSignal | null): Promise<RestOutcome> {
    const fn = RPCS[name];
    if (!fn) throw new RestError(404, "PGRST202", functionNotFound(name, Object.keys((body ?? {}) as object)));
    const given = Object.keys((body ?? {}) as object);
    const signature = RPC_ARGS[name];
    if (!signature || given.some((k) => !signature.args.includes(k)) || signature.required.some((k) => !given.includes(k))) {
      throw new RestError(404, "PGRST202", functionNotFound(name, given));
    }
    if (this.options.anonymous || (this.options.userId != null && !USER_RPCS.includes(name))) {
      throw new RestError(this.options.anonymous ? 401 : 403, "42501", `permission denied for function ${name}`);
    }
    const args = (body ?? {}) as never;
    const value = await fn(this.db, args, { userId: this.options.userId, now: this.options.now, signal: signal ?? undefined });
    return value === undefined ? { status: 204 } : { status: 200, value };
  }
}

/** PostgREST's message when no function matches the name and argument names. */
export const functionNotFound = (name: string, args: string[]) =>
  `Could not find the function public.${name}(${[...args].sort().join(", ")}) in the schema cache`;

type RpcContext = { userId: string | null; now?: () => Date; signal?: AbortSignal };
type RpcFn = (db: D1DatabaseLike, args: never, ctx: RpcContext) => Promise<unknown>;

/** The database functions lib/db calls, ported in Phase 3. */
const RPCS: Record<string, RpcFn> = {
  refresh_credit_account: (db, a, c) => credits.refreshCreditAccount(db, a, c),
  refresh_due_credit_accounts: (db, a, c) => credits.refreshDueCreditAccounts(db, a, c),
  create_generation_with_credits: (db, a, c) => credits.createGenerationWithCredits(db, a, c),
  refund_generation_credits: (db, a, c) => credits.refundGenerationCredits(db, a, c),
  apply_provider_paid_term: (db, a, c) => billing.applyProviderPaidTerm(db, a, c),
  reverse_provider_payment: (db, a, c) => billing.reverseProviderPayment(db, a, c),
  sync_billing_subscription: (db, a, c) => billing.syncBillingSubscription(db, a, c),
  record_subscription_payment_state: (db, a, c) => billing.recordSubscriptionPaymentState(db, a, c),
  get_billing_access: (db, a, c) => billing.getBillingAccess(db, a, c),
  get_topup_state: (db, a, c) => billing.getTopupState(db, a, c),
  begin_topup_checkout: (db, a, c) => billing.beginTopupCheckout(db, a, c),
  grant_topup_credits: (db, a, c) => billing.grantTopupCredits(db, a, c),
  begin_billing_checkout: (db, a, c) => billing.beginBillingCheckout(db, a, c),
  begin_subscription_upgrade: (db, a, c) => billing.beginSubscriptionUpgrade(db, a, c),
  apply_native_subscription_upgrade: (db, a, c) => billing.applyNativeSubscriptionUpgrade(db, a, c),
  create_scheduled_post_with_targets: (db, a, c) => scheduling.createScheduledPostWithTargets(db, c.userId, a, c),
  recompute_scheduled_post_status: (db, a, c) => scheduling.recomputeScheduledPostStatus(db, c.userId, a),
  consume_tool_rate_limits: (db, a, c) => scheduling.consumeToolRateLimits(db, a, { now: c.now }),
};

// ---- errors → PostgREST's codes ----

/** Messages the ported triggers raise (RAISE(ABORT, ...)); Postgres raises them as P0001. */
const TRIGGER_MESSAGES = ["Completed generation is immutable", "Retry with a new generation ID", "Cannot complete a refunded generation"];

/** A D1 / SQLite error as the Postgres error PostgREST would have returned. */
export function toRestError(error: unknown): RestError {
  if (error instanceof RestError) return error;
  if (error instanceof DbFunctionError) {
    // A value Postgres would refuse before the function ran (a bad uuid) keeps its own code.
    return new RestError(400, /^invalid input syntax for type /.test(error.message) ? "22P02" : "P0001", error.message);
  }
  const raw = String((error as Error | undefined)?.message ?? error);
  const message = raw.replace(/^D1_ERROR: /, "").replace(/: SQLITE_\w+[\s\S]*$/, "");
  const trigger = TRIGGER_MESSAGES.find((m) => message.includes(m));
  if (trigger) return new RestError(400, "P0001", trigger);
  let m: RegExpMatchArray | null;
  if ((m = message.match(/UNIQUE constraint failed: (.*)/))) {
    const cols = m[1].split(", ").map((c) => c.split(".").pop());
    const table = m[1].split(".")[0];
    return new RestError(409, "23505", `duplicate key value violates unique constraint on "${table}"`, `Key (${cols.join(", ")}) already exists.`);
  }
  if (/FOREIGN KEY constraint failed/.test(message)) {
    return new RestError(409, "23503", "insert or update violates foreign key constraint", message);
  }
  if ((m = message.match(/NOT NULL constraint failed: (\w+)\.(\w+)/))) {
    return new RestError(400, "23502", `null value in column "${m[2]}" of relation "${m[1]}" violates not-null constraint`);
  }
  if (/CHECK constraint failed/.test(message)) {
    return new RestError(400, "23514", "new row violates check constraint", message);
  }
  if (/optimistic_conflict/.test(message)) {
    return new RestError(409, "40001", "could not serialize access due to concurrent update", "Retried and still lost the race.");
  }
  return new RestError(500, "XX000", message);
}

const json = (value: unknown) => JSON.stringify(value);
const JSON_TYPE = { "Content-Type": "application/json; charset=utf-8" };
const STATUS_TEXT: Record<number, string> = {
  200: "OK", 201: "Created", 204: "No Content", 400: "Bad Request", 403: "Forbidden", 404: "Not Found",
  406: "Not Acceptable", 409: "Conflict", 500: "Internal Server Error",
};

/** A handled request as PostgREST's HTTP response. */
export function restResponse(req: RestRequest, out: RestOutcome): Response {
  const headers = new Headers(JSON_TYPE);
  if (out.count !== undefined) headers.set("Content-Range", `${out.rows?.length ? `0-${out.rows.length - 1}` : "*"}/${out.count}`);
  const status = out.status;
  const statusText = STATUS_TEXT[status];
  if (req.rpc) {
    return status === 204
      ? new Response(null, { status, statusText, headers })
      : new Response(json(out.value ?? null), { status, statusText, headers });
  }
  if (req.method === "HEAD" || out.rows === undefined) return new Response(null, { status, statusText, headers });
  return new Response(json(req.single ? out.rows[0] : out.rows), { status, statusText, headers });
}

/** An error as PostgREST's HTTP response: supabase-js turns the body into `error`. */
export function restErrorResponse(e: RestError): Response {
  return new Response(json({ code: e.code, details: e.details, hint: e.hint, message: e.message }), {
    status: e.status, statusText: STATUS_TEXT[e.status] ?? "Internal Server Error", headers: JSON_TYPE,
  });
}

/** A `fetch` that answers PostgREST requests with `handle` instead of the network. */
export function createRestFetch(
  handle: (req: RestRequest, signal: AbortSignal | null) => Promise<RestOutcome>,
  toError: (error: unknown) => RestError,
): typeof fetch {
  return async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const signal = init.signal ?? null;
    try {
      signal?.throwIfAborted();
      const req = parseRestRequest(url, init as { method?: string; headers?: HeadersInit; body?: unknown });
      return restResponse(req, await handle(req, signal));
    } catch (error) {
      // An abort stays a thrown AbortError, so supabase-js reports it as it does for fetch.
      if ((error as Error)?.name === "AbortError" || signal?.aborted) throw error;
      return restErrorResponse(toError(error));
    }
  };
}

/** The `fetch` supabase-js uses for a D1 database: every request is answered from D1, never the network. */
export function createD1RestFetch(db: D1DatabaseLike, options: D1RestOptions): typeof fetch {
  const server = new D1Rest(db, options);
  return createRestFetch((req, signal) => server.handle(req, signal), toRestError);
}

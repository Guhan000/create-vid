// The D1 side of lib/db: a unit of work that replaces Postgres transactions and locks.
//
// D1 has no interactive transactions, but a batch of statements commits atomically. So an
// operation (one Postgres function) runs as:
//   1. read what it needs, taking "locks": the current version of each key it serialises on
//      (the same keys Postgres locked: a user's credit account, a payment, a top-up row, ...);
//   2. work out the result and queue its writes, in the same order the Postgres function ran them;
//   3. commit one batch that first bumps every lock version it read, then runs the writes.
// If another operation committed under one of those keys in between, the version bump matches no
// row, a guard statement aborts the whole batch, and the operation re-runs with fresh reads.
// An operation that throws (a Postgres `raise exception`) commits nothing.
import { COLUMN_KINDS, type D1Table } from "./columns";

export type D1Value = string | number | null;

export interface D1ResultLike<T = Record<string, unknown>> {
  results?: T[];
  meta?: { changes?: number };
}

export interface D1PreparedStatementLike {
  bind(...values: D1Value[]): D1PreparedStatementLike;
  all<T = Record<string, unknown>>(): Promise<D1ResultLike<T>>;
  run(): Promise<D1ResultLike>;
}

/** The parts of Cloudflare's D1Database the D1 code uses. */
export interface D1DatabaseLike {
  prepare(sql: string): D1PreparedStatementLike;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatementLike[]): Promise<D1ResultLike<T>[]>;
}

export type DbRecord = Record<string, unknown>;

/** A Postgres `raise exception`: an expected failure with the message callers show or match on. */
export class DbFunctionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DbFunctionError";
  }
}

export function raise(message: string): never {
  throw new DbFunctionError(message);
}

/** A batch that lost a race (lock version moved, or a unique key taken meanwhile). Retried. */
const CONFLICT = /optimistic_conflict|UNIQUE constraint failed/;
export const isConflict = (error: unknown): boolean => CONFLICT.test(String((error as Error | undefined)?.message ?? error));

const GUARD_CHANGED = (count: number) => `INSERT INTO d1_guard (optimistic_conflict) SELECT 1 WHERE changes() <> ${count}`;
const LOCK_BUMP = `INSERT INTO d1_locks (key, version) VALUES (?, 1)
  ON CONFLICT (key) DO UPDATE SET version = version + 1 WHERE d1_locks.version = ?`;

/** Encodes a value for D1: booleans as 0/1, objects and arrays as JSON text. */
export function toD1(value: unknown): D1Value {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "number" || typeof value === "string") return value;
  if (typeof value === "bigint") return Number(value);
  if (value instanceof Date) return value.toISOString();
  return JSON.stringify(value);
}

/** Encodes a value for one column: JSON columns store strings and numbers as JSON too. */
export function encodeColumn(table: D1Table, column: string, value: unknown): D1Value {
  const kind = (COLUMN_KINDS[table] as Record<string, string>)[column];
  if (!kind) raise(`column "${column}" of relation "${table}" does not exist`);
  if (value === undefined || value === null) return null;
  if (kind === "json" || kind === "array") return JSON.stringify(value);
  if (kind === "time") return isoTime(value as string | Date);
  if (kind === "uuid") return uuidText(value);
  return toD1(value);
}

/** A D1 row as the Supabase client returns it: booleans, parsed JSON and arrays. */
const UUID_TEXT = /^\{?[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}\}?$/i;

/** A uuid as Postgres stores it: lower case with dashes; anything else is an error, as in Postgres. */
export function uuidText(value: unknown): string {
  const text = String(value);
  if (!UUID_TEXT.test(text)) raise(`invalid input syntax for type uuid: "${text}"`);
  const hex = text.replace(/[{}-]/g, "").toLowerCase();
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function decodeRow<T = DbRecord>(table: D1Table, row: DbRecord): T {
  const kinds = COLUMN_KINDS[table] as Record<string, string>;
  const out: DbRecord = {};
  for (const [key, value] of Object.entries(row)) {
    const kind = kinds[key];
    if (value === null || value === undefined) out[key] = null;
    else if (kind === "bool") out[key] = value === 1 || value === true;
    else if ((kind === "json" || kind === "array") && typeof value === "string") out[key] = JSON.parse(value);
    else out[key] = value;
  }
  return out as T;
}

/** Any timestamp → the one format D1 stores: 2026-12-20T10:00:00.000Z (text order = time order). */
export function isoTime(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) raise(`invalid input syntax for type timestamp with time zone: "${String(value)}"`);
  return date.toISOString();
}

export const timeMs = (value: string | Date | null | undefined): number | null =>
  value === null || value === undefined ? null : new Date(value).getTime();

export class Work {
  readonly now: Date;
  readonly nowIso: string;
  /** Per-operation cache, e.g. a user's credit ledger loaded once and shared by nested steps. */
  readonly memo = new Map<string, unknown>();
  private readonly lockVersions = new Map<string, number>();
  private readonly pending: { sql: string; params: D1Value[] }[] = [];

  constructor(readonly db: D1DatabaseLike, now: Date) {
    this.now = now;
    this.nowIso = now.toISOString();
  }

  /** `now()` plus an offset in milliseconds, as ISO text. */
  at(offsetMs: number): string {
    return new Date(this.now.getTime() + offsetMs).toISOString();
  }

  async all<T = DbRecord>(sql: string, ...params: unknown[]): Promise<T[]> {
    const result = await this.db.prepare(sql).bind(...params.map(toD1)).all<T>();
    return result.results ?? [];
  }

  async first<T = DbRecord>(sql: string, ...params: unknown[]): Promise<T | null> {
    return (await this.all<T>(sql, ...params))[0] ?? null;
  }

  /** Reads and decodes rows of one table. */
  async rows<T = DbRecord>(table: D1Table, sql: string, ...params: unknown[]): Promise<T[]> {
    return (await this.all(sql, ...params)).map((row) => decodeRow<T>(table, row));
  }

  async row<T = DbRecord>(table: D1Table, sql: string, ...params: unknown[]): Promise<T | null> {
    return (await this.rows<T>(table, sql, ...params))[0] ?? null;
  }

  /** Serialise on `key` (like a Postgres row or advisory lock) until this operation commits. */
  async lock(key: string): Promise<void> {
    if (this.lockVersions.has(key)) return;
    const row = await this.first<{ version: number }>("SELECT version FROM d1_locks WHERE key = ?", key);
    this.lockVersions.set(key, row?.version ?? 0);
  }

  /** Queues a raw statement. */
  write(sql: string, ...params: unknown[]): void {
    this.pending.push({ sql, params: params.map(toD1) });
  }

  insert(table: D1Table, row: DbRecord, onConflict = ""): void {
    const cols = Object.keys(row).filter((c) => row[c] !== undefined);
    const values = cols.map((c) => encodeColumn(table, c, row[c]));
    this.pending.push({
      sql: `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})${onConflict ? ` ${onConflict}` : ""}`,
      params: values,
    });
  }

  /** UPDATE table SET patch WHERE every `where` column equals its value (null matches nothing, like SQL). */
  update(table: D1Table, where: DbRecord, patch: DbRecord): void {
    const set = Object.keys(patch).filter((c) => patch[c] !== undefined);
    if (set.length === 0) return;
    const keys = Object.keys(where);
    this.pending.push({
      sql: `UPDATE ${table} SET ${set.map((c) => `${c} = ?`).join(", ")} WHERE ${keys.map((c) => `${c} = ?`).join(" AND ")}`,
      params: [...set.map((c) => encodeColumn(table, c, patch[c])), ...keys.map((c) => encodeColumn(table, c, where[c]))],
    });
  }

  /** Aborts the batch unless the previous write changed exactly `count` rows. */
  expectChanges(count = 1): void {
    this.pending.push({ sql: GUARD_CHANGED(count), params: [] });
  }

  get hasWrites(): boolean {
    return this.pending.length > 0;
  }

  async commit(): Promise<void> {
    if (this.pending.length === 0) return;
    const statements: { sql: string; params: D1Value[] }[] = [];
    for (const [key, version] of this.lockVersions) {
      statements.push({ sql: LOCK_BUMP, params: [key, version] }, { sql: GUARD_CHANGED(1), params: [] });
    }
    statements.push(...this.pending);
    await this.db.batch(statements.map((s) => this.db.prepare(s.sql).bind(...s.params)));
  }
}

export interface WorkOptions {
  /** Clock for `now()`; tests pass a fixed one. */
  now?: () => Date;
  /** Attempts before a conflict is given up and thrown. */
  attempts?: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs `fn` as one atomic operation, retrying from scratch when it loses a race. */
export async function runWork<T>(db: D1DatabaseLike, fn: (work: Work) => Promise<T>, options: WorkOptions = {}): Promise<T> {
  const attempts = options.attempts ?? 10;
  for (let attempt = 1; ; attempt += 1) {
    const work = new Work(db, options.now?.() ?? new Date());
    const result = await fn(work);
    try {
      await work.commit();
      return result;
    } catch (error) {
      if (attempt >= attempts || !isConflict(error)) throw error;
      await sleep(Math.random() * 8 * attempt);
    }
  }
}

// ---- Postgres date arithmetic (UTC) ----

const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;
export const MINUTE_MS = 60_000;
export { DAY_MS };

/** `ts + make_interval(months => n)` in UTC: same day of month, clamped to the month's last day. */
export function addMonths(value: string | Date, months: number): string {
  const date = new Date(value);
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(date.getUTCDate(), lastDay), date.getUTCHours(), date.getUTCMinutes(),
    date.getUTCSeconds(), date.getUTCMilliseconds())).toISOString();
}

/** Postgres `trim(x)`: strips spaces only, not other whitespace. */
export const trimSpaces = (value: string): string => value.replace(/^ +| +$/g, "");

/** Postgres `left(x, n)`: counts characters, not UTF-16 units. */
export const leftChars = (value: string, n: number): string => Array.from(value).slice(0, n).join("");

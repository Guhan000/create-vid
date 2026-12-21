// Phase 6/8: checks a D1 database against the export it was imported from: every row, every
// column, nothing missing or extra, plus users, Google links and a credits/subscriptions/videos
// summary. Prints table names, keys and column names only, never values. Offline.
//
// The remote database is read from a dump the owner takes (read-only):
//   npx wrangler d1 export creatvid-db-dev --remote --env d1-dev --output tmp/cf-migration/dev-d1.sql
//   node scripts/cf-migration/verify-d1.mjs --export tmp/cf-migration/dev-export.json --dump tmp/cf-migration/dev-d1.sql
// or the local d1-dev database:
//   node scripts/cf-migration/verify-d1.mjs --export tmp/cf-migration/dev-export.json --local
// or, for the Phase 8 rehearsal, a throwaway in-memory D1 (all migrations + the import, timed;
// nothing is written to disk or to Cloudflare):
//   node scripts/cf-migration/verify-d1.mjs --export tmp/cf-migration/prod-export.json --rehearse
import { readFileSync } from "node:fs";
import { buildImport, compareExport, loadCopyLib, readD1, splitSqlStatements } from "./copy-common.mjs";

/** Loads a `wrangler d1 export` dump into an empty in-memory D1 (Cloudflare's own tables skipped). */
export async function openDump(path) {
  const { getPlatformProxy } = await import("wrangler");
  const proxy = await getPlatformProxy({ configPath: "tests/cf-migration/wrangler.test.jsonc", persist: false, envFiles: [] });
  const db = proxy.env.DB;
  const statements = splitSqlStatements(readFileSync(path, "utf8")).filter(
    (s) => !/^(CREATE TABLE(\s+IF NOT EXISTS)?|INSERT INTO|DELETE FROM)\s+"?(_cf_|sqlite_sequence)/i.test(s) && !/^(BEGIN|COMMIT|PRAGMA)\b/i.test(s),
  );
  // A real dump creates each table and then its rows, in creation order. The app tables (migration
  // 0001) point at "user" (0003), so rows can come before the table they point at. Load in a safe
  // order instead: every table, then every row in one transaction (foreign keys checked at the
  // end), then indexes, then triggers and the rest (so no trigger fires while loading).
  const tables = statements.filter((s) => /^CREATE TABLE\b/i.test(s));
  const rows = statements.filter((s) => /^(INSERT|DELETE)\b/i.test(s));
  const indexes = statements.filter((s) => /^CREATE (UNIQUE )?INDEX\b/i.test(s));
  const rest = statements.filter((s) => !tables.includes(s) && !rows.includes(s) && !indexes.includes(s));
  if (tables.length) await db.batch(tables.map((s) => db.prepare(s)));
  await db.batch(["PRAGMA defer_foreign_keys = on;", ...rows].map((s) => db.prepare(s)));
  if (indexes.length) await db.batch(indexes.map((s) => db.prepare(s)));
  if (rest.length) await db.batch(rest.map((s) => db.prepare(s)));
  return { db, dispose: () => proxy.dispose() };
}

/** Phase 8: migrations + import into a throwaway in-memory D1, with timings. */
export async function rehearse(lib, exported, log = console.log) {
  const { createLocalD1 } = await import("../../tests/cf-migration/d1-local.mjs");
  let t = Date.now();
  const lap = () => {
    const seconds = (Date.now() - t) / 1000;
    t = Date.now();
    return seconds.toFixed(2);
  };
  const local = await createLocalD1({ withAuth: true });
  log(`  empty D1 with all migrations: ${lap()} s`);
  const { statements } = buildImport(lib, exported);
  const sqlBytes = statements.reduce((n, s) => n + Buffer.byteLength(s) + 1, 0);
  log(`  import SQL built: ${statements.length} statements, ${(sqlBytes / 1e6).toFixed(2)} MB, ${lap()} s`);
  await local.db.batch(statements.map((s) => local.db.prepare(s)));
  log(`  import applied (one transaction): ${lap()} s`);
  return { db: local.db, dispose: local.dispose, sqlBytes };
}

export function printReport(report, log = console.log) {
  log("Rows (Supabase → D1):");
  for (const { table, source, d1 } of report.counts) log(`  ${source === d1 ? "✓" : "✗"} ${table}: ${source} → ${d1}`);
  log(`Summary Supabase: ${JSON.stringify(report.summary.source)}`);
  log(`Summary D1:       ${JSON.stringify(report.summary.d1)}`);
  if (report.ok) {
    log("VERIFY OK: D1 matches the export 1:1.");
  } else {
    log(`VERIFY FAILED: ${report.problems.length} differences. First ones:`);
    for (const line of report.problems.slice(0, 40)) log(`  ${line}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (name) => {
    const i = process.argv.indexOf(name);
    return i > 0 ? process.argv[i + 1] : undefined;
  };
  const exportPath = arg("--export");
  if (!exportPath) throw new Error("--export <file> is required");
  const lib = await loadCopyLib();
  const exported = JSON.parse(readFileSync(exportPath, "utf8"));
  if (exported.seconds !== undefined) console.log(`Export took ${exported.seconds.toFixed(1)} s (${exported.exportedAt}).`);
  let source;
  if (arg("--dump")) source = await openDump(arg("--dump"));
  else if (process.argv.includes("--local")) source = await (await import("./apply-local-d1.mjs")).openLocalDevD1();
  else if (process.argv.includes("--rehearse")) source = await rehearse(lib, exported);
  else throw new Error("--dump <file>, --local or --rehearse is required");
  try {
    const started = Date.now();
    const report = compareExport(lib, exported, await readD1(source.db));
    console.log(`  verify: ${((Date.now() - started) / 1000).toFixed(2)} s`);
    printReport(report);
    if (!report.ok) process.exitCode = 1;
  } finally {
    await source.dispose();
  }
}

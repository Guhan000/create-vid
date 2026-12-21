// Phase 6/8: turns an export (export-supabase.mjs) into one SQL file for D1, offline. Users keep
// their ids; every value is encoded the way the app's D1 layer stores it; rows go in foreign-key
// order. Load the file with wrangler (the owner runs that), or into the LOCAL d1-dev database here.
//
//   node scripts/cf-migration/import-d1.mjs --export tmp/cf-migration/dev-export.json --out tmp/cf-migration/dev-import.sql [--reset]
//   node scripts/cf-migration/import-d1.mjs --export tmp/cf-migration/dev-export.json --apply-local [--reset]
//
// --reset first empties every copied table (users included): for re-running on dev only.
import { readFileSync, writeFileSync } from "node:fs";
import { relative } from "node:path";
import { buildImport, loadCopyLib } from "./copy-common.mjs";
import { checkOutPath } from "./export-supabase.mjs";

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};

const exportPath = arg("--export");
if (!exportPath) throw new Error("--export <file> is required");
const lib = await loadCopyLib();
const started = Date.now();
const { statements, counts } = buildImport(lib, JSON.parse(readFileSync(exportPath, "utf8")), { reset: process.argv.includes("--reset") });
console.log(Object.entries(counts).map(([table, n]) => `  ${table}: ${n}`).join("\n"));

if (process.argv.includes("--apply-local")) {
  const { openLocalDevD1 } = await import("./apply-local-d1.mjs");
  const local = await openLocalDevD1();
  try {
    // One batch = one transaction: all rows or none.
    await local.db.batch(statements.map((s) => local.db.prepare(s)));
  } finally {
    await local.dispose();
  }
  console.log(`Imported into the local d1-dev database in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
} else {
  const out = checkOutPath(arg("--out") ?? "");
  writeFileSync(out, `${statements.join("\n")}\n`, { mode: 0o600 });
  console.log(`Wrote ${relative(process.cwd(), out)} (${statements.length} statements) in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
}

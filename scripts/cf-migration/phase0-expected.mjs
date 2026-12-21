// Phase 0: run docs/cf-migration/phase0-check.sql against the schema the migrations
// describe, and write the result to tmp/cf-migration/phase0-expected.json.
// Compare it with the dev/prod results via scripts/cf-migration/phase0-compare.mjs.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createLocalSupabase, migrationFiles } from "./local-postgres.mjs";

const db = await createLocalSupabase();
const sql = readFileSync("docs/cf-migration/phase0-check.sql", "utf8");
const { rows } = await db.query(sql);
const report = rows[0].phase0_report;
mkdirSync("tmp/cf-migration", { recursive: true });
writeFileSync("tmp/cf-migration/phase0-expected.json", JSON.stringify(report, null, 2));
console.log(`applied ${migrationFiles().length} migrations`);
console.log(`tables: ${Object.keys(report.tables).length}, functions: ${report.functions.length}, triggers: ${report.triggers.length}`);
console.log("wrote tmp/cf-migration/phase0-expected.json");
await db.close();

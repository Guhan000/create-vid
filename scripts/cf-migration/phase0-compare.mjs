// Phase 0: compare a Supabase result of docs/cf-migration/phase0-check.sql with the
// schema the migrations describe (tmp/cf-migration/phase0-expected.json).
// Usage: node scripts/cf-migration/phase0-compare.mjs tmp/cf-migration/phase0-prod.json
import { readFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/cf-migration/phase0-compare.mjs <phase0-dev.json|phase0-prod.json>");
  process.exit(1);
}

// Accept the raw JSON object, a {"phase0_report": …} row, or a one-row array export.
function load(path) {
  let data = JSON.parse(readFileSync(path, "utf8"));
  if (Array.isArray(data)) data = data[0];
  if (data && data.phase0_report) data = data.phase0_report;
  if (typeof data === "string") data = JSON.parse(data);
  return data;
}

const expected = load("tmp/cf-migration/phase0-expected.json");
const actual = load(file);
const diffs = [];
const norm = (s) => (s == null ? s : String(s).replace(/\s+/g, " ").trim());

const expTables = expected.tables;
const actTables = actual.tables;
for (const name of Object.keys(expTables)) if (!actTables[name]) diffs.push(`table missing: ${name}`);
for (const name of Object.keys(actTables)) if (!expTables[name]) diffs.push(`extra table (not in migrations): ${name}`);

for (const [name, exp] of Object.entries(expTables)) {
  const act = actTables[name];
  if (!act) continue;
  const ec = new Map((exp.columns ?? []).map((c) => [c.name, c]));
  const ac = new Map((act.columns ?? []).map((c) => [c.name, c]));
  for (const [col, e] of ec) {
    const a = ac.get(col);
    if (!a) { diffs.push(`${name}.${col}: column missing`); continue; }
    if (e.type !== a.type) diffs.push(`${name}.${col}: type ${a.type}, migrations say ${e.type}`);
    if (e.not_null !== a.not_null) diffs.push(`${name}.${col}: not_null ${a.not_null}, migrations say ${e.not_null}`);
    if (norm(e.default) !== norm(a.default)) diffs.push(`${name}.${col}: default ${a.default}, migrations say ${e.default}`);
  }
  for (const col of ac.keys()) if (!ec.has(col)) diffs.push(`${name}.${col}: extra column`);

  const setDiff = (label, e = [], a = []) => {
    const es = new Set(e.map(norm)), as = new Set(a.map(norm));
    for (const x of es) if (!as.has(x)) diffs.push(`${name} ${label} missing: ${x}`);
    for (const x of as) if (!es.has(x)) diffs.push(`${name} ${label} extra: ${x}`);
  };
  // Postgres 18 (PGlite) lists NOT NULL as constraints; older Supabase versions don't.
  // NOT NULL is already compared per column above, so skip those here.
  const cons = (list) => (list ?? []).filter((c) => !/^NOT NULL /.test(c.def)).map((c) => `${c.name}: ${c.def}`);
  setDiff("constraint", cons(exp.constraints), cons(act.constraints));
  setDiff("index", exp.indexes ?? [], act.indexes ?? []);
  setDiff("policy", exp.policies ?? [], act.policies ?? []);
  if (exp.rls !== act.rls) diffs.push(`${name}: rls ${act.rls}, migrations say ${exp.rls}`);
}

const fkey = (f) => `${f.name}(${f.args})`;
const ef = new Map(expected.functions.map((f) => [fkey(f), f]));
const af = new Map((actual.functions ?? []).map((f) => [fkey(f), f]));
for (const [k, e] of ef) {
  const a = af.get(k);
  if (!a) diffs.push(`function missing: ${k}`);
  else if (e.src_md5 !== a.src_md5) diffs.push(`function body differs from migrations: ${k}`);
}
for (const k of af.keys()) if (!ef.has(k)) diffs.push(`extra function (not in migrations): ${k}`);

const tkey = (t) => `${t.table}.${t.name}`;
const et = new Map(expected.triggers.map((t) => [tkey(t), t]));
const at = new Map((actual.triggers ?? []).map((t) => [tkey(t), t]));
for (const [k, e] of et) {
  const a = at.get(k);
  if (!a) diffs.push(`trigger missing: ${k}`);
  else if (a.enabled !== e.enabled) diffs.push(`trigger ${k} enabled=${a.enabled}`);
}
for (const k of at.keys()) if (!et.has(k)) diffs.push(`extra trigger: ${k}`);

const o = actual.other_objects ?? {};
for (const key of ["views", "enums", "sequences"]) if ((o[key] ?? []).length) diffs.push(`${key} present: ${o[key].join(", ")}`);
if (o.storage_objects) diffs.push(`storage.objects has ${o.storage_objects} files`);

console.log(`\n== ${file} vs migrations`);
console.log(diffs.length ? diffs.map((d) => `  - ${d}`).join("\n") : "  schema matches the migrations exactly");

const mb = (b) => `${(b / 1024 / 1024).toFixed(1)} MB`;
console.log(`\n== size: database ${mb(actual.database_bytes)}`);
const rows = Object.entries(actTables).sort((a, b) => b[1].total_bytes - a[1].total_bytes);
for (const [name, t] of rows) console.log(`  ${name.padEnd(28)} rows ${String(t.rows).padStart(7)}  ${mb(t.total_bytes).padStart(9)}  max row ${(t.max_row_bytes / 1024).toFixed(1)} KB`);
const maxRow = Math.max(...rows.map(([, t]) => t.max_row_bytes));
console.log(`  largest row ${(maxRow / 1024).toFixed(1)} KB (D1 limit 2 MB per row)`);
console.log(`\n== extensions: ${(o.extensions ?? []).join(", ")}; ${o.cron_jobs}`);
console.log("\n== auth");
console.log(JSON.stringify(actual.auth, null, 2));
console.log("\n== integrity");
console.log(JSON.stringify(actual.integrity, null, 2));

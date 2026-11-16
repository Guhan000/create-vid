import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

// UGC product reference migration in real Postgres (PGlite), after every
// existing migration and run twice (idempotent): constraints, the upsert
// key, cascade delete, and that browser roles can't touch the table.
const cases = [];
const test = (name, run) => cases.push({ name, run });

const MIGRATION = "20261116120000_ugc_product_reference.sql";
const db = await PGlite.create();
await db.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users(id uuid primary key, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
`);
const files = (await readdir("supabase/migrations")).filter((f) => f.endsWith(".sql")).sort();
assert.ok(files.includes(MIGRATION), "migration file present");
for (const file of files) await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));
await db.exec(await readFile(`supabase/migrations/${MIGRATION}`, "utf8")); // second run: idempotent

const user = randomUUID();
await db.query("insert into auth.users(id) values($1)", [user]);
const key = (u = user) => `references/${u}/${randomUUID()}.png`;
const insert = (extra = {}) => {
  const row = { user_id: user, object_key: key(), ...extra };
  const cols = Object.keys(row);
  return db.query(`insert into product_references(${cols.join(",")}) values(${cols.map((_, i) => `$${i + 1}`).join(",")}) returning *`, Object.values(row));
};

test("defaults: pending, no angles, timestamps set", async () => {
  const { rows: [row] } = await insert();
  assert.equal(row.status, "pending");
  assert.deepEqual(row.angle_object_keys, []);
  assert.ok(row.id && row.created_at && row.last_used_at);
  assert.equal(row.analysis, null);
});

test("constraints reject bad keys, >2 angles, long names, unknown poses and statuses", async () => {
  for (const bad of [
    { object_key: "avatars/x.png" },
    { object_key: `references/${user}/../x.png` },
    { angle_object_keys: [key(), key(), key()] },
    { name: "x".repeat(61) },
    { interaction: "wear" },
    { status: "done" },
  ]) await assert.rejects(insert(bad), undefined, JSON.stringify(bad).slice(0, 80));
  const { rows: [ok] } = await insert({ angle_object_keys: [key(), key()], name: "x".repeat(60), interaction: "beside", status: "ready" });
  assert.equal(ok.interaction, "beside");
});

test("one row per user + main photo; upsert updates in place", async () => {
  const objectKey = key();
  await insert({ object_key: objectKey });
  await assert.rejects(insert({ object_key: objectKey }), /duplicate key/);
  await db.query(`insert into product_references(user_id, object_key, status) values($1, $2, 'ready')
    on conflict (user_id, object_key) do update set status = excluded.status`, [user, objectKey]);
  const { rows } = await db.query("select status from product_references where object_key = $1", [objectKey]);
  assert.deepEqual(rows, [{ status: "ready" }]);
});

test("deleting the user deletes their products", async () => {
  const other = randomUUID();
  await db.query("insert into auth.users(id) values($1)", [other]);
  await insert({ user_id: other, object_key: key(other) });
  await db.query("delete from auth.users where id = $1", [other]);
  const { rows } = await db.query("select count(*)::int as n from product_references where user_id = $1", [other]);
  assert.equal(rows[0].n, 0);
});

test("browser roles have no access; service role does", async () => {
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set role ${role}`);
    await assert.rejects(db.query("select * from product_references"), /permission denied/, role);
    await db.exec("reset role");
  }
  await db.exec("set role service_role");
  const { rows } = await db.query("select count(*)::int as n from product_references");
  assert.ok(rows[0].n > 0);
  await db.exec("reset role");
});

test("video_generations.product_reference is a nullable jsonb column", async () => {
  const { rows } = await db.query(`select data_type, is_nullable from information_schema.columns
    where table_name = 'video_generations' and column_name = 'product_reference'`);
  assert.deepEqual(rows, [{ data_type: "jsonb", is_nullable: "YES" }]);
});

let failed = 0;
for (const { name, run } of cases) {
  try {
    await run();
    console.log(`✓ ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`✘ ${name}\n  ${error.stack ?? error}`);
  }
}
console.log(`\n${cases.length - failed}/${cases.length} UGC product migration tests passed (PGlite).`);
if (failed) process.exit(1);

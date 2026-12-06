// Studio D1 (R3 · C1): every migration applied in order gives exactly the
// tables and columns the drizzle schema declares, and the latest snapshot
// agrees. Fully local: an in-memory D1, no Cloudflare account.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { is } from "drizzle-orm";
import { getTableConfig, SQLiteTable } from "drizzle-orm/sqlite-core";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = "false";
process.env.WRANGLER_SEND_METRICS = "false";
const proxy = await getPlatformProxy({ configPath: "wrangler.studio-test.jsonc", persist: false, envFiles: [] });

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

const schema = await loadScriptModule("lib/db/schema/index.ts");
const tables = Object.values(schema).filter((t) => is(t, SQLiteTable)).map((t) => getTableConfig(t));

try {
  const d1 = proxy.env.DB;
  const files = readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await d1.prepare(stmt).run();
  }

  await test("migrations and schema match: every table and column, both ways", async () => {
    assert.ok(tables.length > 20, `found ${tables.length} tables in the schema`);
    const { results } = await d1.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name NOT LIKE 'd1_%'").all();
    const inDb = new Set(results.map((r) => r.name));
    for (const t of tables) {
      assert.ok(inDb.has(t.name), `table ${t.name} is in the schema but no migration creates it`);
      const cols = (await d1.prepare(`PRAGMA table_info(\`${t.name}\`)`).all()).results.map((c) => c.name).sort();
      assert.deepEqual(cols, t.columns.map((c) => c.name).sort(), `columns of ${t.name}`);
    }
    for (const name of inDb) assert.ok(tables.some((t) => t.name === name), `table ${name} is in the migrations but not the schema`);
  });

  await test("0005: saved-character columns and episode summary; old cast rows stay hidden (saved = 0)", async () => {
    assert.equal(files.at(-1), "0005_r3_cast_series.sql");
    const cols = (await d1.prepare("PRAGMA table_info(studio_cast)").all()).results.map((c) => c.name);
    for (const c of ["look", "headshot_key", "full_body_key", "voice_sample_key", "source", "saved", "consent", "archived", "origin_episode_id", "status", "error"]) assert.ok(cols.includes(c), c);
    assert.ok((await d1.prepare("PRAGMA table_info(studio_episodes)").all()).results.some((c) => c.name === "summary"));
    const u = crypto.randomUUID();
    await d1.prepare("insert into user (id, email) values (?, 's@example.test')").bind(u).run();
    await d1.prepare("insert into studio_cast (id, user_id, name) values ('c1', ?, 'Old')").bind(u).run();
    const row = await d1.prepare("select saved, consent, archived, source, look, status from studio_cast where id = 'c1'").first();
    assert.deepEqual({ ...row }, { saved: 0, consent: 0, archived: 0, source: "generated", look: "", status: "ready" });
  });

  await test("the latest drizzle snapshot has the same columns as the schema", () => {
    assert.ok(tables.length > 20);
    const journal = JSON.parse(readFileSync("db/migrations/meta/_journal.json", "utf8"));
    const last = journal.entries.at(-1);
    assert.equal(last.tag, "0005_r3_cast_series");
    const snap = JSON.parse(readFileSync(`db/migrations/meta/${String(last.idx).padStart(4, "0")}_snapshot.json`, "utf8"));
    for (const t of tables) assert.deepEqual(Object.keys(snap.tables[t.name]?.columns ?? {}).sort(), t.columns.map((c) => c.name).sort(), `snapshot ${t.name}`);
  });
} finally {
  await proxy.dispose();
}

if (failed) { console.error(`${failed} schema test(s) failed`); process.exit(1); }
console.log("schema tests passed");

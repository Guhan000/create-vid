// Applies db/migrations to the LOCAL d1-dev database (a file under .wrangler/state), for
// `DB_BACKEND=d1 npm run dev`. Never remote: refuses when the d1-dev binding is marked "remote".
// Keeps the same bookkeeping table as `wrangler d1 migrations apply --local` (d1_migrations), so
// either can be used afterwards.
//
//   node scripts/cf-migration/apply-local-d1.mjs
import { readdirSync, readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { splitSql } from "../../tests/cf-migration/d1-local.mjs";

const CONFIG = "wrangler.jsonc";
const ENVIRONMENT = "d1-dev";

function devBinding() {
  const config = JSON.parse(readFileSync(CONFIG, "utf8").replace(/^\s*\/\/.*$/gm, ""));
  const binding = config.env?.[ENVIRONMENT]?.d1_databases?.find((d) => d.binding === "DB");
  if (!binding) throw new Error(`${CONFIG} has no DB binding in env.${ENVIRONMENT}`);
  if (binding.remote) throw new Error("The d1-dev binding is remote; these scripts only touch the local database.");
  return binding;
}

/** The local d1-dev database (the same file `next dev` uses with DB_BACKEND=d1). */
export async function openLocalDevD1() {
  const binding = devBinding();
  const proxy = await getPlatformProxy({ configPath: CONFIG, environment: ENVIRONMENT, envFiles: [], persist: true });
  return { db: proxy.env.DB, binding, dispose: () => proxy.dispose() };
}

export async function applyLocalMigrations() {
  const { db, binding, dispose } = await openLocalDevD1();
  try {
    await db.exec("CREATE TABLE IF NOT EXISTS d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)");
    const applied = new Set((await db.prepare("SELECT name FROM d1_migrations").all()).results.map((r) => r.name));
    const files = readdirSync(binding.migrations_dir).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files) {
      if (applied.has(file)) continue;
      const statements = splitSql(readFileSync(`${binding.migrations_dir}/${file}`, "utf8"));
      await db.batch([
        ...statements.map((s) => db.prepare(s)),
        db.prepare("INSERT INTO d1_migrations (name) VALUES (?)").bind(file),
      ]);
      console.log(`applied ${file}`);
    }
    console.log(`local ${binding.database_name}: ${files.length} migrations, all applied`);
  } finally {
    await dispose();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await applyLocalMigrations();

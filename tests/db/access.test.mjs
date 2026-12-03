// Studio D1 (M1): schema applies cleanly and owner scoping holds.
// Fully local: an in-memory D1 (wrangler getPlatformProxy), no Cloudflare account.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Local-only D1 from the dev config, kept in memory (persist: false). Nothing
// reaches Cloudflare: the binding is not marked remote.
// The DB test needs no secrets: never load dotenv / dev-vars files into it.
process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = "false";
process.env.WRANGLER_SEND_METRICS = "false";
const proxy = await getPlatformProxy({ configPath: "wrangler.studio-test.jsonc", persist: false, envFiles: [] });

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}
const rejects = (p, re, why) => assert.rejects(p, (e) => re.test(String(e?.cause?.message ?? e?.message ?? e)), why);

try {
  const d1 = proxy.env.DB;

  // Apply every migration in order, exactly as `wrangler d1 migrations apply` would.
  for (const file of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) {
      if (stmt.trim()) await d1.prepare(stmt).run();
    }
  }

  const { userDb } = await loadScriptModule("lib/db/index.ts");
  const { systemDb } = await loadScriptModule("lib/db/system.ts");

  const A = "00000000-0000-4000-8000-00000000000a";
  const B = "00000000-0000-4000-8000-00000000000b";
  await d1.batch([A, B].map((id) => d1.prepare("insert into user (id, email) values (?, ?)").bind(id, `${id}@example.test`)));
  const a = userDb(d1, A);
  const b = userDb(d1, B);

  await test("schema: all 35 tables exist (34 + tool_rate_limits)", async () => {
    const { results } = await d1.prepare("select count(*) as n from sqlite_master where type = 'table' and name not like 'sqlite_%' and name not like '_cf_%'").all();
    assert.equal(results[0].n, 35);
  });

  const project = await a.projects.create({ format: "series", title: "Cat Detective" });

  await test("owner can read and update their row", async () => {
    assert.equal((await a.projects.get(project.id))?.title, "Cat Detective");
    const updated = await a.projects.update(project.id, { title: "Cat Detective S2" });
    assert.equal(updated?.title, "Cat Detective S2");
    assert.equal((await a.projects.list()).length, 1);
  });

  await test("other user cannot list, get, update or delete it", async () => {
    assert.deepEqual(await b.projects.list(), []);
    assert.equal(await b.projects.get(project.id), undefined);
    assert.equal(await b.projects.update(project.id, { title: "hijacked" }), undefined);
    assert.equal(await b.projects.remove(project.id), false);
    assert.equal((await a.projects.get(project.id))?.title, "Cat Detective S2");
  });

  await test("insert forces user_id to the owner, whatever the caller passes", async () => {
    const sneaky = await b.cast.create({ name: "Mara", userId: A });
    assert.equal(sneaky.userId, B);
    assert.deepEqual(await a.cast.list(), []);
  });

  await test("update cannot move a row to another user or change its id", async () => {
    const before = await a.cast.create({ name: "Daniel" });
    const after = await a.cast.update(before.id, { userId: B, id: "other", notes: "rival" });
    assert.equal(after?.userId, A);
    assert.equal(after?.id, before.id);
    assert.equal(after?.notes, "rival");
  });

  await test("child rows are scoped too", async () => {
    const ep = await a.episodes.create({ projectId: project.id, number: 1, targetSeconds: 30 });
    await a.shots.create({ episodeId: ep.id, position: 0, durationS: 3.8 });
    assert.equal((await a.shots.list()).length, 1);
    assert.deepEqual(await b.shots.list(), []);
    assert.deepEqual(await b.episodes.list(), []);
  });

  await test("credits are read-only per user", async () => {
    await d1.prepare("insert into credit_accounts (user_id, balance) values (?, 500)").bind(A).run();
    assert.equal((await a.credits.account())?.balance, 500);
    assert.equal(await b.credits.account(), undefined);
    assert.equal("update" in a.credits, false);
  });

  await test("constraints: negative balance rejected", () =>
    rejects(d1.prepare("update credit_accounts set balance = -1 where user_id = ?").bind(A).run(), /CHECK/));

  await test("constraints: bad enum rejected", () =>
    rejects(a.projects.create({ format: "faceless" }), /CHECK/));

  await test("constraints: scheduled post needs exactly one video", async () => {
    await rejects(a.scheduledPosts.create({ title: "x", scheduledAt: "2026-12-04T00:00:00Z" }), /CHECK/);
    const ep = (await a.episodes.list())[0];
    const post = await a.scheduledPosts.create({ title: "Ep 1", scheduledAt: "2026-12-04T00:00:00Z", episodeId: ep.id });
    assert.equal(post.status, "scheduled");
  });

  await test("constraints: social platform must be a known one", () =>
    rejects(a.socialAccounts.create({ platform: "myspace", accessTokenEncrypted: "c" }), /CHECK/));

  await test("deleting a user cascades to their rows only", async () => {
    await d1.prepare("delete from user where id = ?").bind(A).run();
    assert.deepEqual(await a.projects.list(), []);
    assert.deepEqual(await a.shots.list(), []);
    assert.equal((await b.cast.list()).length, 1);
  });

  await test("systemDb requires a reason", () => {
    assert.throws(() => systemDb(d1, " "), /why/);
  });
} finally {
  await proxy.dispose();
}

if (failed) { console.error(`\n${failed} failed`); process.exit(1); }
console.log("\nstudio db: all passed");

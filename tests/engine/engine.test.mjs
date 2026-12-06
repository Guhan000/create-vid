// Studio engine (R1a · A2) on an in-memory D1 with the mock provider:
// migration 0004 keeps existing rows, plan parsing, the credit formula, the
// provider gate, and a full episode render (holds → beats → settle/refund),
// including a replayed run, a short balance and the daily spend cap. $0.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = "false";
process.env.WRANGLER_SEND_METRICS = "false";
const proxy = await getPlatformProxy({ configPath: "wrangler.studio-test.jsonc", persist: false, envFiles: [] });

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

const E = await loadScriptModule("lib/engine/episode.ts");
const Plan = await loadScriptModule("lib/engine/plan.ts");
const C = await loadScriptModule("lib/engine/credits.ts");
const G = await loadScriptModule("lib/engine/gate.ts");
const P = await loadScriptModule("lib/providers/index.ts");
const M = await loadScriptModule("lib/providers/adapters/mock.ts");
const Cat = await loadScriptModule("lib/studio/catalog.ts");

try {
  const d1 = proxy.env.DB;
  const migrations = readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort();
  const migrate = async (files) => {
    for (const file of files) {
      for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) {
        if (stmt.trim()) await d1.prepare(stmt).run();
      }
    }
  };
  const one = (sql, ...a) => d1.prepare(sql).bind(...a).first();
  const all = async (sql, ...a) => (await d1.prepare(sql).bind(...a).all()).results;
  const run = (sql, ...a) => d1.prepare(sql).bind(...a).run();
  let n = 0;
  async function newUser(balance = 0) {
    const id = crypto.randomUUID();
    await run("insert into user (id, email) values (?, ?)", id, `e${++n}@example.test`);
    if (balance) await run("insert into credit_accounts (user_id, balance) values (?, ?)", id, balance);
    return id;
  }
  async function newEpisode(userId, plan) {
    const project = crypto.randomUUID(), episode = crypto.randomUUID();
    await run("insert into studio_projects (id, user_id, format) values (?, ?, 'clip')", project, userId);
    await run("insert into studio_episodes (id, user_id, project_id, number, target_seconds, plan) values (?, ?, ?, 1, 30, ?)", episode, userId, project, JSON.stringify(plan));
    return episode;
  }

  // ------------------------------------------------------------ migration 0004
  const split = migrations.findIndex((f) => f.startsWith("0004_"));
  assert.ok(split > 0, "migration 0004 exists");
  await migrate(migrations.slice(0, split));
  const OLD = await newUser();
  const oldProject = crypto.randomUUID(), oldEpisode = crypto.randomUUID(), oldShot = crypto.randomUUID(), oldVersion = crypto.randomUUID(), oldRender = crypto.randomUUID();
  await run("insert into studio_projects (id, user_id, format) values (?, ?, 'clip')", oldProject, OLD);
  await run("insert into studio_episodes (id, user_id, project_id, number, target_seconds) values (?, ?, ?, 1, 30)", oldEpisode, OLD, oldProject);
  await run("insert into studio_shots (id, user_id, episode_id, position, tier, duration_s) values (?, ?, ?, 0, 'standard', 5)", oldShot, OLD, oldEpisode);
  await run("insert into studio_shot_versions (id, user_id, shot_id, provider, model) values (?, ?, ?, 'replicate', 'm')", oldVersion, OLD, oldShot);
  await run("insert into renders (id, user_id, episode_id, kind) values (?, ?, ?, 'shot')", oldRender, OLD, oldEpisode);
  await run("insert into render_jobs (id, user_id, render_id, shot_version_id, provider, model, external_id) values (?, ?, ?, ?, 'replicate', 'm', 'x1')", crypto.randomUUID(), OLD, oldRender, oldVersion);
  await migrate(migrations.slice(split));

  await test("migration 0004 rebuilds shots/renders/jobs without losing a row", async () => {
    const shot = await one("select tier, source, beat_id, status from studio_shots where id = ?", oldShot);
    assert.deepEqual({ ...shot }, { tier: "better", source: "ai_video", beat_id: "", status: "planned" });
    assert.ok(await one("select 1 from studio_shot_versions where id = ?", oldVersion));
    assert.ok(await one("select 1 from renders where id = ?", oldRender));
    const job = await one("select shot_version_id, gate_held, estimate_usd from render_jobs where render_id = ?", oldRender);
    assert.deepEqual({ ...job }, { shot_version_id: oldVersion, gate_held: 0, estimate_usd: 0 });
    const ep = await one("select plan, tier, aspect from studio_episodes where id = ?", oldEpisode);
    assert.deepEqual({ ...ep }, { plan: "{}", tier: "better", aspect: "9:16" });
    await assert.rejects(run("insert into studio_shots (id, user_id, episode_id, position, tier, duration_s) values (?, ?, ?, 1, 'cinema', 5)", crypto.randomUUID(), OLD, oldEpisode), /CHECK/);
    await assert.rejects(run("insert into render_jobs (id, user_id, render_id, provider, model, status) values (?, ?, ?, 'x', 'm', 'weird')", crypto.randomUUID(), OLD, oldRender), /CHECK/);
    assert.equal((await all("select name from sqlite_master where name like '__keep_%'")).length, 0);
  });

  // ------------------------------------------------------------------- plan
  const plan = (beats, over = {}) => ({
    version: 1, title: "Neon heist", format: "clip", look: "cinematic", aspect: "9:16", language: "en",
    targetSeconds: 30, tier: "best", captionStyle: "auto",
    cast: [{ id: "cat", name: "Detective Cat", look: "grey tabby in a trench coat" }], places: [],
    beats, ...over,
  });
  const beat = (id, prompt = "Wide shot. HARD CUT. Close-up.", over = {}) => ({ id, seconds: 10, source: "ai_video", mode: "text", prompt, castIds: ["cat"], dialogue: [], overlays: [], ...over });

  await test("parseEpisodePlan checks what the engine relies on", () => {
    const ok = Plan.parseEpisodePlan(plan([beat("b1", "x", { seconds: 9.6, overlays: [{ kind: "phone", text: "u up?", at: 1, until: 3 }] })]));
    assert.equal(ok.beats[0].seconds, 10);
    assert.equal(Plan.tierModel(ok).id, "seedance-2.5-flash");
    assert.equal(Plan.tierModel({ tier: "best", videoModel: "seedance-2.0-fast" }).id, "seedance-2.0-fast");
    assert.throws(() => Plan.parseEpisodePlan(plan([beat("b1", "x", { castIds: ["dog"] })])), /not in the cast/);
    assert.throws(() => Plan.parseEpisodePlan(plan([beat("b1"), beat("b1")])), /unique/);
    assert.throws(() => Plan.parseEpisodePlan(plan([beat("b1", "x", { seconds: 40 })])), /from 4 to 30/);
    assert.throws(() => Plan.parseEpisodePlan(plan([beat("b1")], { videoModel: "magi-2" })), /not a best model/);
    assert.throws(() => Plan.parseEpisodePlan(plan([beat("b1", "x", { overlays: [{ kind: "phone", text: "x", at: 5, until: 12 }] })])), /from 5 to 10/);
    assert.throws(() => Plan.parseEpisodePlan(plan([])), /no beats/);
  });

  await test("credit formula: 70% margin at $0.0125 a credit; the UI tiers agree", () => {
    assert.equal(C.creditsForUsd(1.693), 452);
    assert.equal(C.creditsForUsd(0.3), 80);
    for (const tier of Cat.STUDIO_TIERS) {
      const m = Plan.ENGINE_TIERS[tier.id].models[0];
      const usd = P.VIDEO_MODELS[m.id].routes.find((r) => r.provider === P.VIDEO_MODELS[m.id].estimateProvider).price[m.resolution];
      assert.equal(tier.creditsPerSecond, C.creditsForUsd(usd), `${tier.id} credits per second`);
    }
  });

  await test("provider gate: limit, idempotent holders, stale slots dropped", () => {
    let l = {};
    const step = (req, t = 0) => { const r = G.applyGate(l, req, t); l = r.ledger; return r.ok; };
    assert.equal(step({ op: "acquire", provider: "loopling", holder: "a", limit: 2 }), true);
    assert.equal(step({ op: "acquire", provider: "loopling", holder: "a", limit: 2 }), true);
    assert.equal(step({ op: "acquire", provider: "loopling", holder: "b", limit: 2 }), true);
    assert.equal(step({ op: "acquire", provider: "loopling", holder: "c", limit: 2 }), false);
    step({ op: "release", provider: "loopling", holder: "a" });
    assert.equal(step({ op: "acquire", provider: "loopling", holder: "c", limit: 2 }), true);
    assert.equal(step({ op: "acquire", provider: "loopling", holder: "d", limit: 2 }, G.STALE_MS + 1), true);
  });

  // ---------------------------------------------------------------- episode
  let clock = Date.parse("2026-12-06T10:00:00Z");
  const now = () => new Date(clock);
  const fakeStep = () => {
    const names = [];
    return {
      names,
      async do(name, fn) { names.push(name); return JSON.parse(JSON.stringify(await fn())); },
      async sleep(name, s) { names.push(name); clock += s * 1000; },
    };
  };
  const copied = [];
  const deps = (over = {}) => ({
    d1,
    adapters: { mock: M.mockAdapter({ fixtureBaseUrl: "https://media.example.test/fx", now: () => clock }) },
    mock: true,
    gate: P.memoryGate(),
    copy: async ({ key }) => { copied.push(key); return { bytes: 1 }; },
    mediaBaseUrl: "https://media.example.test",
    maxUsdPerDay: 10,
    now,
    wait: async (ms) => { clock += ms; },
    ...over,
  });
  const balance = async (u) => (await one("select balance from credit_accounts where user_id = ?", u)).balance;

  await test("episode: ok / refused / failed beats → settle one, refund two, replay changes nothing", async () => {
    const U = await newUser(5000);
    const ep = await newEpisode(U, plan([
      beat("b1"),
      beat("b2", "Cut to the vault [mock:refuse]"),
      beat("b3", "Alarm [mock:fail]", { mode: "refs", refs: { images: ["studio/u/cast/cat.png"] } }),
      { id: "b4", seconds: 4, source: "template", prompt: "", castIds: [], dialogue: [], overlays: [{ kind: "title", text: "To be continued", at: 0, until: 4 }] },
    ]));
    const input = { episodeId: ep, userId: U, runId: "r1" };
    const out = await E.runEpisode(fakeStep(), deps(), input);
    assert.equal(out.status, "partial");
    assert.deepEqual(out.beats.map((b) => `${b.beatId}:${b.state}`), ["b1:succeeded", "b2:refused", "b3:failed"]);
    assert.equal(out.creditsCharged, 452);
    assert.equal(out.costUsd, 1.693);
    assert.equal(await balance(U), 5000 - 452);
    const shots = await all("select beat_id, status, source from studio_shots where episode_id = ? order by position", ep);
    assert.deepEqual(shots.map((s) => `${s.beat_id}:${s.status}`), ["b1:ready", "b2:refused", "b3:failed", "b4:planned"]);
    const version = await one("select v.provider, v.r2_key, v.selected, v.credits from studio_shot_versions v join studio_shots s on s.id = v.shot_id where s.episode_id = ?", ep);
    assert.deepEqual({ ...version }, { provider: "mock", r2_key: `studio/${U}/episodes/${ep}/b1/${ep}:r1:b1.mp4`, selected: 1, credits: 452 });
    const holds = await all("select reference_id, charge_state from credit_transactions where user_id = ? and type = 'debit' order by reference_id", U);
    assert.deepEqual(holds.map((h) => `${h.reference_id.split(":").slice(1).join(":")}:${h.charge_state}`), ["r1:b1:settled", "r1:b2:refunded", "r1:b3:refunded"]);
    const job = await one("select provider, status, estimate_usd, shot_version_id is not null as linked from render_jobs where render_id = ?", `${ep}:r1:b1`);
    assert.deepEqual({ ...job }, { provider: "mock", status: "succeeded", estimate_usd: 1.693, linked: 1 });
    const req = JSON.parse((await one("select request from render_jobs where render_id = ?", `${ep}:r1:b3`)).request);
    assert.deepEqual(req.refImages, ["https://media.example.test/studio/u/cast/cat.png"]);
    assert.equal((await one("select status from studio_episodes where id = ?", ep)).status, "failed");

    // The same run replayed (Workflow restart): no new holds, charges or jobs.
    const jobsBefore = (await all("select id from render_jobs")).length;
    const again = await E.runEpisode(fakeStep(), deps(), input);
    assert.deepEqual(again.beats.map((b) => b.state), ["succeeded", "refused", "failed"]);
    assert.equal(await balance(U), 5000 - 452);
    assert.equal((await all("select id from render_jobs")).length, jobsBefore);

    // A new run re-renders only what isn't ready.
    const fixed = plan([beat("b1"), beat("b2", "Cut to the vault"), beat("b3", "Alarm"), { id: "b4", seconds: 4, source: "template", prompt: "", castIds: [], dialogue: [], overlays: [] }]);
    await run("update studio_episodes set plan = ? where id = ?", JSON.stringify(fixed), ep);
    const second = await E.runEpisode(fakeStep(), deps(), { ...input, runId: "r2" });
    assert.deepEqual(second.beats.map((b) => `${b.beatId}:${b.state}`), ["b2:succeeded", "b3:succeeded"]);
    assert.equal(second.status, "ready");
    assert.equal(await balance(U), 5000 - 452 * 3);
  });

  await test("not enough credits: nothing is held or started", async () => {
    const U = await newUser(500);
    const ep = await newEpisode(U, plan([beat("b1"), beat("b2")]));
    const out = await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: "r1" });
    assert.equal(out.status, "failed");
    assert.match(out.message, /Not enough credits/);
    assert.equal(await balance(U), 500);
    assert.equal((await all("select id from render_jobs where user_id = ?", U)).length, 0);
    assert.deepEqual((await all("select status from renders where episode_id = ?", ep)).map((r) => r.status), ["cancelled", "cancelled"]);
    assert.equal((await one("select status from studio_episodes where id = ?", ep)).status, "planned");
  });

  await test("a plan the model can't run fails that beat before any hold", async () => {
    const U = await newUser(5000);
    const ep = await newEpisode(U, plan([beat("b1"), beat("b2", "x", { mode: "frame" })]));
    const out = await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: "r1" });
    assert.deepEqual(out.beats.map((b) => `${b.beatId}:${b.state}`), ["b1:succeeded", "b2:failed"]);
    assert.match(out.beats[1].message, /first frame/);
    assert.equal(await balance(U), 5000 - 452);
  });

  await test("live mode: the daily spend cap stops new provider jobs and refunds", async () => {
    const U = await newUser(5000);
    const ep = await newEpisode(U, plan([beat("b1")]));
    const live = M.mockAdapter({ fixtureBaseUrl: "https://media.example.test/fx", now: () => clock });
    const out = await E.runEpisode(fakeStep(), deps({ mock: false, adapters: { loopling: live, atlas: live }, maxUsdPerDay: 0.5 }), { episodeId: ep, userId: U, runId: "r1" });
    assert.equal(out.beats[0].state, "failed");
    assert.match(out.beats[0].message, /spend cap/);
    assert.equal(await balance(U), 5000);
  });

  await test("live mode under the cap runs on the first route (Loopling) and counts spend", async () => {
    const U = await newUser(5000);
    const ep = await newEpisode(U, plan([beat("b1")]));
    const live = M.mockAdapter({ fixtureBaseUrl: "https://media.example.test/fx", now: () => clock, runMs: 20_000 });
    const step = fakeStep();
    const out = await E.runEpisode(step, deps({ mock: false, adapters: { loopling: live, atlas: live }, maxUsdPerDay: 100 }), { episodeId: ep, userId: U, runId: "r1" });
    assert.deepEqual([out.beats[0].state, out.beats[0].provider, out.costUsd], ["succeeded", "loopling", 1.3]);
    // Polled inside one step, not one step per check.
    assert.ok(step.names.filter((s) => s.startsWith("beat b1 #")).length <= 2);
    const spent = await (await loadScriptModule("lib/engine/store.ts")).providerSpendToday(d1, now);
    assert.ok(spent >= 1.3);
  });

  await test("another user's episode can't be rendered", async () => {
    const owner = await newUser(5000), other = await newUser(5000);
    const ep = await newEpisode(owner, plan([beat("b1")]));
    const out = await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: other, runId: "r1" });
    assert.deepEqual([out.status, out.message], ["failed", "Episode not found."]);
    assert.equal(await balance(other), 5000);
  });
} finally {
  await proxy.dispose();
}

if (failed) {
  console.error(`\n${failed} engine test(s) failed`);
  process.exit(1);
}
console.log("\nengine tests passed");

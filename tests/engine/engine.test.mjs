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
const EL = await loadScriptModule("lib/audio/elevenlabs.ts");
const ASM = await loadScriptModule("lib/engine/assemble.ts");
const VOICES = [
  { voiceId: "v-female", name: "Ava", description: "", labels: { gender: "female", age: "young" } },
  { voiceId: "v-narrator", name: "June", description: "warm storyteller", labels: { gender: "female", age: "middle_aged", use_case: "narration" } },
  { voiceId: "v-male", name: "Leo", description: "", labels: { gender: "male", age: "young" } },
];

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
  const saved = [];
  const deps = (over = {}) => ({
    d1,
    adapters: { mock: M.mockAdapter({ fixtureBaseUrl: "https://media.example.test/fx", now: () => clock }) },
    mock: true,
    gate: P.memoryGate(),
    copy: async ({ key, url }) => { copied.push({ key, url }); return { bytes: 1 }; },
    save: async ({ key }) => { saved.push(key); return { bytes: 1 }; },
    audio: EL.mockAudio({ fixtureBaseUrl: "https://media.example.test/fx" }),
    assembler: ASM.mockAssembler(),
    voices: async () => VOICES,
    mediaBaseUrl: "https://media.example.test",
    maxUsdPerDay: 10,
    now,
    wait: async (ms) => { clock += ms; },
    ...over,
  });
  const balance = async (u) => (await one("select balance from credit_accounts where user_id = ?", u)).balance;

  const OVERHEAD = 4 * 34; // assembly hold: 4 credits a second over the beats (10+10+10+4 s)
  await test("episode: ok / refused / failed beats → settle one, refund two, replay changes nothing; a re-run assembles", async () => {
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
    assert.match(out.message, /Some clips are missing/);
    assert.deepEqual(out.beats.map((b) => `${b.beatId}:${b.state}`), ["b1:succeeded", "b2:refused", "b3:failed"]);
    assert.equal(out.creditsCharged, 452);
    // Mock mode spends nothing (real prices are checked in the live-mode tests below).
    assert.equal(out.costUsd, 0);
    assert.equal(await balance(U), 5000 - 452);
    const shots = await all("select beat_id, status, source from studio_shots where episode_id = ? order by position", ep);
    assert.deepEqual(shots.map((s) => `${s.beat_id}:${s.status}`), ["b1:ready", "b2:refused", "b3:failed", "b4:ready"], "a graphic needs nothing made: it is ready (R2a · A5)");
    const version = await one("select v.provider, v.r2_key, v.selected, v.credits from studio_shot_versions v join studio_shots s on s.id = v.shot_id where s.episode_id = ?", ep);
    assert.deepEqual({ ...version }, { provider: "mock", r2_key: `studio/${U}/episodes/${ep}/b1/${ep}:r1:b1.mp4`, selected: 1, credits: 452 });
    const holds = await all("select reference_id, charge_state from credit_transactions where user_id = ? and type = 'debit' order by reference_id", U);
    assert.deepEqual(holds.map((h) => `${h.reference_id.split(":").slice(1).join(":")}:${h.charge_state}`), ["r1:assembly:refunded", "r1:b1:settled", "r1:b2:refunded", "r1:b3:refunded"]);
    const cast = await all("select kind, status, r2_key from renders where episode_id = ? and kind = 'image' order by id", ep);
    assert.deepEqual(cast.map((r) => `${r.r2_key.split("/").pop()}:${r.status}`), ["cat-fullbody.png:succeeded", "cat-headshot.png:succeeded"]);
    const job = await one("select provider, status, estimate_usd, shot_version_id is not null as linked from render_jobs where render_id = ?", `${ep}:r1:b1`);
    assert.deepEqual({ ...job }, { provider: "mock", status: "succeeded", estimate_usd: 1.693, linked: 1 });
    const req = JSON.parse((await one("select request from render_jobs where render_id = ?", `${ep}:r1:b3`)).request);
    // The cast's headshot and full body, then the image the user attached.
    assert.deepEqual(req.refImages, [`https://media.example.test/studio/${U}/episodes/${ep}/cast/cat-headshot.png`, `https://media.example.test/studio/${U}/episodes/${ep}/cast/cat-fullbody.png`, "https://media.example.test/studio/u/cast/cat.png"]);
    const savedPlan = JSON.parse((await one("select plan from studio_episodes where id = ?", ep)).plan);
    assert.equal(savedPlan.cast[0].refs.headshot, `studio/${U}/episodes/${ep}/cast/cat-headshot.png`, "references are kept on the plan");
    assert.deepEqual(JSON.parse((await one("select reference_keys from studio_cast where user_id = ?", U)).reference_keys).length, 2);
    assert.equal((await one("select status from studio_episodes where id = ?", ep)).status, "failed");

    // The same run replayed (Workflow restart): no new holds, charges or jobs.
    const jobsBefore = (await all("select id from render_jobs")).length;
    const again = await E.runEpisode(fakeStep(), deps(), input);
    assert.deepEqual(again.beats.map((b) => b.state), ["succeeded", "refused", "failed"]);
    assert.equal(await balance(U), 5000 - 452);
    assert.equal((await all("select id from render_jobs")).length, jobsBefore);

    // A new run re-renders only what isn't ready, reuses the cast images, and assembles.
    const fixed = { ...savedPlan, beats: [beat("b1"), beat("b2", "Cut to the vault"), beat("b3", "Alarm"), { id: "b4", seconds: 4, source: "template", prompt: "", castIds: [], dialogue: [], overlays: [] }] };
    await run("update studio_episodes set plan = ? where id = ?", JSON.stringify(fixed), ep);
    const step2 = fakeStep();
    const second = await E.runEpisode(step2, deps(), { ...input, runId: "r2" });
    assert.deepEqual(second.beats.map((b) => `${b.beatId}:${b.state}`), ["b2:succeeded", "b3:succeeded"]);
    assert.ok(!step2.names.some((n) => n.startsWith("asset ")), "no cast image is made again");
    assert.equal(second.status, "ready");
    assert.equal(second.output, `studio/${U}/episodes/${ep}/final-r2.mp4`);
    assert.equal(second.creditsCharged, 452 * 2 + OVERHEAD);
    assert.equal(await balance(U), 5000 - 452 * 3 - OVERHEAD);
    const edl = JSON.parse((await one("select edl from studio_timeline where episode_id = ?", ep)).edl);
    assert.deepEqual(edl.clips.map((c) => c.id), ["b1", "b2", "b3"]);
    assert.ok(edl.clips[0].src.endsWith(`${ep}:r1:b1.mp4`), "b1 comes from the first run");
    assert.deepEqual(edl.cards.map((c) => [c.kind, c.from]), [["title", 30]]);
    assert.equal((await one("select status from studio_episodes where id = ?", ep)).status, "ready");
    assert.equal((await one("select status, r2_key from renders where id = ?", `${ep}:r2:assembly`)).r2_key, second.output);
  });

  await test("not enough credits: nothing is held or started", async () => {
    const U = await newUser(500);
    const ep = await newEpisode(U, plan([beat("b1"), beat("b2")]));
    const out = await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: "r1" });
    assert.equal(out.status, "failed");
    assert.match(out.message, /Not enough credits/);
    assert.equal(await balance(U), 500);
    assert.equal((await all("select id from render_jobs where user_id = ?", U)).length, 0);
    assert.deepEqual((await all("select status from renders where episode_id = ?", ep)).map((r) => r.status), ["cancelled", "cancelled", "cancelled"]);
    assert.equal((await one("select status from studio_episodes where id = ?", ep)).status, "planned");
  });

  await test("Good (Pruna): first frames drawn per beat; a failed frame refunds its beat before it renders", async () => {
    const U = await newUser(5000);
    const shots = (action) => [{ at: 0, until: 5, framing: "wide", camera: "locked-off", action }];
    const ep = await newEpisode(U, plan([beat("b1", "", { seconds: 5, shots: shots("Cat lights a match") }), beat("b2", "", { seconds: 5, castIds: [], summary: "An empty alley [mock:fail]", shots: shots("Rain on the alley") })], { tier: "good" }));
    const out = await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: "r1" });
    assert.deepEqual(out.beats.map((b) => `${b.beatId}:${b.state}`), ["b1:succeeded", "b2:failed"]);
    assert.match(out.beats[1].message, /first frame/);
    assert.match(out.beats[1].message, /mock: generation failed/);
    const frame = JSON.parse((await one("select request from render_jobs where render_id = ?", `${ep}:r1:frame-b1`)).request);
    assert.equal(frame.model, "flux-2-pro-edit");
    assert.equal(frame.images.length, 2);
    const b1 = JSON.parse((await one("select request from render_jobs where render_id = ?", `${ep}:r1:b1`)).request);
    assert.deepEqual([b1.mode, b1.firstFrameUrl], ["frame", `https://media.example.test/studio/${U}/episodes/${ep}/b1/frame-r1.png`]);
    assert.match(b1.prompt, /^Use the provided image as the exact first frame/);
    // Pruna 5 s = $0.125 → 34 credits; b2 and the assembly are refunded.
    assert.equal(await balance(U), 5000 - 34);
    assert.equal((await one("select status from studio_shots where episode_id = ? and beat_id = 'b2'", ep)).status, "failed");
  });

  await test("full episode: voices cast, samples as audio references, narration, music, captions, assembly", async () => {
    const U = await newUser(5000);
    const story = plan(
      [
        beat("b1", "", {
          seconds: 8, castIds: ["mia", "leo"],
          shots: [{ at: 0, until: 4, framing: "medium", camera: "locked-off", action: "Mia reads the chart" }, { at: 4, until: 8, framing: "close-up", camera: "push-in", action: "Leo looks up" }],
          dialogue: [{ speaker: "mia", text: "You're up late again, Leo.", shot: 0 }, { speaker: "leo", text: "I don't sleep much anymore.", shot: 1 }],
          narration: "She never asked why he was awake.",
          overlays: [{ kind: "lower_third", text: "Mia — night nurse", at: 0.5, until: 3 }],
        }),
        beat("b2", "", { seconds: 6, castIds: [], shots: [{ at: 0, until: 6, framing: "wide", camera: "slow pan", action: "An empty corridor" }], narration: "Room four had been empty for years." }),
      ],
      {
        cast: [
          { id: "mia", name: "Mia", look: "a young woman in teal nurse scrubs" },
          { id: "leo", name: "Leo", look: "a young man in a hospital gown" },
        ],
        narration: { voice: "narrator", person: "third", pronoun: "she", voiceStyle: "warm storyteller" },
        musicMood: "Suspense",
        endCard: { text: "To be continued" },
      },
    );
    const ep = await newEpisode(U, story);
    const out = await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: "r1" });
    assert.equal(out.status, "ready", out.message);
    assert.deepEqual(out.warnings, []);
    const saved = JSON.parse((await one("select plan from studio_episodes where id = ?", ep)).plan);
    assert.deepEqual(saved.cast.map((c) => c.voiceId), ["v-female", "v-male"]);
    assert.equal(saved.narration.voiceId, "v-narrator");
    const b1 = JSON.parse((await one("select request from render_jobs where render_id = ?", `${ep}:r1:b1`)).request);
    assert.deepEqual([b1.mode, b1.refImages.length, b1.refAudios.length], ["refs", 4, 2]);
    assert.ok(b1.refAudios[0].endsWith("/cast/mia-voice-v-female.mp3"));
    assert.match(b1.prompt, /Mia: .*speaking with the voice in \{\{audio:1\}\}/);
    const audio = await all("select r.id, j.model, j.status from renders r join render_jobs j on j.render_id = r.id where r.episode_id = ? and r.kind = 'audio' order by r.id", ep);
    assert.deepEqual(audio.map((a) => `${a.id.split(":").pop()}:${a.model}`), ["captions-b1:speech-to-text", "music:music", "narration-b1:narration", "narration-b2:narration", "voice-leo:voice-sample", "voice-mia:voice-sample"]);
    const edl = JSON.parse((await one("select edl from studio_timeline where episode_id = ?", ep)).edl);
    assert.deepEqual(edl.audio.map((a) => a.kind), ["narration", "narration", "music"]);
    assert.equal(edl.captions.style, "word-pop");
    assert.equal(edl.captions.words[0].text, "She");
    assert.deepEqual(edl.overlays.map((o) => o.kind), ["lower_third"]);
    assert.equal(edl.cards.at(-1).kind, "end");
    assert.equal(out.creditsCharged, (await one("select credits_reserved from renders where id = ?", `${ep}:r1:b1`)).credits_reserved + (await one("select credits_reserved from renders where id = ?", `${ep}:r1:b2`)).credits_reserved + 4 * 14);
    assert.equal(await balance(U), 5000 - out.creditsCharged);
  });

  await test("voice lock (b): one speaker's voice converted, the clip muted, effects added; a narration failure stops assembly only", async () => {
    const U = await newUser(5000);
    const p = plan(
      [beat("b1", "", { seconds: 6, castIds: ["cat"], sound: "rain on a tin roof", shots: [{ at: 0, until: 6, framing: "close-up", camera: "locked-off", action: "Cat talks" }], dialogue: [{ speaker: "cat", text: "Nobody leaves this room." }] })],
      { voiceLock: "convert", captionStyle: "none" },
    );
    const ep = await newEpisode(U, p);
    const out = await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: "r1" });
    assert.equal(out.status, "ready", out.message);
    const edl = JSON.parse((await one("select edl from studio_timeline where episode_id = ?", ep)).edl);
    assert.equal(edl.clips[0].volume, 0);
    assert.deepEqual(edl.audio.map((a) => a.kind), ["voice", "sfx"]);
    const b1 = JSON.parse((await one("select request from render_jobs where render_id = ?", `${ep}:r1:b1`)).request);
    assert.equal(b1.refAudios, undefined, "no voice sample in convert mode");

    const U2 = await newUser(5000);
    const ep2 = await newEpisode(U2, plan([beat("b1", "", { seconds: 6, castIds: [], shots: [{ at: 0, until: 6, framing: "wide", camera: "locked-off", action: "Night" }], narration: "It began [mock:audio-fail]" })], { narration: { voice: "narrator" } }));
    const out2 = await E.runEpisode(fakeStep(), deps(), { episodeId: ep2, userId: U2, runId: "r1" });
    assert.equal(out2.status, "partial");
    assert.match(out2.message, /Narration failed/);
    // The clip is made and charged; the assembly hold comes back.
    assert.equal(await balance(U2), 5000 - (await one("select credits_reserved from renders where id = ?", `${ep2}:r1:b1`)).credits_reserved);
    assert.equal((await one("select status from renders where id = ?", `${ep2}:r1:assembly`)).status, "cancelled");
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

  await test("frame chaining: a continuing clip waits for the one before and starts from its last frame; off, or after a failure, it runs as planned", async () => {
    const grab = (key, at) => `https://media.example.test/cdn-cgi/media/mode=frame,time=${at.toFixed(2)}s,format=jpg/${key}`;
    const three = (first = "Wide shot.") => plan([
      beat("b1", first),
      beat("b2", "Close-up.", { continuity: { startsFrom: "the cat still at the vault door", chain: true } }),
      beat("b3", "Insert.", { continuity: { startsFrom: "a new street, next morning" } }),
    ]);
    // On: b2 chains, b3 doesn't.
    let U = await newUser(9000);
    let ep = await newEpisode(U, three());
    copied.length = 0;
    const step = fakeStep();
    let out = await E.runEpisode(step, deps({ frameGrab: grab }), { episodeId: ep, userId: U, runId: "r1" });
    assert.deepEqual(out.beats.map((b) => `${b.beatId}:${b.state}`).sort(), ["b1:succeeded", "b2:succeeded", "b3:succeeded"]);
    const chainCopy = copied.find((c) => c.key.endsWith("/b2/chain-r1.jpg"));
    assert.match(chainCopy.url, /^https:\/\/media\.example\.test\/cdn-cgi\/media\/mode=frame,time=9\.90s,format=jpg\/studio\/.+\/b1\/.+\.mp4$/);
    assert.ok(step.names.indexOf("chain b2") > step.names.indexOf("beat b1 done"), "b2 waits for b1");
    assert.ok(!step.names.includes("chain b3"));
    const req = JSON.parse((await one("select request from render_jobs where render_id = ?", `${ep}:r1:b2`)).request);
    assert.equal(req.mode, "frame");
    assert.match(req.firstFrameUrl, /\/b2\/chain-r1\.jpg$/);
    assert.equal((await one("select mode from studio_shots where episode_id = ? and beat_id = 'b2'", ep)).mode, "frame");
    assert.notEqual(JSON.parse((await one("select request from render_jobs where render_id = ?", `${ep}:r1:b3`)).request).mode, "frame", "a new scene keeps its own mode");

    // Off (no frameGrab): no chain step, b2 as planned.
    U = await newUser(9000);
    ep = await newEpisode(U, three());
    const off = fakeStep();
    await E.runEpisode(off, deps(), { episodeId: ep, userId: U, runId: "r1" });
    assert.ok(!off.names.some((n) => n.startsWith("chain ")));
    assert.notEqual(JSON.parse((await one("select request from render_jobs where render_id = ?", `${ep}:r1:b2`)).request).mode, "frame");

    // The clip before was refused: b2 still runs, as planned.
    U = await newUser(9000);
    ep = await newEpisode(U, three("[mock:refuse] Wide shot."));
    const after = fakeStep();
    out = await E.runEpisode(after, deps({ frameGrab: grab }), { episodeId: ep, userId: U, runId: "r1" });
    assert.deepEqual(out.beats.map((b) => `${b.beatId}:${b.state}`).sort(), ["b1:refused", "b2:succeeded", "b3:succeeded"]);
    assert.ok(!after.names.includes("chain b2"));
  });

  await test("live mode under the cap runs on the first route (Loopling) and counts spend", async () => {
    const U = await newUser(5000);
    const ep = await newEpisode(U, plan([beat("b1")]));
    const live = M.mockAdapter({ fixtureBaseUrl: "https://media.example.test/fx", now: () => clock, runMs: 20_000 });
    const step = fakeStep();
    const out = await E.runEpisode(step, deps({ mock: false, adapters: { loopling: live, atlas: live }, maxUsdPerDay: 100 }), { episodeId: ep, userId: U, runId: "r1" });
    // The clip on Loopling ($1.30) and the cast images on Atlas ($0.11).
    assert.deepEqual([out.beats[0].state, out.beats[0].provider, out.costUsd], ["succeeded", "loopling", 1.41]);
    // Polled inside one step, not one step per check.
    assert.ok(step.names.filter((s) => s.startsWith("beat b1 #")).length <= 2);
    const spent = await (await loadScriptModule("lib/engine/store.ts")).providerSpendToday(d1, now);
    assert.ok(spent >= 1.41);
  });

  await test("mock renders cost $0 and never count toward the daily cap", async () => {
    const store = await loadScriptModule("lib/engine/store.ts");
    const before = await store.providerSpendToday(d1, now);
    const U = await newUser(5000);
    const ep = await newEpisode(U, plan([beat("b1")]));
    const out = await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: "r1" });
    assert.equal(out.beats[0].state, "succeeded");
    assert.equal((await one("select coalesce(sum(cost_usd), 0) usd from render_jobs where user_id = ?", U)).usd, 0);
    assert.equal(await store.providerSpendToday(d1, now), before);
  });

  await test("stock clips: found ones are copied and looped to fill the clip; nothing found becomes a still with a note", async () => {
    const S = await loadScriptModule("lib/engine/stock.ts");
    const U = await newUser(5000);
    const stockBeat = (id, query, seconds) => ({ id, seconds, source: "stock", prompt: "", summary: "A busy street", castIds: [], dialogue: [], overlays: [], narration: "The city never sleeps.", stock: { query } });
    const ep = await newEpisode(U, plan([beat("b1"), stockBeat("s1", "city street at night", 12), stockBeat("s2", "[mock:none] purple elephant", 5)]));
    copied.length = 0;
    const mock = S.mockStock({ fixtureBaseUrl: "https://media.example.test/fx" });
    const tried = [];
    // Finds only the first clip's query; the second clip's queries all come back empty.
    const stock = { mode: "mock", find: async (i) => (tried.push(i.query), i.query === "city street at night" ? mock.find(i) : null) };
    const step = fakeStep();
    const out = await E.runEpisode(step, deps({ stock }), { episodeId: ep, userId: U, runId: "r1" });
    assert.deepEqual(out.beats.map((b) => `${b.beatId}:${b.state}`), ["b1:succeeded"], "only the AI clip is a provider render");
    assert.ok(step.names.includes("stock s1") && step.names.includes("stock s2"));
    const key = `studio/${U}/episodes/${ep}/s1/stock-r1.mp4`;
    assert.ok(copied.some((c) => c.key === key && c.url === "https://media.example.test/fx/clip.mp4"), "the stock clip is streamed into R2");
    const saved = JSON.parse((await one("select plan from studio_episodes where id = ?", ep)).plan);
    assert.deepEqual(saved.beats[1].stock, { query: "city street at night", orientation: "portrait", key, seconds: S.MOCK_STOCK_SECONDS, provider: "mock", clipId: "mock:fixture", sourceUrl: "https://media.example.test/fx/clip.mp4" });
    assert.deepEqual([saved.beats[2].source, saved.beats[2].motion, saved.beats[2].stock], ["still", "push-in", undefined]);
    assert.ok(saved.notes.some((n) => /Clip 3 is an animated still: no stock clip matched "\[mock:none\] purple elephant"/.test(n)));
    assert.equal(tried.length, 4, "the planner's query, then keywords from the clip, then from the title");
    const shots = await all("select beat_id, source from studio_shots where episode_id = ? order by position", ep);
    assert.deepEqual(shots.map((s) => `${s.beat_id}:${s.source}`), ["b1:ai_video", "s1:stock", "s2:still"]);
    const edl = JSON.parse((await one("select edl from studio_timeline where episode_id = ?", ep)).edl);
    const s1 = edl.clips.find((c) => c.id === "s1");
    assert.deepEqual([s1.src, s1.volume, s1.loop, s1.sourceSeconds], [`https://media.example.test/${key}`, 0, true, S.MOCK_STOCK_SECONDS]);
    assert.equal(edl.clips.find((c) => c.id === "s2").kind, "image");
    // A later run keeps the clip: nothing is searched again.
    const again = fakeStep();
    await E.runEpisode(again, deps({ stock: S.mockStock({ fixtureBaseUrl: "https://media.example.test/fx" }) }), { episodeId: ep, userId: U, runId: "r2" });
    assert.ok(!again.names.some((n) => n.startsWith("stock s")));
  });

  await test("stills: each picture is held and settled; a refused one is refunded and stops assembly; estimates match the holds", async () => {
    const PE = await loadScriptModule("lib/engine/plan-episode.ts");
    const U = await newUser(5000);
    const still = (id, summary, over = {}) => ({ id, seconds: 6, source: "still", prompt: summary, summary, castIds: [], dialogue: [], overlays: [], motion: "push-in", ...over });
    const graphic = { id: "g1", seconds: 4, source: "template", prompt: "", castIds: [], dialogue: [], overlays: [], template: { id: "stat", props: { value: 42, label: "doors in the house" } } };
    const first = plan([beat("b1"), still("s1", "Rain on a window", { motion: "parallax" }), still("s2", "A locked door [mock:refuse]"), graphic]);
    const ep = await newEpisode(U, first);
    const base = "https://media.example.test";
    const estimate = PE.planCredits(Plan.parseEpisodePlan(first), base);
    const perStill = PE.stillCredits(Plan.parseEpisodePlan(plan([still("x", "x")])), base);
    assert.ok(perStill > 0 && perStill < 10, `a still costs a few image credits (${perStill})`);
    assert.equal(estimate, 452 + 2 * perStill + 4 * 26, "AI clip + two stills + assembly; the graphic costs only assembly");

    const out = await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: "r1" });
    assert.equal(out.status, "partial");
    assert.deepEqual(out.beats.filter((b) => b.state !== "succeeded").map((b) => b.beatId), ["s2"]);
    assert.match(out.beats.find((b) => b.beatId === "s2").message, /Refused by the image model/);
    assert.equal((await one("select estimate_credits from studio_episodes where id = ?", ep)).estimate_credits, estimate, "the Make page estimate is what was held");
    const holds = await all("select reference_id, charge_state from credit_transactions where user_id = ? and type = 'debit' order by reference_id", U);
    assert.deepEqual(holds.map((h) => `${h.reference_id.split(":").slice(2).join(":")}:${h.charge_state}`), ["assembly:refunded", "b1:settled", "still-s1:settled", "still-s2:refunded"], "the mock cut-out is free: no hold");
    assert.equal(out.creditsCharged, 452 + perStill);
    assert.equal(await balance(U), 5000 - 452 - perStill);
    const shots = await all("select beat_id, status from studio_shots where episode_id = ? order by position", ep);
    assert.deepEqual(shots.map((r) => `${r.beat_id}:${r.status}`), ["b1:ready", "s1:ready", "s2:failed", "g1:ready"]);

    // Fixed and run again: the made still and its cut-out are kept; only s2 is made and held.
    const saved = JSON.parse((await one("select plan from studio_episodes where id = ?", ep)).plan);
    assert.ok(saved.beats[1].refs.firstFrame.endsWith("/s1/still-r1.png") && saved.beats[1].refs.cutout.endsWith("/s1/cutout-r1.png"));
    saved.beats[2] = still("s2", "A locked door");
    await run("update studio_episodes set plan = ? where id = ?", JSON.stringify(saved), ep);
    assert.equal(PE.pendingCredits(Plan.parseEpisodePlan(saved), ["b1"], base), perStill + 4 * 26);
    const step = fakeStep();
    const second = await E.runEpisode(step, deps(), { episodeId: ep, userId: U, runId: "r2" });
    assert.equal(second.status, "ready");
    assert.deepEqual(step.names.filter((n) => n.startsWith("asset ") && n.endsWith(" start")), ["asset still-s2 start"]);
    assert.equal(second.creditsCharged, perStill + 4 * 26);
    const edl = JSON.parse((await one("select edl from studio_timeline where episode_id = ?", ep)).edl);
    const [c1, c2, c3] = edl.clips;
    assert.deepEqual([c1.id, c1.kind ?? "video"], ["b1", "video"]);
    assert.deepEqual([c2.kind, c2.motion, c2.src, c2.layer], ["image", "parallax", `${base}/${saved.beats[1].refs.firstFrame}`, `${base}/${saved.beats[1].refs.cutout}`]);
    assert.deepEqual([c3.kind, c3.motion, c3.src.endsWith("/s2/still-r2.png"), c3.from], ["image", "push-in", true, 16]);
    assert.deepEqual(edl.cards.map((c) => [c.kind, c.template?.id, c.from]), [["template", "stat", 22]]);
  });

  await test("stock without a searcher: stock clips become stills", async () => {
    const U = await newUser(5000);
    const ep = await newEpisode(U, plan([beat("b1"), { id: "s1", seconds: 5, source: "stock", prompt: "", castIds: [], dialogue: [], overlays: [], stock: { query: "ocean waves" } }]));
    await E.runEpisode(fakeStep(), deps(), { episodeId: ep, userId: U, runId: "r1" });
    const saved = JSON.parse((await one("select plan from studio_episodes where id = ?", ep)).plan);
    assert.equal(saved.beats[1].source, "still");
    assert.ok(saved.notes.some((n) => /stock footage isn't set up/.test(n)));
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

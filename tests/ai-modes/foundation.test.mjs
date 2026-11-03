import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// AI Film + AI Clip foundation (phase 2): the migration in real Postgres
// (PGlite) after every existing migration, the TS unions that mirror it, the
// credit tables, the settings normalisers and the rollout flag. No network.
const cases = [];
const test = (name, run) => cases.push({ name, run });

const MIGRATION = "20261102120000_ai_film_and_clip.sql";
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
// Nothing after the AI modes migration may redefine the family/duration checks it owns.
for (const later of files.slice(files.indexOf(MIGRATION) + 1)) {
  const sql = await readFile(`supabase/migrations/${later}`, "utf8");
  assert.doesNotMatch(sql, /generator_family|duration_seconds/, `${later} must not override the AI modes checks`);
}
for (const file of files) await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));

const user = randomUUID();
await db.query("insert into auth.users(id) values($1)", [user]);
const insert = (extra = {}) => {
  const row = { id: randomUUID(), user_id: user, prompt: "A story", script_mode: false, duration_seconds: 30, aspect: "9:16",
    generator_family: "faceless", video_type: "moving", ...extra };
  const keys = Object.keys(row);
  return db.query(`insert into video_generations(${keys.join(",")}) values(${keys.map((_, i) => `$${i + 1}`).join(",")}) returning *`,
    Object.values(row));
};
const constraints = async () => (await db.query(`
  select conname, pg_get_constraintdef(oid) as def from pg_constraint
   where conrelid = 'public.video_generations'::regclass and contype = 'c' order by conname`)).rows;

const filmSettings = { version: 1, quality: "high", sound: "dialogue", voiceStyle: "natural", references: [], seriesFromId: null };
const clipSettings = { version: 1, modelId: "alibaba/wan-3", durationSeconds: 8, generatedSeconds: 8, resolution: "720p",
  aspect: "9:16", startFrame: null, endFrame: null, references: [], usdPerSecond: 0.05 };

test("existing families keep working and keep 30/60/90 only", async () => {
  for (const family of ["faceless", "gameplay", "avatar", "talking_character", "fake_text", "reddit_text"]) {
    for (const duration_seconds of [30, 60, 90]) {
      await insert({ generator_family: family, video_type: family === "faceless" ? "moving" : null, duration_seconds });
    }
    for (const duration_seconds of [8, 15, 45, 0]) {
      await assert.rejects(insert({ generator_family: family, video_type: null, duration_seconds }), undefined, `${family} ${duration_seconds}s`);
    }
  }
  const { rows: [row] } = await insert();
  assert.equal(row.ai_film_settings, null);
  assert.equal(row.ai_film_plan, null);
  assert.equal(row.ai_clip_settings, null);
});

test("ai_film: 30/60/90 with settings and plan; clip lengths rejected", async () => {
  const plan = { version: 1, title: "T", synopsis: "S", voiceCards: {}, shots: [] };
  for (const duration_seconds of [30, 60, 90]) {
    const { rows: [row] } = await insert({ generator_family: "ai_film", video_type: null, duration_seconds, pipeline_version: 2,
      ai_film_settings: filmSettings, ai_film_plan: plan });
    assert.deepEqual(row.ai_film_settings, filmSettings);
    assert.deepEqual(row.ai_film_plan, plan);
  }
  for (const duration_seconds of [5, 15, 20]) {
    await assert.rejects(insert({ generator_family: "ai_film", video_type: null, duration_seconds }), undefined, `film ${duration_seconds}s`);
  }
});

test("ai_clip: 1-15s accepted, 0/16/20 rejected", async () => {
  for (const duration_seconds of [1, 2, 8, 15]) {
    const { rows: [row] } = await insert({ generator_family: "ai_clip", video_type: null, duration_seconds, pipeline_version: 2,
      ai_clip_settings: { ...clipSettings, durationSeconds: duration_seconds } });
    assert.equal(row.duration_seconds, duration_seconds);
  }
  for (const duration_seconds of [0, -1, 16, 20]) {
    await assert.rejects(insert({ generator_family: "ai_clip", video_type: null, duration_seconds }), undefined, `clip ${duration_seconds}s`);
  }
});

test("unknown families and malformed jsonb are rejected", async () => {
  await assert.rejects(insert({ generator_family: "ai_movie", video_type: null }));
  for (const bad of [{ ai_film_settings: [1] }, { ai_film_plan: "plan" }, { ai_clip_settings: 3 },
    { ai_film_settings: { pad: "x".repeat(17000) } }]) {
    await assert.rejects(insert({ generator_family: "ai_film", video_type: null, ...bad }), undefined, Object.keys(bad)[0]);
  }
});

test("migration is idempotent: re-running keeps exactly one family and one duration check", async () => {
  const before = await constraints();
  await db.exec(await readFile(`supabase/migrations/${MIGRATION}`, "utf8"));
  await db.exec(await readFile(`supabase/migrations/${MIGRATION}`, "utf8"));
  const after = await constraints();
  assert.deepEqual(after.map((c) => c.conname), before.map((c) => c.conname));
  assert.equal(after.filter((c) => /generator_family = ANY|generator_family\)::text = ANY/.test(c.def) && !/duration_seconds/.test(c.def)).length, 1);
  assert.equal(after.filter((c) => /duration_seconds/.test(c.def)).length, 1);
  await insert({ generator_family: "ai_clip", video_type: null, duration_seconds: 3 });
  await assert.rejects(insert({ duration_seconds: 3 }));
});

test("credit RPC inserts AI rows through jsonb_populate_record", async () => {
  const buyer = randomUUID();
  await db.query("insert into auth.users(id) values($1)", [buyer]);
  await db.query(`insert into credit_accounts(user_id,balance) values($1,0) on conflict (user_id) do update set balance=0`, [buyer]);
  await db.query(`select record_paid_credit_term($1,'test',$2,'creator','monthly', date_trunc('day', now()),
    date_trunc('day', now()) + interval '1 month')`, [buyer, randomUUID()]);
  const create = async (generation) => {
    const id = randomUUID();
    const { rows: [{ result }] } = await db.query("select create_generation_with_credits($1,$2,$3,$4,$5,$6) as result",
      [buyer, id, 120, [], generation, "2026-11-02-ai"]);
    return { id, result };
  };
  const film = await create({ prompt: "Ten skeletons walk toward the camera and scream", duration_seconds: 30, aspect: "9:16",
    generator_family: "ai_film", video_type: null, pipeline_version: 2, ai_film_settings: filmSettings });
  assert.equal(film.result.ok, true, JSON.stringify(film.result));
  const clip = await create({ prompt: "A cat surfing at sunset", duration_seconds: 7, aspect: "16:9",
    generator_family: "ai_clip", video_type: null, pipeline_version: 2, ai_clip_settings: clipSettings });
  assert.equal(clip.result.ok, true, JSON.stringify(clip.result));
  const { rows } = await db.query("select id, generator_family, duration_seconds, status, current_step, ai_film_settings, ai_clip_settings from video_generations where id = any($1)",
    [[film.id, clip.id]]);
  const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
  assert.equal(byId[film.id].status, "running");
  assert.deepEqual(byId[film.id].ai_film_settings, filmSettings);
  assert.equal(byId[clip.id].duration_seconds, 7);
  assert.deepEqual(byId[clip.id].ai_clip_settings, clipSettings);
});

test("TS family union matches the migration's family list", async () => {
  const sql = await readFile(`supabase/migrations/${MIGRATION}`, "utf8");
  const block = sql.slice(sql.indexOf("generator_family in ("), sql.indexOf(")", sql.indexOf("generator_family in (")));
  const sqlFamilies = [...block.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();
  const ts = await readFile("lib/types/database.ts", "utf8");
  const union = ts.slice(ts.indexOf("export type VideoGenerationFamilyId ="), ts.indexOf("export type VideoGenerationStatus"));
  const tsFamilies = [...union.matchAll(/\| "([a-z_]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(tsFamilies, sqlFamilies);
  const modes = await readFile("app/dashboard/components/shared/modes.ts", "utf8");
  for (const family of ["ai_film", "ai_clip"]) assert.match(modes, new RegExp(`\\b${family}: \\{ label: "AI (Film|Clip)"`));
});

const credits = await loadScriptModule("lib/billing/credits.ts");
const clipCredits = await loadScriptModule("lib/ai-clip/credits.ts");
const prices = await loadScriptModule("lib/billing/provider-prices.ts");
const clipModule = await loadScriptModule("lib/ai-clip/settings.ts");
const film = await loadScriptModule("lib/ai-film/settings.ts");
const modesFlag = await loadScriptModule("lib/video-workflow/ai-modes.ts");
const payloads = await loadScriptModule("lib/video-workflow/ai-payloads.ts");
const duration = await loadScriptModule("lib/video-generations/duration.ts");

test("AI Film credits: 550/950 for 30s, x2/x3 for 60/90, captions on top, AI rate card", () => {
  for (const [quality, base] of [["high", 550], ["ultra_high", 950]]) {
    for (const [seconds, mult] of [[30, 1], [60, 2], [90, 3]]) {
      const plain = credits.estimateVideoCredits({ family: "ai_film", durationSeconds: seconds, aspect: "9:16", aiFilmQuality: quality, hasCaptions: false });
      assert.equal(plain.total, base * mult, `${quality} ${seconds}s`);
      assert.equal(plain.rateVersion, credits.CREDIT_RATE_VERSION_AI);
      assert.deepEqual(plain.lines.map((l) => l.key), ["script", "render", "visual_ai"]);
      assert.ok(plain.lines.every((l) => Number.isInteger(l.credits) && l.credits > 0));
      const captioned = credits.estimateVideoCredits({ family: "ai_film", durationSeconds: seconds, aspect: "9:16", aiFilmQuality: quality, hasCaptions: true });
      assert.equal(captioned.lines.at(-1).key, "captions");
      assert.ok(captioned.total > plain.total);
    }
  }
});

test("existing families' credits are unchanged by the new branch", () => {
  const v2 = credits.estimateVideoCredits({ family: "faceless", videoType: "full_ai", fullAiQuality: "high", durationSeconds: 30, aspect: "9:16",
    hasVoiceover: true, hasMusic: true, hasCaptions: true, pipelineVersion: 2, musicSource: "ai" });
  assert.equal(v2.total, 550);
  assert.equal(v2.rateVersion, credits.CREDIT_RATE_VERSION_V2);
});

test("AI Clip credits: price x seconds x 400, rounded up to 5, 50 floor, trim line", () => {
  const est = (modelId, resolution, billedSeconds, pickedSeconds = billedSeconds) =>
    clipCredits.estimateAiClipCredits({ modelId, modelLabel: modelId, resolution, billedSeconds, pickedSeconds });
  assert.equal(est("bytedance/seedance-2.0", "480p", 10).total, 320);
  assert.equal(est("bytedance/seedance-2.0", "720p", 10).total, 720);
  assert.equal(est("bytedance/seedance-2.0", "1080p", 10).total, 1800);
  assert.equal(est("bytedance/seedance-2.0-fast", "720p", 10).total, 600);
  assert.equal(est("kwaivgi/kling-v4.0", "720p", 10).total, 630);
  assert.equal(est("kwaivgi/kling-v4.0", "1080p", 10).total, 940);
  assert.equal(est("alibaba/wan-3", "720p", 10).total, 200);
  assert.equal(est("xai/grok-imagine-video", "480p", 10).total, 200);
  assert.equal(est("prunaai/p-video-2", "720p", 10).total, 100);
  assert.equal(est("prunaai/p-video-2", "720p", 1).total, 50, "floor");
  const trimmed = est("bytedance/seedance-2.0", "720p", 4, 2);
  assert.deepEqual(trimmed.lines.map((l) => l.key), ["visual_ai", "render"]);
  assert.equal(trimmed.total, 290 + 10);
  assert.equal(trimmed.rateVersion, credits.CREDIT_RATE_VERSION_AI);
  assert.throws(() => est("bytedance/seedance-2.0-fast", "1080p", 5), /No price/);
  assert.throws(() => est("alibaba/wan-3", "720p", 16), /1-15/);
  assert.throws(() => est("alibaba/wan-3", "720p", 4, 5), /Invalid/);
});

test("every AI Clip model has a price at every offered resolution and 720p where it exists", () => {
  for (const id of clipModule.AI_CLIP_MODEL_IDS) {
    const table = prices.VIDEO_PRICE_PER_SECOND[id];
    assert.ok(table && Object.keys(table).length, id);
    for (const [res, usd] of Object.entries(table)) {
      assert.ok(clipModule.isAiClipResolution(res), `${id} ${res}`);
      assert.ok(usd > 0 && usd < 1, `${id} ${res}`);
    }
  }
  assert.equal(clipModule.isAiClipDurationSeconds(1), true);
  assert.equal(clipModule.isAiClipDurationSeconds(15), true);
  for (const bad of [0, 16, 2.5, "5"]) assert.equal(clipModule.isAiClipDurationSeconds(bad), false);
});

test("AI Film settings normaliser: defaults, refs capped at 3 and renumbered, bad values dropped", () => {
  assert.deepEqual(film.normalizeAiFilmSettings(null), film.DEFAULT_AI_FILM_SETTINGS);
  const ref = (n, extra = {}) => ({ objectKey: `users/u/references/${n}.png`, url: `https://cdn.example.com/${n}.png`, ...extra });
  const out = film.normalizeAiFilmSettings({
    quality: "ultra_high", sound: "ambient", voiceStyle: "expressive",
    references: [ref(1, { role: "place", name: "  The   old library  " }), ref(1), { objectKey: "../x", url: "https://a" },
      { objectKey: "k", url: "http://insecure" }, ref(2, { role: "villain" }), ref(3), ref(4)],
    seriesFromId: "6F9619FF-8B86-4D11-B42D-00C04FC964FF",
  });
  assert.equal(out.quality, "ultra_high");
  assert.equal(out.sound, "ambient");
  assert.equal(out.voiceStyle, "expressive");
  assert.deepEqual(out.references.map((r) => [r.id, r.role, r.name]), [["ref-1", "place", "The old library"], ["ref-2", "character", ""], ["ref-3", "character", ""]]);
  assert.equal(out.seriesFromId, "6f9619ff-8b86-4d11-b42d-00c04fc964ff");
  assert.equal(film.normalizeAiFilmSettings({ seriesFromId: "not-a-uuid" }).seriesFromId, null);
});

test("rollout flag: off by default, allowlist by id, on for all", () => {
  assert.equal(modesFlag.aiModesEnabledFor("u1", {}), false);
  assert.equal(modesFlag.aiModesEnabledFor("U1", { VIDEO_AI_MODES: "allowlist", VIDEO_AI_MODES_USER_IDS: "u1, u2" }), true);
  assert.equal(modesFlag.aiModesEnabledFor("u3", { VIDEO_AI_MODES: "allowlist", VIDEO_AI_MODES_USER_IDS: "u1 u2" }), false);
  assert.equal(modesFlag.aiModesEnabledFor(null, { VIDEO_AI_MODES: "allowlist", VIDEO_AI_MODES_USER_IDS: "u1" }), false);
  assert.equal(modesFlag.aiModesEnabledFor("anyone", { VIDEO_AI_MODES: "ON" }), true);
  assert.equal(modesFlag.aiModesEnabledFor("u1", { VIDEO_AI_MODES: "yes" }), false);
});

test("AI payloads are told apart from narrated payloads; narrated durations are guarded", () => {
  assert.equal(payloads.isAiWorkflowPayload({ generationMode: "ai_film" }), true);
  assert.equal(payloads.isAiWorkflowPayload({ generationMode: "ai_clip" }), true);
  for (const mode of ["full_ai", "moving_ai", "stock", "avatar", "talking_character", "gameplay", undefined]) {
    assert.equal(payloads.isAiWorkflowPayload({ generationMode: mode }), false, String(mode));
  }
  assert.equal(duration.narratedDuration(60), 60);
  assert.throws(() => duration.narratedDuration(8), /30\/60\/90/);
});

let failed = 0;
for (const { name, run } of cases) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}`);
    console.error(error);
  }
}
if (failed) {
  console.error(`${failed} AI modes foundation test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} AI modes foundation tests passed (PGlite).`);

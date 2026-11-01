import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

// Pipeline v2 migrations (phases 1-6) applied after every existing migration
// in a real Postgres (PGlite): defaults, checks and the credit RPC insert path.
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
for (const file of (await readdir("supabase/migrations")).filter((f) => f.endsWith(".sql")).sort()) {
  await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));
}

const cases = [];
const test = (name, run) => cases.push({ name, run });
const user = randomUUID();
await db.query("insert into auth.users(id) values($1)", [user]);
const insert = (extra = {}) => {
  const row = { id: randomUUID(), user_id: user, prompt: "A story", script_mode: false, duration_seconds: 30, aspect: "9:16",
    generator_family: "faceless", video_type: "moving", ...extra };
  const keys = Object.keys(row);
  return db.query(`insert into video_generations(${keys.join(",")}) values(${keys.map((_, i) => `$${i + 1}`).join(",")}) returning *`,
    Object.values(row));
};

test("legacy inserts get v1 defaults for every new column", async () => {
  const { rows: [row] } = await insert();
  assert.equal(row.pipeline_version, 1);
  assert.equal(row.provider_cost_usd, null);
  assert.equal(row.transition_sound, true);
  assert.equal(row.hook_overlay, true);
  assert.equal(row.duration_mode, "fixed");
  assert.equal(row.voice_engine, null);
  assert.equal(row.scene_sound, true);
  assert.equal(row.genre, "auto");
  assert.equal(row.resolved_genre, null);
  assert.equal(row.recurring_subject, null);
});
test("v2 values are accepted", async () => {
  const { rows: [row] } = await insert({ pipeline_version: 2, transition_preset: "auto", duration_mode: "auto",
    voice_engine: "pruna", pruna_voice: "Zephyr (Female)", pruna_voice_language: "English (US)", genre: "mystery",
    resolved_genre: "general", recurring_subject: "a lighthouse keeper", provider_cost_usd: 1.2345 });
  assert.equal(row.transition_preset, "auto");
  assert.equal(Number(row.provider_cost_usd), 1.2345);
});
test("checks reject invalid values", async () => {
  for (const bad of [{ pipeline_version: 3 }, { transition_preset: "spin" }, { duration_mode: "long" },
    { voice_engine: "openai" }, { genre: "general" }, { resolved_genre: "auto" }, { provider_cost_usd: -1 },
    { recurring_subject: "x".repeat(301) }, { pruna_voice: "" }]) {
    await assert.rejects(insert(bad), undefined, JSON.stringify(bad));
  }
  // Legacy presets stay valid.
  for (const preset of ["off", "whip_slide", "ripple_warp"]) await insert({ transition_preset: preset });
});

test("3D Story columns: defaults, values and checks", async () => {
  const { rows: [legacy] } = await insert({ generator_family: "talking_character", video_type: null });
  assert.equal(legacy.character_format, null);
  assert.equal(legacy.story_settings, null);
  assert.equal(legacy.story_plan, null);
  const settings = { version: 1, characters: [{ name: "Fox", description: "orange fox", role: "main" }],
    speakingStyle: "narrates", cameraEnergy: "dynamic", setting: null };
  const { rows: [story] } = await insert({ generator_family: "talking_character", video_type: null, pipeline_version: 2,
    character_format: "story", story_settings: settings });
  assert.equal(story.character_format, "story");
  assert.deepEqual(story.story_settings, settings);
  await insert({ generator_family: "talking_character", video_type: null, character_format: "talking" });
  for (const bad of [{ character_format: "dialogue" }, { story_settings: [1, 2] }, { story_plan: "plan" }]) {
    await assert.rejects(insert({ generator_family: "talking_character", video_type: null, ...bad }), undefined, JSON.stringify(bad));
  }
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
  console.error(`${failed} v2 migration test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} v2 migration tests passed (PGlite).`);

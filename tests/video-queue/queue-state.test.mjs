import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Capacity queue phase 2: the queue columns, their check and the clearing
// trigger, applied after every existing migration in a real Postgres (PGlite).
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
const migrations = (await readdir("supabase/migrations")).filter((f) => f.endsWith(".sql")).sort();
for (const file of migrations) {
  await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));
}
const QUEUE_MIGRATION = "20261102130000_video_queue_state.sql";
assert.ok(migrations.includes(QUEUE_MIGRATION));

const { QUEUE_TIMEOUT_MESSAGE, QUEUE_MAX_WAIT_MINUTES, VIDEO_QUEUE_GATES, queueTimeoutError, isVideoQueueGate } =
  await loadScriptModule("lib/video-workflow/queue.ts");
const { userFacingFailureMessage } = await loadScriptModule("lib/video-workflow/user-facing-error.ts");

const cases = [];
const test = (name, run) => cases.push({ name, run });
const user = randomUUID();
await db.query("insert into auth.users(id) values($1)", [user]);
const insert = (extra = {}) => {
  const row = { id: randomUUID(), user_id: user, prompt: "A story", script_mode: false, duration_seconds: 30, aspect: "9:16",
    generator_family: "faceless", video_type: "moving", status: "running", ...extra };
  const keys = Object.keys(row);
  return db.query(`insert into video_generations(${keys.join(",")}) values(${keys.map((_, i) => `$${i + 1}`).join(",")}) returning *`,
    Object.values(row));
};
const state = (extra = {}) => JSON.stringify({ gate: "voice", position: 3, etaSeconds: 90, updatedAt: "2026-11-02T12:00:00Z", ...extra });
const queue = (id, queueState, queuedAt = "2026-11-02T12:00:00Z") =>
  db.query("update video_generations set queue_state = $2::jsonb, queued_at = $3 where id = $1 returning *", [id, queueState, queuedAt]);

test("new and existing rows start outside the queue", async () => {
  const { rows: [row] } = await insert();
  assert.equal(row.queue_state, null);
  assert.equal(row.queued_at, null);
});

test("a running generation can wait at every gate", async () => {
  for (const gate of VIDEO_QUEUE_GATES) {
    const { rows: [row] } = await insert();
    const { rows: [queued] } = await queue(row.id, state({ gate, position: 1, etaSeconds: null }));
    assert.equal(queued.queue_state.gate, gate);
    assert.ok(queued.queued_at instanceof Date);
  }
});

test("the shape check rejects half-set and malformed waits", async () => {
  const { rows: [row] } = await insert();
  await assert.rejects(queue(row.id, state(), null), /queue_state_check/, "state without queued_at");
  await assert.rejects(db.query("update video_generations set queued_at = now() where id = $1", [row.id]), /queue_state_check/);
  for (const bad of [state({ gate: "admission" }), state({ position: 0 }), state({ position: "2" }), JSON.stringify([1]), JSON.stringify("voice")]) {
    await assert.rejects(queue(row.id, bad), /queue_state_check/, bad);
  }
});

test("leaving 'running' clears the wait (failed, completed and direct inserts)", async () => {
  const { rows: [a] } = await insert();
  await queue(a.id, state());
  const { rows: [failed] } = await db.query(
    "update video_generations set status = 'failed', error_message = 'x' where id = $1 returning *", [a.id]);
  assert.equal(failed.queue_state, null);
  assert.equal(failed.queued_at, null);

  const { rows: [b] } = await insert();
  await queue(b.id, state());
  const { rows: [done] } = await db.query(
    "update video_generations set status = 'completed', video_url = 'https://x/v.mp4' where id = $1 returning *", [b.id]);
  assert.equal(done.queue_state, null);

  const { rows: [c] } = await insert({ status: "failed", queue_state: state(), queued_at: "2026-11-02T12:00:00Z" });
  assert.equal(c.queue_state, null);
  assert.equal(c.queued_at, null);
});

test("other updates keep the wait; clearing removes it", async () => {
  const { rows: [row] } = await insert();
  await queue(row.id, state());
  const { rows: [touched] } = await db.query("update video_generations set current_step = 'voicing' where id = $1 returning *", [row.id]);
  assert.equal(touched.queue_state.position, 3);
  const { rows: [cleared] } = await db.query(
    "update video_generations set queue_state = null, queued_at = null where id = $1 returning *", [row.id]);
  assert.equal(cleared.queue_state, null);
});

test("the scheduler filters split stalled rows from waiting rows", async () => {
  await db.query("delete from video_generations");
  const old = "2026-11-02T08:00:00Z";
  const { rows: [stalled] } = await insert();
  const { rows: [waiting] } = await insert();
  await queue(waiting.id, state(), old);
  // set_updated_at would overwrite the backdated value; bypass it for setup only.
  await db.exec("alter table video_generations disable trigger video_generations_set_updated_at");
  await db.query("update video_generations set updated_at = $1", [old]);
  await db.exec("alter table video_generations enable trigger video_generations_set_updated_at");
  const cutoff = "2026-11-02T10:00:00Z";
  // Mirrors workers/credit-scheduler.ts (stalled sweep, then queue-timeout backstop).
  const { rows: stalledHit } = await db.query(
    "select id from video_generations where status = 'running' and queued_at is null and updated_at < $1", [cutoff]);
  assert.deepEqual(stalledHit.map((r) => r.id), [stalled.id]);
  const { rows: queueHit } = await db.query(
    "select id from video_generations where status = 'running' and queued_at < $1", [cutoff]);
  assert.deepEqual(queueHit.map((r) => r.id), [waiting.id]);
});

test("the migration is safe to run again", async () => {
  await db.exec(await readFile(`supabase/migrations/${QUEUE_MIGRATION}`, "utf8"));
  const { rows: [row] } = await insert();
  await queue(row.id, state());
});

test("queue timeout messages are friendly, refunded and coded", () => {
  assert.equal(QUEUE_MAX_WAIT_MINUTES, 60);
  assert.match(QUEUE_TIMEOUT_MESSAGE, /60 minutes in the queue.*refunded.*\(code: queue_timeout\)/);
  // The workflow's raw error maps to the same wording, not "provider took too long".
  assert.equal(userFacingFailureMessage(queueTimeoutError("voice", 61)), QUEUE_TIMEOUT_MESSAGE);
  assert.match(userFacingFailureMessage("Replicate prediction timed out"), /provider_timeout/);
  assert.ok(isVideoQueueGate("voice"));
  assert.ok(!isVideoQueueGate("admission"));
});

let failed = 0;
for (const { name, run } of cases) {
  try { await run(); console.log("PASS", name); }
  catch (error) { failed++; console.error("FAIL", name, error); }
}
console.log("Video queue state scenarios:", cases.length, "Failures:", failed);
process.exitCode = failed ? 1 : 0;

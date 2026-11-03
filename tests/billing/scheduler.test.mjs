import assert from 'node:assert/strict';
import { loadScriptModule } from '../../scripts/load-script-module.mjs';

// Bundled like wrangler does, so the worker's lib/ imports resolve.
const scheduler = await loadScriptModule('workers/credit-scheduler.ts');
const worker = scheduler.default;
const { refreshDueCredits, sweepStalledGenerations, sweepQueueTimeouts, STALLED_GENERATION_MINUTES, QUEUE_TIMEOUT_SWEEP_MINUTES } = scheduler;

const cases = [];
const test = (name, run) => cases.push({name, run});
test('scheduler drains full batches then stops when caught up', async () => {
  const values = [500, 500, 17];
  const result = await refreshDueCredits(async limit => {
    assert.equal(limit, 500);
    return values.shift();
  });
  assert.deepEqual(result, {processed: 1017, batches: 3, capped: false});
  assert.equal(values.length, 0);
});
test('empty schedule stops immediately and backlog is bounded', async () => {
  assert.deepEqual(await refreshDueCredits(async () => 0), {processed: 0, batches: 1, capped: false});
  let calls = 0;
  assert.deepEqual(await refreshDueCredits(async () => { calls++; return 500; }), {processed: 10000, batches: 20, capped: true});
  assert.equal(calls, 20);
});
test('database failure stops the run; malformed counts cannot silently succeed', async () => {
  let calls = 0;
  await assert.rejects(refreshDueCredits(async () => { if (++calls === 2) throw new Error('unavailable'); return 500; }), /unavailable/);
  assert.equal(calls, 2);
  for (const value of [-1, 501, 0.5, null, NaN]) {
    await assert.rejects(refreshDueCredits(async () => value), /Invalid/);
  }
});
test('stalled generations older than the cutoff are failed (refund fires in the database)', async () => {
  const now = Date.parse('2026-10-20T12:00:00Z');
  let seen;
  const result = await sweepStalledGenerations(async (cutoff, message) => { seen = {cutoff, message}; return ['a', 'b']; }, now);
  assert.deepEqual(result, {failed: 2});
  assert.equal(seen.cutoff, new Date(now - STALLED_GENERATION_MINUTES * 60_000).toISOString());
  assert.match(seen.message, /refunded.*generation_stalled/);
  await assert.rejects(sweepStalledGenerations(async () => null, now), /Invalid stalled/);
});
test('queue waits past the limit (plus grace) are failed with the queue_timeout message', async () => {
  const now = Date.parse('2026-11-02T12:00:00Z');
  let seen;
  const result = await sweepQueueTimeouts(async (cutoff, message) => { seen = {cutoff, message}; return ['q']; }, now);
  assert.deepEqual(result, {failed: 1});
  assert.equal(QUEUE_TIMEOUT_SWEEP_MINUTES, 70);
  assert.equal(seen.cutoff, new Date(now - 70 * 60_000).toISOString());
  assert.match(seen.message, /60 minutes in the queue.*refunded.*queue_timeout/);
  await assert.rejects(sweepQueueTimeouts(async () => null, now), /Invalid queue timeout/);
});
test('scheduled handler sweeps stalled generations, refreshes credits and reports failures without leaking credentials', async () => {
  const originalFetch = globalThis.fetch, originalLog = console.log, originalError = console.error;
  const logs = [], requests = [];
  console.log = value => logs.push(value);
  console.error = value => logs.push(value);
  try {
    globalThis.fetch = async (url, init) => {
      requests.push({url: String(url), init});
      return String(url).includes('/rest/v1/video_generations')
        ? new Response('[]', {headers: {'Content-Type': 'application/json'}})
        : new Response('0', {headers: {'Content-Type': 'application/json'}});
    };
    const env = {SUPABASE_URL: 'https://scheduler-test.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'test-secret-never-log'};
    await worker.scheduled({scheduledTime: 1234}, env);
    assert.equal(requests.length, 3);
    const sweep = new URL(requests[0].url);
    assert.equal(sweep.pathname, '/rest/v1/video_generations');
    assert.equal(requests[0].init.method, 'PATCH');
    assert.equal(sweep.searchParams.get('status'), 'eq.running');
    // Rows waiting in the capacity queue are left to the queue-timeout sweep.
    assert.equal(sweep.searchParams.get('queued_at'), 'is.null');
    assert.match(sweep.searchParams.get('updated_at'), /^lt\./);
    assert.equal(JSON.parse(requests[0].init.body).status, 'failed');
    const queueSweep = new URL(requests[1].url);
    assert.equal(queueSweep.pathname, '/rest/v1/video_generations');
    assert.equal(requests[1].init.method, 'PATCH');
    assert.equal(queueSweep.searchParams.get('status'), 'eq.running');
    assert.match(queueSweep.searchParams.get('queued_at'), /^lt\./);
    assert.match(JSON.parse(requests[1].init.body).error_message, /queue_timeout/);
    assert.equal(requests[2].url, env.SUPABASE_URL + '/rest/v1/rpc/refresh_due_credit_accounts');
    assert.deepEqual(JSON.parse(requests[2].init.body), {p_limit: 500});
    assert.equal(requests[2].init.headers.get('apikey'), env.SUPABASE_SERVICE_ROLE_KEY);
    assert.ok(logs.some(value => JSON.parse(value).event === 'credit_refresh_completed'));
    assert.ok(logs.some(value => JSON.parse(value).event === 'stalled_generation_sweep_completed'));
    assert.ok(logs.some(value => JSON.parse(value).event === 'queue_timeout_sweep_completed'));
    globalThis.fetch = async () => new Response(JSON.stringify({message: 'test-secret-never-log'}), {status: 500});
    await assert.rejects(worker.scheduled({scheduledTime: 1234}, env), /Scheduled credit refresh failed/);
    assert.ok(logs.some(value => JSON.parse(value).event === 'credit_refresh_failed'));
    assert.ok(logs.every(value => !value.includes(env.SUPABASE_SERVICE_ROLE_KEY)));
    await assert.rejects(worker.scheduled({scheduledTime: 1234}, {}), /secrets are missing/);
  } finally {
    globalThis.fetch = originalFetch;
    console.log = originalLog;
    console.error = originalError;
  }
});
let failed = 0;
for (const {name,run} of cases) {
  try { await run(); console.log('PASS',name); }
  catch(error) { failed++; console.error('FAIL',name,error); }
}
console.log('Cloudflare credit scheduler scenarios:',cases.length,'Failures:',failed);
process.exitCode = failed ? 1 : 0;

// The cutover configs (env "production-d1" in the four wrangler configs) must be production plus the
// D1 additions and nothing else: same Worker name, code, crons, queues, buckets, vars, limits.
// Resolved with wrangler's own config reader (env inheritance included). Offline.
import assert from "node:assert/strict";
import test from "node:test";
import { unstable_readConfig } from "wrangler";

const CONFIGS = [
  { file: "wrangler.jsonc", production: undefined, email: true },
  { file: "wrangler.video-executor.jsonc", production: undefined },
  { file: "wrangler.social-scheduler.jsonc", production: undefined },
  { file: "wrangler.credit-scheduler.jsonc", production: "production" },
];

// Everything that decides what runs and what it can reach, except what the cutover adds.
const COMPARED = [
  "name", "main", "compatibility_date", "compatibility_flags", "triggers", "queues", "r2_buckets", "kv_namespaces",
  "services", "durable_objects", "workflows", "version_metadata", "limits", "placement", "assets", "observability",
  "alias", "minify", "workers_dev", "preview_urls", "routes", "route", "rules", "no_bundle", "find_additional_modules",
];
const SUPABASE_SECRETS = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const quiet = (fn) => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    return fn();
  } finally {
    console.warn = warn;
  }
};
const read = (file, env) => quiet(() => unstable_readConfig({ config: file, env }));
const pick = (config) => Object.fromEntries(COMPARED.map((key) => [key, config[key] ?? null]));

for (const { file, production, email } of CONFIGS) {
  test(`${file}: production-d1 = production + D1 (nothing else differs)`, () => {
    const prod = read(file, production);
    const d1 = read(file, "production-d1");
    assert.deepEqual(pick(d1), pick(prod));

    const { DB_BACKEND, ...d1Vars } = d1.vars ?? {};
    assert.equal(DB_BACKEND, "d1");
    assert.deepEqual(d1Vars, prod.vars ?? {}, "same vars apart from DB_BACKEND");

    assert.equal(d1.d1_databases.length, 1);
    const [db] = d1.d1_databases;
    assert.equal(db.binding, "DB");
    assert.equal(db.database_name, "creatvid-db-prod");
    assert.equal(db.migrations_dir, "db/migrations");
    assert.ok(db.database_id === "REPLACE_WITH_CREATVID_DB_PROD_ID" || UUID.test(db.database_id), "placeholder or a real id");
    assert.equal(db.remote, undefined);

    const required = (c) => c.secrets?.required ?? [];
    assert.deepEqual(required(d1), required(prod).filter((s) => !SUPABASE_SECRETS.includes(s)), "same secrets, minus Supabase");

    if (email) assert.deepEqual(d1.send_email, [{ name: "EMAIL", allowed_sender_addresses: ["no-reply@creatvid.com"] }]);
    else assert.deepEqual(d1.send_email ?? [], []);

    // Production itself is untouched until the cutover deploy.
    assert.deepEqual(prod.d1_databases ?? [], []);
    assert.equal(prod.vars?.DB_BACKEND, undefined);
  });
}

test("the dev and prod D1 databases are never the same", () => {
  for (const { file } of CONFIGS) {
    const dev = read(file, "d1-dev").d1_databases[0];
    const prod = read(file, "production-d1").d1_databases[0];
    assert.notEqual(dev.database_name, prod.database_name);
    if (!dev.database_id.startsWith("REPLACE_") || !prod.database_id.startsWith("REPLACE_")) assert.notEqual(dev.database_id, prod.database_id);
  }
});

// Staging (docs/cf-migration/staging-runbook.md): app → workflow → executor, all on the dev D1.
const STAGING = [
  { file: "wrangler.jsonc", name: "creatvid-d1-dev", db: true },
  { file: "wrangler.video-executor.jsonc", name: "creatvid-video-executor-d1-dev", db: true },
  { file: "wrangler.video-workflow.jsonc", name: "creatvid-video-workflow-d1-dev", db: false },
  { file: "wrangler.social-scheduler.jsonc", name: "creatvid-social-scheduler-d1-dev", db: true },
  { file: "wrangler.credit-scheduler.jsonc", name: "creatvid-credit-scheduler-d1-dev", db: true },
];
const PRODUCTION_NAMES = ["creatvid", "creatvid-video-executor", "creatvid-video-workflow", "creatvid-social-scheduler", "creatvid-credit-scheduler"];

test("staging Workers can never replace or reach production", () => {
  for (const { file, name, db } of STAGING) {
    const c = read(file, "d1-dev");
    assert.equal(c.name, name);
    assert.ok(!PRODUCTION_NAMES.includes(c.name));
    assert.deepEqual(c.routes ?? [], [], `${file}: no routes (workers.dev only)`);
    assert.equal(c.route, undefined);
    for (const service of c.services ?? []) assert.ok(!PRODUCTION_NAMES.includes(service.service), `${file}: calls ${service.service}`);
    for (const workflow of c.workflows ?? []) assert.match(workflow.name, /-d1-dev$/);
    for (const queue of [...(c.queues?.producers ?? []), ...(c.queues?.consumers ?? [])]) assert.match(queue.queue, /-dev(-dlq)?$/);
    if (db) assert.deepEqual(c.d1_databases.map((d) => d.database_name), ["creatvid-db-dev"]);
    else assert.deepEqual(c.d1_databases ?? [], []);
  }
});

test("staging video workflow = production workflow, wired to the staging executor", () => {
  const prod = read("wrangler.video-workflow.jsonc");
  const staging = read("wrangler.video-workflow.jsonc", "d1-dev");
  for (const key of ["main", "compatibility_date", "compatibility_flags", "migrations", "durable_objects", "observability", "limits"]) {
    assert.deepEqual(staging[key] ?? null, prod[key] ?? null, key);
  }
  const { VIDEO_WORKFLOW_EXECUTOR_URL, NEXT_PUBLIC_APP_URL, ...prodVars } = prod.vars;
  assert.ok(VIDEO_WORKFLOW_EXECUTOR_URL && NEXT_PUBLIC_APP_URL);
  assert.deepEqual(staging.vars, prodVars, "same capacity settings, no production URLs");
  assert.deepEqual(staging.services, [{ binding: "VIDEO_EXECUTOR", service: read("wrangler.video-executor.jsonc", "d1-dev").name }]);
  const shape = (w) => ({ binding: w.binding, class_name: w.class_name, script_name: w.script_name });
  assert.deepEqual(staging.workflows.map(shape), prod.workflows.map(shape));
  assert.notEqual(staging.workflows[0].name, prod.workflows[0].name);
});

test("staging app may call the workflow's workers.dev URL (same zone), production unchanged", () => {
  const prod = read("wrangler.jsonc");
  const staging = read("wrangler.jsonc", "d1-dev");
  assert.deepEqual(staging.compatibility_flags, [...prod.compatibility_flags, "global_fetch_strictly_public"]);
  assert.ok(!prod.compatibility_flags.includes("global_fetch_strictly_public"));
  assert.equal(staging.compatibility_date, prod.compatibility_date);
});

test("staging secrets: test-mode Dodo only, staging URLs only, files private, values never printed", async () => {
  const { mkdtempSync, writeFileSync, statSync, readFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { execFileSync } = await import("node:child_process");
  const { stagingSecrets, writeSecretFiles } = await import("../../scripts/cf-migration/staging-secrets.mjs");

  const dir = mkdtempSync(join(tmpdir(), "staging-secrets-"));
  const executorKeys = {
    NEXT_PUBLIC_SUPABASE_URL: "https://devref.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "svc-SECRET-1", OPENAI_API_KEY: "oa-SECRET-2",
    ELEVENLABS_API_KEY: "el-SECRET-3", REPLICATE_API_TOKEN: "rp-SECRET-4", R2_ACCOUNT_ID: "acc", R2_ACCESS_KEY_ID: "r2id",
    R2_SECRET_ACCESS_KEY: "r2-SECRET-5", R2_BUCKET_NAME: "bucket", R2_PUBLIC_BASE_URL: "https://media.example",
    REMOTION_FUNCTION_NAME: "fn", REMOTION_SERVE_URL: "https://serve.example", AWS_ACCESS_KEY_ID: "aws", AWS_SECRET_ACCESS_KEY: "aws-SECRET-6", AWS_REGION: "us-east-1",
  };
  const base = { ...executorKeys, VIDEO_WORKFLOW_TRIGGER_SECRET: "trig-SECRET-7", DODO_PAYMENTS_API_KEY: "dodo-SECRET-8", GOOGLE_CLIENT_ID: "gid", GOOGLE_CLIENT_SECRET: "g-SECRET-9", VIDEO_ORCHESTRATOR: "inngest" };
  const envFile = (extra = {}) => {
    const file = join(dir, `env-${Math.random()}`);
    writeFileSync(file, Object.entries({ ...base, ...extra }).map(([k, v]) => `${k}="${v}"`).join("\n"));
    return file;
  };
  const appUrl = "https://creatvid-d1-dev.acme.workers.dev";
  const workflowUrl = "https://creatvid-video-workflow-d1-dev.acme.workers.dev";
  const ok = { fromPath: envFile(), appUrl, workflowUrl, dodoWebhookKey: "whsec_staging", now: new Date("2027-01-01T00:00:00Z") };

  const sets = stagingSecrets(ok);
  assert.equal(sets.app.APP_URL, appUrl);
  assert.equal(sets.app.BETTER_AUTH_URL, appUrl);
  assert.equal(sets.app.VIDEO_WORKFLOW_URL, workflowUrl);
  assert.equal(sets.app.VIDEO_ORCHESTRATOR, "cloudflare", "overrides the dev file's Inngest");
  assert.equal(sets.app.VIDEO_ORCHESTRATOR_FALLBACK, "off");
  assert.equal(sets.app.DODO_PAYMENTS_ENVIRONMENT, "test_mode");
  assert.equal(sets.app.DODO_PAYMENTS_WEBHOOK_KEY, "whsec_staging");
  assert.equal(sets.app.SUPABASE_BRIDGE_UNTIL, "2027-01-31T00:00:00.000Z");
  assert.ok(sets.app.BETTER_AUTH_SECRET.length >= 40);
  assert.notEqual(stagingSecrets(ok).app.BETTER_AUTH_SECRET, sets.app.BETTER_AUTH_SECRET, "fresh each time");
  assert.equal(sets.app.GOOGLE_CLIENT_SECRET, "g-SECRET-9");
  assert.deepEqual(sets.workflow, { VIDEO_WORKFLOW_TRIGGER_SECRET: "trig-SECRET-7" });
  assert.equal(sets.executor.VIDEO_WORKFLOW_TRIGGER_SECRET, "trig-SECRET-7");
  assert.equal(sets.executor.VIDEO_ORCHESTRATOR, undefined, "orchestration stays out of the executor");
  assert.equal(sets.executor.OPENAI_API_KEY, "oa-SECRET-2");

  assert.throws(() => stagingSecrets({ ...ok, fromPath: envFile({ DODO_PAYMENTS_ENVIRONMENT: "live_mode" }) }), /test-mode keys only/);
  assert.throws(() => stagingSecrets({ ...ok, dodoWebhookKey: " " }), /webhook signing secret/);
  assert.throws(() => stagingSecrets({ ...ok, appUrl: "https://creatvid.com" }), /workers\.dev address/);
  assert.throws(() => stagingSecrets({ ...ok, workflowUrl: "https://creatvid-video-workflow.acme.workers.dev" }), /workers\.dev address/);
  assert.throws(() => stagingSecrets({ ...ok, appUrl: "http://creatvid-d1-dev.acme.workers.dev" }), /plain https/);
  assert.throws(() => stagingSecrets({ ...ok, fromPath: envFile({ VIDEO_WORKFLOW_TRIGGER_SECRET: "" }) }), /VIDEO_WORKFLOW_TRIGGER_SECRET/);
  assert.throws(() => stagingSecrets({ ...ok, fromPath: envFile({ OPENAI_API_KEY: "" }) }), /OPENAI_API_KEY/);
  assert.throws(() => writeSecretFiles(sets, "staging-out"), /inside tmp/);

  const out = `tmp/cf-migration/test-staging-${process.pid}`;
  try {
    const stdout = execFileSync(process.execPath, ["scripts/cf-migration/staging-secrets.mjs", "--from", ok.fromPath, "--app-url", appUrl, "--workflow-url", workflowUrl, "--out-dir", out], {
      encoding: "utf8", env: { ...process.env, STAGING_DODO_WEBHOOK_KEY: "whsec_staging" },
    });
    assert.doesNotMatch(stdout, /SECRET|whsec_/);
    assert.match(stdout, /secret bulk tmp\/cf-migration\/test-staging-\d+\/executor\.json --config wrangler\.video-executor\.jsonc --env d1-dev/);
    for (const name of ["app", "executor", "workflow"]) {
      const file = `${out}/${name}.json`;
      assert.equal(statSync(file).mode & 0o777, 0o600);
      assert.ok(Object.keys(JSON.parse(readFileSync(file, "utf8"))).length > 0);
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
    rmSync(dir, { recursive: true, force: true });
  }
});

// After the cutover (2026-12-21) production is D1: every npm script that deploys a database Worker
// or the app must deploy the production-d1 setup, or it would quietly put that piece back on Supabase.
test("npm deploy scripts deploy the D1 production setup", async () => {
  const { readFileSync } = await import("node:fs");
  const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
  for (const name of ["deploy", "deploy:local", "video-executor:deploy", "social-scheduler:deploy", "credits-scheduler:deploy"]) {
    assert.match(scripts[name], /--env production-d1\b/, `${name} deploys --env production-d1`);
  }
  for (const name of ["deploy", "deploy:local"]) assert.match(scripts[name], /^DB_BACKEND=d1 /, `${name} builds with DB_BACKEND=d1`);
  assert.doesNotMatch(scripts["video-workflow:deploy"], /--env/, "the workflow Worker has no database and one setup");
  for (const [name, command] of Object.entries(scripts)) {
    if (/\b(wrangler|opennextjs-cloudflare)\b.*\bdeploy\b|scripts\/(video-executor|wrangler-safe)\.mjs deploy/.test(command) && !/remotion/.test(command)) {
      assert.ok(/--env production-d1\b/.test(command) || name === "video-workflow:deploy", `${name} must not deploy the Supabase setup`);
    }
  }
});

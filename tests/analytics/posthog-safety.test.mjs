import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// PostHog must be invisible to the app: missing keys, an unreachable PostHog
// and repeated client creation may never change a model call's outcome.
const okCompletion = () => Response.json({ id: "x", object: "chat.completion", created: 0, model: "m",
  choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "{}" } }] });

async function load() {
  return loadScriptModule("lib/analytics/posthog-ai.ts");
}

function test(name, fn) {
  return Promise.resolve().then(fn).then(() => console.log(`PASS ${name}`));
}

const originalFetch = globalThis.fetch;
try {
  await test("without PostHog keys, OpenAI never receives posthog* fields", async () => {
    delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
    const ai = await load();
    let body;
    globalThis.fetch = async (_url, init) => { body = JSON.parse(init.body); return okCompletion(); };
    const observation = ai.createAiObservation("gen", "user");
    const { client, flush } = ai.createObservedOpenAI("sk-test", observation, { maxRetries: 0 });
    await client.chat.completions.create({ model: "m", messages: [{ role: "user", content: "hi" }], ...ai.aiObservabilityProperties(observation) });
    assert.deepEqual(Object.keys(body).sort(), ["messages", "model"]);
    await flush();
  });

  await test("an unreachable PostHog never fails or delays the model call", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test";
    process.env.NEXT_PUBLIC_POSTHOG_HOST = "https://ph.invalid";
    const ai = await load();
    globalThis.fetch = async (url) => {
      if (String(url).includes("ph.invalid")) throw new TypeError("PostHog unreachable");
      return okCompletion();
    };
    const listenersBefore = process.listeners("uncaughtException").length + process.listeners("unhandledRejection").length;
    for (let i = 0; i < 15; i++) {
      const observation = ai.createAiObservation();
      const { client, flush } = ai.createObservedOpenAI("sk-test", observation, { maxRetries: 0 });
      const completion = await client.chat.completions.create({ model: "m", messages: [{ role: "user", content: "hi" }],
        ...ai.aiObservabilityProperties(observation) });
      assert.equal(completion.choices[0].finish_reason, "stop");
      const started = Date.now();
      await flush();
      assert.ok(Date.now() - started < 3_000, "flush must be time-bounded");
    }
    const listenersAfter = process.listeners("uncaughtException").length + process.listeners("unhandledRejection").length;
    assert.equal(listenersAfter, listenersBefore, "no process-level listeners may accumulate");
  });

  await test("server log export is a no-op without keys and never throws", async () => {
    delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
    const logs = await loadScriptModule("lib/analytics/posthog-logs.ts");
    logs.emitScriptGeneratorLog({ event: "script_generator_started", format: "f", length_seconds: 30 });
    await logs.flushPostHogLogs();
  });
} finally {
  globalThis.fetch = originalFetch;
}
console.log("PostHog safety: missing keys, outages and repeated clients cannot affect app flow.");
// posthog-node may still be retrying the unreachable host in the background.
process.exit(0);

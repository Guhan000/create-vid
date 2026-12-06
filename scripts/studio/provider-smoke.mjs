#!/usr/bin/env node
/**
 * R1a provider smoke test (docs/studio/provider-apis.md §7). The OWNER runs
 * it once on dev; it spends about $0.55 and prints the providers' raw
 * replies so the unverified details (response wrapper, Gemini JSON schema,
 * tasks list, Loopling fields) can be checked before the engine relies on them.
 *
 *   ATLAS_API_KEY=... LOOPLING_API_KEY=... node scripts/studio/provider-smoke.mjs --yes
 *   node scripts/studio/provider-smoke.mjs --yes --only=gemini,tasks     (just some checks)
 *
 * Checks: atlas (Seedance 2.5 Flash, 4 s 480p, ~$0.31) · loopling (Seedance
 * 2.0 Fast, 4 s 480p, ~$0.19) · image (FLUX Schnell $0.003, then FLUX.2 Pro
 * Edit on it $0.03) · tasks (Atlas recent tasks, free) · gemini (one JSON
 * call to Gemini 4 Hydrogen, < $0.01) · llm (one JSON call to the planner
 * model, PLANNER_MODEL or GLM 5.4, < $0.01) · planner (the real A3 planner
 * on one 30 s idea and one script check, about $0.10; only with --only=planner).
 * Keys are read from the environment and
 * never printed. Nothing is downloaded or stored.
 */
import { loadScriptModule } from "../load-script-module.mjs";

const args = process.argv.slice(2);
const only = (args.find((a) => a.startsWith("--only="))?.slice(7) ?? "atlas,loopling,image,tasks,llm").split(",");
if (!args.includes("--yes")) {
  console.log("This spends about $0.55 on real providers. Re-run with --yes to go ahead.\nChecks:", only.join(", "));
  process.exit(0);
}
const ATLAS = process.env.ATLAS_API_KEY?.trim();
const LOOPLING = process.env.LOOPLING_API_KEY?.trim();

const show = (label, value) => {
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  console.log(`\n--- ${label}\n${text.length > 3000 ? `${text.slice(0, 3000)}\n… (${text.length} chars)` : text}`);
};
/** fetch that prints every reply body (requests carry keys, so only the URL is shown). */
const loggingFetch = async (url, init = {}) => {
  const res = await fetch(url, init);
  const copy = res.clone();
  const body = await copy.text().catch(() => "");
  show(`${init.method ?? "GET"} ${url} → ${res.status}`, body || "(empty)");
  return res;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const P = await loadScriptModule("lib/providers/index.ts");
const { atlasAdapter } = await loadScriptModule("lib/providers/adapters/atlas.ts");
const { looplingAdapter } = await loadScriptModule("lib/providers/adapters/loopling.ts");

async function runJob(adapter, request, label) {
  const route = P.routesFor(request).find((r) => r.provider === adapter.id);
  const submitted = await adapter.submit(route, request, { idempotencyKey: `smoke-${Date.now()}` });
  show(`${label}: submit result`, submitted);
  if (submitted.kind !== "accepted") return null;
  for (let i = 0; i < 60; i++) {
    await sleep(request.kind === "image" ? 2000 : 5000);
    const st = await adapter.status(route, request, submitted.externalId);
    if (st.kind !== "running") {
      show(`${label}: final status`, st);
      return st.kind === "succeeded" ? st.url : null;
    }
  }
  console.log(`${label}: still running after 5 minutes`);
  return null;
}

const video = (model) => ({ kind: "video", model, mode: "text", prompt: "A paper boat drifts across a puddle, soft morning light, gentle rain sounds.", seconds: 4, resolution: "480p", aspect: "9:16" });

if (only.includes("atlas")) {
  if (!ATLAS) console.log("atlas: ATLAS_API_KEY not set, skipped");
  else await runJob(atlasAdapter({ apiKey: ATLAS, fetch: loggingFetch }), video("seedance-2.5-flash"), "atlas seedance-2.5-flash");
}

if (only.includes("loopling")) {
  if (!LOOPLING) console.log("loopling: LOOPLING_API_KEY not set, skipped");
  else await runJob(looplingAdapter({ apiKey: LOOPLING, fetch: loggingFetch }), video("seedance-2.0-fast"), "loopling seedance-2.0-fast");
}

if (only.includes("image") && ATLAS) {
  const atlas = atlasAdapter({ apiKey: ATLAS, fetch: loggingFetch });
  const first = await runJob(atlas, { kind: "image", model: "flux-schnell", prompt: "A red paper boat on a wet street, photo", aspect: "9:16", thumbnail: true }, "atlas flux-schnell");
  if (first) {
    await runJob(atlas, { kind: "image", model: "flux-2-pro-edit", prompt: "Same boat, now bright yellow, same street", aspect: "9:16", images: [first] }, "atlas flux-2-pro-edit");
  }
}

if (only.includes("tasks") && ATLAS) {
  await loggingFetch("https://api.atlascloud.ai/public/v1/tasks", { headers: { Authorization: `Bearer ${ATLAS}` } });
}

if (only.includes("gemini") && ATLAS) {
  const url = "https://api.atlascloud.ai/v1/models/google/gemini-4-hydrogen:generateContent";
  const schema = {
    type: "object",
    properties: {
      title: { type: "string" },
      beats: { type: "array", items: { type: "object", properties: { seconds: { type: "integer" }, line: { type: "string" } }, required: ["seconds", "line"] } },
    },
    required: ["title", "beats"],
  };
  const ask = (generationConfig) =>
    loggingFetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${ATLAS}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: `You plan short videos. Reply with one JSON object only that matches this JSON schema:\n${JSON.stringify(schema)}` }] },
        contents: [{ role: "user", parts: [{ text: "Plan a 20-second video about a paper boat in the rain: a title and 2 beats." }] }],
        generationConfig: { maxOutputTokens: 2048, temperature: 0.7, ...generationConfig },
      }),
    });
  // Only the fields Atlas documents; the schema goes in the instructions (as the planner does).
  await ask({});
}

if (only.includes("llm") && ATLAS) {
  await loggingFetch("https://api.atlascloud.ai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${ATLAS}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.PLANNER_MODEL?.trim() || "zai-org/glm-5.4",
      messages: [
        { role: "system", content: 'You plan short videos. Reply with one JSON object only: {"title": string, "beats": [{"seconds": integer, "line": string}]}' },
        { role: "user", content: "Plan a 20-second video about a paper boat in the rain: a title and 2 beats." },
      ],
      temperature: 0.7,
      max_tokens: 1024,
      response_format: { type: "json_object" },
    }),
  });
}

if (only.includes("planner") && ATLAS) {
  const { atlasPlanner } = await loadScriptModule("lib/llm/atlas.ts");
  const { planEpisode } = await loadScriptModule("lib/engine/planner.ts");
  const { checkScript } = await loadScriptModule("lib/engine/script-check.ts");
  const llm = atlasPlanner({ apiKey: ATLAS, model: process.env.PLANNER_MODEL });
  const base = { format: "drama", look: "auto", aspect: "9:16", language: "en", tier: "best", captionStyle: "auto" };
  const started = Date.now();
  const r = await planEpisode({ ...base, mode: "idea", targetSeconds: 30, text: "A night-shift nurse realises the patient she's been talking to all week died years ago. Narrate it as she." }, llm);
  show(`planner: ${Math.round((Date.now() - started) / 1000)} s, $${r.costUsd}, fallback ${r.fallback}`, { warnings: r.warnings, analysis: r.analysis, plan: r.plan });
  const c = await checkScript({ ...base, targetSeconds: 15, text: "Scene 1\nMia: I told you not to open it.\nLeo opens the box.\nScene 2\nLeo: It's... empty?" }, llm);
  show("script check", c);
}

console.log("\nDone. Paste the output (it has no keys) back into the chat.");

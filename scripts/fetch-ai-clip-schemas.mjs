#!/usr/bin/env node
/**
 * Owner-run, read-only (Phase 0 of AI Clip). Free: it only reads model metadata.
 *
 * Fetches each candidate AI Clip model's latest input schema from Replicate so
 * the AI Clip registry (lib/ai-clip/models.ts) is built from real parameters,
 * not guesses: durations, resolutions, aspect ratios, image/reference inputs
 * and native audio.
 *
 *   node --env-file=.env.local scripts/fetch-ai-clip-schemas.mjs [--models a/b,c/d] [--out docs/ai-clip]
 *
 * Writes:
 *   <out>/model-schemas.json  full input schema per model (+ errors for missing models)
 *   <out>/model-schemas.md    one-row-per-model overview of the inputs AI Clip needs
 *
 * Prices are not in Replicate's API; the owner supplied them separately
 * (they live in lib/billing/provider-prices.ts once AI Clip is built).
 */
import dns from "node:dns";
import net from "node:net";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

net.setDefaultAutoSelectFamily(false);
dns.setDefaultResultOrder("ipv4first");

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] && !args[index + 1].startsWith("--") ? args[index + 1] : fallback;
};

const token = process.env.REPLICATE_API_TOKEN?.trim();
if (!token) {
  console.error("Set REPLICATE_API_TOKEN (e.g. node --env-file=.env.local scripts/fetch-ai-clip-schemas.mjs).");
  process.exit(1);
}

/** The AI Clip lineup the owner picked (2026-11-02). Prices are on each model page, not in the API. */
const DEFAULT_MODELS = [
  "bytedance/seedance-2.0",
  "bytedance/seedance-2.0-fast",
  "kwaivgi/kling-v4.0",
  "alibaba/wan-3",
  "xai/grok-imagine-video",
  "prunaai/p-video-2",
];

const models = option("models", null)?.split(",").map((m) => m.trim()).filter(Boolean) ?? DEFAULT_MODELS;
const outDir = resolve(option("out", join("docs", "ai-clip")));
const auth = { Authorization: `Bearer ${token}` };

async function getJson(url) {
  const response = await fetch(url, { headers: auth });
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

/** Resolve "#/components/schemas/X" refs (enums are usually defined that way). */
function resolveRef(schema, root) {
  if (!schema?.$ref) return schema;
  const name = schema.$ref.split("/").pop();
  return root?.components?.schemas?.[name] ?? schema;
}

function summarizeProperty(raw, root) {
  let prop = resolveRef(raw, root);
  // allOf: [{ $ref }] is how cog wraps enums.
  if (Array.isArray(prop?.allOf) && prop.allOf.length) prop = { ...resolveRef(prop.allOf[0], root), ...prop, allOf: undefined };
  const anyOf = Array.isArray(prop?.anyOf) ? prop.anyOf.map((s) => resolveRef(s, root)) : null;
  const items = prop?.items ? resolveRef(prop.items, root) : null;
  const enumValues = prop?.enum ?? anyOf?.find((s) => s?.enum)?.enum ?? items?.enum ?? null;
  return {
    type: prop?.type ?? anyOf?.map((s) => s?.type).filter(Boolean).join("|") ?? null,
    ...(items ? { items: { type: items.type ?? null, ...(items.format ? { format: items.format } : {}) } } : {}),
    ...(prop?.format ? { format: prop.format } : {}),
    ...(enumValues ? { enum: enumValues } : {}),
    ...(prop?.default !== undefined ? { default: prop.default } : {}),
    ...(prop?.minimum !== undefined ? { minimum: prop.minimum } : {}),
    ...(prop?.maximum !== undefined ? { maximum: prop.maximum } : {}),
    ...(prop?.maxItems !== undefined ? { maxItems: prop.maxItems } : {}),
    ...(prop?.["x-order"] !== undefined ? { order: prop["x-order"] } : {}),
    description: String(prop?.description ?? raw?.description ?? "").slice(0, 400),
  };
}

async function fetchModel(id) {
  const [owner, name] = id.split("/");
  const model = await getJson(`https://api.replicate.com/v1/models/${owner}/${name}`);
  let version = model.latest_version;
  if (!version?.openapi_schema) {
    // Some models only expose versions through the versions list.
    const list = await getJson(`https://api.replicate.com/v1/models/${owner}/${name}/versions`).catch(() => null);
    version = list?.results?.[0] ?? version;
  }
  const root = version?.openapi_schema;
  const input = root?.components?.schemas?.Input;
  if (!input?.properties) throw new Error("No input schema published for this model.");
  const properties = Object.fromEntries(
    Object.entries(input.properties)
      .map(([key, value]) => [key, summarizeProperty(value, root)])
      .sort(([, a], [, b]) => (a.order ?? 999) - (b.order ?? 999)),
  );
  return {
    id,
    url: model.url ?? `https://replicate.com/${id}`,
    description: model.description ?? "",
    runCount: model.run_count ?? null,
    versionId: version?.id ?? null,
    versionCreatedAt: version?.created_at ?? null,
    required: input.required ?? [],
    properties,
  };
}

/** The handful of inputs AI Clip cares about, picked by name and type. */
function overview(entry) {
  const props = entry.properties;
  const keys = Object.keys(props);
  const find = (re) => keys.filter((key) => re.test(key));
  const describe = (key) => {
    const p = props[key];
    if (p.enum) return `${key}: ${p.enum.join("/")}${p.default !== undefined ? ` (default ${p.default})` : ""}`;
    if (p.minimum !== undefined || p.maximum !== undefined) return `${key}: ${p.minimum ?? "?"}–${p.maximum ?? "?"}${p.default !== undefined ? ` (default ${p.default})` : ""}`;
    if (p.type === "array") return `${key}[]${p.maxItems ? ` ≤${p.maxItems}` : ""}`;
    return `${key}${p.default !== undefined ? ` (default ${JSON.stringify(p.default)})` : ""}`;
  };
  const imageKeys = keys.filter((key) => {
    const p = props[key];
    return /image|frame|reference|ref_/i.test(key) && (p.format === "uri" || p.items?.format === "uri" || /string|array/.test(String(p.type)));
  });
  return {
    duration: find(/duration|seconds|length|num_frames/i).map(describe).join("; ") || "—",
    resolution: find(/resolution|quality|size/i).map(describe).join("; ") || "—",
    aspect: find(/aspect/i).map(describe).join("; ") || "—",
    images: imageKeys.map(describe).join("; ") || "— (text only)",
    audio: find(/audio|sound/i).map(describe).join("; ") || "—",
    other: find(/negative|seed|upsampl|enhance|camera|safety|moderation/i).map(describe).join("; ") || "—",
  };
}

const results = [];
for (const id of models) {
  process.stdout.write(`• ${id} … `);
  try {
    const entry = await fetchModel(id);
    results.push(entry);
    console.log(`ok (${Object.keys(entry.properties).length} inputs)`);
  } catch (error) {
    results.push({ id, error: error.message });
    console.log(`✘ ${error.message}`);
  }
}

await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, "model-schemas.json"), JSON.stringify({ fetchedAt: new Date().toISOString(), models: results }, null, 2));

const cell = (text) => String(text).replace(/\|/g, "\\|").replace(/\n/g, " ");
const rows = results.map((entry) => {
  if (entry.error) return `| ${entry.id} | ✘ ${cell(entry.error)} | | | | | |`;
  const o = overview(entry);
  return `| [${entry.id}](${entry.url}) | ${cell(o.duration)} | ${cell(o.resolution)} | ${cell(o.aspect)} | ${cell(o.images)} | ${cell(o.audio)} | ${cell(o.other)} |`;
});
await writeFile(join(outDir, "model-schemas.md"), `# AI Clip candidate models: input overview

Fetched ${new Date().toISOString()} by \`scripts/fetch-ai-clip-schemas.mjs\` (read-only). Full schemas: \`model-schemas.json\`.

Prices are not in Replicate's API. Fill the price column from each model page before the AI Clip registry is built.

| Model | Duration | Resolution | Aspect | Image inputs | Audio | Other |
|---|---|---|---|---|---|---|
${rows.join("\n")}

## Prices (owner fills from each Replicate model page)

| Model | USD per second (by resolution / audio) | Notes |
|---|---|---|
${results.filter((entry) => !entry.error).map((entry) => `| ${entry.id} | | |`).join("\n")}
`);

const ok = results.filter((entry) => !entry.error).length;
console.log(`\nDone: ${ok}/${results.length} models. Wrote ${join(outDir, "model-schemas.json")} and model-schemas.md.`);
if (ok < results.length) console.log("Missing models are listed with their error; that's fine, AI Clip only ships verified ones.");

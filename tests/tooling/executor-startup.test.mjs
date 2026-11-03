import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

// The executor Worker failed to deploy (Cloudflare 10021: startup exceeded
// the CPU limit) because these SDKs ran at module load: ElevenLabs ~415 ms,
// Remotion's Lambda client ~100 ms. They are loaded on first use now
// (lib/elevenlabs/client.ts, loadLambdaClient in lib/remotion/render-lambda.ts).
// One static value import anywhere in lib/ or workers/ brings the cost back.
const HEAVY = ["@elevenlabs/elevenlabs-js", "@remotion/lambda/client", "@remotion/lambda-client"];

async function* files(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (/\.(ts|tsx|mts)$/.test(entry.name)) yield path;
  }
}

const offenders = [];
for (const root of ["lib", "workers"]) {
  for await (const file of files(root)) {
    const source = await readFile(file, "utf8");
    for (const match of source.matchAll(/^\s*import\s+(?!type\b)([^;]*?)\s+from\s+["']([^"']+)["']/gm)) {
      if (HEAVY.includes(match[2])) offenders.push(`${file}: import ${match[1].trim()} from "${match[2]}"`);
    }
  }
}
assert.deepEqual(offenders, [], `Load these SDKs on first use (dynamic import), not at Worker startup:\n${offenders.join("\n")}`);

const client = await readFile("lib/elevenlabs/client.ts", "utf8");
assert.match(client, /await import\("@elevenlabs\/elevenlabs-js"\)/);
const render = await readFile("lib/remotion/render-lambda.ts", "utf8");
assert.match(render, /import\("@remotion\/lambda\/client"\)/);
console.log("Executor startup guard: heavy SDKs load on first use (no static imports).");

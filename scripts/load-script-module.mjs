import { build } from "esbuild";
import { createRequire } from "node:module";

/** Bundle project TS/aliases in memory; no generated repository files. */
export async function loadScriptModule(entry, plugins = []) {
  const result = await build({ entryPoints: [entry], bundle: true, write: false,
    platform: "node", format: "cjs", packages: "external", plugins });
  const loaded = { exports: {} };
  new Function("module", "exports", "require", result.outputFiles[0].text)(
    loaded, loaded.exports, createRequire(import.meta.url),
  );
  return loaded.exports;
}

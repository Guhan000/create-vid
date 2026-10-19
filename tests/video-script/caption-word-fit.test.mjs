import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const originalDocument = globalThis.document;
globalThis.document = { createElement: () => ({ getContext: () => ({
  measureText: (text) => ({ width: Array.from(text).length * 20 }),
}) }) };
try {
  const { fitUnbrokenWordSize } = await loadScriptModule("lib/captions/fit-word-size.ts");
  const render = { fontFamily: "sans-serif", fontWeight: 700, letterSpacing: 0, textTransform: "none" };
  assert.equal(fitUnbrokenWordSize("word", 72, render, 864, "en-US"), 72);
  assert.ok(fitUnbrokenWordSize("understood".repeat(8), 72, render, 600, "en-US") < 72);
  assert.equal(fitUnbrokenWordSize("understood".repeat(8), 72, render, 600, "en-US") / 72 * 80 * 20, 600);
  assert.ok(fitUnbrokenWordSize("புரிந்துகொள்ளப்பட்டிருக்கிறது".repeat(4), 72, render, 600, "ta-IN") < 72);
} finally {
  globalThis.document = originalDocument;
}
console.log("Caption word fit: ordinary size and unbroken long-word lane fitting passed.");

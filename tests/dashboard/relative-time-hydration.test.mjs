import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const { formatRelative, useVideoHistory } = await loadScriptModule(
  "app/dashboard/history/useVideoHistory.ts",
  [{
    name: "history-actions-stub",
    setup(build) {
      build.onResolve({ filter: /^\.\/actions$/ }, () => ({ path: "actions", namespace: "history-test" }));
      build.onLoad({ filter: /.*/, namespace: "history-test" }, () => ({ contents: "export const listMyVideoHistory = async () => [];" }));
    },
  }],
);

const initialNow = Date.parse("2026-10-18T10:00:39.000Z");
const createdAt = "2026-10-18T10:00:00.000Z";

function RelativeTimeSnapshot() {
  const { relativeNow } = useVideoHistory([], initialNow);
  return React.createElement("span", null, formatRelative(createdAt, relativeNow));
}

const originalNow = Date.now;
try {
  Date.now = () => initialNow;
  const serverMarkup = renderToStaticMarkup(React.createElement(RelativeTimeSnapshot));
  Date.now = () => initialNow + 1000;
  const firstClientMarkup = renderToStaticMarkup(React.createElement(RelativeTimeSnapshot));
  assert.equal(serverMarkup, firstClientMarkup);
  assert.match(serverMarkup, /39 seconds ago/);
  assert.match(formatRelative(createdAt, initialNow + 1000), /40 seconds ago/);
} finally {
  Date.now = originalNow;
}

console.log("relative-time hydration snapshot: pass");

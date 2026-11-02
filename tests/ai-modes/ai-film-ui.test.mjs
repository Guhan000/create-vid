import assert from "node:assert/strict";
import { build } from "esbuild";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Phase 5: AI Film create flow. The shared create function (validation,
// image verification, charge, dispatch), prefill rules, stage labels, and the
// server markup of the form, tabs and home card behind the rollout flag.
const cases = [];
const test = (name, run) => cases.push({ name, run });

const USER = "6f9619ff-8b86-4d11-b42d-00c04fc964ff";
const PARENT = "0b8a1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d";
const ref = (n, extra = {}) => ({ objectKey: `references/${USER}/1e2d3c4b-5a69-4788-9a0b-1c2d3e4f5a6${n}.png`, url: "https://browser.example/x.png", role: "character", name: "", ...extra });

// ---------- createAiFilmGeneration (billing, R2, dispatch, DB mocked) ----------
globalThis.__create = {};
const createMocks = {
  name: "create-mocks",
  setup(b) {
    const mocks = {
      "@/lib/video-workflow/ai-modes": "export function aiModesEnabledFor() { return globalThis.__create.flag; }",
      "@/lib/references/validate": `export async function resolveUserImages(userId, images) {
        globalThis.__create.validated = images;
        if (globalThis.__create.imagesFail) return { ok: false, error: "One of your images is missing or expired." };
        return { ok: true, images: images.map((i) => ({ ...i, url: "https://cdn.creatvid.test/" + i.objectKey })) }; }`,
      "@/lib/billing/server": `export async function createGenerationWithCredits(p) { globalThis.__create.charge = p;
        return globalThis.__create.chargeResult ?? { ok: true, transactionId: "t", balance: 10 }; }`,
      "@/lib/video-workflow/dispatch": `export async function dispatchVideoGenerationWorkflow(p) { globalThis.__create.dispatched = p;
        if (globalThis.__create.dispatchFails) throw new Error("workflow down"); return { provider: "cloudflare" }; }`,
      "@/lib/video-generations/persist": `export async function markGenerationFailed(id, message) { globalThis.__create.failed = { id, message }; }`,
      "@/lib/supabase/admin": `export function createAdminClient() { const q = { select() { return q; }, eq() { return q; },
        maybeSingle: async () => ({ data: globalThis.__create.parent ?? null, error: null }) }; return { from() { return q; } }; }`,
    };
    b.onResolve({ filter: /^@\/lib\/(video-workflow\/ai-modes|references\/validate|billing\/server|video-workflow\/dispatch|video-generations\/persist|supabase\/admin)$/ },
      (a) => ({ path: a.path, namespace: "mock" }));
    b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: mocks[a.path], loader: "js" }));
  },
};
const { createAiFilmGeneration } = await loadScriptModule("lib/ai-film/create.ts", [createMocks]);
const reset = (extra = {}) => { globalThis.__create = { flag: true, ...extra }; };
const request = (extra = {}) => ({ prompt: "10 skeletons walk toward the camera and scream", durationSeconds: 30, aspect: "9:16",
  quality: "high", sound: "dialogue", voiceStyle: "natural", references: [], videoStyle: null, captionStyleId: "off", captionSettings: null, ...extra });

test("create: charges 550 for 30s High and stores a v2 ai_film row with no voice or music", async () => {
  reset();
  const result = await createAiFilmGeneration(USER, request());
  assert.equal(result.ok, true);
  const { charge, dispatched } = globalThis.__create;
  assert.equal(charge.amount, 550);
  assert.equal(charge.rateVersion, "2026-11-02-ai");
  const g = charge.generation;
  assert.equal(g.generator_family, "ai_film");
  assert.equal(g.video_type, null);
  assert.equal(g.pipeline_version, 2);
  assert.equal(g.voice_id, null);
  assert.equal(g.music_track_id, null);
  assert.equal(g.transition_preset, "off");
  assert.equal(g.duration_seconds, 30);
  assert.equal(g.caption_style_id, "off");
  assert.deepEqual(g.ai_film_settings, { version: 1, quality: "high", sound: "dialogue", voiceStyle: "natural", references: [], seriesFromId: null, language: "en-US" });
  assert.equal(dispatched.generationMode, "ai_film");
  assert.equal(dispatched.generationId, charge.generationId);
  assert.deepEqual(dispatched.aiFilm, g.ai_film_settings);
  assert.equal(g.duration_mode, "fixed");
});

test("create: the dialogue language is stored in the settings and sent to the workflow; omitted = English", async () => {
  reset();
  assert.equal((await createAiFilmGeneration(USER, request({ language: "ta-IN" }))).ok, true);
  assert.equal(globalThis.__create.charge.generation.ai_film_settings.language, "ta-IN");
  assert.equal(globalThis.__create.dispatched.aiFilm.language, "ta-IN");
  assert.equal(globalThis.__create.charge.amount, 550, "language never changes the price");
  reset();
  assert.equal((await createAiFilmGeneration(USER, request({ language: null }))).ok, true);
  assert.equal(globalThis.__create.charge.generation.ai_film_settings.language, "en-US");
});

test("create: an Auto length film stores duration_mode 'auto' at the confirmed length; unknown modes stay fixed", async () => {
  reset();
  assert.equal((await createAiFilmGeneration(USER, request({ durationSeconds: 60, durationMode: "auto" }))).ok, true);
  assert.equal(globalThis.__create.charge.generation.duration_mode, "auto");
  assert.equal(globalThis.__create.charge.generation.duration_seconds, 60);
  assert.equal(globalThis.__create.charge.amount, 1100);
  reset();
  assert.equal((await createAiFilmGeneration(USER, request({ durationMode: "whatever" }))).ok, true);
  assert.equal(globalThis.__create.charge.generation.duration_mode, "fixed");
});

test("create: references are verified and stored with server-built URLs, roles and names", async () => {
  reset();
  const result = await createAiFilmGeneration(USER, request({ references: [ref(1, { role: "place", name: "Old library" }), ref(2)] }));
  assert.equal(result.ok, true);
  const refs = globalThis.__create.charge.generation.ai_film_settings.references;
  assert.deepEqual(refs.map((r) => [r.id, r.role, r.name]), [["ref-1", "place", "Old library"], ["ref-2", "character", ""]]);
  assert.ok(refs.every((r) => r.url.startsWith("https://cdn.creatvid.test/references/")), "browser URLs are never stored");
  assert.equal(globalThis.__create.validated.length, 2);
});

test("create: invalid requests never charge", async () => {
  const bad = [
    [{ flag: false }, request(), /isn't available/],
    [{}, request({ prompt: "short" }), /at least 8/],
    [{}, request({ durationSeconds: 45 }), /30, 60 or 90/],
    [{}, request({ aspect: "4:3" }), /aspect ratio/],
    [{}, request({ references: [ref(1), ref(2), ref(3), ref(4)] }), /up to 3/],
    [{}, request({ references: [{ objectKey: "../x", url: "https://a", role: "character", name: "" }] }), /couldn't be verified/],
    [{ imagesFail: true }, request({ references: [ref(1)] }), /missing or expired/],
    [{}, request({ videoStyle: "not-a-style" }), /visual style/],
    [{}, request({ seriesFromId: PARENT }), /can't be continued/],
    [{}, request({ language: "tlh" }), /supported dialogue language/],
    [{}, request({ language: "zz-ZZ" }), /supported dialogue language/],
  ];
  for (const [state, input, message] of bad) {
    reset(state);
    const result = await createAiFilmGeneration(USER, input);
    assert.equal(result.ok, false, String(message));
    assert.match(result.error, message);
    assert.equal(globalThis.__create.charge, undefined, `no charge for ${message}`);
  }
});

test("create: next episode links the parent; captions and Ultra change the price; unknown captions turn off", async () => {
  reset({ parent: { id: PARENT } });
  assert.equal((await createAiFilmGeneration(USER, request({ seriesFromId: PARENT, quality: "ultra_high", durationSeconds: 60,
    captionStyleId: "spotlight" }))).ok, true);
  const { charge } = globalThis.__create;
  assert.equal(charge.generation.ai_film_settings.seriesFromId, PARENT);
  assert.equal(charge.amount, 1900 + 35);
  assert.notEqual(charge.generation.caption_style_id, "off");
  reset();
  await createAiFilmGeneration(USER, request({ captionStyleId: "made-up" }));
  assert.equal(globalThis.__create.charge.generation.caption_style_id, "off");
  assert.equal(globalThis.__create.charge.amount, 550);
});

test("create: a dispatch failure marks the row failed (refund) and says so; a failed charge passes its reason", async () => {
  reset({ dispatchFails: true });
  const result = await createAiFilmGeneration(USER, request());
  assert.equal(result.ok, false);
  assert.match(result.error, /refunded/);
  assert.equal(globalThis.__create.failed.id, globalThis.__create.charge.generationId);
  reset({ chargeResult: { ok: false, error: "Not enough credits: you have 0.", balance: 0 } });
  assert.deepEqual(await createAiFilmGeneration(USER, request()), { ok: false, error: "Not enough credits: you have 0." });
  assert.equal(globalThis.__create.dispatched, undefined);
});

// ---------- prefill ----------
globalThis.__prefill = null;
const prefillMocks = {
  name: "prefill-mocks",
  setup(b) {
    b.onResolve({ filter: /^@\/lib\/supabase\/admin$/ }, () => ({ path: "admin", namespace: "mock" }));
    b.onLoad({ filter: /^admin$/, namespace: "mock" }, () => ({
      contents: `export function createAdminClient() { const q = { select() { return q; }, eq() { return q; },
        maybeSingle: async () => ({ data: globalThis.__prefill, error: null }) }; return { from() { return q; } }; }`,
      loader: "js",
    }));
  },
};
const { loadAiFilmPrefill } = await loadScriptModule("lib/ai-film/prefill.ts", [prefillMocks]);
const sourceRow = (status) => ({ id: PARENT, status, title: "T", prompt: "The original story", duration_seconds: 60, aspect: "16:9",
  video_style: "3d-animated", caption_style_id: "spotlight", caption_settings: null,
  ai_film_settings: { quality: "ultra_high", sound: "ambient", voiceStyle: "natural", language: "hi-IN", references: [ref(1, { url: "https://cdn/x.png" })] },
  ai_film_plan: { title: "Graveyard Shift" } });

test("prefill: episode needs a completed film and starts with an empty prompt; retry keeps everything", async () => {
  globalThis.__prefill = sourceRow("completed");
  const episode = await loadAiFilmPrefill(USER, PARENT, undefined);
  assert.equal(episode.mode, "episode");
  assert.equal(episode.prompt, "");
  assert.equal(episode.sourceTitle, "Graveyard Shift");
  assert.deepEqual([episode.durationSeconds, episode.aspect, episode.quality, episode.sound, episode.videoStyle], [60, "16:9", "ultra_high", "ambient", "3d-animated"]);
  assert.equal(episode.references.length, 1);
  assert.equal(episode.language, "hi-IN", "an episode keeps the series' language");
  globalThis.__prefill = { ...sourceRow("completed"), ai_film_settings: { quality: "high" } };
  assert.equal((await loadAiFilmPrefill(USER, PARENT, undefined)).language, "en-US", "films from before language support are English");
  globalThis.__prefill = sourceRow("failed");
  assert.equal(await loadAiFilmPrefill(USER, PARENT, "episode"), null);
  const retry = await loadAiFilmPrefill(USER, PARENT, "retry");
  assert.equal(retry.mode, "retry");
  assert.equal(retry.prompt, "The original story");
  assert.equal(await loadAiFilmPrefill(USER, "not-a-uuid", "retry"), null);
  globalThis.__prefill = null;
  assert.equal(await loadAiFilmPrefill(USER, PARENT, "retry"), null);
});

// ---------- markup ----------
const require = createRequire(import.meta.url);
const uiMocks = {
  "next/navigation": "export const useRouter = () => ({ push() {}, replace() {} }); export const usePathname = () => globalThis.__path ?? '/dashboard/create/ai-film';",
  "@/app/dashboard/create/ai-film/actions": "export async function requestAiFilmGeneration() { return { ok: true, generationId: 'g' }; }",
  "@/lib/analytics/track": "export function captureEvent() {}",
};
const bundled = await build({
  stdin: { contents: [
    "export { AiFilmForm } from './app/dashboard/components/ai-film/AiFilmForm';",
    "export { CreateVideoTabs } from './app/dashboard/components/CreateVideoTabs';",
    "export { AiModesProvider } from './app/dashboard/components/create/useAiModes';",
    "export { ModeGrid } from './app/dashboard/components/shared/ModeCard';",
    "export { stageLabelFor, PipelineSteps } from './app/dashboard/components/shared/PipelineSteps';",
  ].join("\n"), resolveDir: process.cwd(), loader: "ts" },
  bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic",
  external: ["react", "react-dom", "react/jsx-runtime"],
  plugins: [{ name: "ui-mocks", setup(b) {
    b.onResolve({ filter: /^(next\/navigation|@\/app\/dashboard\/create\/ai-film\/actions|@\/lib\/analytics\/track)$/ }, (a) => ({ path: a.path, namespace: "mock" }));
    b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: uiMocks[a.path], loader: "js" }));
  } }],
});
const ui = { exports: {} };
new Function("module", "exports", "require", bundled.outputFiles[0].text)(ui, ui.exports, require);
const { AiFilmForm, CreateVideoTabs, AiModesProvider, ModeGrid, stageLabelFor, PipelineSteps } = ui.exports;
const withFlag = (enabled, element) => renderToStaticMarkup(React.createElement(AiModesProvider, { enabled }, element));

test("tabs and home card: AI Film appears after Faceless only with the flag", () => {
  globalThis.__path = "/dashboard/create/faceless";
  const off = withFlag(false, React.createElement(CreateVideoTabs));
  assert.doesNotMatch(off, /AI Film/);
  const on = withFlag(true, React.createElement(CreateVideoTabs));
  const labels = [...on.matchAll(/href="\/dashboard\/create\/([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(labels.slice(0, 2), ["faceless", "ai-film"]);
  globalThis.__path = "/dashboard/create/ai-film";
  assert.match(withFlag(true, React.createElement(CreateVideoTabs)), /aria-current="page"[^>]*>AI Film/);
  assert.doesNotMatch(withFlag(false, React.createElement(ModeGrid)), /AI Film/);
  const grid = withFlag(true, React.createElement(ModeGrid));
  assert.match(grid, /AI Film/);
  assert.match(grid, />New</);
  assert.match(grid, /xl:grid-cols-6/, "AI Film + AI Clip make six cards");
});

test("stage labels: AI Film shows Plan → Frames → Shots → Final cut; narrated stays the same", () => {
  assert.equal(stageLabelFor("running", "scripting", "ai_film"), "Plan");
  assert.equal(stageLabelFor("running", "imaging", "ai_film"), "Frames");
  assert.equal(stageLabelFor("running", "videoing", "ai_film"), "Shots");
  assert.equal(stageLabelFor("running", "rendering", "ai_film"), "Final cut");
  assert.equal(stageLabelFor("running", "voicing", "faceless"), "Voice");
  assert.equal(stageLabelFor("running", "scripting"), "Script");
  const steps = renderToStaticMarkup(React.createElement(PipelineSteps, { status: "running", currentStep: "videoing", family: "ai_film" }));
  assert.match(steps, /Plan[\s\S]*Frames[\s\S]*Shots[\s\S]*Final cut[\s\S]*Ready/);
  assert.doesNotMatch(steps, /Voice|Script/);
});

test("form markup: sections, defaults, ideas, 550-credit estimate, and Generate waiting for a prompt", () => {
  const html = withFlag(true, React.createElement(AiFilmForm, { prefill: null }));
  for (const section of ["Your film", "References", "Sound", "Look", "Format", "Quality", "Captions"]) assert.match(html, new RegExp(`>${section}<`));
  for (const idea of ["Skeleton explainer", "Stickman chase", "Fruit drama", "Skeleton horde"]) assert.match(html, new RegExp(idea));
  assert.match(html, /Clear, steady voices/, "dialogue + natural voices by default");
  assert.match(html, /550 credits/);
  assert.match(html, /Describe your film to continue/);
  assert.match(html, /Generate film/);
  assert.match(html, /Only upload images you own/);
  // Same layout as the other create forms: Auto length first, a sample video on the right, no storyboard.
  assert.match(html, />Auto</);
  assert.match(html, /Auto length · 9:16/, "a new film starts on Auto length");
  assert.match(html, />Sample</);
  assert.match(html, /aria-label="AI Film example"/);
  assert.match(html, /sample-video\/ai-film\.mp4/);
  assert.doesNotMatch(html, /~\d+ shots|About \d+, ~|P-Video 2 Pro/, "no shot counts or storyboard in the length picker");
  assert.doesNotMatch(html, /Next episode of/);
  assert.match(html, /Dialogue language/);
  assert.match(html, /English \(US\)/, "English by default");
});

test("form markup: next-episode banner, prefilled references and settings, and the matching estimate", () => {
  const prefill = { mode: "episode", sourceId: PARENT, sourceTitle: "Graveyard Shift", prompt: "", durationSeconds: 60, aspect: "9:16",
    quality: "ultra_high", sound: "dialogue", voiceStyle: "expressive", videoStyle: "3d-animated", captionStyleId: "spotlight",
    captionSettings: null, language: "ta-IN", references: [{ id: "ref-1", role: "character", name: "Bones", objectKey: "k1", url: "https://cdn/1.png" }] };
  const html = withFlag(true, React.createElement(AiFilmForm, { prefill }));
  assert.match(html, /Next episode of/);
  assert.match(html, /Graveyard Shift/);
  assert.match(html, /Start fresh/);
  assert.match(html, />What happens next</);
  assert.doesNotMatch(html, /Skeleton explainer/, "no idea chips when continuing a story");
  assert.match(html, /value="Bones"/);
  assert.match(html, /Livelier, more emotional voices/);
  assert.match(html, /Tamil \(India\)/, "an episode keeps the series' language");
  assert.match(html, /60s · 9:16/, "a prefilled film keeps its length instead of Auto");
  assert.match(html, /1935 credits/);
  const retry = withFlag(true, React.createElement(AiFilmForm, { prefill: { ...prefill, mode: "retry", prompt: "Ten skeletons scream" } }));
  assert.match(retry, /Trying again/);
  assert.match(retry, />Ten skeletons scream</);
});

let failed = 0;
for (const { name, run } of cases) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}`);
    console.error(error);
  }
}
if (failed) {
  console.error(`${failed} AI Film UI test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} AI Film UI tests passed.`);

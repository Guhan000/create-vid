import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
const environment = { ...process.env },
  originalFetch = globalThis.fetch;
const { qaPolicy, reportStatus, enforceQualityReport } = await loadScriptModule(
  "lib/video-quality/gate-contract.ts",
);
const { parseScriptReview, SCRIPT_CHECKS } = await loadScriptModule(
  "lib/video-quality/script-review.ts",
);
const { preflightChecks } = await loadScriptModule(
  "lib/video-quality/preflight.ts",
);
const { validateQualityEnvironment } = await loadScriptModule(
  "lib/video-quality/rollout-config.ts",
);
const { alignNarrationSegments } = await loadScriptModule(
  "lib/remotion/narration-alignment.ts",
);
const { inspectRemoteMedia } = await loadScriptModule(
  "lib/video-quality/media-inspection.ts",
);
let row, writes, judgeCalls;
const plugin = {
  name: "qa-boundaries",
  setup(build) {
    build.onResolve({ filter: /supabase\/admin$/ }, () => ({
      path: "db",
      namespace: "qa-mock",
    }));
    build.onResolve({ filter: /^openai$/ }, () => ({
      path: "openai",
      namespace: "qa-mock",
    }));
    build.onLoad({ filter: /.*/, namespace: "qa-mock" }, ({ path }) => ({
      contents:
        path === "db"
          ? "export const createAdminClient = () => globalThis.__qa.db;"
          : "export default class OpenAI { chat = { completions: { create: (...args) => globalThis.__qa.judge(...args) } }; }",
    }));
  },
};
const {
  reviewScriptBeforeSynthesis,
  reviewBeforeRender,
  reviewBeforeComplete,
} = await loadScriptModule("lib/video-quality/gates.ts", [plugin]);
const script = {
  title: "Story",
  fullVoiceoverScript: "Hello there.",
  scenes: [{ index: 1, voiceover: "Hello there.", imagePrompt: "A landscape" }],
};
const transcript = {
  text: "Hello there.",
  languageCode: "eng",
  audioDurationSecs: 4,
  words: [
    { text: "Hello", type: "word", start: 0.2, end: 1 },
    { text: "there", type: "word", start: 1, end: 3.5 },
  ],
};
const props = {
  fps: 30,
  durationInFrames: 120,
  voiceAudioUrl: "https://media.example/voice.mp3",
  scenes: [
    {
      index: 1,
      sourceType: "image",
      imageUrl: "https://media.example/image.jpg",
      startFrame: 0,
      endFrame: 120,
    },
  ],
  backgroundMusic: null,
};
const cases = [],
  test = (name, run) => cases.push({ name, run });
test("QA policies reject typos and unknown coverage never becomes passed", () => {
  assert.equal(qaPolicy("script").mode, "off");
  process.env.VIDEO_QA_SCRIPT_MODE = "typo";
  assert.throws(() => qaPolicy("script"));
  assert.equal(reportStatus([]), "needs_review");
  assert.throws(
    () =>
      enforceQualityReport({
        mode: "enforce",
        requireComplete: true,
        status: "needs_review",
        checks: [{ id: "facts", status: "unverified" }],
      }),
    /Video quality rejected/,
  );
  assert.doesNotThrow(() =>
    enforceQualityReport({ mode: "shadow", status: "failed" }),
  );
});
test("semantic contract requires unique coverage and refuses model-only fact approval", () => {
  const checks = SCRIPT_CHECKS.map((id) => ({
    id,
    status: "passed",
    detail: "Reviewed",
  }));
  assert.equal(
    parseScriptReview({ checks }).find((c) => c.id === "facts").status,
    "unverified",
  );
  assert.throws(() => parseScriptReview({ checks: checks.slice(1) }));
  checks[0] = checks[1];
  assert.throws(() => parseScriptReview({ checks }));
});
test("disabled gates perform no database, paid review or network calls", async () => {
  globalThis.__qa.db = {
    from() {
      throw new Error("unexpected DB");
    },
  };
  await reviewScriptBeforeSynthesis("id", script);
  await reviewBeforeRender("legacy.mp4", props);
  await reviewBeforeComplete("id", {});
  assert.equal(judgeCalls, 0);
});
test("shadow persists evidence and matching-input retries reuse the review", async () => {
  process.env.VIDEO_QA_SCRIPT_MODE = "shadow";
  await reviewScriptBeforeSynthesis("id", script);
  assert.equal(row.script_quality_report.status, "needs_review");
  assert.equal(judgeCalls, 1);
  await reviewScriptBeforeSynthesis("id", script);
  assert.equal(judgeCalls, 1);
  await reviewScriptBeforeSynthesis("id", { ...script, title: "Changed" });
  assert.equal(judgeCalls, 2);
});
test("enforced rejection is saved before throwing and invalid output cannot publish", async () => {
  process.env.VIDEO_QA_SCRIPT_MODE = "enforce";
  globalThis.__qa.judge = async () => {
    throw new Error("refusal");
  };
  await assert.rejects(
    reviewScriptBeforeSynthesis("id", script),
    (error) => /Video quality rejected/.test(error.message) && error.stepErrorKind === "retriable",
  );
  assert.equal(row.script_quality_report.status, "failed");
  // An outage-only rejection is not served from cache: the retry reviews again.
  let outageCalls = 0;
  globalThis.__qa.judge = async () => {
    outageCalls++;
    throw new Error("refusal");
  };
  await assert.rejects(reviewScriptBeforeSynthesis("id", script), /Video quality rejected/);
  assert.equal(outageCalls, 1);
  process.env.VIDEO_QA_FINAL_MODE = "enforce";
  await assert.rejects(
    reviewBeforeComplete("id", {
      outputUrl: "http://bad",
      outputSizeInBytes: 0,
    }),
    /Video quality rejected/,
  );
  assert.equal(row.final_quality_report.status, "failed");
});
test("quality report writes fail closed and other generator families stay unchanged", async () => {
  process.env.VIDEO_QA_SCRIPT_MODE = "shadow";
  row.generator_family = "gameplay";
  await reviewScriptBeforeSynthesis("id", script);
  assert.equal(writes.length, 0);
  row.generator_family = "faceless";
  globalThis.__qa.writeError = true;
  await assert.rejects(
    reviewScriptBeforeSynthesis("id", script),
    /persist quality/,
  );
});
test("preflight catches missing assets, language/caption mismatch and duplicate stock", () => {
  const good = preflightChecks(row, props);
  assert.equal(
    good.find((c) => c.id === "caption_narration_match").status,
    "passed",
  );
  assert.equal(
    good.find((c) => c.id === "pronunciation_acoustic_identity").status,
    "unverified",
  );
  row.transcript.languageCode = "ta";
  row.transcript.words[0].text = "Other";
  row.scenes.push({ ...row.scenes[0], index: 2 });
  row.scenes.forEach(
    (s) =>
      (s.video = {
        provider: "pexels",
        sourceId: "same",
        url: "https://media.example/video.mp4",
      }),
  );
  const bad = preflightChecks(row, props);
  for (const id of [
    "assets_present",
    "transcript_language",
    "caption_narration_match",
    "duplicate_stock",
  ])
    assert.equal(bad.find((c) => c.id === id).status, "failed");
});
test("exact alignment has independent explicit estimated rollback", () => {
  process.env.VIDEO_EXACT_ALIGNMENT_ENABLED = "false";
  const result = alignNarrationSegments(
    [{ index: 1, text: "Hello there." }],
    transcript,
  );
  assert.equal(result.method, "estimated");
  assert.equal(result.reason, "disabled");
});
test("native preflight saves visual evidence and invalidates it for regenerated assets", async () => {
  process.env.VIDEO_QA_PRE_RENDER_MODE = "shadow";
  process.env.VIDEO_QA_MEDIA_INSPECTION_ENABLED = "true";
  process.env.VIDEO_VISUAL_QA_ENABLED = "true";
  process.env.AUDIO_MASTERING_URL = "https://master.example";
  process.env.AUDIO_MASTERING_TOKEN = "x".repeat(32);
  row.scenes[0].image.predictionId = "first";
  const saved = [],
    originalFrom = globalThis.__qa.db.from;
  globalThis.__qa.db.from = (table) =>
    table === "video_asset_reviews"
      ? {
          select() {
            return this;
          },
          eq: async () => ({ data: saved, error: null }),
          upsert: async (value) => {
            saved.push(value);
            return { error: null };
          },
        }
      : originalFrom(table);
  globalThis.fetch = async (_url, options) => {
    const { kind } = JSON.parse(options.body);
    return Response.json(
      kind === "audio"
        ? {
            version: 1,
            duration: 4,
            width: null,
            height: null,
            hasAudio: true,
            frames: [],
            audio: {
              integratedLufs: -16,
              truePeakDbtp: -2,
              longestSilenceSeconds: 0,
            },
          }
        : {
            version: 1,
            duration: 1,
            width: 1080,
            height: 1920,
            hasAudio: false,
            frames: ["data:image/jpeg;base64,YQ=="],
            audio: null,
          },
    );
  };
  globalThis.__qa.judge = async () => {
    judgeCalls++;
    return {
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              scores: Object.fromEntries(
                [
                  "identity",
                  "anatomy",
                  "artifacts",
                  "composition",
                  "relevance",
                  "temporalConsistency",
                ].map((key) => [key, 5]),
              ),
              reasons: [],
              focalPoint: { x: 0.5, y: 0.5 },
            }),
          },
        },
      ],
    };
  };
  const outName = "11111111-1111-1111-1111-111111111111.mp4";
  await reviewBeforeRender(outName, props);
  for (const id of [
    "waveform_clipping",
    "waveform_silence",
    "resolution_1",
    "visual_1",
  ])
    assert.equal(
      row.pre_render_quality_report.checks.find((c) => c.id === id).status,
      "passed",
    );
  assert.equal(saved.length, 1);
  row.pre_render_quality_report = null;
  await reviewBeforeRender(outName, props);
  assert.equal(judgeCalls, 1);
  row.pre_render_quality_report = null;
  row.scenes[0].image.predictionId = "regenerated";
  await reviewBeforeRender(outName, props);
  assert.equal(judgeCalls, 2);
});
test("inspection client accepts bounded native evidence and rejects malformed output", async () => {
  process.env.AUDIO_MASTERING_URL = "https://master.example";
  process.env.AUDIO_MASTERING_TOKEN = "x".repeat(32);
  globalThis.fetch = async () =>
    Response.json({
      version: 1,
      duration: 4,
      width: null,
      height: null,
      frames: [],
      hasAudio: true,
      audio: {
        integratedLufs: -16,
        truePeakDbtp: -2,
        longestSilenceSeconds: 0,
      },
    });
  assert.equal(
    (await inspectRemoteMedia("https://media.example/audio.mp3", "audio")).audio
      .truePeakDbtp,
    -2,
  );
  globalThis.fetch = async () =>
    Response.json({ version: 1, duration: 4, frames: [], hasAudio: true });
  await assert.rejects(
    inspectRemoteMedia("https://media.example/audio.mp3", "audio"),
  );
});
test("environment checks cover dependencies without revealing secrets", () => {
  assert.equal(validateQualityEnvironment({}).valid, true);
  const result = validateQualityEnvironment({
    VIDEO_SHOT_EDITING_ENABLED: "true",
    VIDEO_AUDIO_MASTERING_ENABLED: "true",
    AUDIO_MASTERING_TOKEN: "PRIVATE",
  });
  assert.equal(result.valid, false);
  assert.ok(!JSON.stringify(result).includes("PRIVATE"));
});
test("migration preserves legacy rows and rejects incomplete reports", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create table video_generations(id int); insert into video_generations values(1)",
    );
    await db.exec(
      await readFile(
        "supabase/migrations/20261018100000_add_pipeline_quality_reports.sql",
        "utf8",
      ),
    );
    assert.equal(
      (await db.query("select script_quality_report from video_generations"))
        .rows[0].script_quality_report,
      null,
    );
    await assert.rejects(
      db.exec(
        `update video_generations set script_quality_report = '{"version":1,"stage":"script","checks":[]}'`,
      ),
    );
    await db.exec(
      `update video_generations set script_quality_report = '{"version":1,"stage":"script","checks":[],"status":"needs_review"}'`,
    );
  } finally {
    await db.close();
  }
});
try {
  for (const { name, run } of cases) {
    process.env = { ...environment };
    for (const key of Object.keys(process.env))
      if (
        key.startsWith("VIDEO_QA_") ||
        key === "VIDEO_EXACT_ALIGNMENT_ENABLED"
      )
        delete process.env[key];
    row = {
      generator_family: "faceless",
      narration_locale: "en-US",
      duration_seconds: 30,
      scenes: [
        { ...script.scenes[0], image: { url: props.scenes[0].imageUrl } },
      ],
      full_voiceover_script: script.fullVoiceoverScript,
      transcript: structuredClone(transcript),
      voice_id: "selected",
      voice_audio_url: props.voiceAudioUrl,
    };
    writes = [];
    judgeCalls = 0;
    const query = {
      select() {
        return this;
      },
      eq() {
        return this;
      },
      single: async () => ({ data: row, error: null }),
      update(value) {
        writes.push(value);
        Object.assign(row, value);
        return {
          eq: async () => ({
            error: globalThis.__qa.writeError ? { message: "offline" } : null,
          }),
        };
      },
    };
    globalThis.__qa = {
      db: { from: () => query },
      judge: async () => {
        judgeCalls++;
        return {
          choices: [
            {
              finish_reason: "stop",
              message: {
                content: JSON.stringify({
                  checks: SCRIPT_CHECKS.map((id) => ({
                    id,
                    status: "passed",
                    detail: "Reviewed",
                  })),
                }),
              },
            },
          ],
          usage: {},
        };
      },
    };
    globalThis.fetch = async () => {
      throw new Error("Unexpected network");
    };
    await run();
    console.log(`PASS ${name}`);
  }
  console.log(`Passed ${cases.length} phase-8 tests (no paid calls).`);
} finally {
  process.env = environment;
  globalThis.fetch = originalFetch;
  delete globalThis.__qa;
}

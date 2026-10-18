import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const environment = { ...process.env },
  originalFetch = globalThis.fetch;
const { masterFile, parseLoudness } = await loadScriptModule(
  "services/audio-mastering/process.ts",
);
const { inspectMedia } = await loadScriptModule(
  "services/audio-mastering/inspect.ts",
);
const { authorize, approvedSource } = await loadScriptModule(
  "services/audio-mastering/server.ts",
);
const { validateMasteringReport, MASTERING_TARGETS } = await loadScriptModule(
  "lib/audio-mastering/contract.ts",
);
const { masterAudioBuffer, masterRenderedVideo, assertMasteringReady } =
  await loadScriptModule("lib/audio-mastering/client.ts");
const { assessAudioBenchmarks } = await loadScriptModule(
  "lib/audio-mastering/release-gate.ts",
);
const { parseDirections, composeDirectedText } = await loadScriptModule(
  "lib/elevenlabs/story-director.ts",
);
const { timedSpeechModel } = await loadScriptModule(
  "lib/elevenlabs/model-routing.ts",
);
const { parseMusicPalette, buildMusicCompositionPlan } = await loadScriptModule(
  "lib/music/composition-plan.ts",
);
const { MUSIC_LIBRARY } = await loadScriptModule("lib/music/catalog.ts");
const cases = [],
  test = (name, run) => cases.push({ name, run });
const measurement = {
  integratedLufs: -16,
  truePeakDbtp: -2,
  loudnessRangeLu: 3,
};
const report = (kind) => ({
  version: 1,
  kind,
  targetLufs: MASTERING_TARGETS[kind],
  ceilingDbtp: -1,
  before: measurement,
  after: { ...measurement, integratedLufs: MASTERING_TARGETS[kind] },
});

test("rich beat controls validate exact emphasis and render performance without changing narrator", () => {
  const segments = [{ index: 1, text: "Listen to this story." }];
  const raw = {
    directions: [
      {
        index: 1,
        tone: "warm",
        pauseAfter: "none",
        energy: "low",
        pace: "slow",
        emphasis: ["this story"],
        stability: 0.5,
        expression: 0.2,
      },
    ],
  };
  const directions = parseDirections(raw, segments, true);
  assert.match(
    composeDirectedText(segments, directions),
    /\[slowly\].*\[calm\].*THIS STORY/,
  );
  raw.directions[0].emphasis = ["invented words"];
  assert.throws(() => parseDirections(raw, segments, true), /controls/);
  raw.directions[0].emphasis = [];
  raw.directions[0].stability = 0.3;
  assert.throws(() => parseDirections(raw, segments, true), /controls/);
});
test("timed routing keeps Turbo default and makes Flash explicit", () => {
  delete process.env.ELEVENLABS_TIMED_MODEL;
  assert.equal(timedSpeechModel(), "eleven_turbo_v2_5");
  process.env.ELEVENLABS_TIMED_MODEL = "eleven_flash_v2_5";
  assert.equal(timedSpeechModel(), "eleven_flash_v2_5");
  process.env.ELEVENLABS_TIMED_MODEL = "unknown";
  assert.throws(timedSpeechModel);
});
test("complete palette validates ranges and forwards narrative/energy dimensions", () => {
  const palette = parseMusicPalette({
    mood: "hopeful",
    energy: "low",
    bpmRange: [80, 90],
    bpm: 85,
    narrativeUseCase: "history",
    presentation: "cinematic",
  });
  const plan = buildMusicCompositionPlan({
    track: MUSIC_LIBRARY[0],
    durationSeconds: 30,
    palette,
  });
  assert.ok(plan.chunks[0].positive_styles.includes("low energy"));
  assert.throws(() => parseMusicPalette({ bpmRange: [90, 80] }));
  assert.throws(() => parseMusicPalette({ bpm: 120, bpmRange: [80, 90] }));
});
test("service auth is exact and source URLs cannot redirect to arbitrary hosts", () => {
  const token = "x".repeat(32);
  assert.ok(authorize(`Bearer ${token}`, token));
  assert.equal(authorize(`Bearer ${token}x`, token), false);
  assert.equal(authorize(undefined, token), false);
  assert.equal(
    approvedSource("https://storage.example/video.mp4", ["storage.example"])
      .hostname,
    "storage.example",
  );
  for (const url of [
    "http://storage.example/video.mp4",
    "https://storage.example.evil/video.mp4",
    "https://user:pass@storage.example/a",
    "https://127.0.0.1/a",
    "file:///etc/passwd",
  ])
    assert.throws(() => approvedSource(url, ["storage.example", "127.0.0.1"]));
});
test("measurement parser rejects silent and missing analyses", () => {
  assert.throws(() => parseLoudness("no analysis"));
  assert.throws(() =>
    parseLoudness(
      JSON.stringify({
        input_i: "-inf",
        input_tp: "-inf",
        input_lra: 0,
        input_thresh: -70,
        target_offset: "inf",
      }),
    ),
  );
  assert.throws(() =>
    validateMasteringReport(
      { ...report("voice"), after: { ...measurement, truePeakDbtp: 0 } },
      "voice",
    ),
  );
});
test("disabled mastering never calls a network service", async () => {
  delete process.env.VIDEO_AUDIO_MASTERING_ENABLED;
  const input = Buffer.from([1, 2]);
  globalThis.fetch = async () => {
    throw new Error("Must not fetch");
  };
  assert.equal((await masterAudioBuffer(input, "voice")).buffer, input);
  assert.equal(
    await masterRenderedVideo("https://source.example/video.mp4"),
    null,
  );
});
test("enabled adapters validate reports and destination before publishing", async () => {
  process.env.VIDEO_AUDIO_MASTERING_ENABLED = "true";
  process.env.AUDIO_MASTERING_URL = "https://master.example";
  process.env.AUDIO_MASTERING_TOKEN = "x".repeat(32);
  process.env.R2_PUBLIC_BASE_URL = "https://storage.example";
  process.env.R2_BUCKET_NAME = "bucket";
  globalThis.fetch = async () =>
    new Response(new Uint8Array([1, 2]), {
      headers: {
        "content-type": "audio/mpeg",
        "x-mastering-report": JSON.stringify(report("voice")),
      },
    });
  assert.equal(
    (await masterAudioBuffer(Buffer.from([1]), "voice")).report.after
      .integratedLufs,
    -16,
  );
  const outKey = `audio-mastering/${"a".repeat(64)}/master.mp4`;
  const video = {
    mastering: report("video"),
    outKey,
    outputUrl: `https://storage.example/${outKey}`,
    bucketName: "bucket",
    outputSizeInBytes: 123,
  };
  globalThis.fetch = async () => Response.json(video);
  assert.equal(
    (await masterRenderedVideo("https://source.example/video.mp4")).outputUrl,
    video.outputUrl,
  );
  globalThis.fetch = async () =>
    Response.json({ ...video, outputUrl: "https://evil.example/video.mp4" });
  await assert.rejects(masterRenderedVideo("https://source.example/video.mp4"));
  globalThis.fetch = async () => new Response(null, { status: 503 });
  await assert.rejects(assertMasteringReady(), /not ready/);
});
test("review gate rejects missing native evidence, costs, clipping and mismatched inputs", () => {
  assert.equal(assessAudioBenchmarks([], ["en-US"]).ready, false);
  assert.equal(assessAudioBenchmarks([null], ["en-US"]).ready, false);
  const records = ["narration", "timed", "music"].flatMap((kind) =>
    [1, 2, 3].flatMap((id) =>
      ["control", "candidate"].map((variant) => ({
        caseId: `${kind}-${id}`,
        locale: "en-US",
        kind,
        variant,
        modelId: variant,
        scriptHash: String(id),
        voiceId: "same",
        success: true,
        costUsd: 0.1,
        latencyMs: 1000,
        reviewer: "native-reviewer",
        nativeReviewed: true,
        scores: Object.fromEntries(
          [
            "pronunciation",
            "accent",
            "naturalness",
            "captions",
            "timing",
            "intelligibility",
          ].map((key) => [key, 4]),
        ),
        integratedLufs: -14,
        truePeakDbtp: -1.5,
      })),
    ),
  );
  assert.equal(assessAudioBenchmarks(records, ["en-US"]).ready, true);
  records[1].nativeReviewed = false;
  assert.equal(assessAudioBenchmarks(records, ["en-US"]).ready, false);
  records[1].nativeReviewed = true;
  records[1].nativeReviewed = "yes";
  assert.equal(assessAudioBenchmarks(records, ["en-US"]).ready, false);
  records[1].nativeReviewed = true;
  records[1].truePeakDbtp = 0;
  assert.equal(assessAudioBenchmarks(records, ["en-US"]).ready, false);
  records[1].truePeakDbtp = -1.5;
  records[1].scriptHash = "different";
  assert.equal(assessAudioBenchmarks(records, ["en-US"]).ready, false);
  records[1].scriptHash = records[0].scriptHash;
  records[1].costUsd = null;
  assert.equal(assessAudioBenchmarks(records, ["en-US"]).ready, false);
});
test("mastering schema preserves old rows and rejects wrong media kinds", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create table video_generations(id integer); insert into video_generations values (1);",
    );
    await db.exec(
      await readFile(
        "supabase/migrations/20261017100000_add_measured_audio_mastering.sql",
        "utf8",
      ),
    );
    const { rows } = await db.query("select * from video_generations");
    assert.equal(rows[0].audio_mastering, null);
    await assert.rejects(
      db.exec(
        `update video_generations set audio_mastering = '{"version":1,"kind":"voice","after":{}}'`,
      ),
    );
  } finally {
    await db.close();
  }
});
test("real FFmpeg normalizes encoded voice/music and rejects silence", async () => {
  const directory = await mkdtemp(join(tmpdir(), "creatvid-master-test-"));
  process.env.AUDIO_MASTERING_FFMPEG =
    environment.AUDIO_MASTERING_FFMPEG ??
    resolve("node_modules/@remotion/compositor-linux-x64-gnu/ffmpeg");
  try {
    const rate = 44100,
      samples = rate * 6,
      bytes = samples * 2,
      wav = Buffer.alloc(44 + bytes);
    wav.write("RIFF");
    wav.writeUInt32LE(36 + bytes, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(rate, 24);
    wav.writeUInt32LE(rate * 2, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(bytes, 40);
    for (let i = 0; i < samples; i++)
      wav.writeInt16LE(
        Math.round(2500 * Math.sin((2 * Math.PI * 440 * i) / rate)),
        44 + i * 2,
      );
    const input = join(directory, "input.wav");
    await writeFile(input, wav);
    for (const kind of ["voice", "music"]) {
      const actual = await masterFile(
        input,
        join(directory, `${kind}.mp3`),
        kind,
      );
      assert.ok(
        Math.abs(actual.after.integratedLufs - MASTERING_TARGETS[kind]) <= 1,
      );
      assert.ok(actual.after.truePeakDbtp <= -1);
    }
    process.env.AUDIO_MASTERING_FFPROBE =
      environment.AUDIO_MASTERING_FFPROBE ??
      resolve("node_modules/@remotion/compositor-linux-x64-gnu/ffprobe");
    wav.fill(0, 44 + rate * 2, 44 + rate * 5 * 2);
    await writeFile(input, wav);
    const inspected = await inspectMedia(input, directory, "audio");
    assert.equal(inspected.hasAudio, true);
    assert.ok(inspected.audio.longestSilenceSeconds >= 3.99);
    assert.ok(Number.isFinite(inspected.audio.truePeakDbtp));
    wav.fill(0, 44);
    await writeFile(input, wav);
    await assert.rejects(
      masterFile(input, join(directory, "silent.mp3"), "voice"),
      /silent|invalid/,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
try {
  for (const { name, run } of cases) {
    process.env = { ...environment };
    delete process.env.VIDEO_AUDIO_MASTERING_ENABLED;
    await run();
    console.log(`PASS ${name}`);
  }
  console.log(`Passed ${cases.length} mastering/control tests.`);
} finally {
  process.env = environment;
  globalThis.fetch = originalFetch;
}

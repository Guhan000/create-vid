import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const environment = { ...process.env };
const originalFetch = globalThis.fetch;
const plugin = {
  name: "audio-boundaries",
  setup(build) {
    build.onResolve(
      {
        filter:
          /^(@elevenlabs\/elevenlabs-js|openai|@\/lib\/supabase\/admin|@\/lib\/r2\/upload-public-mp3)$/,
      },
      (args) => ({ path: args.path, namespace: "audio-mock" }),
    );
    build.onLoad({ filter: /.*/, namespace: "audio-mock" }, (args) => ({
      contents: args.path.includes("upload-public-mp3")
        ? "export const uploadPublicMp3 = async () => 'https://audio.example/music.mp3';"
        : args.path === "openai"
          ? "export default class OpenAI { chat = { completions: { create: (...args) => globalThis.__audio.direct(...args) } }; }"
          : args.path.includes("supabase")
            ? "export const createAdminClient = () => globalThis.__audio.db;"
            : "export class ElevenLabsClient { voices = { search: (...args) => globalThis.__audio.search(...args), getAll: () => globalThis.__audio.all() }; textToSpeech = { convert: (...args) => globalThis.__audio.speech(...args) }; music = { compose: (...args) => globalThis.__audio.music(...args) }; }",
    }));
  },
};
const { listElevenLabsVoices } = await loadScriptModule(
  "lib/elevenlabs/voices.ts",
  [plugin],
);
const { synthesizeExpressiveStoryToMp3, synthesizeSpeechToTargetDurationMp3 } =
  await loadScriptModule("lib/elevenlabs/synthesize.ts", [plugin]);
const { composeBackgroundMusicToMp3 } = await loadScriptModule(
  "lib/elevenlabs/music.ts",
  [plugin],
);
const { generateAndPersistBackgroundMusic } = await loadScriptModule(
  "lib/music/persist-background-music.ts",
  [plugin],
);
const { voicePreviewSample } = await loadScriptModule(
  "lib/elevenlabs/voice-preview-text.ts",
);
const { buildMusicCompositionPlan, parseMusicPalette } = await loadScriptModule(
  "lib/music/composition-plan.ts",
);
const { buildMusicEnvelope, musicGainAtFrame } = await loadScriptModule(
  "lib/music/ducking.ts",
);
const { chunkTranscriptWords } = await loadScriptModule(
  "lib/captions/chunk-words.ts",
);
const { reconcileCaptionWords } = await loadScriptModule(
  "lib/captions/reconcile.ts",
);
const { captionIsRtl, captionLanguage, captionPreviewSample } = await loadScriptModule(
  "lib/captions/locale.ts",
);
const { readableStreamToBuffer } = await loadScriptModule(
  "lib/elevenlabs/stream-to-buffer.ts",
);
const { MUSIC_LIBRARY, normalizeMusicSettings } = await loadScriptModule("lib/music/catalog.ts");
const { narrationModel, previewModel } = await loadScriptModule(
  "lib/elevenlabs/model-routing.ts",
);
const { pronunciationDictionaries } = await loadScriptModule(
  "lib/elevenlabs/pronunciation.ts",
);
const cases = [];
const test = (name, run) => cases.push({ name, run });
const stream = (data = [1, 2, 3]) =>
  new ReadableStream({
    start(c) {
      c.enqueue(new Uint8Array(data));
      c.close();
    },
  });
let calls, context;
const speechParams = {
  text: "Hello there.",
  storySegments: [{ index: 1, text: "Hello there." }],
  elevenLabsVoiceId: "same-speaker",
  generationId: "generation",
};
const word = (text, start, end) => ({ text, start, end, type: "word" });

test("catalog pages all account voices without a category gate, then caches", async () => {
  globalThis.__audio.search = async (params) => {
    calls.push(params);
    return {
      voices: [
        {
          voiceId: params.nextPageToken ? "second" : "first",
          name: params.nextPageToken ? "Second" : "First",
        },
      ],
      hasMore: !params.nextPageToken,
      nextPageToken: "next",
    };
  };
  const result = await listElevenLabsVoices({});
  assert.equal(calls.length, 2);
  assert.equal(calls[0].voiceType, undefined);
  assert.equal(result.length, 2);
  await listElevenLabsVoices({});
  assert.equal(calls.length, 2);
  result[0].name = "mutated";
  assert.notEqual((await listElevenLabsVoices({}))[0].name, "mutated");
});
test("catalog matches verified locale/model and never treats missing labels as matching", async () => {
  globalThis.__audio.search = async () => ({
    hasMore: false,
    voices: [
      { voiceId: "empty", name: "A", labels: {} },
      {
        voiceId: "native",
        name: "B",
        labels: { gender: "female" },
        verifiedLanguages: [
          {
            language: "ta",
            locale: "ta-IN",
            modelId: "eleven_v4",
            accent: "Tamil",
          },
        ],
      },
    ],
  });
  assert.deepEqual(
    (
      await listElevenLabsVoices({
        locale: "ta-IN",
        modelId: "eleven_v4",
        accent: "Tamil",
      })
    ).map((v) => v.voiceId),
    ["native"],
  );
  assert.equal((await listElevenLabsVoices({ gender: "male" })).length, 0);
});
test("language preference ranks native voices without hiding multilingual voices", async () => {
  globalThis.__audio.search = async () => ({
    hasMore: false,
    voices: [
      { voiceId: "unlabelled", name: "A", labels: {} },
      { voiceId: "native", name: "Z", labels: { language: "ta" }, verifiedLanguages: [{ language: "ta", modelId: "eleven_v3" }] },
    ],
  });
  const voices = await listElevenLabsVoices({ preferredLanguage: "ta", preferredModelId: "eleven_v3" });
  assert.deepEqual(voices.map((voice) => voice.voiceId), ["native", "unlabelled"]);
});
test("catalog rejects looping pagination instead of serving an incomplete catalog", async () => {
  globalThis.__audio.search = async () => ({
    voices: [],
    hasMore: true,
    nextPageToken: "repeated",
  });
  await assert.rejects(listElevenLabsVoices({}), /pagination/);
});
test("preview samples use selected language and reject unsupported locales", () => {
  for (const locale of [
    "en-US",
    "ta-IN",
    "hi-IN",
    "ja-JP",
    "zh-CN",
    "ar-SA",
    "he-IL",
    "es",
    "fr",
  ]) {
    assert.ok(voicePreviewSample(locale).text.length > 15);
  }
  assert.throws(() => voicePreviewSample("xx"));
});
test("model routes preserve defaults and reject typos", () => {
  assert.equal(narrationModel(), "eleven_v3");
  assert.equal(previewModel(), "eleven_turbo_v2_5");
  assert.equal(previewModel("he"), "eleven_v3");
  process.env.ELEVENLABS_NARRATION_MODEL = "typo";
  assert.throws(narrationModel, /Unsupported/);
});
test("versioned pronunciation dictionaries are bounded and language-scoped", () => {
  process.env.ELEVENLABS_PRONUNCIATION_DICTIONARIES_JSON = JSON.stringify({
    ta: [{ pronunciationDictionaryId: "dict", versionId: "version" }],
  });
  assert.equal(pronunciationDictionaries("ta-IN")[0].versionId, "version");
  assert.deepEqual(pronunciationDictionaries("en-US"), []);
  process.env.ELEVENLABS_PRONUNCIATION_DICTIONARIES_JSON = JSON.stringify({
    ta: [{ pronunciationDictionaryId: "dict" }],
  });
  assert.throws(() => pronunciationDictionaries("ta-IN"));
});
test("unsupported fallback languages fail without silently switching voice or language", async () => {
  context.narration_locale = "he-IL";
  process.env.VIDEO_STORY_VOICE_ENABLED = "true";
  globalThis.__audio.speech = async () => {
    calls.push(1);
    throw new Error("provider unavailable");
  };
  await assert.rejects(
    synthesizeExpressiveStoryToMp3(speechParams),
    /provider unavailable/,
  );
  assert.equal(calls.length, 1);
});
test("disabled story flag preserves v3 and avoids context reads", async () => {
  context = null;
  const result = await synthesizeExpressiveStoryToMp3(speechParams);
  assert.equal(result.modelId, "eleven_v3");
  assert.equal(result.direction, undefined);
  assert.equal(calls[0].id, "same-speaker");
});
test("story route sends locale, preserves identity and records actual fallback", async () => {
  process.env.VIDEO_STORY_VOICE_ENABLED = "true";
  process.env.ELEVENLABS_NARRATION_MODEL = "eleven_v4";
  globalThis.__audio.speech = async (id, params) => {
    calls.push({ id, ...params });
    if (params.modelId === "eleven_v4") throw new Error("unavailable");
    return stream();
  };
  const result = await synthesizeExpressiveStoryToMp3(speechParams);
  assert.equal(result.modelId, "eleven_v3");
  assert.equal(result.direction.fallback, true);
  assert.deepEqual(
    calls.map((c) => c.id),
    ["same-speaker", "same-speaker"],
  );
  assert.ok(calls.every((c) => c.languageCode === "ta"));
  assert.equal(calls[1].text, speechParams.text);
});
test("multilingual-v2 gets clean narration without performance tags", async () => {
  process.env.VIDEO_STORY_VOICE_ENABLED = "true";
  process.env.ELEVENLABS_NARRATION_MODEL = "eleven_multilingual_v2";
  globalThis.__audio.direct = async () => {
    throw new Error("must not direct");
  };
  await synthesizeExpressiveStoryToMp3(speechParams);
  assert.equal(calls[0].text, speechParams.text);
  assert.equal(calls.length, 1);
});
test("story performance records validated beat controls and avoids unsupported global speed/style", async () => {
  process.env.VIDEO_STORY_VOICE_ENABLED = "true";
  const result = await synthesizeExpressiveStoryToMp3(speechParams);
  assert.equal(result.direction.beats[0].pace, "slow");
  assert.equal(result.direction.beats[0].stability, 0.5);
  assert.match(calls[0].text, /\[slowly\]/);
  assert.equal(calls[0].voiceSettings.speed, undefined);
  assert.equal(calls[0].voiceSettings.style, undefined);
});
test("timed Flash selection is used for both bounded timing attempts and returned provenance", async () => {
  process.env.ELEVENLABS_TIMED_MODEL = "eleven_flash_v2_5";
  globalThis.__audio.speech = async (id, params) => {
    calls.push({ id, ...params });
    return stream(new Uint8Array(320000));
  };
  const result = await synthesizeSpeechToTargetDurationMp3({
    text: "A short story",
    elevenLabsVoiceId: "same-speaker",
    targetDurationSeconds: 10,
  });
  assert.equal(result.modelId, "eleven_flash_v2_5");
  assert.equal(calls.length, 2);
  assert.ok(
    calls.every(
      (call) =>
        call.modelId === "eleven_flash_v2_5" && call.id === "same-speaker",
    ),
  );
});
test("non-English presenter on a Turbo language uses speed control and keeps its delivery style", async () => {
  globalThis.__audio.speech = async (id, params) => {
    calls.push({ id, ...params });
    return stream(new Uint8Array(calls.length === 1 ? 240000 : 145000));
  };
  const result = await synthesizeSpeechToTargetDurationMp3({
    text: "नमस्ते, यह कहानी है।", elevenLabsVoiceId: "same-speaker",
    targetDurationSeconds: 9, maxDurationSeconds: 10, narrationLocale: "hi-IN", voiceDeliveryStyle: "warm",
  });
  assert.equal(result.modelId, "eleven_turbo_v2_5");
  assert.equal(calls.length, 2);
  assert.ok(calls.every((call) => call.languageCode === "hi" && call.modelId === "eleven_turbo_v2_5"));
  // Hindi segments are counted (not zero English words); 15 s measured → faster.
  assert.ok(calls[1].voiceSettings.speed > calls[0].voiceSettings.speed);
  assert.equal(calls[1].voiceSettings.speed, 1.08);
  assert.equal(calls[1].voiceSettings.style, calls[0].voiceSettings.style);
  assert.ok(calls.every((call) => !/^\[/.test(call.text)), "Turbo gets plain text, no v3 performance tags");
  assert.ok(result.audioDurationSecs <= 10);
});
test("last-resort fits may raise the speed cap, but never past ElevenLabs' range", async () => {
  globalThis.__audio.speech = async (id, params) => {
    calls.push({ id, ...params });
    return stream(new Uint8Array(calls.length === 1 ? 240000 : 145000));
  };
  await synthesizeSpeechToTargetDurationMp3({
    text: "Hello there, this is a story.", elevenLabsVoiceId: "same-speaker",
    targetDurationSeconds: 9, narrationLocale: "en-US", maxSpeed: 1.5,
  });
  assert.equal(calls[1].voiceSettings.speed, 1.15);
});
test("non-English presenter without Turbo support keeps v3 with pacing cues", async () => {
  globalThis.__audio.speech = async (id, params) => {
    calls.push({ id, ...params });
    return stream(new Uint8Array(calls.length === 1 ? 240000 : 145000));
  };
  const result = await synthesizeSpeechToTargetDurationMp3({
    text: "שלום, זה סיפור.", elevenLabsVoiceId: "same-speaker",
    targetDurationSeconds: 9, maxDurationSeconds: 10, narrationLocale: "he-IL", voiceDeliveryStyle: "warm",
  });
  assert.equal(result.modelId, "eleven_v3");
  assert.equal(calls.length, 2);
  assert.ok(calls.every((call) => call.languageCode === "he" && call.voiceSettings.speed === undefined));
  assert.match(calls[0].text, /^\[warmly\]/);
  assert.match(calls[1].text, /^\[speaking quickly\]/);
  assert.ok(result.audioDurationSecs <= 10);
});
test("music plans preserve millisecond totals and every section is at least 3s", () => {
  for (const duration of [3, 14.99, 15, 21.111, 30, 60, 90, 120]) {
    const plan = buildMusicCompositionPlan({
      track: MUSIC_LIBRARY[0],
      durationSeconds: duration,
    });
    assert.equal(
      plan.chunks.reduce((n, c) => n + c.duration_ms, 0),
      Math.round(duration * 1000),
    );
    assert.ok(
      plan.chunks.every(
        (c) => c.duration_ms >= 3000 && c.negative_styles.includes("vocals"),
      ),
    );
    assert.ok(plan.chunks.every((c) => /^\[[^\]]+\]$/.test(c.text)));
  }
  assert.throws(() =>
    buildMusicCompositionPlan({
      track: MUSIC_LIBRARY[0],
      durationSeconds: NaN,
    }),
  );
});
test("palettes are explicit and validated, with no locale stereotyping", () => {
  assert.throws(() => parseMusicPalette({ bpm: 500 }));
  assert.throws(() => parseMusicPalette({ unknown: true }));
  assert.throws(() => parseMusicPalette({ instruments: "piano" }));
  const plan = buildMusicCompositionPlan({
    track: MUSIC_LIBRARY[0],
    durationSeconds: 30,
    palette: {
      instruments: ["flute"],
      culturalProfile: "user-selected fusion",
    },
  });
  assert.ok(plan.chunks[0].positive_styles.includes("flute"));
});
test("per-video music direction preserves volume and validates the selected palette", () => {
  assert.deepEqual(normalizeMusicSettings({ volume: 0.35, palette: { genre: "Jazz", instruments: ["Piano"] } }),
    { volume: 0.35, palette: { genre: "Jazz", instruments: ["Piano"] } });
  assert.deepEqual(normalizeMusicSettings({ volume: 0.2, palette: {} }), { volume: 0.2 });
  assert.throws(() => normalizeMusicSettings({ volume: 0.2, palette: { instruments: "not-an-array" } }));
});
test("matched narration beats move music section boundaries within provider limits", () => {
  const plan = buildMusicCompositionPlan({
    track: MUSIC_LIBRARY[0],
    durationSeconds: 30,
    beatTimings: [
      { purpose: "setup", startSeconds: 4 },
      { purpose: "escalation", startSeconds: 12 },
      { purpose: "reveal", startSeconds: 21 },
      { purpose: "ending", startSeconds: 27 },
    ],
  });
  assert.deepEqual(
    plan.chunks.map((c) => c.duration_ms),
    [4000, 8000, 9000, 6000, 3000],
  );
});
test("v2.5 adapter sends exclusive composition plan and keeps v1 SDK path", async () => {
  const compositionPlan = buildMusicCompositionPlan({
    track: MUSIC_LIBRARY[0],
    durationSeconds: 30,
  });
  globalThis.fetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return new Response(new Uint8Array([1, 2]), {
      headers: { "content-type": "audio/mpeg" },
    });
  };
  await composeBackgroundMusicToMp3({
    prompt: "test",
    durationSeconds: 30,
    modelId: "music_v2_5",
    compositionPlan,
  });
  assert.equal(calls[0].body.model_id, "music_v2_5");
  assert.equal(calls[0].body.force_instrumental, undefined);
  assert.equal(calls[0].body.prompt, undefined);
  assert.equal(calls[0].body.music_length_ms, undefined);
  await composeBackgroundMusicToMp3({ prompt: "test", durationSeconds: 30 });
  assert.equal(calls[1].modelId, "music_v1");
});
test("music API errors fail without silently purchasing another model", async () => {
  globalThis.fetch = async () => {
    calls.push(1);
    return new Response("error", { status: 422 });
  };
  await assert.rejects(
    composeBackgroundMusicToMp3({
      prompt: "test",
      durationSeconds: 30,
      modelId: "music_v2_5",
    }),
    /422/,
  );
  assert.equal(calls.length, 1);
});
test("shared music step uses source-audio duration and returns persisted provenance", async () => {
  process.env.VIDEO_STORY_MUSIC_ENABLED = "true";
  process.env.ELEVENLABS_MUSIC_MODEL = "music_v2_5";
  context.transcript = { audioDurationSecs: 27, words: [word("hello", 0, 26)] };
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("api.elevenlabs.io")) {
      calls.push(JSON.parse(init.body));
      return new Response(new Uint8Array([1, 2]), {
        headers: { "content-type": "audio/mpeg" },
      });
    }
    if (url === "https://audio.example/music.mp3" && init.method === "HEAD")
      return new Response(null);
    throw new Error("Unexpected request");
  };
  const result = await generateAndPersistBackgroundMusic({
    userId: "user",
    generationId: "generation",
    musicTrackId: MUSIC_LIBRARY[0].id,
    title: "Story",
    videoPrompt: "Story",
    durationSeconds: 30,
  });
  assert.equal(result.durationSeconds, 27);
  assert.equal(result.generation.modelId, "music_v2_5");
  assert.equal(
    result.generation.compositionPlan.chunks.reduce(
      (n, chunk) => n + chunk.duration_ms,
      0,
    ),
    27000,
  );
  assert.equal(calls.length, 1);
});
test("per-video direction reaches both v1 prompt and v2.5 composition plan", async () => {
  const params = { userId: "user", generationId: "generation", musicTrackId: MUSIC_LIBRARY[0].id,
    title: "Story", videoPrompt: "Story", durationSeconds: 30,
    musicSettings: { volume: 0.2, palette: { genre: "Jazz", instruments: ["Flute"], culturalProfile: "User-selected Andalusian style" } } };
  globalThis.fetch = async (url, init) => {
    if (url === "https://audio.example/music.mp3" && init.method === "HEAD") return new Response(null);
    if (String(url).includes("api.elevenlabs.io")) {
      calls.push(JSON.parse(init.body));
      return new Response(new Uint8Array([1, 2]), { headers: { "content-type": "audio/mpeg" } });
    }
    throw new Error("Unexpected request");
  };
  await generateAndPersistBackgroundMusic(params);
  assert.match(calls[0].prompt, /Genre: Jazz/);
  assert.match(calls[0].prompt, /Featured instruments: Flute/);
  calls = [];
  process.env.VIDEO_STORY_MUSIC_ENABLED = "true";
  process.env.ELEVENLABS_MUSIC_MODEL = "music_v2_5";
  const result = await generateAndPersistBackgroundMusic(params);
  assert.ok(result.generation.compositionPlan.chunks[0].positive_styles.includes("Jazz"));
  assert.ok(result.generation.compositionPlan.chunks[0].positive_styles.includes("Flute"));
  assert.ok(result.generation.compositionPlan.chunks[0].positive_styles.some((style) => style.includes("Andalusian")));
});
test("music-none never loads context or makes a paid request", async () => {
  process.env.VIDEO_STORY_MUSIC_ENABLED = "true";
  context = null;
  assert.equal(
    await generateAndPersistBackgroundMusic({ musicTrackId: null }),
    null,
  );
  assert.equal(calls.length, 0);
});
test("ducking lowers speech, lifts pauses, merges close words and fades edges", () => {
  const envelope = buildMusicEnvelope(
    [word("a", 1, 2), word("b", 2.1, 3), word("c", 6, 7)],
    30,
    1,
    false,
  );
  assert.equal(envelope.speech.length, 2);
  assert.equal(musicGainAtFrame(0, 300, envelope), 0);
  assert.equal(musicGainAtFrame(299, 300, envelope), 0);
  assert.equal(musicGainAtFrame(45, 300, envelope), 0.5);
  assert.equal(musicGainAtFrame(150, 300, envelope), 1);
  const bass = buildMusicEnvelope([word("a", 1, 2)], 30, 1, true);
  assert.ok(musicGainAtFrame(45, 300, bass) < 0.5);
});
test("caption reconciliation preserves source punctuation but never invents omitted speech", () => {
  const words = [word("hello", 0, 1), word("world", 1, 2)];
  assert.deepEqual(
    reconcileCaptionWords(words, "Hello, world!", "eng").map((w) => w.text),
    ["Hello,", "world!"],
  );
  assert.equal(
    reconcileCaptionWords(words, "Hello, beautiful world!", "en"),
    words,
  );
});
test("CJK chunks avoid artificial spaces and RTL language aliases resolve", () => {
  const chunks = chunkTranscriptWords(
    [word("你好", 0, 0.3), word("世界。", 0.3, 1)],
    { maxWordsPerChunk: 3, locale: "zho" },
  );
  assert.equal(chunks[0].text, "你好世界。");
  assert.equal(captionLanguage("tam"), "ta");
  assert.ok(captionIsRtl("heb"));
  assert.match(captionPreviewSample("ar-SA"), /[\u0600-\u06ff]/);
});
test("caption chunking never splits a spoken word in any script", () => {
  for (const [locale, spoken] of [
    ["en-US", "understood"],
    ["ta-IN", "புரிந்துகொள்ளப்பட்டிருக்கிறது"],
    ["hi-IN", "समझदारीपूर्ण"],
    ["ja-JP", "理解できました"],
    ["ar-SA", "والمفهومية"],
  ]) {
    const chunks = chunkTranscriptWords([word(spoken, 0.1, 0.9)],
      { maxWordsPerChunk: 3, maxTextUnits: 5, locale });
    assert.equal(chunks.length, 1);
    assert.equal(chunks[0].text, spoken);
    assert.equal(chunks[0].words.length, 1);
    assert.equal(chunks[0].words[0].startSec, 0.1);
    assert.equal(chunks[0].words[0].endSec, 0.9);
  }
});
test("audio collectors reject empty and oversized provider responses", async () => {
  await assert.rejects(readableStreamToBuffer(stream([])), /empty/);
  await assert.rejects(
    readableStreamToBuffer(stream([1, 2, 3]), 2),
    /size limit/,
  );
});
test("audio metadata migration keeps legacy rows nullable and rejects invalid versions", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create table public.video_generations (id integer primary key); insert into public.video_generations values (1);",
    );
    await db.exec(
      await readFile(
        "supabase/migrations/20261016160000_add_audio_production_metadata.sql",
        "utf8",
      ),
    );
    const { rows } = await db.query(
      "select voice_direction, music_generation from public.video_generations",
    );
    assert.deepEqual(rows[0], {
      voice_direction: null,
      music_generation: null,
    });
    await db.exec(
      `update public.video_generations set voice_direction = '{"version":1}', music_generation = '{"version":1}'`,
    );
    await assert.rejects(
      db.exec(
        `update public.video_generations set music_generation = '{"version":2}'`,
      ),
    );
    await assert.rejects(
      db.exec(`update public.video_generations set voice_direction = '[]'`),
    );
  } finally {
    await db.close();
  }
});
test("music direction migration preserves old settings and rejects malformed palettes", async () => {
  const db = new PGlite();
  try {
    await db.exec("create table public.video_generations (id integer primary key, music_settings jsonb not null default '{\"volume\":0.2}'::jsonb); insert into public.video_generations(id) values (1);");
    await db.exec(await readFile("supabase/migrations/20261018110000_add_music_direction_settings.sql", "utf8"));
    assert.equal((await db.query("select music_settings from public.video_generations")).rows[0].music_settings.volume, 0.2);
    await db.exec("update public.video_generations set music_settings = '{\"volume\":0.3,\"palette\":{\"genre\":\"Jazz\"}}'");
    await assert.rejects(db.exec("update public.video_generations set music_settings = '{\"volume\":0.3,\"palette\":[]}'"));
  } finally { await db.close(); }
});

try {
  for (let i = 0; i < cases.length; i++) {
    process.env = {
      ...environment,
      ELEVENLABS_API_KEY: `test-${i}`,
      OPENAI_API_KEY: "test",
    };
    for (const key of [
      "VIDEO_STORY_VOICE_ENABLED",
      "VIDEO_STORY_MUSIC_ENABLED",
      "ELEVENLABS_NARRATION_MODEL",
      "ELEVENLABS_PREVIEW_MODEL",
      "ELEVENLABS_MUSIC_MODEL",
      "ELEVENLABS_PRONUNCIATION_DICTIONARIES_JSON",
      "VIDEO_MUSIC_PALETTE_JSON",
    ])
      delete process.env[key];
    calls = [];
    context = {
      generator_family: "faceless",
      narration_locale: "ta-IN",
      production_plan: null,
    };
    const query = {
      select: () => query,
      eq: () => query,
      single: async () => ({ data: context, error: null }),
    };
    globalThis.__audio = {
      db: { from: () => query },
      search: async () => ({ voices: [], hasMore: false }),
      all: async () => ({ voices: [] }),
      speech: async (id, params) => {
        calls.push({ id, ...params });
        return stream();
      },
      music: async (params) => {
        calls.push(params);
        return stream();
      },
      direct: async () => ({
        choices: [
          {
            finish_reason: "stop",
            message: {
              content: JSON.stringify({
                directions: [
                  {
                    index: 1,
                    tone: "warm",
                    pauseAfter: "none",
                    energy: "low",
                    pace: "slow",
                    emphasis: [],
                    stability: 0.5,
                    expression: 0.3,
                  },
                ],
              }),
            },
          },
        ],
      }),
    };
    globalThis.fetch = async () => {
      throw new Error("Unexpected network call");
    };
    await cases[i].run();
    console.log(`PASS ${cases[i].name}`);
  }
  console.log(`Passed ${cases.length} audio-production tests (no paid calls).`);
} finally {
  process.env = environment;
  globalThis.fetch = originalFetch;
  delete globalThis.__audio;
}

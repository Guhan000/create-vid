// Planner (R1a · A3), $0: the brief reader, fixture Gemini replies, the
// user's rules winning over the model, scripts kept word for word, each
// model's prompt syntax and negatives, the script check, the Gemini client
// on a fake fetch, and plan → save → render on an in-memory D1.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = "false";
process.env.WRANGLER_SEND_METRICS = "false";

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

const B = await loadScriptModule("lib/engine/brief.ts");
const P = await loadScriptModule("lib/engine/planner.ts");
const Pr = await loadScriptModule("lib/engine/prompting.ts");
const Prs = await loadScriptModule("lib/engine/planner-prompts.ts");
const SC = await loadScriptModule("lib/engine/script-check.ts");
const G = await loadScriptModule("lib/llm/gemini.ts");
const PE = await loadScriptModule("lib/engine/plan-episode.ts");
const E = await loadScriptModule("lib/engine/episode.ts");
const Prov = await loadScriptModule("lib/providers/index.ts");
const M = await loadScriptModule("lib/providers/adapters/mock.ts");

const base = { format: "drama", look: "cinematic", aspect: "9:16", language: "en", tier: "best", captionStyle: "auto" };
const brief = (text, mode = "idea", pickerSeconds = 30) => B.readBrief({ mode, text, pickerSeconds });
const shotsOf = (plan) => plan.beats.flatMap((b) => b.shots);
const total = (plan) => plan.beats.reduce((a, b) => a + b.seconds, 0);
/** Absolute cut times (every clip start and in-clip shot start). */
const cuts = (plan) => {
  const out = [];
  let t = 0;
  for (const b of plan.beats) { for (const s of b.shots) out.push(t + s.at); t += b.seconds; }
  return out;
};

// A good pass-1 reply and a pass-2 reply that fits any beat list.
const story = (over = {}) => ({
  analysis: { userRules: [], audience: "night owls", coreIdea: "fear of the dark", hook: "A phone lights up in a pitch-black room", structure: "noise, search, reveal", payoff: "it was the cat", risks: "none" },
  title: "Who's There", logline: "Mia hears a noise.", look: "ignored when the user picked one", musicMood: "Suspense",
  narration: { voice: "none", person: "none", pronoun: "none", voiceStyle: "", castId: "" },
  cast: [{ id: "mia", name: "Mia", look: "28, short black bob, yellow raincoat", voice: "young woman, soft, nervous" }, { id: "cat", name: "Tofu", look: "fat orange cat", voice: "" }],
  places: [{ id: "flat", look: "dark studio flat, rain on the window" }],
  lines: [
    { id: "L1", kind: "dialogue", speaker: "mia", text: "Who's there?", delivery: "whispered" },
    { id: "L2", kind: "dialogue", speaker: "mia", text: "Tofu, you monster.", delivery: "relieved laugh" },
  ],
  beats: [
    { summary: "Mia wakes to a crash.", seconds: 10, placeId: "flat", castIds: ["mia"], lineIds: ["L1"], onScreenText: "" },
    { summary: "She creeps to the kitchen.", seconds: 10, placeId: "flat", castIds: ["mia"], lineIds: [], onScreenText: "" },
    { summary: "The cat sits in broken glass.", seconds: 10, placeId: "flat", castIds: ["mia", "cat"], lineIds: ["L2"], onScreenText: "" },
  ],
  endCardText: "",
  ...over,
});
const shotsFor = (req) => {
  const seconds = JSON.parse(/BEAT LENGTHS \(seconds, by index\): (\[[^\]]*\])/.exec(req.user)[1]);
  const st = JSON.parse(req.user.split("STORY:\n")[1]);
  return {
    beats: seconds.map((sec, i) => ({
      index: i,
      shots: [
        { seconds: sec / 2, framing: "wide shot", camera: "slow push-in to her face", action: "Mia sits up in bed, eyes wide", lineIds: st.beats[i].lineIds.slice(0, 1) },
        { seconds: sec / 2, framing: "close-up", camera: "locked-off", action: "She grips the blanket", lineIds: st.beats[i].lineIds.slice(1) },
      ],
      sound: "rain on the window, a glass shatters",
      frame: { scene: "a dark bedroom lit by a phone", subjects: [{ castId: "mia", description: "Mia in bed", pose: "half sitting", expression: "alarmed", position: "center" }], lighting: "blue phone glow", palette: "navy and amber", mood: "tense", background: "rain-streaked window", composition: "low and close", camera: { angle: "eye level", lens: "35mm", focus: "her eyes" } },
      overlays: [],
      sensitive: false,
    })),
  };
};
const llmWith = (storyReply, shots = shotsFor) => G.scriptedLlm({ story: [storyReply], shots });

// ---------------------------------------------------------------- brief
await test("brief: the user's timing, counts, cut length, length and narration angle", () => {
  assert.deepEqual(brief("1-7 sec: a cat wakes. 8-14 sec: sees a dog. 15-21 sec: chase!").sections.map((s) => [s.from, s.to]), [[0, 7], [7, 14], [14, 21]]);
  assert.deepEqual(brief("0-3s: city\n3-10s: hero\n10-15s: boom").sections.map((s) => [s.from, s.to]), [[0, 3], [3, 10], [10, 15]]);
  assert.deepEqual(brief("0:00-0:05 intro\n0:05-0:12 the drop").sections.map((s) => [s.from, s.to]), [[0, 5], [5, 12]]);
  assert.equal(brief("0-3s: city\n3-10s: hero").targetSeconds, 10);
  assert.equal(brief("a story of 1-2 people who meet in Paris").sections.length, 0);
  assert.equal(brief("an epic heist in 4 scenes").sceneCount, 4);
  assert.equal(brief("a 30-second clip of a dog").sceneCount, null);
  assert.equal(brief("a 30-second clip of a dog").targetSeconds, 30);
  assert.equal(brief("make a 2 min film").targetSeconds, 120);
  assert.equal(brief("with 3 sec cuts").cutSeconds, 3);
  assert.equal(brief("cut every 7 seconds").cutSeconds, 7);
  assert.equal(brief("a 7 second video").cutSeconds, null);
  assert.deepEqual(brief("narrated in first person").narration.person, "first");
  assert.deepEqual([brief("narrate it as she").narration.person, brief("narrate it as she").narration.pronoun], ["third", "she"]);
  assert.equal(brief("use they/them pronouns for the hero").narration.pronoun, "they");
  assert.equal(brief("POV: you wake up in 1800s London").narration.person, "second");
  assert.equal(brief("no narration, just dialogue").narration.voice, "none");
  assert.equal(brief("tell it as a regular story").narration.person, "third");
  assert.equal(brief("she walks into the bar and he narrows his eyes").narration, null);
  // In a script, a narrator's line is story, not a rule.
  assert.equal(brief("NARRATOR: She never trusted him again.", "script").narration, null);
});

await test("parseScript: speakers, delivery, headings, narration, quotes, prose", () => {
  const s = B.parseScript(`Scene 1 - Kitchen\nMOM (angry): Where were you?\nTom: Out.\nHe slams the door.\n\nScene 2\nNARRATOR: Nobody slept.\n"Is anyone there?"\nMusic: low drone`);
  assert.deepEqual(s.lines.map((l) => `${l.kind}:${l.speaker ?? ""}:${l.text}`), [
    "dialogue:MOM:Where were you?", "dialogue:Tom:Out.", "action::He slams the door.", "narration::Nobody slept.", "dialogue::Is anyone there?", "action::Music: low drone",
  ]);
  assert.equal(s.lines[0].delivery, "angry");
  assert.deepEqual(s.scenes.map((sc) => sc.lineIds.length), [3, 3]);
  assert.deepEqual(B.parseScript("The world ended on a Tuesday.\n\nNobody noticed.").lines.map((l) => l.kind), ["narration", "narration"]);
});

// ---------------------------------------------------------------- planner
await test("idea: two passes → valid plan, exact length, lines in order, prompts per model", async () => {
  const llm = llmWith(story());
  const r = await P.planEpisode({ ...base, mode: "idea", text: "a girl hears a noise at night", targetSeconds: 30 }, llm);
  assert.equal(r.fallback, false);
  assert.deepEqual(llm.calls.map((c) => [c.task, c.thinking]), [["story", "high"], ["shots", "high"]]);
  assert.equal(total(r.plan), 30);
  assert.equal(r.plan.look, "photoreal cinematic film, anamorphic lens feel, rich natural color, soft contrast, fine film grain");
  assert.deepEqual(r.plan.beats.flatMap((b) => b.dialogue.map((d) => d.text)), ["Who's there?", "Tofu, you monster."]);
  assert.equal(r.plan.story.hook, "A phone lights up in a pitch-black room");
  const p = r.plan.beats[0].prompt;
  assert.match(p, /Shot 1 \(0-5 s\): wide shot, slow push-in to her face\. Mia sits up in bed, eyes wide\. Mia says, whispered: \{Who's there\?\}/);
  assert.match(p, /Cut to Shot 2 \(5-10 s\)/);
  assert.match(p, /<rain on the window, a glass shatters>/);
  assert.match(p, /avoid generating any text, subtitles, captions, logos or watermarks/);
  assert.match(p, /characters with completely identical appearance/);
  assert.match(p, /no background music\.$/);
  assert.equal(r.plan.beats[0].frame.camera.lens, "35mm");
});

await test("continuity: each clip opens where the last one ended; a repeated entrance is flagged; the rules reach the model", async () => {
  const states = ["Mia bolts upright in bed, phone in hand", "Mia still in the bedroom doorway, phone torch on", "Mia at the kitchen door, Tofu on the counter"];
  const shots = (req) => {
    const r = shotsFor(req);
    r.beats.forEach((b, i) => {
      b.startsFrom = states[i];
      b.endsOn = states[i + 1] ?? "Mia laughing, Tofu in her arms";
      if (i === 2) b.shots[0].action = "Mia enters the kitchen and opens the door";
      if (i === 1) b.shots[1].action = "She walks into the hallway";
    });
    return r;
  };
  const llm = llmWith(story(), shots);
  for (const tier of ["best", "better", "good"]) {
    const r = await P.planEpisode({ ...base, tier, mode: "idea", text: "a girl hears a noise at night", targetSeconds: 30 }, llmWith(story(), shots));
    assert.deepEqual(r.plan.beats.map((b) => b.continuity?.startsFrom), states, tier);
    assert.match(r.plan.beats[0].prompt, /At 0 s, already mid-action: Mia bolts upright in bed, phone in hand\./, tier);
    assert.match(r.plan.beats[1].prompt, /Continues straight on from the previous clip; at 0 s: Mia still in the bedroom doorway, phone torch on\./, tier);
    assert.match(r.plan.beats[1].prompt, /no wounds, blood or restraints unless/i, tier);
    assert.ok(r.warnings.some((w) => /Clip 3 opens on an entrance, but clip 2 already showed one/.test(w)), tier);
  }
  const r = await P.planEpisode({ ...base, mode: "idea", text: "x", targetSeconds: 30 }, llm);
  assert.equal(r.plan.beats[1].continuity.endsOn, "Mia at the kitchen door, Tofu on the counter");
  const shotsCall = llm.calls.find((c) => c.task === "shots");
  assert.match(shotsCall.system, /OPENING: beat 0's first shot shows the main subject mid-action/);
  assert.match(shotsCall.system, /CONTINUITY: the beats play back to back/);
  assert.match(shotsCall.system, /never add an injury, gore, restraint or weapon/);
  assert.deepEqual(shotsCall.schema.properties.beats.items.required.slice(-3), ["startsFrom", "endsOn", "sameMoment"]);
  const ff = JSON.parse((await loadScriptModule("lib/engine/prompting.ts")).firstFramePrompt(r.plan, r.plan.beats[1]));
  assert.equal(ff.moment, "Mia still in the bedroom doorway, phone torch on");
  // An old plan without continuity still parses and prompts as before.
  const old = (await loadScriptModule("lib/engine/plan.ts")).parseEpisodePlan({ ...r.plan, beats: r.plan.beats.map((b) => ({ ...b, continuity: undefined })) });
  assert.equal(old.beats[0].continuity, undefined);
});

await test("chaining marks: same moment + same place chains; a new place or the first clip doesn't; frame URL and rules", async () => {
  const shots = (req) => {
    const r = shotsFor(req);
    r.beats.forEach((b, i) => { b.startsFrom = `state ${i}`; b.endsOn = `state ${i + 1}`; b.sameMoment = i > 0; });
    return r;
  };
  const places = story({ places: [{ id: "flat", look: "dark flat" }, { id: "street", look: "wet street" }] });
  places.beats[2].placeId = "street";
  const r = await P.planEpisode({ ...base, mode: "idea", text: "x", targetSeconds: 30 }, llmWith(places, shots));
  assert.deepEqual(r.plan.beats.map((b) => Boolean(b.continuity?.chain)), [false, true, false]);
  const Ch = await loadScriptModule("lib/engine/chain.ts");
  assert.equal(Ch.mediaFrameUrl("https://media.creatvid.com/", "studio/u/e/b1/x.mp4", 9.9), "https://media.creatvid.com/cdn-cgi/media/mode=frame,time=9.90s,format=jpg/studio/u/e/b1/x.mp4");
  assert.equal(Ch.chainable(r.plan, 1), true);
  assert.equal(Ch.chainable(r.plan, 0), false);
  assert.equal(Ch.chainable(r.plan, 2), false);
  const userFrame = { ...r.plan, beats: r.plan.beats.map((b, i) => (i === 1 ? { ...b, refs: { firstFrame: "studio/u/uploads/mine.png" } } : b)) };
  assert.equal(Ch.chainable(userFrame, 1), false, "the user's own first frame wins");
  const chained = Ch.chainedBeat(r.plan, r.plan.beats[1], "studio/u/e/b2/chain-r1.jpg");
  assert.deepEqual([chained.mode, chained.refs], ["frame", { firstFrame: "studio/u/e/b2/chain-r1.jpg" }]);
  assert.doesNotMatch(chained.prompt, /\{\{image:/);
  assert.match(chained.prompt, /Continues straight on from the previous clip; at 0 s: state 1/);
});

await test("same plan, each model's syntax: MAGI-2 and Pruna", async () => {
  const magi = await P.planEpisode({ ...base, tier: "better", mode: "idea", text: "x", targetSeconds: 30 }, llmWith(story()));
  const m = magi.plan.beats[0].prompt;
  assert.match(m, /^A 10-second vertical scene in .+, 2 shots joined by hard cuts at 5 seconds\./);
  assert.match(m, /Shot 1, 0-5 s: wide shot, slow push-in to her face as mia sits up/i);
  assert.match(m, /Mia says in a young woman, soft, nervous, whispered voice: "Who's there\?"/);
  assert.match(m, /Only one person speaks at a time\./);
  assert.match(m, /No music, no subtitles, no captions, no logos, no watermarks, no readable text\./);
  const pruna = await P.planEpisode({ ...base, tier: "good", mode: "idea", text: "x", targetSeconds: 30 }, llmWith(story()));
  const q = pruna.plan.beats[0].prompt;
  assert.equal(pruna.plan.beats[0].mode, "frame");
  assert.match(q, /^Use the provided image as the exact first frame\./);
  assert.match(q, /\[Shot 1\] 0\.00–5\.00 seconds: .*Mia whispered says: <d>\[English\] Who's there\?<\/d>/);
  assert.match(q, /HARD CUT at 5\.00 seconds\./);
  assert.match(q, /Constraints: no subtitles, captions, on-screen text, logos or watermarks/);
  // Recompose after a tier change gives the other model's syntax.
  assert.match(Pr.recomposePrompts(pruna.plan, "magi-2").beats[0].prompt, /hard cuts at 5 seconds/);
});

await test("the user's timing wins over the model's beats", async () => {
  const text = "1-7 sec: Mia wakes to a crash. 8-14 sec: she creeps to the kitchen. 15-21 sec: the cat in broken glass.";
  // The model returns 2 beats with wrong lengths.
  const reply = story({ beats: story().beats.slice(0, 2).map((b) => ({ ...b, seconds: 15 })) });
  const r = await P.planEpisode({ ...base, mode: "idea", text, targetSeconds: 60 }, llmWith(reply));
  assert.equal(total(r.plan), 21);
  const c = cuts(r.plan);
  assert.ok(c.includes(7) && c.includes(14), `cuts at 7 and 14: ${c}`);
  assert.deepEqual(r.plan.beats.map((b) => b.seconds), [7, 7, 7]);
  assert.match(r.plan.notes[0], /timing is kept: 3 timed parts, 21 s/);
});

await test("a part shorter than the model's minimum becomes an in-clip cut at the user's time", async () => {
  const text = "0-6 sec: the door opens. 6-9 sec: a shadow. 9-20 sec: the chase.";
  const r = await P.planEpisode({ ...base, tier: "better", mode: "idea", text, targetSeconds: 30 }, null);
  assert.equal(total(r.plan), 20);
  assert.ok(r.plan.beats.every((b) => b.seconds >= 5 && b.seconds <= 30));
  const c = cuts(r.plan);
  assert.ok(c.includes(6) && c.includes(9), `cuts at 6 and 9: ${c}`);
});

await test("a part longer than the model allows splits into clips within its limits", async () => {
  const r = await P.planEpisode({ ...base, tier: "good", mode: "idea", text: "0-40 sec: a long walk through the city. 40-45 sec: she stops.", targetSeconds: 45 }, null);
  assert.equal(total(r.plan), 45);
  assert.ok(r.plan.beats.every((b) => b.seconds >= 5 && b.seconds <= 15), r.plan.beats.map((b) => b.seconds).join(","));
  assert.ok(cuts(r.plan).includes(40));
});

await test("cut length: a new shot every 3 s", async () => {
  const r = await P.planEpisode({ ...base, mode: "idea", text: "a robot finds a flower, 3 sec cuts", targetSeconds: 30 }, llmWith(story()));
  assert.equal(total(r.plan), 30);
  assert.ok(shotsOf(r.plan).every((s) => s.until - s.at === 3), shotsOf(r.plan).map((s) => s.until - s.at).join(","));
  assert.equal(shotsOf(r.plan).length, 10);
});

await test("scene count: exactly the scenes asked for, merged or split from the model's", async () => {
  const llm = llmWith(story());
  const r = await P.planEpisode({ ...base, mode: "idea", text: "a heist in 2 scenes", targetSeconds: 30 }, llm);
  assert.equal(JSON.parse(/BEAT LENGTHS \(seconds, by index\): (\[[^\]]*\])/.exec(llm.calls[1].user)[1]).length, 2);
  assert.equal(total(r.plan), 30);
  assert.deepEqual(r.plan.beats.flatMap((b) => b.dialogue.map((d) => d.text)), ["Who's there?", "Tofu, you monster."]);
  assert.equal(r.plan.beats.length, 2);
});

await test("the user's narration angle wins over the model's", async () => {
  const reply = story({
    narration: { voice: "narrator", person: "first", pronoun: "he", voiceStyle: "warm older woman", castId: "mia" },
    lines: [...story().lines, { id: "L3", kind: "narration", speaker: "", text: "She never slept with the lights off again.", delivery: "" }],
    beats: story().beats.map((b, i) => (i === 2 ? { ...b, lineIds: ["L2", "L3"] } : b)),
  });
  const r = await P.planEpisode({ ...base, mode: "idea", text: "a girl hears a noise, narrate it as she", targetSeconds: 30 }, llmWith(reply));
  assert.deepEqual(r.plan.narration, { voice: "narrator", person: "third", pronoun: "she", voiceStyle: "warm older woman" });
  assert.equal(r.plan.beats[2].narration, "She never slept with the lights off again.");
  assert.ok(!/\{She never slept/.test(r.plan.beats[2].prompt), "narration is voice-over, not spoken in the clip");
  const llm = llmWith(story());
  await P.planEpisode({ ...base, mode: "idea", text: "narrate it as she", targetSeconds: 30 }, llm);
  assert.match(llm.calls[0].system, /THE USER'S RULES COME FIRST[\s\S]*third person, referring to the main character as "she"/);
});

await test("script: every line kept word for word, in order, even when the model rewrites or drops lines", async () => {
  const script = "Scene 1\nMia (whispered): Who's there?\nA glass shatters in the dark.\nScene 2\nMia: Hello? I have a bat.\nLeo: It's me, relax.\nScene 3\nNARRATOR: She did not relax.";
  const reply = story({
    cast: [{ id: "mia", name: "Mia", look: "yellow raincoat", voice: "soft" }],
    lines: [{ id: "L1", kind: "dialogue", speaker: "mia", text: "WHO IS THERE (rewritten)", delivery: "" }],
    beats: [
      { summary: "Dark flat.", seconds: 9, placeId: "flat", castIds: ["mia"], lineIds: ["L4"], onScreenText: "" },
      { summary: "Kitchen.", seconds: 9, placeId: "flat", castIds: ["mia"], lineIds: ["L1"], onScreenText: "" },
    ],
  });
  const llm = llmWith(reply);
  const r = await P.planEpisode({ ...base, mode: "script", text: script, targetSeconds: 30 }, llm);
  assert.deepEqual(r.plan.beats.flatMap((b) => b.dialogue.map((d) => `${d.speaker}:${d.text}`)), ["mia:Who's there?", "mia:Hello? I have a bat.", "leo:It's me, relax."]);
  assert.ok(r.plan.beats.some((b) => b.narration === "She did not relax."));
  assert.ok(r.plan.cast.some((c) => c.id === "leo" && c.name === "Leo"), "a speaker the model forgot is added to the cast");
  assert.match(llm.calls[0].user, /L1 \[dialogue: Mia \(whispered\)\] Who's there\?/);
  assert.match(llm.calls[0].system, /Keep every spoken line word for word/);
  assert.equal(r.plan.beats[0].summary.includes("Dark flat") || r.plan.beats[0].summary.includes("glass"), true);
});

await test("a bad reply is retried once; two bad replies or an HTTP error fall back to a basic plan", async () => {
  const once = G.scriptedLlm({ story: ["not json at all", story()], shots: shotsFor });
  const r1 = await P.planEpisode({ ...base, mode: "idea", text: "x", targetSeconds: 30 }, once);
  assert.equal(r1.fallback, false);
  assert.match(once.calls[1].user, /Your previous reply could not be used/);
  const twice = G.scriptedLlm({ story: ["{}", { beats: [] }] });
  const r2 = await P.planEpisode({ ...base, mode: "idea", text: "a dog surfs, 3 sec cuts", targetSeconds: 30 }, twice);
  assert.equal(r2.fallback, true);
  assert.equal(total(r2.plan), 30);
  assert.ok(r2.plan.notes.some((n) => /unusable twice/.test(n)));
  assert.ok(!/3 sec cuts/.test(r2.plan.beats[0].prompt), "directions are not filmed");
  const down = G.scriptedLlm({ story: [new G.LlmError("HTTP 503", "http", 503)] });
  const r3 = await P.planEpisode({ ...base, mode: "idea", text: "x", targetSeconds: 30 }, down);
  assert.equal(down.calls.length, 1);
  assert.equal(r3.fallback, true);
  // A bad shots reply keeps the story and makes simple shots.
  const r4 = await P.planEpisode({ ...base, mode: "idea", text: "x", targetSeconds: 30 }, G.scriptedLlm({ story: [story()], shots: ["{}", "{}"] }));
  assert.equal(r4.fallback, false);
  assert.deepEqual(r4.plan.beats.flatMap((b) => b.dialogue.map((d) => d.text)), ["Who's there?", "Tofu, you monster."]);
});

// ---------------------------------------------------------------- R2a · A4 clip types
const typesOf = (plan) => plan.beats.map((b) => b.source);
await test("clip types without the model: each format's own mix (mock planner)", async () => {
  const run = (format, visuals, seconds = 60) => P.planEpisode({ ...base, format, ...(visuals ? { visuals } : {}), mode: "idea", text: "Why octopuses are so clever", targetSeconds: seconds }, null);
  const drama = await run("drama");
  assert.ok(typesOf(drama.plan).every((t) => t === "ai_video"));
  const narrated = await run("narrated");
  assert.ok(typesOf(narrated.plan).includes("still") && typesOf(narrated.plan).includes("ai_video"), typesOf(narrated.plan).join());
  assert.ok(narrated.plan.beats.filter((b) => b.source === "still").every((b) => b.motion));
  const explainer = await run("explainer");
  assert.equal(explainer.plan.beats[0].source, "template");
  assert.deepEqual(explainer.plan.beats[0].template, { id: "title", props: { text: "Why octopuses are so clever" } });
  assert.ok(typesOf(explainer.plan).includes("stock"));
  assert.ok(explainer.plan.beats.filter((b) => b.source === "stock").every((b) => b.stock && b.castIds.length === 0));
  const motion = await run("motion", undefined, 30);
  assert.ok(typesOf(motion.plan).every((t) => t === "template"), typesOf(motion.plan).join());
  assert.equal(motion.plan.beats.reduce((a, b) => a + b.seconds, 0), 30, "graphics keep the length");
  // The user's Visuals wins over the format.
  assert.ok(typesOf((await run("drama", "stills")).plan).every((t) => t === "still"));
  assert.ok(typesOf((await run("explainer", "ai_video")).plan).every((t) => t === "ai_video"));
  assert.ok(typesOf((await run("narrated", "graphics")).plan).every((t) => t === "stock" || t === "template"));
});

await test("credits by clip type (D18): graphics and stock cost only assembly; stills add image credits; no video credits", async () => {
  const C = await loadScriptModule("lib/engine/credits.ts");
  const run = (format, visuals) => P.planEpisode({ ...base, tier: "better", format, ...(visuals ? { visuals } : {}), mode: "idea", text: "Why octopuses are so clever", targetSeconds: 30 }, null);
  const assembly = (plan) => C.assemblyCredits(plan.beats.map((b) => b.seconds));
  const graphics = (await run("explainer", "graphics")).plan;
  assert.equal(PE.planCredits(graphics, "https://m"), assembly(graphics), "graphics & stock: the per-second assembly charge only");
  const motion = (await run("motion")).plan;
  assert.equal(PE.planCredits(motion, "https://m"), assembly(motion));
  const stills = (await run("narrated", "stills")).plan;
  const images = PE.stillCredits(stills, "https://m");
  assert.ok(images > 0, "stills cost image credits");
  assert.equal(PE.planCredits(stills, "https://m"), images + assembly(stills), "stills: image credits plus assembly, no video credits");
  const ai = (await run("narrated", "ai_video")).plan;
  assert.ok(PE.planCredits(ai, "https://m") > PE.planCredits(stills, "https://m"), "AI video costs more than stills");
});

const typed = (types, over = {}) => story({
  narration: { voice: "narrator", person: "third", pronoun: "she", voiceStyle: "warm", castId: "" },
  lines: [
    { id: "L1", kind: "dialogue", speaker: "mia", text: "Who's there?", delivery: "whispered" },
    { id: "L2", kind: "narration", speaker: "", text: "The flat was never quiet for long.", delivery: "" },
    { id: "L3", kind: "narration", speaker: "", text: "Ninety percent of break-ins are cats.", delivery: "" },
  ],
  beats: [
    { summary: "Mia wakes to a crash.", seconds: 8, placeId: "flat", castIds: ["mia"], lineIds: ["L1"], onScreenText: "", clipType: types[0] },
    { summary: "Rain over the city.", seconds: 8, placeId: "flat", castIds: [], lineIds: ["L2"], onScreenText: "", clipType: types[1], stockQuery: "rainy city at night" },
    { summary: "The numbers.", seconds: 6, placeId: "flat", castIds: [], lineIds: ["L3"], onScreenText: "", clipType: types[2], graphic: { id: "stat", props: { value: 90, suffix: "%", label: "of break-ins are cats" } } },
    { summary: "Tofu on the counter.", seconds: 8, placeId: "flat", castIds: ["cat"], lineIds: [], onScreenText: "", clipType: types[3], motion: "parallax" },
  ],
  graphicsTheme: "bold", graphicsColor: "teal",
  ...over,
});

await test("clip types from the model: kept where allowed; dialogue always AI video; stock never shows the cast", async () => {
  const llm = llmWith(typed(["still", "stock", "graphic", "stock"]));
  const r = await P.planEpisode({ ...base, format: "auto", mode: "idea", text: "A noise at night", targetSeconds: 30 }, llm);
  assert.deepEqual(typesOf(r.plan), ["ai_video", "stock", "template", "still"], "a speaking beat is AI video; stock with the cat in it is a still");
  const [talk, stock, graphic, still] = r.plan.beats;
  assert.equal(talk.dialogue[0].text, "Who's there?");
  assert.deepEqual(stock.stock, { query: "rainy city at night" });
  assert.deepEqual([stock.dialogue, stock.narration], [[], "The flat was never quiet for long."]);
  assert.deepEqual(graphic.template, { id: "stat", props: { value: 90, suffix: "%", label: "of break-ins are cats" } });
  assert.deepEqual(r.plan.graphics, { theme: "bold", color: "teal" });
  assert.deepEqual([still.motion, still.castIds], ["parallax", ["cat"]]);
  assert.ok(still.frame, "a still keeps its frame (the picture)");
  assert.ok(!still.shots && !still.mode && !stock.shots, "only AI clips have shots");
  assert.match(talk.prompt, /Mia/);
  assert.equal(still.prompt, "Tofu on the counter.");
  // The story pass is told the types, the catalog and the rules; the shots pass gets each beat's type.
  const [storyCall, shotsCall] = llm.calls;
  assert.match(storyCall.system, /CLIP TYPES/);
  assert.match(storyCall.system, /- bar_chart: /);
  assert.match(storyCall.system, /needs "ai_video": still, stock and graphic beats carry narration only/);
  assert.match(shotsCall.user, /"clipType":"stock"/);
});

await test("clip types: the format limits the model (Drama: AI video; Motion: graphics), Visuals wins, a bad graphic becomes a title card", async () => {
  const drama = await P.planEpisode({ ...base, format: "drama", mode: "idea", text: "x", targetSeconds: 30 }, llmWith(typed(["still", "stock", "graphic", "still"])));
  assert.ok(typesOf(drama.plan).every((t) => t === "ai_video"));
  const stills = await P.planEpisode({ ...base, format: "drama", visuals: "stills", mode: "idea", text: "x", targetSeconds: 30 }, llmWith(typed(["ai_video", "ai_video", "ai_video", "ai_video"])));
  assert.deepEqual(typesOf(stills.plan), ["ai_video", "still", "still", "still"], "only the speaking beat stays AI video");
  const bad = typed(["graphic", "graphic", "graphic", "graphic"], {});
  bad.beats[2].graphic = { id: "bar_chart", props: { bars: [{ label: "only one", value: 3 }] } };
  const motion = await P.planEpisode({ ...base, format: "motion", mode: "idea", text: "x", targetSeconds: 30 }, llmWith(bad));
  assert.deepEqual(typesOf(motion.plan), ["ai_video", "template", "template", "template"]);
  assert.equal(motion.plan.beats[2].template.id, "title");
  assert.ok(motion.plan.notes.some((n) => /Clip 3 became a title card: Bar chart: bars needs 2-6 items/.test(n)));
  assert.equal(motion.plan.beats[1].template.id, "kinetic", "a graphic beat with no graphic gets kinetic text of its narration");
  assert.equal(motion.plan.beats[1].template.props.text, "The flat was never quiet for long.");
});

await test("clip types: a long still scene is cut into pieces; a lone short AI scene with no lines becomes a still", async () => {
  const long = story({
    lines: [{ id: "L1", kind: "narration", speaker: "", text: "It began with the rain.", delivery: "" }],
    narration: { voice: "narrator", person: "third", pronoun: "they", voiceStyle: "", castId: "" },
    beats: [
      { summary: "Rain on the window.", seconds: 20, placeId: "flat", castIds: [], lineIds: ["L1"], onScreenText: "", clipType: "still" },
      { summary: "A glance.", seconds: 2, placeId: "flat", castIds: ["mia"], lineIds: [], onScreenText: "", clipType: "ai_video" },
      { summary: "Graphic.", seconds: 8, placeId: "flat", castIds: [], lineIds: [], onScreenText: "", clipType: "graphic", graphic: { id: "quote", props: { text: "Rain is just the sky remembering." } } },
    ],
  });
  const r = await P.planEpisode({ ...base, format: "narrated", mode: "idea", text: "x", targetSeconds: 30 }, llmWith(long));
  assert.deepEqual(r.plan.beats.map((b) => `${b.source}:${b.seconds}`), ["still:7", "still:7", "still:6", "still:2", "template:8"], "the 2 s scene is shorter than any video model's clip");
  assert.deepEqual(r.plan.beats.slice(0, 3).map((b) => b.motion), ["push-in", "pan-right", "pull-out"], "each piece moves differently");
  assert.equal(r.plan.beats[0].narration, "It began with the rain.");
  assert.equal(total(r.plan), 30);
});

await test("new looks: 2D cartoon, Storybook and Comic have a style; new formats have a music mood", () => {
  for (const look of ["2d-cartoon", "storybook", "comic"]) assert.ok((Prs.LOOK_STYLES[look] ?? "").length > 20, look);
  assert.equal(P.defaultMood("explainer"), "Inspirational");
  assert.equal(P.defaultMood("motion"), "Action");
});

await test("prompting: reference tokens, FLUX.2 first frame JSON, cast portraits", () => {
  const plan = {
    version: 1, title: "t", format: "clip", look: "anime style", aspect: "9:16", language: "ja", targetSeconds: 10, tier: "best", captionStyle: "auto",
    cast: [{ id: "mia", name: "Mia", look: "yellow raincoat", sheetKey: "studio/u/mia.png" }], places: [],
    beats: [{ id: "b1", seconds: 10, source: "ai_video", mode: "refs", prompt: "", castIds: ["mia"], dialogue: [{ speaker: "mia", text: "こんにちは", shot: 0 }], overlays: [], refs: { images: ["studio/u/mia.png"] }, shots: [{ at: 0, until: 10, framing: "close-up", camera: "locked-off", action: "Mia waves" }] }],
  };
  const sd = Pr.composeVideoPrompt("seedance-2.5-flash", plan, plan.beats[0]);
  assert.match(sd, /Mia: yellow raincoat, exactly as the character in \{\{image:1\}\}/);
  assert.match(sd, /Mia says in Japanese: \{こんにちは\}/);
  assert.match(Pr.composeVideoPrompt("magi-2", plan, plan.beats[0]), /in natural Japanese: "こんにちは"/);
  const frame = JSON.parse(Pr.firstFramePrompt(plan, plan.beats[0], ["mia"]));
  assert.match(frame.subjects[0].description, /Mia \(the character from image 1\): yellow raincoat/);
  assert.match(frame.style, /^anime style; .*blank signage/);
  assert.ok(!/\bno\b/i.test(JSON.stringify(frame)), "FLUX.2 has no negatives: constraints are written as what to show");
  const c = Pr.castPortraitPrompts(plan, plan.cast[0], true);
  assert.match(c.headshot, /^Using the character in image 1, keep the face/);
  assert.match(c.fullBody, /from head to shoes/);
  assert.match(c.fullBody, /One single view of this one character only/);
});

// ---------------------------------------------------------------- script check
await test("script check: free rules, then the review; the worst verdict wins", async () => {
  const input = { ...base, text: "Mia: hi\nLeo: hi", targetSeconds: 30 };
  const good = await SC.checkScript({ ...input, text: "Scene 1\nMia: Who's there?\nShe grabs a bat.\nScene 2\nLeo: Just me." }, null);
  assert.deepEqual([good.verdict, good.reviewed, good.costUsd], ["good", false, 0]);
  const long = await SC.checkScript({ ...input, text: `Mia: ${"word ".repeat(120)}`, targetSeconds: 15 }, null);
  assert.equal(long.verdict, "needs_work");
  assert.match(long.issues[0].problem, /need about 75 s, but the video is 15 s/);
  const unnamed = SC.scriptRules({ ...input, text: 'Scene 1\n"Who is it?"\nMia: Me.' });
  assert.ok(unnamed.issues.some((i) => /no speaker/.test(i.problem)));
  const timed = SC.scriptRules({ ...input, text: "0-7 sec: Mia: Hi.\n7-14 sec: Leo: Hey." });
  assert.equal(timed.targetSeconds, 14);
  assert.ok(!timed.issues.some((i) => /timing|scene break/i.test(i.problem)), "the user's timing is never a problem");
  const llm = G.scriptedLlm({ check: [{ verdict: "fixable", score: 6, summary: "Good hook, weak ending.", strengths: ["tight dialogue"], issues: [{ severity: "warning", quote: "Just me.", problem: "The ending has no payoff.", fix: "Reveal what Leo is holding." }] }] });
  const reviewed = await SC.checkScript({ ...input, text: "Scene 1\nMia: Who's there?\nScene 2\nLeo: Just me." }, llm);
  assert.deepEqual([reviewed.verdict, reviewed.score, reviewed.reviewed], ["fixable", 6, true]);
  assert.ok(reviewed.issues.some((i) => i.source === "review" && /no payoff/.test(i.problem)));
  assert.deepEqual(P.apportion(30, [10, 10, 10], [4, 2, 4]), [10, 10, 10]);
  assert.deepEqual(P.apportion(30, [10, 10, 10], [20, 2, 2]), [20, 5, 5]);
  assert.equal(P.apportion(7, [1, 2, 3], [0, 0, 0]).reduce((a, b) => a + b), 7);
  assert.equal(llm.calls[0].thinking, "low");
  const rw = await SC.rewriteScript(input, G.scriptedLlm({ rewrite: [{ script: "Mia: Hi!\nLeo: Hey.", changes: ["tightened"] }] }));
  assert.equal(rw.script, "Mia: Hi!\nLeo: Hey.");
});

// ---------------------------------------------------------------- Gemini client
await test("Gemini on Atlas: only documented fields, schema in the instructions, both reply shapes, cost counted", async () => {
  const sent = [];
  const fake = async (url, init) => {
    const body = JSON.parse(init.body);
    sent.push({ url, body, auth: init.headers.Authorization });
    return Response.json({
      data: {
        candidates: [{ content: { parts: [{ text: "thinking…", thought: true }, { text: '```json\n{"ok":true}\n```' }] }, finishReason: "STOP" }],
        usageMetadata: { promptTokenCount: 10_000, candidatesTokenCount: 1000, thoughtsTokenCount: 3000, cachedContentTokenCount: 4000 },
      },
    });
  };
  const llm = G.geminiAtlas({ apiKey: "k", fetch: fake });
  const r = await llm.json({ task: "story", system: "sys", user: "u", schema: { type: "object" }, thinking: "high" });
  assert.deepEqual(r.value, { ok: true });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, "https://api.atlascloud.ai/v1/models/google/gemini-4-hydrogen:generateContent");
  assert.deepEqual(Object.keys(sent[0].body).sort(), ["contents", "generationConfig", "systemInstruction"]);
  assert.deepEqual(Object.keys(sent[0].body.generationConfig).sort(), ["maxOutputTokens", "temperature"]);
  assert.match(sent[0].body.systemInstruction.parts[0].text, /^sys\n\nReply with one JSON object only[\s\S]*\{"type":"object"\}$/);
  // 6000 fresh × $1.5/M + 4000 cached × $0.075/M + 4000 out × $7.5/M
  assert.equal(r.costUsd, 0.0393);
  // Atlas's own reply shape (OpenAI chat.completion).
  const chat = G.geminiAtlas({ apiKey: "k", fetch: async () => Response.json({ object: "chat.completion", choices: [{ index: 0, message: { role: "assistant", content: 'Sure: {"title":"Boat"}' }, finish_reason: "stop" }], usage: { prompt_tokens: 2000, completion_tokens: 400, total_tokens: 2400 } }) });
  const c = await chat.json({ task: "story", system: "s", user: "u", schema: {} });
  assert.deepEqual([c.value, c.costUsd], [{ title: "Boat" }, 0.006]);
  const filtered = G.geminiAtlas({ apiKey: "k", fetch: async () => Response.json({ choices: [{ message: { content: "" }, finish_reason: "content_filter" }] }) });
  await assert.rejects(filtered.json({ task: "t", system: "", user: "", schema: {} }), (e) => e.kind === "blocked");
  const blocked = G.geminiAtlas({ apiKey: "k", fetch: async () => Response.json({ promptFeedback: { blockReason: "SAFETY" } }) });
  await assert.rejects(blocked.json({ task: "t", system: "", user: "", schema: {} }), (e) => e.kind === "blocked");
  await assert.rejects(G.geminiAtlas({ apiKey: "" }).json({ task: "t", system: "", user: "", schema: {} }), (e) => e.kind === "config");
});

await test("Atlas chat planner: GLM 5.4 by default, JSON mode then plain on a 400, schema in the system message, cost at GLM rates", async () => {
  const A = await loadScriptModule("lib/llm/atlas.ts");
  const sent = [];
  const fake = async (url, init) => {
    const body = JSON.parse(init.body);
    sent.push({ url, body });
    if (body.response_format) return new Response('{"code":400,"msg":"bad request"}', { status: 400 });
    return Response.json({ choices: [{ message: { role: "assistant", content: '{"title":"Boat"}' }, finish_reason: "stop" }], usage: { prompt_tokens: 10_000, completion_tokens: 1000 } });
  };
  const llm = A.atlasPlanner({ apiKey: "k", fetch: fake });
  assert.equal(llm.id, "atlas:zai-org/glm-5.4");
  const r = await llm.json({ task: "story", system: "sys", user: "u", schema: { type: "object" }, temperature: 0.9 });
  assert.deepEqual(r.value, { title: "Boat" });
  assert.equal(sent.length, 2);
  assert.equal(sent[0].url, "https://api.atlascloud.ai/v1/chat/completions");
  assert.deepEqual([sent[0].body.model, sent[0].body.response_format, sent[1].body.response_format, sent[1].body.temperature], ["zai-org/glm-5.4", { type: "json_object" }, undefined, 0.9]);
  assert.deepEqual(sent[1].body.messages.map((m) => m.role), ["system", "user"]);
  assert.match(sent[1].body.messages[0].content, /^sys\n\nReply with one JSON object only[\s\S]*\{"type":"object"\}$/);
  // 10000 × $1.4/M + 1000 × $4.4/M
  assert.equal(r.costUsd, 0.0184);
  assert.equal(A.atlasPlanner({ apiKey: "k", model: "google/gemini-4-hydrogen" }).id, "gemini-atlas");
  assert.equal(A.atlasPlanner({ apiKey: "k", model: " moonshotai/kimi-k3.1-pro " }).id, "atlas:moonshotai/kimi-k3.1-pro");
  const down = A.atlasPlanner({ apiKey: "k", fetch: async () => new Response("nope", { status: 503 }) });
  await assert.rejects(down.json({ task: "t", system: "", user: "", schema: {} }), (e) => e.kind === "http" && e.status === 503);
  await assert.rejects(A.atlasPlanner({ apiKey: " " }).json({ task: "t", system: "", user: "", schema: {} }), (e) => e.kind === "config");
});

// ---------------------------------------------------------------- D1: plan → save → render
const EL = await loadScriptModule("lib/audio/elevenlabs.ts");
const ASM = await loadScriptModule("lib/engine/assemble.ts");
const proxy = await getPlatformProxy({ configPath: "wrangler.studio-test.jsonc", persist: false, envFiles: [] });
try {
  const d1 = proxy.env.DB;
  for (const file of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await d1.prepare(stmt).run();
  }
  const run = (sql, ...a) => d1.prepare(sql).bind(...a).run();
  const one = (sql, ...a) => d1.prepare(sql).bind(...a).first();
  async function episode(userId, over = {}) {
    const project = crypto.randomUUID(), id = crypto.randomUUID();
    await run("insert into studio_projects (id, user_id, format) values (?, ?, 'clip')", project, userId);
    await run("insert into studio_episodes (id, user_id, project_id, number, target_seconds, input_mode, input, tier, look) values (?, ?, ?, 1, ?, ?, ?, ?, 'cinematic')",
      id, userId, project, over.seconds ?? 30, over.mode ?? "idea", over.input ?? "a girl hears a noise at night", over.tier ?? "best");
    return id;
  }
  const U = crypto.randomUUID();
  await run("insert into user (id, email) values (?, 'p@example.test')", U);
  await run("insert into credit_accounts (user_id, balance) values (?, 5000)", U);

  await test("plan → saved on the episode → rendered by the engine (mock, $0)", async () => {
    const ep = await episode(U);
    const saved = await PE.planAndSaveEpisode({ d1, llm: llmWith(story()), mediaBaseUrl: "https://media.example.test" }, { episodeId: ep, userId: U });
    const row = await one("select status, title, estimate_credits, plan from studio_episodes where id = ?", ep);
    assert.deepEqual([row.status, row.title, row.estimate_credits], ["planned", "Who's There", saved.estimateCredits]);
    // Three 10 s Seedance 2.5 Flash beats at 452 credits each (the per-second table rounds up: 46/s),
    // plus the assembly overhead (4 credits a second).
    assert.equal(saved.estimateCredits, 3 * 452 + 4 * 30);
    let clock = Date.parse("2026-12-06T10:00:00Z");
    const deps = {
      d1, mock: true, gate: Prov.memoryGate(), copy: async () => ({ bytes: 1 }), save: async () => ({ bytes: 1 }), mediaBaseUrl: "https://media.example.test", maxUsdPerDay: 10,
      audio: EL.mockAudio({ fixtureBaseUrl: "https://media.example.test/fx" }), assembler: ASM.mockAssembler(),
      voices: async () => [{ voiceId: "v1", name: "A", description: "", labels: { gender: "female" } }, { voiceId: "v2", name: "B", description: "", labels: { gender: "male" } }],
      adapters: { mock: M.mockAdapter({ fixtureBaseUrl: "https://media.example.test/fx", now: () => clock }) },
      now: () => new Date(clock), wait: async (ms) => { clock += ms; },
    };
    const step = { do: async (_n, fn) => JSON.parse(JSON.stringify(await fn())), sleep: async (_n, s) => { clock += s * 1000; } };
    const out = await E.runEpisode(step, deps, { episodeId: ep, userId: U, runId: "r1" });
    assert.equal(out.status, "ready", out.message);
    assert.ok(out.output, "assembled");
    // What the Plan screen showed is what the render charged.
    assert.equal(out.creditsCharged, saved.estimateCredits);
    assert.equal((await one("select balance from credit_accounts where user_id = ?", U)).balance, 5000 - saved.estimateCredits);
  });

  await test("planning refuses: rendering episodes, empty input, someone else's episode", async () => {
    const ep = await episode(U);
    await run("update studio_episodes set status = 'rendering' where id = ?", ep);
    await assert.rejects(PE.planAndSaveEpisode({ d1, llm: null, mediaBaseUrl: "https://m" }, { episodeId: ep, userId: U }), (e) => e.status === 409);
    const empty = await episode(U, { input: "  " });
    await assert.rejects(PE.planAndSaveEpisode({ d1, llm: null, mediaBaseUrl: "https://m" }, { episodeId: empty, userId: U }), (e) => e.status === 400);
    const other = crypto.randomUUID();
    await run("insert into user (id, email) values (?, 'o@example.test')", other);
    await assert.rejects(PE.planAndSaveEpisode({ d1, llm: null, mediaBaseUrl: "https://m" }, { episodeId: await episode(U), userId: other }), (e) => e.status === 404);
  });

  await test("a script episode plans with no model at all (mock mode)", async () => {
    const ep = await episode(U, { mode: "script", input: "0-7 sec: Mia: Who's there?\n7-14 sec: Leo: Just me.", tier: "better" });
    const saved = await PE.planAndSaveEpisode({ d1, llm: null, mediaBaseUrl: "https://m" }, { episodeId: ep, userId: U });
    assert.equal(saved.fallback, true);
    assert.deepEqual(saved.plan.beats.map((b) => b.seconds), [7, 7]);
    assert.deepEqual(saved.plan.beats.map((b) => b.dialogue[0].text), ["Who's there?", "Just me."]);
    assert.equal(saved.costUsd, 0);
  });
} finally {
  await proxy.dispose();
}

if (failed) {
  console.error(`\n${failed} planner test(s) failed`);
  process.exit(1);
}
console.log("\nplanner tests passed");

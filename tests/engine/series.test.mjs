// Studio R3 (saved characters and series), $0: the character library and
// its consent, the character job's credits, saved cast in plans, series
// bible and release plan, and Make it a series, on an in-memory D1.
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

const C = await loadScriptModule("lib/studio/characters.ts");
const CA = await loadScriptModule("lib/engine/character-assets.ts");
const CJ = await loadScriptModule("lib/engine/character-job.ts");
const Prov = await loadScriptModule("lib/providers/index.ts");
const Mock = await loadScriptModule("lib/providers/adapters/mock.ts");
const EL = await loadScriptModule("lib/audio/elevenlabs.ts");
const ASM = await loadScriptModule("lib/engine/assemble.ts");
const Make = await loadScriptModule("lib/studio/make.ts");
const P = await loadScriptModule("lib/engine/planner.ts");
const PE = await loadScriptModule("lib/engine/plan-episode.ts");
const A = await loadScriptModule("lib/engine/assets.ts");
const G = await loadScriptModule("lib/llm/gemini.ts");
const U = "user-1";
const up = (name, u = U) => `studio/${u}/uploads/${name}`;

// ---------------------------------------------------------------- C1/C2 checks
await test("character form: a name, then photos with consent (D12) or a described look; a catalog voice", () => {
  assert.equal(C.checkCharacter(U, {}).error, "Give your character a name.");
  assert.match(C.checkCharacter(U, { name: "x".repeat(41), look: "y" }).error, /under 40/);
  assert.equal(C.checkCharacter(U, { name: "Mia" }).error, "Add photos or describe how your character looks.");
  assert.equal(C.checkCharacter(U, { name: "Mia", photos: [up("a.png")] }).error, "Tick \"This is me, or I have this person's permission.\" to use the photos.");
  assert.equal(C.checkCharacter(U, { name: "Mia", photos: [up("a.png", "other")], consent: true }).error, "A photo isn't one of your uploads. Upload it again.");
  assert.match(C.checkCharacter(U, { name: "Mia", photos: [1, 2, 3, 4, 5].map((i) => up(`${i}.png`)), consent: true }).error, /up to 4/);
  assert.equal(C.checkCharacter(U, { name: "Mia", look: "red hair", voiceId: "bad id!" }).error, "Pick a voice from the list.");
  assert.deepEqual(C.checkCharacter(U, { name: "  Mia  Rose ", look: " 28, red   hair ", voiceId: "EXAVITQu4vr4xnSDxMaL" }).input, { name: "Mia Rose", look: "28, red hair", voiceId: "EXAVITQu4vr4xnSDxMaL", photos: [], consent: false });
  assert.deepEqual(C.checkCharacter(U, { name: "Mia", photos: [up("a.png"), up("b.png")], consent: true }).input, { name: "Mia", look: "", voiceId: null, photos: [up("a.png"), up("b.png")], consent: true });
});

await test("character job plan: photos → headshot and full body from them; a look → text then full body from the headshot; price", () => {
  const ctx = { userId: U, runId: "r1", mediaBaseUrl: "https://m" };
  const fromPhotos = CA.characterAssets({ id: "c1", name: "Mia", look: "", voiceId: "v123", photoKeys: [up("a.png"), up("b.png")] }, ctx);
  assert.deepEqual(fromPhotos.map((a) => [a.name, a.key]), [["headshot", `studio/${U}/characters/c1/headshot-r1.png`], ["fullbody", `studio/${U}/characters/c1/fullbody-r1.png`], ["voice", `studio/${U}/characters/c1/voice-v123-r1.mp3`]]);
  assert.deepEqual(fromPhotos[0].request.images, [`https://m/${up("a.png")}`, `https://m/${up("b.png")}`]);
  assert.deepEqual(fromPhotos[1].after, [], "the full body comes from the photo");
  assert.match(fromPhotos[0].request.prompt, /Using the character in image 1/);
  assert.match(fromPhotos[2].text, /^Hi, I'm Mia\./);
  const fromLook = CA.characterAssets({ id: "c2", name: "Leo", look: "40, grey beard", voiceId: null, photoKeys: [] }, ctx);
  assert.deepEqual(fromLook.map((a) => a.name), ["headshot", "fullbody"], "no voice, no sample");
  assert.equal(fromLook[0].request.images, undefined);
  assert.deepEqual(fromLook[1].after, ["headshot"]);
  assert.deepEqual(CA.characterAssets({ id: "c2", name: "Leo", look: "x", voiceId: "v123", photoKeys: [] }, ctx, { images: false, voice: true }).map((a) => a.name), ["voice"], "a new voice only remakes the sample");
  const price = CA.characterPrice({ photos: false, voice: true });
  assert.ok(price > CA.characterPrice({ photos: false, voice: false }) && CA.characterPrice({ photos: false, voice: false }) > 0);
  assert.equal(price, CA.characterCredits(CA.characterAssets({ id: "x", name: "Character", look: "x", voiceId: "v", photoKeys: [] }, ctx)), "the form's price is what the job holds");
});


// ---------------------------------------------------------------- C3 saved cast in plans
const SID = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
await test("Cast pill: castIds are checked (ids, no repeats, up to 4) and stored in style_lock", () => {
  const base = { mode: "idea", text: "A heist", format: "drama" };
  assert.deepEqual(Make.checkBrief(U, { ...base, castIds: [SID[0], SID[0], SID[1]] }).brief.castIds, SID, "repeats dropped");
  assert.equal(Make.checkBrief(U, base).brief.castIds, undefined);
  assert.equal(Make.checkBrief(U, { ...base, castIds: ["nope"] }).error, "Pick your characters from the Cast list.");
  const five = [1, 2, 3, 4, 5].map((i) => `0000000${i}-0000-4000-8000-000000000000`);
  assert.equal(Make.checkBrief(U, { ...base, castIds: five }).error, "Pick up to 4 characters.");
  const preset = Make.checkBrief(U, { presetId: "anime-moment", presetInputs: { text: "First snow" }, castIds: [SID[1]] });
  assert.deepEqual(preset.brief.castIds, [SID[1]], "a preset video can cast saved characters too");
  const rows = Make.rowsForBrief(Make.checkBrief(U, { ...base, castIds: [SID[0]] }).brief);
  assert.deepEqual(rows.project.styleLock.cast, [SID[0]]);
  assert.equal(Make.rowsForBrief(Make.checkBrief(U, base).brief).project.styleLock.cast, undefined);
  assert.deepEqual(PE.savedCastIds(JSON.stringify([SID[0], "x", SID[0], SID[1]])), SID);
  assert.deepEqual(PE.savedCastIds("not json"), []);
});

const storyReply = (over = {}) => ({
  analysis: {}, title: "The Vault", logline: "x", look: "x", musicMood: "Suspense",
  narration: { voice: "none", person: "third", pronoun: "they", voiceStyle: "", castId: "" },
  cast: [{ id: "mia", name: "Mia", look: "a girl with a red scarf", voice: "bright" }, { id: "guard", name: "Guard", look: "old guard", voice: "gruff" }],
  places: [{ id: "vault", look: "bank vault" }],
  lines: [{ id: "L1", kind: "dialogue", speaker: "mia", text: "Open it.", delivery: "" }],
  beats: [
    { summary: "Mia faces the guard.", seconds: 10, placeId: "vault", castIds: ["mia", "guard"], lineIds: ["L1"], onScreenText: "", clipType: "ai_video" },
    { summary: "The door swings open.", seconds: 10, placeId: "vault", castIds: [], lineIds: [], onScreenText: "", clipType: "ai_video" },
  ],
  endCardText: "",
  ...over,
});
const shotsReply = (req) => {
  const seconds = JSON.parse(/BEAT LENGTHS \(seconds, by index\): (\[[^\]]*\])/.exec(req.user)[1]);
  const st = JSON.parse(req.user.split("STORY:\n")[1]);
  return { beats: seconds.map((sec, i) => ({ index: i, shots: [{ seconds: sec, framing: "medium shot", camera: "static", action: "They wait", lineIds: st.beats[i].lineIds }], frame: { scene: "a vault" }, overlays: [], sensitive: false })) };
};
const planBase = { mode: "idea", text: "Mia robs a bank vault", targetSeconds: 20, format: "drama", look: "cinematic", aspect: "9:16", language: "en", tier: "better", captionStyle: "auto" };
const savedMia = { savedId: SID[0], name: "Mia Stone", look: "28, short black bob, yellow raincoat" };
const savedRex = { savedId: SID[1], name: "Rex", look: "a scruffy brown terrier" };

await test("planner: saved characters keep their exact names and looks, carry savedId, and are told to the model", async () => {
  const llm = G.scriptedLlm({ story: [storyReply()], shots: shotsReply });
  const { plan } = await P.planEpisode({ ...planBase, savedCast: [savedMia, savedRex] }, llm);
  assert.match(llm.calls[0].system, /THE USER'S OWN CHARACTERS/);
  assert.match(llm.calls[0].system, /- Mia Stone: 28, short black bob, yellow raincoat/);
  const mia = plan.cast.find((c) => c.savedId === SID[0]);
  assert.deepEqual([mia.id, mia.name, mia.look], ["mia", "Mia Stone", savedMia.look], "the story's Mia is the saved Mia (first name)");
  const rex = plan.cast.find((c) => c.savedId === SID[1]);
  assert.deepEqual([rex.name, rex.look], ["Rex", savedRex.look], "a character the story left out is added");
  assert.ok(plan.beats.some((b) => b.castIds.includes(rex.id)), "and is on screen (the scene with nobody in it)");
  assert.equal(plan.cast.find((c) => c.id === "guard").savedId, undefined, "the planner may add others");
  // Mock mode (no model): the picked characters are the cast of every clip.
  const mock = await P.planEpisode({ ...planBase, savedCast: [savedRex] }, null);
  assert.deepEqual(mock.plan.cast.map((c) => [c.name, c.savedId]), [["Rex", SID[1]]]);
  assert.ok(mock.plan.beats.filter((b) => b.source === "ai_video").every((b) => b.castIds.includes(mock.plan.cast[0].id)));
});

await test("saved cast reach the plan with their pictures and voice, so no new sheet or sample is made", async () => {
  const { plan } = await P.planEpisode({ ...planBase, savedCast: [savedMia] }, G.scriptedLlm({ story: [storyReply()], shots: shotsReply }));
  const char = { id: SID[0], name: "Mia Stone", look: savedMia.look, voiceId: "EXAVITQu4vr4xnSDxMaL", voiceSampleKey: `studio/${U}/characters/${SID[0]}/voice-EXAVITQu4vr4xnSDxMaL-r1.mp3`, headshotKey: "studio/h.png", fullBodyKey: "studio/f.png", photoKeys: [up("a.png")] };
  const withRefs = PE.savedCastRefs(plan, [char]);
  const mia = withRefs.cast.find((c) => c.savedId === SID[0]);
  assert.deepEqual(mia.refs, { photo: up("a.png"), headshot: "studio/h.png", fullBody: "studio/f.png" });
  assert.equal(mia.voiceId, char.voiceId);
  assert.equal(mia.voiceSample, char.voiceSampleKey);
  assert.ok(mia.voiceSampleSeconds > 0);
  const { assets, plan: after } = A.planAssets(withRefs, { userId: U, episodeId: "e1", runId: "r1", mediaBaseUrl: "https://m" });
  assert.ok(!assets.some((a) => a.castId === mia.id), "no headshot, full body or voice sample for a saved character");
  assert.ok(assets.some((a) => a.kind === "image" && a.castId === "guard"), "other cast still get theirs");
  const kept = after.cast.find((c) => c.id === mia.id);
  assert.equal(kept.voiceSample, char.voiceSampleKey, "the library sample is reused (Better uses voice references)");
  assert.equal(PE.savedCastRefs(plan, []), plan);
});

const proxy = await getPlatformProxy({ configPath: "wrangler.studio-test.jsonc", persist: false, envFiles: [] });
try {
  const d1 = proxy.env.DB;
  for (const file of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await d1.prepare(stmt).run();
  }
  const run = (sql, ...a) => d1.prepare(sql).bind(...a).run();
  const user = crypto.randomUUID(), other = crypto.randomUUID();
  for (const [u, e] of [[user, "c@example.test"], [other, "o@example.test"]]) {
    await run("insert into user (id, email) values (?, ?)", u, e);
    await run("insert into credit_accounts (user_id, balance) values (?, 5000)", u);
  }

  await test("library: create (making) → finish → list; edit, archive, restore; only the owner sees it", async () => {
    const input = C.checkCharacter(user, { name: "Mia", photos: [up("a.png", user)], consent: true, voiceId: "EXAVITQu4vr4xnSDxMaL" }).input;
    const id = await C.createCharacter(d1, user, input);
    let c = await C.getCharacter(d1, user, id);
    assert.deepEqual([c.status, c.source, c.saved, c.consent, c.photoKeys], ["making", "upload", true, true, [up("a.png", user)]]);
    assert.equal(await C.getCharacter(d1, other, id), null, "scoped by user");
    await C.finishCharacter(d1, user, id, { ok: true, headshotKey: "h.png", fullBodyKey: "f.png", voiceSampleKey: "v.mp3" });
    c = await C.getCharacter(d1, user, id);
    assert.deepEqual([c.status, c.headshotKey, c.fullBodyKey, c.voiceSampleKey], ["ready", "h.png", "f.png", "v.mp3"]);
    assert.deepEqual((await C.listCharacters(d1, user)).map((x) => x.id), [id]);
    assert.deepEqual(await C.listCharacters(d1, other), []);

    const same = await C.updateCharacter(d1, user, id, { name: "Mia Rose" });
    assert.deepEqual(same.remake, { images: false, voice: false }, "a new name makes nothing again");
    const changed = await C.updateCharacter(d1, user, id, { look: "now with a scar", voiceId: "pNInz6obpgDQGcFmaJgB" });
    assert.deepEqual(changed.remake, { images: true, voice: true });
    assert.equal((await C.updateCharacter(d1, other, id, { name: "x" })).error, "Character not found.");
    assert.ok(await C.startRemake(d1, user, id));
    assert.ok(!(await C.startRemake(d1, user, id)), "already making");
    assert.match((await C.updateCharacter(d1, user, id, { name: "y" })).error, /still being made/);
    await C.finishCharacter(d1, user, id, { ok: false, error: "The image model refused this look." });
    c = await C.getCharacter(d1, user, id);
    assert.deepEqual([c.status, c.error, c.headshotKey], ["failed", "The image model refused this look.", "h.png"], "a failed remake keeps the old pictures");

    assert.ok(!(await C.archiveCharacter(d1, other, id)));
    assert.ok(await C.archiveCharacter(d1, user, id));
    assert.deepEqual(await C.listCharacters(d1, user), []);
    assert.deepEqual((await C.listCharacters(d1, user, { archived: true })).map((x) => x.id), [id]);
    await C.archiveCharacter(d1, user, id, false);
    assert.equal((await C.listCharacters(d1, user)).length, 1);
    assert.deepEqual(await C.charactersById(d1, user, [id]), [], "a failed character can't be cast");
    await C.finishCharacter(d1, user, id, { ok: true });
    assert.deepEqual((await C.charactersById(d1, user, [id, "nope"])).map((x) => x.id), [id]);
    assert.deepEqual(await C.charactersById(d1, other, [id]), []);
    // Old rows (before 0005) stay out of the library.
    await run("insert into studio_cast (id, user_id, name) values (?, ?, 'Old')", crypto.randomUUID(), user);
    assert.equal((await C.listCharacters(d1, user)).length, 1);
  });

  await test("Save character on a finished video (D13): stored once, with its pictures and voice", async () => {
    const project = crypto.randomUUID(), ep = crypto.randomUUID();
    await run("insert into studio_projects (id, user_id, format) values (?, ?, 'clip')", project, user);
    const plan = {
      version: 1, title: "T", format: "drama", look: "cinematic", aspect: "9:16", language: "en", targetSeconds: 10, tier: "good", captionStyle: "auto",
      cast: [
        { id: "leo", name: "Leo", look: "40, grey beard", voice: "deep", voiceId: "pNInz6obpgDQGcFmaJgB", voiceSample: "s.mp3", refs: { headshot: "lh.png", fullBody: "lf.png" } },
        { id: "kid", name: "Kid", look: "8, freckles" },
      ],
      places: [],
      beats: [{ id: "b1", source: "ai_video", seconds: 10, prompt: "x", castIds: ["leo"], dialogue: [], mode: "text", shots: [{ at: 0, until: 10, framing: "wide", camera: "static", action: "Leo waits" }] }],
    };
    await run("insert into studio_episodes (id, user_id, project_id, number, target_seconds, plan, status) values (?, ?, ?, 1, 10, ?, 'ready')", ep, user, project, JSON.stringify(plan));
    assert.equal(await C.listCharacters(d1, user).then((l) => l.some((c) => c.name === "Leo")), false, "hidden until saved");
    const saved = await C.saveFromVideo(d1, user, ep, "leo");
    assert.ok(saved.ok, saved.error);
    const c = await C.getCharacter(d1, user, saved.id);
    assert.deepEqual([c.name, c.look, c.source, c.headshotKey, c.fullBodyKey, c.voiceId, c.voiceSampleKey, c.originEpisodeId, c.status], ["Leo", "40, grey beard", "from_video", "lh.png", "lf.png", "pNInz6obpgDQGcFmaJgB", "s.mp3", ep, "ready"]);
    assert.equal((await C.saveFromVideo(d1, user, ep, "leo")).id, saved.id, "saving twice keeps one");
    assert.equal((await C.saveFromVideo(d1, user, ep, "kid")).error, "Make the video first, so the character has its pictures.");
    assert.equal((await C.saveFromVideo(d1, user, ep, "nobody")).error, "That character isn't in this video.");
    assert.equal((await C.saveFromVideo(d1, other, ep, "leo")).error, "Video not found.");
  });

  await test("planning with the Cast pill: the user's own ready characters, with their library pictures; used in N videos", async () => {
    const mk = async (u, name, look) => {
      const id = await C.createCharacter(d1, u, C.checkCharacter(u, { name, look, voiceId: "EXAVITQu4vr4xnSDxMaL" }).input);
      await C.finishCharacter(d1, u, id, { ok: true, headshotKey: `studio/${u}/characters/${id}/headshot-r1.png`, fullBodyKey: `studio/${u}/characters/${id}/fullbody-r1.png`, voiceSampleKey: `studio/${u}/characters/${id}/voice-EXAVITQu4vr4xnSDxMaL-r1.mp3` });
      return id;
    };
    const nova = await mk(user, "Nova", "30, silver hair, leather jacket");
    const theirs = await mk(other, "Spy", "trench coat");
    const brief = Make.checkBrief(user, { mode: "idea", text: "Nova cracks a safe", format: "drama", look: "cinematic", length: "15", castIds: [nova, theirs] }).brief;
    const S = await loadScriptModule("lib/studio/make-store.ts");
    const epId = await S.createEpisode(d1, user, brief);
    const saved = await PE.planAndSaveEpisode({ d1, llm: null, mediaBaseUrl: "https://m" }, { episodeId: epId, userId: user });
    assert.deepEqual(saved.plan.cast.map((c) => [c.name, c.savedId, c.refs?.headshot]), [["Nova", nova, `studio/${user}/characters/${nova}/headshot-r1.png`]], "someone else's character is ignored");
    assert.equal(saved.plan.cast[0].look, "30, silver hair, leather jacket");
    assert.equal((await C.usedIn(d1, user, [nova]))[nova], 1);
  });
  // ---------------------------------------------------------------- C2 the character job
  let clock = Date.parse("2026-12-06T10:00:00Z");
  const now = () => new Date(clock);
  const fakeStep = () => ({ names: [], async do(name, fn) { this.names.push(name); const v = await fn(); return v === undefined ? v : JSON.parse(JSON.stringify(v)); }, async sleep(name, s) { this.names.push(name); clock += s * 1000; } });
  const deps = (over = {}) => ({
    d1,
    adapters: { mock: Mock.mockAdapter({ fixtureBaseUrl: "https://media.example.test/fx", now: () => clock }) },
    mock: true,
    gate: Prov.memoryGate(),
    copy: async () => ({ bytes: 1 }),
    save: async () => ({ bytes: 1 }),
    audio: EL.mockAudio({ fixtureBaseUrl: "https://media.example.test/fx" }),
    assembler: ASM.mockAssembler(),
    voices: async () => [],
    mediaBaseUrl: "https://media.example.test",
    maxUsdPerDay: 10,
    now,
    wait: async (ms) => { clock += ms; },
    ...over,
  });
  const balance = async (u) => (await d1.prepare("select balance from credit_accounts where user_id = ?").bind(u).first()).balance;
  const debit = (u, ref) => d1.prepare("select amount, charge_state from credit_transactions where user_id = ? and reference_id = ? and type = 'debit'").bind(u, ref).first();

  await test("character job: holds the shown price, makes the pictures and the sample, settles; a replay changes nothing", async () => {
    const id = await C.createCharacter(d1, user, C.checkCharacter(user, { name: "Mia", look: "28, short black bob", voiceId: "mock-voice-female" }).input);
    const before = await balance(user);
    const input = { kind: "character", castId: id, userId: user, runId: "r1", images: true, voice: true };
    const out = await CJ.runCharacterJob(fakeStep(), deps(), input);
    const price = CA.characterPrice({ photos: false, voice: true, name: "Mia" });
    assert.deepEqual(out, { ok: true, credits: price });
    assert.equal(await balance(user), before - price);
    assert.deepEqual({ ...(await debit(user, `char:${id}:r1`)) }, { amount: -price, charge_state: "settled" });
    const c = await C.getCharacter(d1, user, id);
    assert.deepEqual([c.status, c.headshotKey, c.fullBodyKey, c.voiceSampleKey], ["ready", `studio/${user}/characters/${id}/headshot-r1.png`, `studio/${user}/characters/${id}/fullbody-r1.png`, `studio/${user}/characters/${id}/voice-mock-voice-female-r1.mp3`]);
    const renders = (await d1.prepare("select kind, status, episode_id from renders where id like ?").bind(`char:${id}:r1:%`).all()).results;
    assert.deepEqual(renders.map((r) => [r.kind, r.status, r.episode_id]).sort(), [["audio", "succeeded", null], ["image", "succeeded", null], ["image", "succeeded", null]]);
    assert.deepEqual(await CJ.runCharacterJob(fakeStep(), deps(), input), out, "same run again");
    assert.equal(await balance(user), before - price, "charged once");
  });

  await test("character job: a refused picture gives the hold back and marks the character failed; too few credits holds nothing", async () => {
    const id = await C.createCharacter(d1, user, C.checkCharacter(user, { name: "Rex", look: "a knight [mock:refuse]" }).input);
    const before = await balance(user);
    const out = await CJ.runCharacterJob(fakeStep(), deps(), { kind: "character", castId: id, userId: user, runId: "r1", images: true, voice: false });
    assert.equal(out.ok, false);
    assert.match(out.message, /refused/i);
    assert.equal(await balance(user), before, "refunded");
    assert.equal((await debit(user, `char:${id}:r1`)).charge_state, "refunded");
    const c = await C.getCharacter(d1, user, id);
    assert.equal(c.status, "failed");
    assert.match(c.error, /refused/i);

    const poor = crypto.randomUUID();
    await run("insert into user (id, email) values (?, 'poor@example.test')", poor);
    await run("insert into credit_accounts (user_id, balance) values (?, 1)", poor);
    const pid = await C.createCharacter(d1, poor, C.checkCharacter(poor, { name: "Ann", look: "x" }).input);
    const r = await CJ.runCharacterJob(fakeStep(), deps(), { kind: "character", castId: pid, userId: poor, runId: "r1", images: true, voice: false });
    assert.equal(r.ok, false);
    assert.match(r.message, /Not enough credits/);
    assert.equal(await balance(poor), 1);
    assert.equal((await C.getCharacter(d1, poor, pid)).status, "failed");
    assert.equal(await d1.prepare("select count(*) n from renders where user_id = ?").bind(poor).first().then((x) => x.n), 0, "nothing made");
  });
} finally {
  await proxy.dispose();
}

if (failed) { console.error(`${failed} series test(s) failed`); process.exit(1); }
console.log("series tests passed");

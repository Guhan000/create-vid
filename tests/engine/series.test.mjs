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
} finally {
  await proxy.dispose();
}

if (failed) { console.error(`${failed} series test(s) failed`); process.exit(1); }
console.log("series tests passed");

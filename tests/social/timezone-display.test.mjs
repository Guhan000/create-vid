import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  SAVED_SCHEDULE_ZONE_KEY, allTimeZoneOptions, browserTimeZone, canonicalTimeZone, readSavedScheduleZone, saveScheduleZone, formatInZone, formatPublishMoment, isValidTimeZone, sameWallClock,
  suggestedTimeZoneOptions, utcToZonedWallTime, zoneLabel, zoneOffsetLabel, zoneOffsetMinutes, zoneShortName, zonedWallTimeToUtc,
} from "../../lib/time/zone.ts";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");
const WINTER = new Date("2026-01-15T15:30:00Z");
const SUMMER = new Date("2026-07-15T15:30:00Z");

test("legacy and invalid zones are normalised", () => {
  assert.equal(canonicalTimeZone("Asia/Calcutta"), "Asia/Kolkata");
  assert.equal(canonicalTimeZone("Asia/Saigon"), "Asia/Ho_Chi_Minh");
  assert.equal(canonicalTimeZone("America/New_York"), "America/New_York");
  assert.equal(canonicalTimeZone(" Europe/London "), "Europe/London");
  assert.equal(canonicalTimeZone("Etc/UTC"), "UTC");
  assert.equal(canonicalTimeZone("Asia/Kolkata"), "Asia/Kolkata");
  assert.equal(canonicalTimeZone("US/Eastern"), "America/New_York");
  assert.equal(canonicalTimeZone("utc"), "UTC");
  for (const bad of ["", null, undefined, "Not/AZone"]) assert.equal(canonicalTimeZone(bad), "UTC");
  assert.equal(isValidTimeZone("Not/AZone"), false);
  assert.ok(isValidTimeZone(browserTimeZone()));
});

test("labels name the zone and offset, DST-aware", () => {
  assert.equal(zoneLabel("Asia/Calcutta", WINTER), "India Standard Time · GMT+5:30");
  assert.equal(zoneLabel("America/New_York", WINTER), "Eastern Standard Time · GMT-5");
  assert.equal(zoneLabel("America/New_York", SUMMER), "Eastern Daylight Time · GMT-4");
  assert.equal(zoneOffsetLabel("Europe/London", WINTER), "GMT");
  assert.equal(zoneOffsetLabel("Asia/Kathmandu", WINTER), "GMT+5:45");
  assert.equal(zoneLabel("Etc/GMT+5", WINTER), "GMT-5");
  assert.equal(zoneShortName("America/Los_Angeles", SUMMER), "PDT");
  assert.equal(zoneShortName("UTC", WINTER), "GMT");
});

test("the same instant reads in each viewer's own zone with a zone marker", () => {
  assert.equal(formatInZone(WINTER, "Asia/Kolkata"), "Jan 15, 2026, 9:00 PM GMT+5:30");
  assert.equal(formatInZone(WINTER, "America/New_York"), "Jan 15, 2026, 10:30 AM EST");
  assert.equal(formatInZone(WINTER.toISOString(), "Not/AZone"), "Jan 15, 2026, 3:30 PM GMT");
  assert.equal(formatInZone("not a date", "UTC"), "");
  assert.equal(sameWallClock("Asia/Calcutta", "Asia/Kolkata", WINTER), true);
  assert.equal(sameWallClock("Asia/Kolkata", "America/New_York", WINTER), false);
});

test("schedule UI shows times in the viewer zone, not the stored or server zone", async () => {
  const [history, dialog, composer, calendar] = await Promise.all([
    read("app/dashboard/schedule-post/components/PublishingHistory.tsx"),
    read("app/dashboard/schedule-post/components/PostDetailDialog.tsx"),
    read("app/dashboard/schedule-post/SchedulePostDashboard.tsx"),
    read("app/dashboard/schedule-post/components/ScheduleCalendar.tsx"),
  ]);
  assert.doesNotMatch(history + dialog, /formatDateTime\([^)]*post\.timezone\)/);
  assert.match(history, /useViewerTimeZone\(\)/);
  assert.match(dialog, /useViewerTimeZone\(\)/);
  assert.match(calendar, /useViewerTimeZone\(\)/);
  assert.doesNotMatch(composer, /resolvedOptions\(\)\.timeZone/);
});

const utc = (value, zone) => {
  const result = zonedWallTimeToUtc(value, zone);
  return result && [result.date.toISOString(), result.kind];
};

test("a wall time in the chosen zone becomes the right UTC instant", () => {
  assert.deepEqual(utc("2026-11-04T09:00", "America/New_York"), ["2026-11-04T14:00:00.000Z", "exact"]);
  assert.deepEqual(utc("2026-11-04T21:00", "Asia/Calcutta"), ["2026-11-04T15:30:00.000Z", "exact"]);
  assert.deepEqual(utc("2026-07-04T09:00", "America/Los_Angeles"), ["2026-07-04T16:00:00.000Z", "exact"]);
  assert.deepEqual(utc("2026-11-04T09:00", "UTC"), ["2026-11-04T09:00:00.000Z", "exact"]);
  assert.deepEqual(utc("2026-11-04T09:00:00", "UTC"), ["2026-11-04T09:00:00.000Z", "exact"]);
  assert.deepEqual(utc("2026-12-31T23:30", "Pacific/Kiritimati"), ["2026-12-31T09:30:00.000Z", "exact"]);
  for (const bad of ["", "garbage", "2026-02-30T09:00", "2026-11-04T25:00", "2026-11-04"]) assert.equal(zonedWallTimeToUtc(bad, "UTC"), null);
});

test("DST gaps publish at the next real minute and overlaps at the first occurrence", () => {
  // US spring forward: 2:00 -> 3:00 on Mar 8 2026. 2:30 does not exist; publishes 3:30 EDT.
  assert.deepEqual(utc("2026-03-08T02:30", "America/New_York"), ["2026-03-08T07:30:00.000Z", "skipped"]);
  // US fall back: 1:00-2:00 repeats on Nov 1 2026. First 1:30 is EDT (05:30Z).
  assert.deepEqual(utc("2026-11-01T01:30", "America/New_York"), ["2026-11-01T05:30:00.000Z", "repeated"]);
  // Southern hemisphere and Europe.
  assert.deepEqual(utc("2026-10-04T02:30", "Australia/Sydney"), ["2026-10-03T16:30:00.000Z", "skipped"]);
  assert.deepEqual(utc("2026-10-25T01:30", "Europe/London"), ["2026-10-25T00:30:00.000Z", "repeated"]);
  // Either side of the change is ordinary.
  assert.deepEqual(utc("2026-03-08T03:30", "America/New_York"), ["2026-03-08T07:30:00.000Z", "exact"]);
  assert.deepEqual(utc("2026-11-01T02:30", "America/New_York"), ["2026-11-01T07:30:00.000Z", "exact"]);
});

test("instants round-trip back to the picker value and read naturally", () => {
  const instant = new Date("2026-11-04T14:00:00Z");
  assert.equal(utcToZonedWallTime(instant, "America/New_York"), "2026-11-04T09:00");
  assert.equal(utcToZonedWallTime(instant, "Asia/Kolkata"), "2026-11-04T19:30");
  assert.equal(zoneOffsetMinutes("Asia/Kolkata", instant), 330);
  assert.equal(zoneOffsetMinutes("America/New_York", instant), -300);
  assert.equal(formatPublishMoment(instant, "America/New_York"), "Wed, Nov 4 at 9:00 AM EST");
  assert.equal(formatPublishMoment(instant, "Asia/Calcutta"), "Wed, Nov 4 at 7:30 PM GMT+5:30");
  for (const zone of ["America/New_York", "Asia/Kolkata", "Australia/Sydney", "Europe/London"]) {
    const value = utcToZonedWallTime(instant, zone);
    assert.equal(zonedWallTimeToUtc(value, zone).date.toISOString(), instant.toISOString());
  }
});

test("picker offers the device zone first, then suggestions, then every real zone by offset", () => {
  const at = new Date("2026-11-04T14:00:00Z");
  const suggested = suggestedTimeZoneOptions("Asia/Calcutta", "Pacific/Niue", at);
  assert.equal(suggested[0].value, "Asia/Kolkata");
  assert.equal(suggested[0].label, "Kolkata — India Standard Time (GMT+5:30)");
  assert.equal(suggested[1].value, "Pacific/Niue");
  assert.ok(suggested.some((option) => option.value === "America/New_York"));
  assert.equal(new Set(suggested.map((option) => option.value)).size, suggested.length);
  const all = allTimeZoneOptions(at);
  assert.ok(all.length > 300);
  assert.equal(new Set(all.map((option) => option.value)).size, all.length);
  assert.ok(all.every((option) => option.value === "UTC" || !option.value.startsWith("Etc/")));
  assert.ok(all.some((option) => option.value === "Asia/Kolkata") && !all.some((option) => option.value === "Asia/Calcutta"));
  for (let index = 1; index < all.length; index += 1) assert.ok(all[index - 1].offsetMinutes <= all[index].offsetMinutes);
  for (const option of all) assert.equal(option.offsetMinutes, zoneOffsetMinutes(option.value, at), option.value);
});

test("composer schedules in the chosen zone and the server normalises the label", async () => {
  const [composer, actions] = await Promise.all([
    read("app/dashboard/schedule-post/SchedulePostDashboard.tsx"),
    read("app/dashboard/schedule-post/actions.ts"),
  ]);
  assert.match(composer, /zonedWallTimeToUtc\(scheduledAt, zone\)/);
  assert.match(composer, /scheduledAt: publishAt\.date\.toISOString\(\)/);
  assert.match(composer, /timezone: zone, targets/);
  assert.doesNotMatch(composer, /new Date\(scheduledAt\)/);
  assert.match(composer, /<TimeZoneSelect /);
  assert.match(actions, /p_timezone: canonicalTimeZone\(input\.timezone\)/);
});

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
  };
}

test("the last non-device scheduling zone is remembered per browser", () => {
  const storage = memoryStorage();
  assert.equal(readSavedScheduleZone(storage, "Asia/Kolkata"), null);
  saveScheduleZone("America/New_York", storage, "Asia/Kolkata");
  assert.equal(storage.data.get(SAVED_SCHEDULE_ZONE_KEY), "America/New_York");
  assert.equal(readSavedScheduleZone(storage, "Asia/Kolkata"), "America/New_York");
  // Picking the device zone (in any alias) forgets the choice, so the default follows the device again.
  saveScheduleZone("Asia/Calcutta", storage, "Asia/Kolkata");
  assert.equal(storage.data.has(SAVED_SCHEDULE_ZONE_KEY), false);
  // A saved zone that has become the device zone, or junk, is ignored.
  assert.equal(readSavedScheduleZone(memoryStorage({ [SAVED_SCHEDULE_ZONE_KEY]: "America/New_York" }), "America/New_York"), null);
  assert.equal(readSavedScheduleZone(memoryStorage({ [SAVED_SCHEDULE_ZONE_KEY]: "Not/AZone" }), "UTC"), null);
  assert.equal(readSavedScheduleZone(memoryStorage({ [SAVED_SCHEDULE_ZONE_KEY]: "Asia/Calcutta" }), "UTC"), "Asia/Kolkata");
  // Missing or throwing storage (private mode, blocked cookies) never breaks scheduling.
  const throwing = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("full"); }, removeItem() { throw new Error("blocked"); } };
  assert.equal(readSavedScheduleZone(throwing, "UTC"), null);
  assert.doesNotThrow(() => saveScheduleZone("America/New_York", throwing, "UTC"));
  assert.equal(readSavedScheduleZone(null, "UTC"), null);
  assert.doesNotThrow(() => saveScheduleZone("America/New_York", null, "UTC"));
});

test("composer opens in the remembered zone and saves it only after a successful schedule", async () => {
  const composer = await read("app/dashboard/schedule-post/SchedulePostDashboard.tsx");
  assert.match(composer, /scheduleZone \|\| readSavedScheduleZone\(\) \|\| browserTimeZone\(\)/);
  assert.match(composer, /if \(!result\.ok\)[^\n]*\n[\s\S]*?saveScheduleZone\(zone\)[\s\S]*?setModalOpen\(false\)/);
  assert.match(composer, /onScheduleZone\(deviceZone\)/);
});

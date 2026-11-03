import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  browserTimeZone, canonicalTimeZone, formatInZone, isValidTimeZone, sameWallClock, zoneLabel, zoneOffsetLabel, zoneShortName,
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
  assert.match(composer, /timezone: browserTimeZone\(\)/);
  assert.doesNotMatch(composer, /resolvedOptions\(\)\.timeZone/);
});

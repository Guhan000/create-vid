// Display helpers for IANA timezones. Pure Intl, no dependencies, safe in browser and Node.
//
// A post's publish moment is always the UTC `scheduled_at`; the stored `timezone` is only a
// label for where it was scheduled from. These helpers turn either into readable text.

/**
 * Legacy IANA names some browsers/OSes still report, mapped to their current names.
 * Chrome on many systems reports `Asia/Calcutta` for India, for example.
 */
const LEGACY_ZONES: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Asia/Dacca": "Asia/Dhaka",
  "Asia/Thimbu": "Asia/Thimphu",
  "Asia/Ulan_Bator": "Asia/Ulaanbaatar",
  "Europe/Kiev": "Europe/Kyiv",
  "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
  "America/Indianapolis": "America/Indiana/Indianapolis",
  "Atlantic/Faeroe": "Atlantic/Faroe",
  "Pacific/Ponape": "Pacific/Pohnpei",
  "Pacific/Truk": "Pacific/Chuuk",
  "Etc/UTC": "UTC",
  "Etc/GMT": "UTC",
  "GMT": "UTC",
};

const validity = new Map<string, boolean>();

export function isValidTimeZone(timeZone: string | null | undefined): timeZone is string {
  if (!timeZone) return false;
  const cached = validity.get(timeZone);
  if (cached !== undefined) return cached;
  let valid = true;
  try { new Intl.DateTimeFormat("en-US", { timeZone }); } catch { valid = false; }
  validity.set(timeZone, valid);
  return valid;
}

/** Current IANA name for a zone, or "UTC" when the value is empty or not a real zone. */
const canonicalCache = new Map<string, string>();

export function canonicalTimeZone(timeZone: string | null | undefined): string {
  const input = timeZone?.trim();
  if (!input) return "UTC";
  let canonical = canonicalCache.get(input);
  if (canonical === undefined) { canonical = resolveCanonical(input); canonicalCache.set(input, canonical); }
  return canonical;
}

function resolveCanonical(input: string): string {
  if (!isValidTimeZone(input)) return "UTC";
  // Let ICU resolve aliases ("US/Eastern", "IST", "utc") first; it answers with its own (often legacy) ID.
  const value = new Intl.DateTimeFormat("en-US", { timeZone: input }).resolvedOptions().timeZone ?? input;
  const modern = LEGACY_ZONES[value];
  // Older ICU builds may not know the new name (e.g. Europe/Kyiv), so only swap when it resolves.
  return modern && isValidTimeZone(modern) ? modern : value;
}

/** The viewer's device timezone. Comes from the OS clock setting, not from IP/VPN location. */
export function browserTimeZone(): string {
  let resolved: string | undefined;
  try { resolved = new Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { resolved = undefined; }
  return canonicalTimeZone(resolved);
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function cachedFormatter(key: string, build: () => Intl.DateTimeFormat): Intl.DateTimeFormat {
  let formatter = formatters.get(key);
  if (!formatter) { formatter = build(); formatters.set(key, formatter); }
  return formatter;
}

function zonePart(timeZone: string, date: Date, style: Intl.DateTimeFormatOptions["timeZoneName"]): string {
  const zone = canonicalTimeZone(timeZone);
  const parts = cachedFormatter(`name|${zone}|${style}`, () => new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: style })).formatToParts(date);
  return parts.find((part) => part.type === "timeZoneName")?.value ?? "";
}

/** "GMT+5:30", "GMT-5", or "GMT" for a zero offset, at the given instant (DST-aware). */
export function zoneOffsetLabel(timeZone: string, date: Date = new Date()): string {
  const offset = zonePart(timeZone, date, "shortOffset");
  return offset === "GMT+0" || offset === "GMT-0" ? "GMT" : offset || "GMT";
}

/** "India Standard Time", "Eastern Daylight Time", at the given instant (DST-aware). */
export function zoneLongName(timeZone: string, date: Date = new Date()): string {
  return zonePart(timeZone, date, "long") || canonicalTimeZone(timeZone);
}

/** "India Standard Time · GMT+5:30". Collapses to just the offset when the zone has no name. */
export function zoneLabel(timeZone: string, date: Date = new Date()): string {
  const name = zoneLongName(timeZone, date);
  const offset = zoneOffsetLabel(timeZone, date);
  return /^GMT[+-]?\d/.test(name) ? offset : `${name} · ${offset}`;
}

/** Formats an instant in a zone, ending with a short zone marker: "Nov 4, 2026, 9:00 PM GMT+5:30" / "… EST". */
export function formatInZone(value: string | Date, timeZone: string, options: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" }): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const zone = canonicalTimeZone(timeZone);
  const text = new Intl.DateTimeFormat("en-US", { ...options, timeZone: zone }).format(date);
  return `${text} ${zoneShortName(zone, date)}`;
}

/** "EST", "PDT", "GMT", or an offset like "GMT+5:30" where English has no common abbreviation. */
export function zoneShortName(timeZone: string, date: Date = new Date()): string {
  const short = zonePart(timeZone, date, "short");
  return short === "GMT+0" || short === "UTC" ? "GMT" : short || zoneOffsetLabel(timeZone, date);
}

/** True when both zones show the same wall-clock time at this instant (so a second time adds nothing). */
export function sameWallClock(a: string, b: string, date: Date): boolean {
  return zoneOffsetLabel(a, date) === zoneOffsetLabel(b, date);
}

// ---------------------------------------------------------------------------------------------
// Wall-clock <-> UTC conversion for scheduling in a chosen zone (not just the device zone).
// `datetime-local` inputs hold a zone-less wall time ("2026-11-04T09:00"); these helpers decide
// which exact instant that wall time means in a given IANA zone, including DST gaps/overlaps.

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const WALL_INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;

type WallParts = { year: number; month: number; day: number; hour: number; minute: number; second: number };

function wallParts(epochMs: number, timeZone: string): WallParts {
  const formatter = cachedFormatter(`wall|${timeZone}`, () => new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }));
  const out: WallParts = { year: 0, month: 0, day: 0, hour: 0, minute: 0, second: 0 };
  for (const part of formatter.formatToParts(epochMs)) {
    if (part.type in out) out[part.type as keyof WallParts] = Number(part.value);
  }
  if (out.hour === 24) out.hour = 0; // some engines still emit 24 at midnight
  return out;
}

const pad = (value: number) => String(value).padStart(2, "0");

/** UTC offset of a zone at an instant, in minutes (IST = 330, EST = -300). */
export function zoneOffsetMinutes(timeZone: string, date: Date): number {
  const ms = Math.floor(date.getTime() / 1000) * 1000;
  const p = wallParts(ms, canonicalTimeZone(timeZone));
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms) / MINUTE);
}

/** The `datetime-local` value ("YYYY-MM-DDTHH:mm") that an instant shows as in a zone. */
export function utcToZonedWallTime(date: Date, timeZone: string): string {
  const p = wallParts(date.getTime(), canonicalTimeZone(timeZone));
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/**
 * - exact: the wall time happens once in that zone.
 * - skipped: it falls in a DST spring-forward gap (e.g. 2:30 AM on the US change day); `date` is
 *   the moment the clock reads that time plus the jump (3:30 AM), i.e. the next real minute.
 * - repeated: it happens twice (DST fall-back); `date` is the first occurrence.
 */
export type ZonedWallTime = { date: Date; kind: "exact" | "skipped" | "repeated" };

/** Exact UTC instant for a wall time ("2026-11-04T09:00") in a zone, or null when the input is invalid. */
export function zonedWallTimeToUtc(value: string, timeZone: string): ZonedWallTime | null {
  const match = WALL_INPUT.exec(value.trim());
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1, 6).map(Number);
  const asUtc = Date.UTC(year, month - 1, day, hour, minute);
  const check = new Date(asUtc);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day
    || check.getUTCHours() !== hour || check.getUTCMinutes() !== minute) return null; // e.g. Feb 30, 25:00
  const zone = canonicalTimeZone(timeZone);
  const wanted = `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}`;
  // Offsets a day either side bracket any DST change near this wall time.
  const before = asUtc - zoneOffsetMinutes(zone, new Date(asUtc - DAY)) * MINUTE;
  const after = asUtc - zoneOffsetMinutes(zone, new Date(asUtc + DAY)) * MINUTE;
  const beforeOk = utcToZonedWallTime(new Date(before), zone) === wanted;
  const afterOk = utcToZonedWallTime(new Date(after), zone) === wanted;
  if (beforeOk && afterOk) return { date: new Date(Math.min(before, after)), kind: before === after ? "exact" : "repeated" };
  if (beforeOk) return { date: new Date(before), kind: "exact" };
  if (afterOk) return { date: new Date(after), kind: "exact" };
  return { date: new Date(before), kind: "skipped" };
}

/** "Tue, Nov 4 at 9:00 AM EST" — a publish moment as read in a zone. */
export function formatPublishMoment(date: Date, timeZone: string): string {
  const zone = canonicalTimeZone(timeZone);
  const day = cachedFormatter(`pday|${zone}`, () => new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "short", month: "short", day: "numeric" })).format(date);
  const time = cachedFormatter(`ptime|${zone}`, () => new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" })).format(date);
  return `${day} at ${time} ${zoneShortName(zone, date)}`;
}

// ---------------------------------------------------------------------------------------------
// Picker options.

/** Common audience zones offered above the full list. */
export const SUGGESTED_TIME_ZONES = [
  "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Sao_Paulo",
  "Europe/London", "Europe/Berlin", "Africa/Lagos", "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore",
  "Asia/Tokyo", "Australia/Sydney", "UTC",
] as const;

export type TimeZoneOption = { value: string; label: string; offsetMinutes: number };

/** "GMT+5:30" -> 330, "GMT-5" -> -300, "GMT" -> 0. */
function parseOffsetLabel(label: string): number {
  const match = /^GMT([+-])(\d{1,2})(?::(\d{2}))?$/.exec(label);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === "-" ? -minutes : minutes;
}

/** "Kolkata", "New York", "Knox, Indiana", "UTC". */
function zoneCity(timeZone: string): string {
  if (timeZone === "UTC") return "UTC";
  const parts = timeZone.split("/").map((part) => part.replaceAll("_", " "));
  const city = parts[parts.length - 1];
  return parts.length > 2 ? `${city}, ${parts[1]}` : city;
}

export function timeZoneOption(timeZone: string, date: Date = new Date()): TimeZoneOption {
  const zone = canonicalTimeZone(timeZone);
  const name = zoneLongName(zone, date);
  const offset = zoneOffsetLabel(zone, date);
  // City first so the native select's type-to-find lands on it ("ko" -> Kolkata).
  const label = /^GMT[+-]?\d/.test(name) || zone === "UTC" ? `${zoneCity(zone)} (${offset})` : `${zoneCity(zone)} — ${name} (${offset})`;
  return { value: zone, label, offsetMinutes: parseOffsetLabel(offset) };
}

/** Every IANA zone this runtime knows, current names, deduped, without the confusing Etc/GMT±N set. */
export function allTimeZones(): string[] {
  let raw: string[] = [];
  try { raw = Intl.supportedValuesOf("timeZone"); } catch { raw = []; }
  const zones = new Set<string>();
  for (const zone of [...raw, ...SUGGESTED_TIME_ZONES]) {
    const canonical = canonicalTimeZone(zone);
    if (canonical === "UTC" || !canonical.startsWith("Etc/")) zones.add(canonical);
  }
  return [...zones];
}

/** Device zone first, then the current selection (if custom), then common audience zones. Cheap. */
export function suggestedTimeZoneOptions(deviceZone: string, selectedZone?: string, date: Date = new Date()): TimeZoneOption[] {
  const zones = new Set([canonicalTimeZone(deviceZone)]);
  if (selectedZone) zones.add(canonicalTimeZone(selectedZone));
  for (const zone of SUGGESTED_TIME_ZONES) zones.add(canonicalTimeZone(zone));
  return [...zones].map((zone) => timeZoneOption(zone, date));
}

let allOptionsCache: { hour: number; value: TimeZoneOption[] } | null = null;

/**
 * Every zone, sorted by offset. Builds ~400 Intl formatters (~250 ms the first time), so callers
 * should warm it off the critical path; repeat calls within the hour are served from cache.
 */
export function allTimeZoneOptions(date: Date = new Date()): TimeZoneOption[] {
  const hour = Math.floor(date.getTime() / (60 * MINUTE));
  if (allOptionsCache?.hour === hour) return allOptionsCache.value;
  const value = allTimeZones().map((zone) => timeZoneOption(zone, date))
    .sort((a, b) => a.offsetMinutes - b.offsetMinutes || a.label.localeCompare(b.label));
  allOptionsCache = { hour, value };
  return value;
}

// ---------------------------------------------------------------------------------------------
// Remembered scheduling zone (per browser, no account sync). Only a non-device zone is stored;
// choosing the device zone clears it, so the default follows the device again (e.g. after a move).

export const SAVED_SCHEDULE_ZONE_KEY = "creatvid:schedule-timezone";

type ZoneStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): ZoneStorage | null {
  try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; } // blocked storage throws
}

/** The zone this browser last scheduled in, when it was not the device zone; otherwise null. */
export function readSavedScheduleZone(storage: ZoneStorage | null = defaultStorage(), deviceZone: string = browserTimeZone()): string | null {
  try {
    const saved = storage?.getItem(SAVED_SCHEDULE_ZONE_KEY);
    if (!saved || !isValidTimeZone(saved)) return null;
    const zone = canonicalTimeZone(saved);
    return zone === canonicalTimeZone(deviceZone) ? null : zone;
  } catch { return null; }
}

/** Remember a non-device zone for next time; the device zone clears the memory. */
export function saveScheduleZone(zone: string, storage: ZoneStorage | null = defaultStorage(), deviceZone: string = browserTimeZone()): void {
  try {
    const canonical = canonicalTimeZone(zone);
    if (canonical === canonicalTimeZone(deviceZone)) storage?.removeItem(SAVED_SCHEDULE_ZONE_KEY);
    else storage?.setItem(SAVED_SCHEDULE_ZONE_KEY, canonical);
  } catch { /* storage full or blocked: remembering is best-effort */ }
}

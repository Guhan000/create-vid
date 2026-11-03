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
export function canonicalTimeZone(timeZone: string | null | undefined): string {
  const input = timeZone?.trim();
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

function zonePart(timeZone: string, date: Date, style: Intl.DateTimeFormatOptions["timeZoneName"]): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: canonicalTimeZone(timeZone), timeZoneName: style }).formatToParts(date);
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

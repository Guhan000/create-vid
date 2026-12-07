/**
 * The Schedule composer's link for a series episode (R3 · C5, D15): the
 * video, the next free release slot as a wall time in the series' time
 * zone, and the series' platforms. The composer fills them in; the user
 * still confirms.
 */
import { utcToZonedWallTime } from "@/lib/time/zone";

export function scheduleHref(episodeId: string, slot: { at: Date; timezone: string; platforms: string[] } | null): string {
  const q = new URLSearchParams({ video: `ep:${episodeId}` });
  if (slot) {
    q.set("at", utcToZonedWallTime(slot.at, slot.timezone));
    q.set("zone", slot.timezone);
    if (slot.platforms.length) q.set("platforms", slot.platforms.join(","));
  }
  return `/schedule?${q.toString()}`;
}

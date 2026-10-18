import "server-only";

/** Capture once per server response and serialize into the client component. */
export function serverRenderedAt(): number {
  return Date.now();
}

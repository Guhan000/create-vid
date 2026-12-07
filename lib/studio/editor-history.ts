/**
 * The editor's undo history (R4 · E-D12): it lasts for the session and holds
 * at most 100 steps. Pure, so the editor and the tests share it.
 */
export const HISTORY_LIMIT = 100;

export type History<T> = { past: T[]; present: T; future: T[] };

export const startHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] });

/** A new state: the old one goes on the undo stack (the oldest drops past 100), redo is cleared. */
export function pushHistory<T>(h: History<T>, next: T): History<T> {
  if (next === h.present) return h;
  const past = [...h.past, h.present];
  return { past: past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past, present: next, future: [] };
}

export function undoHistory<T>(h: History<T>): History<T> {
  if (!h.past.length) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
}

export function redoHistory<T>(h: History<T>): History<T> {
  if (!h.future.length) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}

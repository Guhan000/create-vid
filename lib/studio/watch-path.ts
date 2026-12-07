/**
 * The paths that skip sign-in for the R4 watch pages: `/v/<slug>`, `/s/<slug>`
 * and their `/remix` links. Nothing else. Its own tiny module because the
 * middleware imports it.
 */
export function isWatchPath(path: string): boolean {
  return /^\/[vs]\/[0-9A-Za-z]{10}(\/remix)?\/?$/.test(path);
}

/**
 * The paths that skip sign-in for the R4 watch pages: `/v/<slug>`, `/s/<slug>`
 * and their `/remix` links. Nothing else. Its own tiny module because the
 * middleware imports it.
 */
export function isWatchPath(path: string): boolean {
  return /^\/[vs]\/[0-9A-Za-z]{10}(\/remix)?\/?$/.test(path);
}

/** The remix link's short cookie (R4 · W3): the slug, kept through sign-up. Here so client code can read the name. */
export const REMIX_COOKIE = "cv_from";

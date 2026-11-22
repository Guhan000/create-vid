/*
 * Stale-deploy recovery. After a deploy, a tab (or a page restored from the
 * browser cache) still points at the previous build's hashed JS/CSS files,
 * which no longer exist, so a navigation crashes or the page loads unstyled.
 * A refresh fixes it; this does that one refresh automatically.
 *
 * Guard rails: at most one automatic reload per minute per tab (so a real
 * outage can never loop), never while offline, and nothing when
 * sessionStorage is unavailable.
 */

/** sessionStorage key shared by the error boundaries and the inline asset guard. */
export const STALE_DEPLOY_RELOAD_KEY = "cv-stale-deploy-reload";
/** One automatic reload per this window. */
export const STALE_DEPLOY_RELOAD_WINDOW_MS = 60_000;

const STALE_DEPLOY_ERROR =
  /ChunkLoadError|Loading (CSS )?chunk \S+ failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Failed to find Server Action|Server Action \S+ was not found/i;

/** True for the errors a missing previous-build file (or server action) throws. */
export function isStaleDeployError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return STALE_DEPLOY_ERROR.test(`${error.name} ${error.message}`);
}

/** Read-only: true when an automatic reload is allowed now (online, none in the last minute). */
export function canReloadForStaleDeploy(): boolean {
  if (typeof window === "undefined" || window.navigator.onLine === false) return false;
  try {
    const last = Number(window.sessionStorage.getItem(STALE_DEPLOY_RELOAD_KEY));
    return !(Date.now() - last < STALE_DEPLOY_RELOAD_WINDOW_MS);
  } catch {
    return false;
  }
}

/** Records the reload (so it can't repeat within a minute), then reloads. Call only after canReloadForStaleDeploy(). */
export function reloadForStaleDeploy(): void {
  try {
    window.sessionStorage.setItem(STALE_DEPLOY_RELOAD_KEY, String(Date.now()));
  } catch {
    return;
  }
  window.location.reload();
}

/**
 * Inline <head> script, for failures React error boundaries never see:
 * - a build stylesheet or script (/_next/static/) that fails to load later on;
 * - a build stylesheet that already failed before this script ran (Next puts
 *   its stylesheets first, and the browser holds this script until they
 *   settle), found on `load` as a stylesheet link with no `sheet`: the
 *   unstyled-page case;
 * - a chunk-load error thrown outside React (window error / unhandled rejection).
 * Same guard rails and storage key as the functions above, so the whole page
 * reloads at most once a minute.
 */
export const STALE_ASSET_GUARD_SCRIPT = `(function(){var k=${JSON.stringify(STALE_DEPLOY_RELOAD_KEY)},w=${STALE_DEPLOY_RELOAD_WINDOW_MS},re=new RegExp(${JSON.stringify(STALE_DEPLOY_ERROR.source)},"i");function reload(){if(navigator.onLine===false)return;try{if(Date.now()-Number(sessionStorage.getItem(k))<w)return;sessionStorage.setItem(k,String(Date.now()))}catch(_){return}location.reload()}function build(u){return !!u&&u.indexOf("/_next/static/")>=0}function stale(x){return !!x&&re.test(String(x.name)+" "+String(x.message))}window.addEventListener("error",function(e){var t=e.target;if(t&&t.tagName){if(build(t.tagName==="LINK"&&t.rel==="stylesheet"?t.href:t.tagName==="SCRIPT"?t.src:""))reload();return}if(stale(e.error)||re.test(String(e.message||"")))reload()},true);window.addEventListener("unhandledrejection",function(e){if(stale(e.reason))reload()});window.addEventListener("load",function(){var l=document.querySelectorAll('link[rel="stylesheet"]');for(var i=0;i<l.length;i++){if(build(l[i].href)&&!l[i].sheet){reload();return}}})})();`;

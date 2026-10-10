const CHECK_ORIGIN = "https://creatvid.invalid";

/**
 * A same-site path that is safe to redirect to after login, or the fallback.
 * "/dashboard?x=1" passes. Absolute and protocol-relative URLs ("//evil.com",
 * "/\evil.com", "/\t/evil.com") are rejected: browsers and the URL parser treat
 * them as another host, which would make the login flow an open redirect.
 */
export function safeRedirectPath(path: string | null | undefined, fallback = "/dashboard"): string {
  if (!path || !path.startsWith("/") || path.startsWith("//")) return fallback;
  // Backslashes and control characters are normalized away by URL parsers.
  if (/[\\\u0000-\u001f\u007f]/.test(path)) return fallback;
  try {
    return new URL(path, CHECK_ORIGIN).origin === CHECK_ORIGIN ? path : fallback;
  } catch {
    return fallback;
  }
}

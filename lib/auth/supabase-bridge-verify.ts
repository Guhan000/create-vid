// Phase 5b: who a request's old Supabase cookies belong to, answered by Supabase Auth itself.
// Reads the cookie the way @supabase/ssr wrote it (sb-<project>-auth-token, "base64-" + base64url
// JSON, split into .0/.1/… chunks past ~3 KB), asks Supabase Auth for the user, and refreshes once
// with the refresh token when the access token has expired. Anything malformed = not signed in.
// The decoding is done here (not by @supabase/ssr) so a bad cookie can't throw in the background.
import { createClient } from "@supabase/supabase-js";
import type { VerifiedSupabaseUser } from "./supabase-bridge";

interface StoredSession {
  access_token: string;
  refresh_token: string;
}

function cookieMap(header: string | null): Map<string, string> {
  const map = new Map<string, string>();
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i < 1) continue;
    map.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
  }
  return map;
}

/** The session stored in the request's Supabase cookie for this project, or null. */
export function readSupabaseSessionCookie(cookieHeader: string | null, supabaseUrl: string): StoredSession | null {
  const cookies = cookieMap(cookieHeader);
  const name = `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;
  let raw = cookies.get(name);
  if (raw === undefined) {
    const chunks: string[] = [];
    for (let i = 0; cookies.has(`${name}.${i}`); i++) chunks.push(cookies.get(`${name}.${i}`)!);
    if (chunks.length === 0) return null;
    raw = chunks.join("");
  }
  try {
    let json: string;
    if (raw.startsWith("base64-")) {
      const bytes = Uint8Array.from(atob(raw.slice(7).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
      json = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } else {
      json = decodeURIComponent(raw);
    }
    const value = JSON.parse(json) as Partial<StoredSession> | null;
    if (!value || typeof value.access_token !== "string" || typeof value.refresh_token !== "string") return null;
    return { access_token: value.access_token, refresh_token: value.refresh_token };
  } catch {
    return null;
  }
}

export function supabaseSessionVerifier(url: string, anonKey: string) {
  return async (request: Request): Promise<VerifiedSupabaseUser | null> => {
    const stored = readSupabaseSessionCookie(request.headers.get("cookie"), url);
    if (!stored) return null;
    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const current = await supabase.auth.getUser(stored.access_token);
    if (current.data.user) return { id: current.data.user.id, email: current.data.user.email ?? null };
    // Expired access token (the common case after a while): refresh once, as the old app would have.
    const refreshed = await supabase.auth.refreshSession({ refresh_token: stored.refresh_token });
    const user = refreshed.data.user;
    return user ? { id: user.id, email: user.email ?? null } : null;
  };
}

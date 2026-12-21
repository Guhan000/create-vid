// The signed-in user, the same shape on both backends (Supabase Auth today, Better Auth on D1).
import type { User } from "@supabase/supabase-js";

export interface AuthUser {
  id: string;
  email: string | null;
  /** Supabase: email_confirmed_at is set. Better Auth: emailVerified. */
  emailVerified: boolean;
  /** How the account was created: "google" or "email" (Supabase's app_metadata.provider). */
  provider: string | null;
  /** ISO timestamp. */
  createdAt: string | null;
  name: string | null;
  avatarUrl: string | null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function fromSupabaseUser(user: User): AuthUser {
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  return {
    id: user.id,
    email: user.email ?? null,
    emailVerified: Boolean(user.email_confirmed_at),
    provider: text(user.app_metadata?.provider),
    createdAt: user.created_at ?? null,
    name: text(metadata.full_name) ?? text(metadata.name),
    avatarUrl: text(metadata.avatar_url) ?? text(metadata.picture),
  };
}

export interface BetterAuthUserLike {
  id: string;
  email?: string | null;
  emailVerified?: boolean | null;
  name?: string | null;
  image?: string | null;
  createdAt?: Date | string | null;
  signupProvider?: string | null;
}

export function fromBetterAuthUser(user: BetterAuthUserLike): AuthUser {
  const created = user.createdAt ? new Date(user.createdAt) : null;
  return {
    id: user.id,
    email: user.email ?? null,
    emailVerified: Boolean(user.emailVerified),
    provider: text(user.signupProvider),
    createdAt: created && Number.isFinite(created.getTime()) ? created.toISOString() : null,
    name: text(user.name),
    avatarUrl: text(user.image),
  };
}

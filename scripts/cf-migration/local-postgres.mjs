// Builds a local, in-memory copy of the Supabase schema from supabase/migrations
// (PGlite, no network, no credentials). Used as the "Supabase" reference in the
// Cloudflare migration: Phase 0 schema baseline, later the parity tests.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

// Minimal stand-in for what Supabase provides outside the migrations.
export const SUPABASE_STUB_SQL = `
  do $$ begin
    create role anon nologin; exception when duplicate_object then null; end $$;
  do $$ begin
    create role authenticated nologin; exception when duplicate_object then null; end $$;
  do $$ begin
    create role service_role nologin bypassrls; exception when duplicate_object then null; end $$;
  create schema if not exists auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text, phone text,
    encrypted_password text,
    email_confirmed_at timestamptz,
    last_sign_in_at timestamptz,
    banned_until timestamptz,
    is_anonymous boolean not null default false,
    raw_user_meta_data jsonb not null default '{}'::jsonb,
    raw_app_meta_data jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
  create table auth.identities (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    provider text not null, provider_id text not null,
    identity_data jsonb not null default '{}'::jsonb
  );
  create table auth.sessions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    created_at timestamptz default now(), updated_at timestamptz default now(),
    refreshed_at timestamp, not_after timestamptz
  );
  create table auth.mfa_factors (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade
  );
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
`;

export function migrationFiles(root = process.cwd()) {
  const dir = join(root, "supabase/migrations");
  return readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => ({ name: f, sql: readFileSync(join(dir, f), "utf8") }));
}

// Supabase grants every new public table and function to anon, authenticated and service_role by
// default; migrations then revoke what users must not touch. Needed to read effective user access.
export const SUPABASE_DEFAULT_GRANTS_SQL = `
  grant usage on schema public to anon, authenticated, service_role;
  grant usage on schema auth to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;

export async function createLocalSupabase(root = process.cwd(), { supabaseGrants = false } = {}) {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB_SQL);
  if (supabaseGrants) await db.exec(SUPABASE_DEFAULT_GRANTS_SQL);
  for (const { name, sql } of migrationFiles(root)) {
    try {
      await db.exec(sql);
    } catch (error) {
      throw new Error(`migration ${name} failed: ${error.message}`);
    }
  }
  return db;
}

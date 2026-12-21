// What the auth and Worker tests load (bundled by scripts/load-script-module.mjs).
export * from "../../lib/auth/better-auth-config";
export { createProfileForNewUser } from "../../lib/auth/d1-profile";
export { magicLinkMessage, sendMagicLinkEmail } from "../../lib/auth/magic-link-email";
export { fromBetterAuthUser, fromSupabaseUser } from "../../lib/auth/user";
export { d1ServiceClient, d1UserClient } from "../../lib/db/d1/clients";
export { setCloudflareEnv, cloudflareEnv } from "../../lib/db/d1/binding";
export { parseDbBackend } from "../../lib/db/backend";
export { workerServiceDb } from "../../lib/db/worker";
export * as profiles from "../../lib/db/profiles";
export { createAdminClient } from "../../lib/supabase/admin";
export * from "../../lib/auth/supabase-bridge";
export { supabaseSessionVerifier } from "../../lib/auth/supabase-bridge-verify";

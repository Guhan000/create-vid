import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createAuth, type StudioAuth } from "./config";
import { createOtpSender } from "./email";

/**
 * The Studio auth instance for the current Worker env. Bindings come from
 * Cloudflare (DB, EMAIL); secrets from process.env (Worker secrets in prod,
 * .env.local in `next dev`). Built once per env object.
 */
type StudioBindings = { DB?: D1Database; EMAIL?: SendEmail };

const cache = new WeakMap<object, StudioAuth>();

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Studio auth: ${name} is not set`);
  return value;
}

export async function getAuth(): Promise<StudioAuth> {
  const { env } = await getCloudflareContext({ async: true });
  const cached = cache.get(env);
  if (cached) return cached;
  const bindings = env as unknown as StudioBindings;
  if (!bindings.DB) throw new Error("Studio auth: D1 binding DB is missing");
  const googleId = process.env.GOOGLE_CLIENT_ID;
  const googleSecret = process.env.GOOGLE_CLIENT_SECRET;
  const auth = createAuth({
    d1: bindings.DB,
    secret: required("BETTER_AUTH_SECRET"),
    baseURL: required("BETTER_AUTH_URL"),
    sendOtp: createOtpSender(bindings.EMAIL, process.env.AUTH_EMAIL_FROM),
    google: googleId && googleSecret ? { clientId: googleId, clientSecret: googleSecret } : undefined,
  });
  cache.set(env, auth);
  return auth;
}

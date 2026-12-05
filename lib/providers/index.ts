/**
 * Provider setup from the engine Worker's env. A provider is on when its key
 * is set; PROVIDER_MODE=mock runs everything on the $0 mock. Per-provider
 * in-flight limits: PROVIDER_LIMIT_<PROVIDER> (defaults in jobs.ts).
 */
import { atlasAdapter } from "./adapters/atlas";
import { looplingAdapter } from "./adapters/loopling";
import { mockAdapter } from "./adapters/mock";
import { replicateAdapter } from "./adapters/replicate";
import { DEFAULT_PROVIDER_LIMITS } from "./jobs";
import type { FetchLike, ProviderAdapter, ProviderId } from "./types";

export type ProviderEnv = {
  PROVIDER_MODE?: string;
  ATLAS_API_KEY?: string;
  LOOPLING_API_KEY?: string;
  REPLICATE_API_TOKEN?: string;
  PROVIDER_LIMIT_LOOPLING?: string;
  PROVIDER_LIMIT_ATLAS?: string;
  PROVIDER_LIMIT_REPLICATE?: string;
  /** Mock outputs: a public folder with clip.mp4 and image.png. */
  MOCK_FIXTURE_BASE_URL?: string;
};

export type ProviderSetup = {
  mock: boolean;
  adapters: Partial<Record<ProviderId, ProviderAdapter>>;
  limits: Record<ProviderId, number>;
};

const limit = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

export function providerSetup(env: ProviderEnv, fetchImpl?: FetchLike): ProviderSetup {
  const limits: Record<ProviderId, number> = {
    loopling: limit(env.PROVIDER_LIMIT_LOOPLING, DEFAULT_PROVIDER_LIMITS.loopling),
    atlas: limit(env.PROVIDER_LIMIT_ATLAS, DEFAULT_PROVIDER_LIMITS.atlas),
    replicate: limit(env.PROVIDER_LIMIT_REPLICATE, DEFAULT_PROVIDER_LIMITS.replicate),
    mock: DEFAULT_PROVIDER_LIMITS.mock,
  };
  if (env.PROVIDER_MODE?.trim() !== "live") {
    const base = env.MOCK_FIXTURE_BASE_URL?.trim() || "https://media.creatvid.com/studio-fixtures";
    return { mock: true, adapters: { mock: mockAdapter({ fixtureBaseUrl: base }) }, limits };
  }
  const adapters: Partial<Record<ProviderId, ProviderAdapter>> = {};
  const key = (v?: string) => v?.trim() || undefined;
  const atlas = key(env.ATLAS_API_KEY);
  const loopling = key(env.LOOPLING_API_KEY);
  const replicate = key(env.REPLICATE_API_TOKEN);
  if (loopling) adapters.loopling = looplingAdapter({ apiKey: loopling, fetch: fetchImpl });
  if (atlas) adapters.atlas = atlasAdapter({ apiKey: atlas, fetch: fetchImpl });
  if (replicate) adapters.replicate = replicateAdapter({ apiToken: replicate, fetch: fetchImpl });
  return { mock: false, adapters, limits };
}

export * from "./types";
export * from "./catalog";
export * from "./jobs";
export * from "./copy";
export * from "./runner";

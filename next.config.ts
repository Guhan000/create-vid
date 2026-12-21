import createMDX from "@next/mdx";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

// Database + login backend (docs/cf-migration/plan.md): "supabase" (default) or "d1".
// A build-time switch: inlined below so the server, middleware and browser always agree.
const dbBackend = (process.env.DB_BACKEND ?? "").trim().toLowerCase() || "supabase";
if (dbBackend !== "supabase" && dbBackend !== "d1") {
  throw new Error(`DB_BACKEND must be "supabase" or "d1", not "${process.env.DB_BACKEND}"`);
}

// `next dev` with DB_BACKEND=d1: the D1 (and email) bindings of wrangler.jsonc's "d1-dev"
// environment, through wrangler's local proxy (a local D1 file unless the binding says remote).
if (dbBackend === "d1" && process.env.NODE_ENV === "development") {
  void initOpenNextCloudflareForDev({ environment: "d1-dev" });
}

const nextConfig: NextConfig = {
  env: { DB_BACKEND: dbBackend },
  // Blog posts are MDX files in content/blog/, imported by app/blog/[slug].
  pageExtensions: ["ts", "tsx", "md", "mdx"],
  // Dev only: payment testing runs `next dev` behind a Cloudflare quick tunnel
  // (Dodo can't reach localhost). Next blocks its dev resources (HMR) for any
  // host but localhost unless listed. Ignored by production builds.
  allowedDevOrigins: ["*.trycloudflare.com"],
  async redirects() {
    return [
      // Niche pages moved from /video-generators to /videos (2026-10-08).
      // Permanent, so search engines transfer the old URLs' ranking.
      {
        source: "/video-generators",
        destination: "/videos",
        permanent: true,
      },
      {
        source: "/video-generators/:slug",
        destination: "/videos/:slug",
        permanent: true,
      },
      // Section roots without a hub of their own (2026-10-29): alternatives
      // pages are listed on /compare; platform pages on /videos until /for
      // has enough pages for a hub (temporary, so a hub can replace it).
      {
        source: "/alternatives",
        destination: "/compare",
        permanent: true,
      },
      {
        source: "/for",
        destination: "/videos",
        permanent: false,
      },
      // Affiliate program (Affonso) closed 2026-12-21: its pages are gone.
      {
        source: "/affiliates",
        destination: "/",
        permanent: true,
      },
      {
        source: "/dashboard/affiliate",
        destination: "/dashboard",
        permanent: true,
      },
      {
        source: "/dashboard/create/moving-ai-video",
        destination: "/dashboard/create/faceless",
        permanent: false,
      },
      // Avatar mode is now "UGC" and talking character mode is "3D character"
      // (2026-10-21). Labels and URLs only: generator_family is still
      // 'avatar' / 'talking_character' in the database. Query strings
      // (e.g. ?brief=) carry over.
      {
        source: "/avatar-videos",
        destination: "/ugc-videos",
        permanent: true,
      },
      {
        source: "/talking-character-videos",
        destination: "/3d-character-videos",
        permanent: true,
      },
      {
        source: "/dashboard/create/avatar",
        destination: "/dashboard/create/ugc",
        permanent: true,
      },
      {
        source: "/dashboard/create/talking-character",
        destination: "/dashboard/create/3d-character",
        permanent: true,
      },
      {
        source: "/dashboard/create/stick",
        destination: "/dashboard/create/faceless",
        permanent: false,
      },
    ];
  },
};

// Plugins are named by string so the config stays serializable for Turbopack.
const withMDX = createMDX({
  options: {
    remarkPlugins: [["remark-gfm", {}]],
  },
});

export default withMDX(nextConfig);

import createMDX from "@next/mdx";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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

// Studio dev (NEXT_PUBLIC_AUTH_BACKEND=studio, `next dev` only): give the dev
// server Cloudflare bindings from the dev-only wrangler config (local D1 file
// in .wrangler/state). Production builds and the default mode skip this.
if (process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_AUTH_BACKEND === "studio") {
  void import("@opennextjs/cloudflare").then(({ initOpenNextCloudflareForDev }) =>
    initOpenNextCloudflareForDev({ configPath: "wrangler.studio-dev.jsonc", envFiles: [] }),
  );
}

// Plugins are named by string so the config stays serializable for Turbopack.
const withMDX = createMDX({
  options: {
    remarkPlugins: [["remark-gfm", {}]],
  },
});

export default withMDX(nextConfig);
